const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('../src/core.js');
const seven = core.createCore(7);

assert.equal(seven.MAX_PIECE_CELLS, 6);
const eligible = seven.SHAPES.filter(s => s.cells.length <= seven.MAX_PIECE_CELLS);
assert.equal(eligible.length, 33);
assert.equal(eligible.filter(s => s.cells.length === 5).length, 11);
assert.deepEqual(eligible.filter(s => s.cells.length === 6).map(s => s.name), ['r23', 'r32']);
for (const shape of eligible.filter(s => s.cells.length >= 5)) {
  const piece = { ...shape, value: 32 };
  const result = seven.resolve(seven.emptyBoard(), piece, 0, 0, 'soft');
  assert.equal(result.placed.length, shape.cells.length);
  assert.equal(result.board.filter(Boolean).length, shape.cells.length);
  assert.equal(result.board.reduce((sum, value) => sum + value, 0), shape.cells.length * 32);
  assert(seven.canPlace(seven.emptyBoard(), piece, 7 - shape.h, 7 - shape.w));
  assert(!seven.canPlace(seven.emptyBoard(), piece, 8 - shape.h, 7 - shape.w));
  const occupied = seven.emptyBoard();
  occupied[shape.cells[0][0] * 7 + shape.cells[0][1]] = 2;
  assert(!seven.canPlace(occupied, piece, 0, 0));
}

const trays = 30000, rng = seven.mulberry32(2048), board = seven.emptyBoard();
const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
const rectangleCounts = { r23: 0, r32: 0 };
for (let i = 0; i < trays; i++) {
  const tray = seven.genTray(board, rng, 4);
  assert(tray.some(p => p.cells.length <= 2));
  assert(tray.filter(p => p.cells.length >= 5).length <= 1);
  for (const piece of tray) {
    counts[piece.cells.length]++;
    if (piece.name in rectangleCounts) rectangleCounts[piece.name]++;
  }
}
for (const [cells, target] of [[1, 10], [2, 33.4], [3, 27.6], [4, 16.2], [5, 8.8], [6, 4]]) {
  const percent = counts[cells] / (trays * 3) * 100;
  assert(Math.abs(percent - target) < 0.7, `${cells}-cell share ${percent.toFixed(2)}% must stay near ${target}%`);
}
assert(Math.abs(rectangleCounts.r23 - rectangleCounts.r32) / (trays * 3) < 0.003);
const sparse = seven.emptyBoard(); sparse[48] = 64;
for (let seed = 1; seed <= 200; seed++) {
  const shapesFor = b => seven.genTray(b, seven.mulberry32(seed), 4, { ...seven.DEFAULT_TUNING, guarantee: false }).map(p => p.name);
  assert.deepEqual(shapesFor(sparse), shapesFor(seven.emptyBoard()));
}
let fullBoardDraws = 0;
const fullTray = seven.genTray(Array(49).fill(4096), () => { fullBoardDraws++; return 0.999999; }, 4096);
assert(fullTray.some(p => p.cells.length >= 5), 'A full board must not force the normal draw into small pieces');
assert(fullBoardDraws < 800, 'Retry support must remain bounded');

// Small disconnected spaces still allow larger draws, but the stronger 7x7
// support should usually find a tray that can be played without a slide.
const crowded = Array(49).fill(4096);
for (const i of [0, 1, 3, 10, 21, 22, 27, 34, 42, 43]) crowded[i] = 0;
const crowdedBefore = JSON.stringify(crowded), crowdedRng = seven.mulberry32(2048);
let solvableTrays = 0, largePieces = 0;
for (let i = 0; i < 3000; i++) {
  const tray = seven.genTray(crowded, crowdedRng, 4096);
  if (seven.solvable(crowded, tray, 'hard')) solvableTrays++;
  largePieces += tray.filter(p => p.cells.length >= 5).length;
}
assert(solvableTrays / 3000 > 0.70 && solvableTrays / 3000 < 0.85, 'Crowded 7x7 support should usually find a fully playable tray');
assert(largePieces / 9000 > 0.015, 'Crowded support should retain some five/six-cell pieces');
assert.equal(JSON.stringify(crowded), crowdedBefore);

// Run the production save reader with pet abilities disabled. This checks
// reload compatibility without opening or changing any player storage.
const gameSource = fs.readFileSync(require.resolve('../src/game.js'), 'utf8');
const start = gameSource.indexOf('  function restoreGame(data) {');
const end = gameSource.indexOf('\n  const IDLE =', start);
assert(start >= 0 && end > start);
const restore = vm.runInNewContext(gameSource.slice(start, end) + ';restoreGame', {
  BlokCore: core,
  P: { catalog: {}, active: () => false, tune: () => {} },
});
const baseline = {
  ...seven.newGame({ rng: seven.mulberry32(42) }),
  version: 6, score: 1234, moves: 9, slides: 1, slidesEarned: 1,
  firstSlideDone: true, slideProgress: 3, collectedPati: 5,
};
function saved(names) {
  return JSON.parse(JSON.stringify({ ...baseline, tray: names.map((name, i) => {
    const shape = seven.SHAPES.find(s => s.name === name);
    return { name, value: 2 ** (i + 2), pawCell: shape.cells.length - 1 };
  }) }));
}
for (const names of [['h3', 'sq2', 'dot'], ['r23', 'h3', 'dot'], ['r32', 'h2', 'dot'], ['t5-a', 'h2', 'dot']]) {
  const data = saved(names), restored = restore(data);
  assert(restored);
  assert.equal(restored.score, 1234);
  assert.equal(restored.moves, 9);
  assert.equal(restored.slides, 1);
  assert.equal(restored.slideProgress, 3);
  assert.equal(restored.collectedPati, 5);
  assert.equal(JSON.stringify(restored.board), JSON.stringify(data.board));
  assert.equal(JSON.stringify(restored.tray.map(p => ({ name: p.name, value: p.value, pawCell: p.pawCell }))), JSON.stringify(data.tray));
  assert(restore(JSON.parse(JSON.stringify({ ...restored, version: 6 }))));
}
for (const names of [['r23', 'big-a', 'h2'], ['big-a', 'r32', 'dot']]) {
  const data = saved(names), restored = restore(data);
  assert.equal(restored.tray[0].name, names[0]);
  assert.equal(restored.tray[1].name, 'h2');
  assert.equal(restored.tray[1].value, data.tray[1].value);
  assert.equal(restored.tray[1].pawCell, 0);
}
console.log('PASS: 7x7 shapes, placement, calibrated distribution, tray limits, crowded-board support and save round-trips.');
