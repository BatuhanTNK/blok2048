const assert=require('node:assert/strict');
for(const size of [5,6,7,8]) {
  const C=require('../src/core.js').createCore(size),g=C.newGame();
  g.board=g.board.map((_,i)=>(Math.floor(i/size)+i%size)%2?0:2);
  g.tray=[{...C.SHAPES.find(p=>p.name==='h3'),value:16,pawCell:2},null,null];
  g.slides=0;g.score=1234;
  const before=JSON.stringify({board:g.board,tray:g.tray,score:g.score});
  assert(C.computeOver(g),'A stuck game must end even with isolated empty cells');
  assert.equal(JSON.stringify({board:g.board,tray:g.tray,score:g.score}),before,'Game over must not shrink pieces or alter progress');
  assert.equal(C.rescue,undefined);assert.equal(C.canRescue,undefined);
  g.slides=1;
  assert.equal(C.computeOver(g),false,'An earned slide that makes room must still allow continuing');
}
console.log('PASS: normal game over, unchanged board/tray/score, earned slides and removed piece rescue.');
