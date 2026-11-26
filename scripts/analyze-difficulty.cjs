// Reproducible balance audit. Isolated simulations never access player saves.
// CORE_PATH selects a saved core for before/after comparisons.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const DEFAULT_SEEDS = [1,2,3,4,5,6,7,8,9,10,17,42,104,2048,31415,2718,99,123,456,789];

function audit({ size, corePath, seeds, limit, policies, samples, petMode }) {
  const C = require(corePath).createCore(size);
  function holes(board) {
    let count = 0;
    for (let i = 0; i < board.length; i++) {
      if (board[i]) continue;
      const adjacent = [i % size ? i-1 : -1, i % size < size-1 ? i+1 : -1,
        i >= size ? i-size : -1, i < size*(size-1) ? i+size : -1].filter(n => n >= 0);
      if (adjacent.every(n => board[n])) count++;
    }
    return count;
  }
  function play(seed, policy) {
    const g = C.newGame({ start: 4, rng: C.mulberry32(seed) });
    let pet = null;
    if (petMode !== 'none') {
      const vm = require('node:vm');
      pet = vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/pets.js'),'utf8')+';BlokPets', {
        BlokCore:require(corePath), localStorage:{getItem:()=>null,setItem:()=>{}}, document:{getElementById:()=>null}, Date,
      });
      pet.data.pets.fox.level = petMode === 'fox10' ? 10 : 1;
      pet.attach(g);
    }
    const choices = C.mulberry32(seed + 100000), strategy = C.mulberry32(seed + 200000);
    let slides = 0, firstPressure = null, firstGoal = null, refills = 0;
    const generated = {}, trayHelp = { total: 0, solvable: 0 };
    function countTray() {
      for (const p of g.tray) generated[p.cells.length] = (generated[p.cells.length] || 0) + 1;
      trayHelp.total++;
      if (C.solvable(g.board, g.tray, g.mode)) trayHelp.solvable++;
    }
    countTray();
    for (let step = 0; step < limit*3 && !g.over && g.moves < limit; step++) {
      const careful = policy === 'merge_and_space' || (policy === 'mixed' && strategy() < 0.75);
      const moves = [], filled = g.board.filter(Boolean).length;
      for (let slot = 0; slot < 3; slot++) {
        const p = g.tray[slot];
        if (!p) continue;
        for (const [r,c] of C.placements(g.board,p)) {
          let utility = 0;
          if (careful) {
            const res = C.resolve(g.board,p,r,c,g.mode);
            const remaining = g.tray.filter((q,j) => q && j !== slot && C.fits(res.board,q)).length;
            utility = (filled+p.cells.length-res.filled)*20 + Math.log2(1+res.gained.total)*2 + remaining*12 - holes(res.board)*3;
          }
          moves.push({slot,r,c,utility});
        }
      }
      const oldScore = g.score;
      if (moves.length) {
        const best = careful ? Math.max(...moves.map(m => m.utility)) : 0;
        const options = careful ? moves.filter(m => m.utility === best) : moves;
        const m = options[Math.floor(choices()*options.length)], p = g.tray[m.slot];
        const total = g.board.reduce((a,v) => a+v,0) + p.cells.length*p.value;
        if (pet) pet.tune(g);
        const res = C.applyMove(g,m.slot,m.r,m.c);
        assert(res);
        if (pet) pet.reward(g,res,true,p.pawCell ?? -1);
        assert.equal(g.board.reduce((a,v) => a+v,0), total, 'Tile value conservation');
        if (res.refilled) { refills++; countTray(); }
      } else {
        if (firstPressure === null) firstPressure = g.moves;
        const dirs = C.DIRS.map(dir => ({dir,res:C.slide(g.board,dir,g.mode)}))
          .filter(x => x.res.changed && g.tray.some(p => p && C.fits(x.res.board,p)));
        assert(g.slides > 0 && dirs.length, 'A live stuck game needs a usable slide');
        dirs.sort((a,b) => a.res.board.filter(Boolean).length-b.res.board.filter(Boolean).length);
        const total = g.board.reduce((a,v) => a+v,0);
        if (pet) pet.tune(g);
        const res = C.applySlide(g,dirs[0].dir);
        assert(res);
        if (pet) pet.reward(g,res,false);
        assert.equal(g.board.reduce((a,v) => a+v,0),total);
        slides++;
      }
      if (firstGoal === null && g.maxTile >= 2048) firstGoal = g.moves;
      assert(g.score >= oldScore);
      assert.equal(g.over,C.computeOver(g));
      assert(!g.winPending);
    }
    assert(g.over || g.moves >= limit, 'Simulation must end or reach its move limit');
    if (firstPressure === null && g.over) firstPressure = g.moves;
    return { seed, policy, moves:g.moves, score:g.score, maxTile:g.maxTile, slidesUsed:slides,
      firstPressure, firstGoal, refills, limited:!g.over, over:g.over, generated, trayHelp };
  }
  const counts = {}, rng = C.mulberry32(2048), board = C.emptyBoard();
  for (let i=0;i<samples;i++) for (const p of C.genTray(board,rng,4)) counts[p.cells.length]=(counts[p.cells.length]||0)+1;
  const results=[];
  for (const policy of policies) for (const seed of seeds) results.push(play(seed,policy));
  const round = v => +v.toFixed(2);
  const summary = policies.map(policy => {
    const runs=results.filter(r=>r.policy===policy), ordered=runs.map(r=>r.moves).sort((a,b)=>a-b);
    const moves=runs.reduce((s,r)=>s+r.moves,0), pressures=runs.filter(r=>r.firstPressure!==null);
    return {policy, games:runs.length, meanMoves:round(moves/runs.length),
      medianMoves:(ordered[Math.floor((ordered.length-1)/2)]+ordered[Math.floor(ordered.length/2)])/2,
      earlyLossPercent:round(runs.filter(r=>r.over&&r.moves<30).length/runs.length*100),
      goalPercent:round(runs.filter(r=>r.maxTile>=2048).length/runs.length*100),
      capped:runs.filter(r=>r.limited).length,
      slidesPer100:round(100*runs.reduce((s,r)=>s+r.slidesUsed,0)/moves),
      meanFirstPressure:pressures.length?round(pressures.reduce((s,r)=>s+r.firstPressure,0)/pressures.length):null};
  });
  return {size,maxCells:C.MAX_PIECE_CELLS,tuning:C.DEFAULT_TUNING,
    shares:Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,round(v/(samples*3)*100)])),summary,results};
}

