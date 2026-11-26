const assert=require('node:assert/strict');
const {createCore}=require('../src/core.js');
for(const size of [5,6]) {
  const diagonalCore=createCore(size);
  for(const [name,cells] of [['diag-r',[[0,0],[1,1]]],['diag-l',[[0,1],[1,0]]]]) {
    const piece={...diagonalCore.SHAPES.find(s=>s.name===name),value:2};
    assert.deepEqual(piece.cells,cells);
    const board=diagonalCore.emptyBoard();
    for(let r=0;r<2;r++)for(let c=0;c<2;c++)if(!cells.some(([dr,dc])=>dr===r&&dc===c))board[r*size+c]=16;
    assert(diagonalCore.canPlace(board,piece,0,0),'Empty corners of the shape may overlap occupied board cells');
    const result=diagonalCore.resolve(board,piece,0,0,'soft');
    assert.deepEqual(result.placed,cells.map(([r,c])=>r*size+c));
    assert.equal(result.board.reduce((sum,v)=>sum+v,0),board.reduce((sum,v)=>sum+v,0)+4);
    board[cells[0][0]*size+cells[0][1]]=8;
    assert.equal(diagonalCore.canPlace(board,piece,0,0),false);
    assert.equal(diagonalCore.canPlace(diagonalCore.emptyBoard(),piece,size-1,size-1),false);
  }
}
for(const size of [7,8])assert(!createCore(size).SHAPES.some(s=>s.name.startsWith('diag-')),'Diagonal pieces are specific to 5x5 and 6x6');
const six=createCore(6),fiveCellShapes=six.SHAPES.filter(s=>s.cells.length===5);
// Without solvability filtering, occupancy must not alter 6×6 shape draws,
// including the extra-penalty path used for fallback trays.
const sparseSix=six.emptyBoard(); sparseSix[35]=64;
const unfilteredSix={...six.DEFAULT_TUNING,guarantee:false};
for(let seed=1;seed<=200;seed++) {
  const shapesFor=board=>six.genTray(board,six.mulberry32(seed),4,unfilteredSix).map(p=>p.name);
  assert.deepEqual(shapesFor(sparseSix),shapesFor(six.emptyBoard()),'6×6 occupancy must not reduce large-piece weights');
}
assert.equal(fiveCellShapes.length,11);
for(const shape of fiveCellShapes) {
  const piece={...shape,value:2},result=six.resolve(six.emptyBoard(),piece,0,0,'soft');
  assert.equal(result.placed.length,5);
  assert.equal(result.board.filter(Boolean).length,5,'Cells from the same piece must not merge with each other');
  assert.equal(result.board.reduce((sum,v)=>sum+v,0),10);
  assert.equal(six.canPlace(six.emptyBoard(),piece,6-shape.h,6-shape.w),true);
  assert.equal(six.canPlace(six.emptyBoard(),piece,7-shape.h,6-shape.w),false);
}
// Check the actual output, including the compact guarantee and five-cell cap,
// rather than treating the relative generator weights as percentages.
const sampleTrays=30000,sampleRng=six.mulberry32(2048),sampleBoard=six.emptyBoard();
const sizeCounts={1:0,2:0,3:0,4:0,5:0};
for(let i=0;i<sampleTrays;i++)for(const p of six.genTray(sampleBoard,sampleRng,4))sizeCounts[p.cells.length]++;
for(const [cells,min,max] of [[1,9,11],[2,38,42],[3,26,30],[4,11,14],[5,9,11]]) {
  const percent=sizeCounts[cells]/(sampleTrays*3)*100;
  assert(percent>=min&&percent<=max,`6×6 ${cells}-cell share ${percent.toFixed(2)}% must stay within ${min}–${max}%`);
}
console.log('6x6: sampled piece-size shares stay near 10/40/28/12/10%.');
// Reproduce the crowded board from playtesting. Larger pieces must remain in
// circulation instead of being filtered down to almost entirely singles/pairs.
const crowdedSix=[
  0,128,1024,8,0,0,
  4,4096,8,1024,16,0,
  4,16,1024,32,1024,64,
  256,512,0,0,4,0,
  8,1024,4096,16,128,32,
  512,0,8,4,0,2,
];
const crowdedRng=six.mulberry32(2048),crowdedTrays=5000;
let largePieces=0,compactTrays=0,solvableTrays=0;
const beforeCrowded=JSON.stringify(crowdedSix);
for(let i=0;i<crowdedTrays;i++) {
  const tray=six.genTray(crowdedSix,crowdedRng,4096);
  largePieces+=tray.filter(p=>p.cells.length>=4).length;
  if(tray.every(p=>p.cells.length<=2))compactTrays++;
  if(six.solvable(crowdedSix,tray,'hard'))solvableTrays++;
  assert(tray.some(p=>six.fits(crowdedSix,p)),'This crowded-board sample should retain an available move');
}
assert(largePieces/(crowdedTrays*3)>0.03,'Crowded 6×6 boards must still draw four/five-cell pieces');
assert(compactTrays/crowdedTrays>0.50&&compactTrays/crowdedTrays<0.70,'Crowded boards should offer moderate compact-piece support');
assert(solvableTrays/crowdedTrays>0.75&&solvableTrays/crowdedTrays<0.90,'Crowded boards should usually offer a fully playable tray while retaining some challenge');
assert.equal(JSON.stringify(crowdedSix),beforeCrowded,'Tray generation must not alter the board');
let fullBoardDraws=0;
const fullTray=six.genTray(Array(36).fill(4096),()=>{fullBoardDraws++;return 0.999999;},4096);
assert(fullTray.some(p=>p.cells.length>2),'No compact-only fallback should replace a normal draw on a full 6×6 board');
assert(fullBoardDraws<400,'Unsolvable 6×6 boards must use a bounded number of random draws');
console.log('6x6: crowded boards retain large pieces, limited retries and unchanged board state.');
for(const size of [5,6,7,8]){
  const c=createCore(size),rng=c.mulberry32(31415);
  const boards=[c.emptyBoard(),Array.from({length:size*size},(_,i)=>i%3===0?2:0),Array(size*size).fill(2)];boards[2][0]=0;
  for(const board of boards)for(let i=0;i<1000;i++){
    const tray=c.genTray(board,rng,32);
    assert(tray.every(p=>p.cells.length<=c.MAX_PIECE_CELLS),'Generated pieces must obey the board size limit');
    assert(tray.filter(p=>p.cells.length>=5).length<2,'A tray must not contain two five/six-cell pieces');
    assert(tray.some(p=>p.cells.length<=2),'Every tray must include a compact piece');
  }
  for(const roll of [0,.999999])assert(c.genTray(c.emptyBoard(),()=>roll,4).every(p=>p.cells.length<=c.MAX_PIECE_CELLS));
  assert.equal(c.DEFAULT_TUNING.slideTrayTarget,size);
  assert.equal(c.DEFAULT_TUNING.slideCap,2);
  assert.equal(c.DEFAULT_TUNING.guarantee,true);
  const g=c.newGame({rng:c.mulberry32(1)}),dot=c.SHAPES.find(p=>p.name==='dot');
  const refill=()=>{g.board.fill(0);g.over=false;g.tray=[{...dot,value:2},null,null];return c.applyMove(g,0,0,0);};
  const first=size===5?5:4;
  for(let i=1;i<first;i++){refill();assert.equal(g.slides,0);assert.equal(g.slideProgress,i);}
  refill();assert.equal(g.slides,1);assert.equal(g.slideProgress,0);
  assert(g.firstSlideDone);assert.equal(c.slideTarget(g),size);
  g.slides=2;
  for(let i=0;i<size;i++)refill();
  assert.equal(g.slideProgress,size);assert.equal(g.slides,2);
  c.applySlide(g,'right');assert.equal(g.slides,2);assert.equal(g.slideProgress,0);
  console.log(size+'x'+size+': size limits, compact option, large-piece cap, slide intervals and pending reward passed.');
}
