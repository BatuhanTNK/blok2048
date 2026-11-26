// Plays complete games in memory; does not read or write player saves.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const SIZE = Number(process.env.BOARD_SIZE || 8);
const C = require('../src/core.js').createCore(SIZE);
const LIMIT = 600;
function holes(board) {
  let isolated = 0;
  for (let i = 0; i < board.length; i++) {
    if (board[i]) continue;
    const neighbors = [i % SIZE ? i - 1 : -1, i % SIZE < SIZE - 1 ? i + 1 : -1, i >= SIZE ? i - SIZE : -1, i < SIZE * (SIZE - 1) ? i + SIZE : -1].filter(n => n >= 0);
    if (neighbors.every(n => board[n])) isolated++;
  }
  return isolated;
}
function candidates(g, careful) {
  const out = [];
  const filled = g.board.filter(Boolean).length;
  for (let slot = 0; slot < 3; slot++) {
    const p = g.tray[slot]; if (!p) continue;
    for (const [r, c] of C.placements(g.board, p)) {
      let utility = 0;
      if (careful) {
        const res = C.resolve(g.board, p, r, c, g.mode);
        const remainingFits = g.tray.filter((q, j) => q && j !== slot && C.fits(res.board, q)).length;
        utility = (filled + p.cells.length - res.filled) * 20 + Math.log2(1 + res.gained.total) * 2 + remainingFits * 12 - holes(res.board) * 3;
      }
      out.push({slot, r, c, utility});
    }
  }
  return out;
}
function play(seed, careful) {
  const g = C.newGame({start:4, rng:C.mulberry32(seed)});
  const choices = C.mulberry32(seed + 100000);
  let slides = 0, refills = 0, firstStuck = null, maximumFilled = 0;
  let limited = false;
  for (let step = 0; step < LIMIT * 2; step++) {
    if (g.over) break;
    if (g.moves >= LIMIT) { limited = true; break; }
    const moves = candidates(g, careful);
    let res;
    const score = g.score;
    if (moves.length) {
      let m;
      if (careful) {
        const top = Math.max(...moves.map(x => x.utility));
        const equal = moves.filter(x => x.utility === top);
        m = equal[Math.floor(choices() * equal.length)];
      } else m = moves[Math.floor(choices() * moves.length)];
      const p = g.tray[m.slot];
      const sum = g.board.reduce((a,v) => a+v,0) + p.cells.length * p.value;
      res = C.applyMove(g,m.slot,m.r,m.c);
      assert(res);
      assert.equal(g.board.reduce((a,v) => a+v,0),sum,'Tile value conservation');
      if(res.refilled) refills++;
    } else {
      if(firstStuck === null) firstStuck = g.moves;
      const dirs = C.DIRS.map(dir => ({dir,res:C.slide(g.board,dir,g.mode)}))
        .filter(x => x.res.changed && g.tray.some(p => p && C.fits(x.res.board,p)));
      assert(g.slides > 0 && dirs.length,'Non-over stuck game must have a rescue slide');
      dirs.sort((a,b) => a.res.board.filter(Boolean).length-b.res.board.filter(Boolean).length);
      res = C.applySlide(g,dirs[0].dir); slides++;
      assert(res);
    }
    assert(g.score >= score);
    assert.equal(g.over,C.computeOver(g));
    assert(!g.winPending,'2048 must not block continuing');
    maximumFilled = Math.max(maximumFilled,g.board.filter(Boolean).length);
  }
  const result={seed,policy:careful?'merge_and_space':'random_legal',moves:g.moves,score:g.score,maxTile:g.maxTile,
    slidesUsed:slides,slidesEarned:g.slidesEarned,refills,firstStuck,maximumFilled,over:g.over,limited,
    remaining:g.tray.filter(Boolean).map(p=>({shape:p.name,cells:p.cells.length,positions:C.placements(g.board,p).length}))};
  console.log(JSON.stringify(result));
  return result;
}
const results=[];
const seeds=process.env.PLAY_SEEDS ? process.env.PLAY_SEEDS.split(',').map(Number) : [17,42,104,2048];
for(const careful of [false,true])for(const seed of seeds)results.push(play(seed,careful));
const report={boardSize:SIZE,pet:'none',firstSlideTrayTarget:C.DEFAULT_TUNING.firstSlideTrayTarget,slideTrayTarget:C.DEFAULT_TUNING.slideTrayTarget,moveLimit:LIMIT,results};
const output='playability-'+SIZE+'x'+SIZE+(process.env.REPORT_SUFFIX || '')+'.json';
fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log('PASS: game invariants; report saved to '+output);