if (!isMainThread) parentPort.postMessage(audit(workerData));
else {
  const corePath=path.resolve(process.env.CORE_PATH || 'src/core.js');
  const seeds=process.env.PLAY_SEEDS?process.env.PLAY_SEEDS.split(',').map(Number):DEFAULT_SEEDS;
  const sizes=(process.env.BOARD_SIZES || '5,6,7,8').split(',').map(Number);
  const policies=(process.env.POLICIES || 'random_legal,mixed,merge_and_space').split(',');
  const petMode=process.env.PET_MODE || 'none';
  assert(['none','fox1','fox10'].includes(petMode));
  const limit=Number(process.env.MOVE_LIMIT || 600), samples=Number(process.env.SAMPLE_TRAYS || 10000);
  Promise.all(sizes.map(size=>new Promise((resolve,reject)=>{
    const worker=new Worker(__filename,{workerData:{size,corePath,seeds,limit,policies,samples,petMode}});
    worker.on('message',data=>{console.log(JSON.stringify({size:data.size,shares:data.shares,summary:data.summary}));resolve(data);});
    worker.on('error',reject);
    worker.on('exit',code=>{if(code)reject(Error('Worker failed: '+code));});
  }))).then(boards=>{
    const report={coreHash:require('node:crypto').createHash('sha256').update(fs.readFileSync(corePath)).digest('hex'),
      seeds,moveLimit:limit,sampleTrays:samples,pet:petMode,policies,boards};
    const output=process.env.REPORT_PATH || 'tmp/difficulty-2026-10-27/audit.json';
    fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
    console.log('PASS: difficulty audit and game invariants; '+output);
  }).catch(error=>{console.error(error);process.exitCode=1;});
}
