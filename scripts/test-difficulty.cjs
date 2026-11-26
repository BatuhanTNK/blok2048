const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('../src/core.js');
const gameSource = fs.readFileSync(require.resolve('../src/game.js'), 'utf8');
const start = gameSource.indexOf('  function restoreGame(data) {');
const end = gameSource.indexOf('\n  const IDLE =', start);
function pets() {
  return vm.runInNewContext(fs.readFileSync(require.resolve('../src/pets.js'),'utf8')+';BlokPets', {
    BlokCore:core,localStorage:{getItem:()=>null,setItem:()=>{}},document:{getElementById:()=>null},Date,
  });
}
for (const size of [5,6,7,8]) {
  const C=core.createCore(size), P=pets();
  const restore=vm.runInNewContext(gameSource.slice(start,end)+';restoreGame',{BlokCore:core,P});
  const g=C.newGame({rng:C.mulberry32(42)});
  const data={...g,version:6,score:4321,moves:11,firstSlideDone:true,slides:1,slidesEarned:2,slideProgress:2,collectedPati:7};
  // Existing full and partly used trays retain all valid pieces, numbers and marks.
  for (const names of [['dot','h2','h3'],['h2',null,'l-a'],...(size>=7?[['r23','h2','h3'],['r32','dot',null],['t5-c','h3','h2']]:[])]) {
    const save=JSON.parse(JSON.stringify({...data,tray:names.map((name,i)=>name?{name,value:2**(i+2),pawCell:0}:null)}));
    const actual=restore(save);
    assert(actual);
    for(const field of ['score','moves','slides','slidesEarned','slideProgress','collectedPati'])assert.equal(actual[field],save[field]);
    assert.equal(JSON.stringify(actual.board),JSON.stringify(save.board));
    assert.equal(JSON.stringify(actual.tray.map(p=>p&&({name:p.name,value:p.value,pawCell:p.pawCell}))),JSON.stringify(save.tray));
    assert(restore(JSON.parse(JSON.stringify({...actual,version:6}))));
  }
  // New shorter first interval credits an existing save once, with the excess retained.
  for(const progress of [C.DEFAULT_TUNING.firstSlideTrayTarget-1,size-1]) {
    const save=JSON.parse(JSON.stringify({...data,firstSlideDone:false,slides:0,slidesEarned:0,slideProgress:progress}));
    const actual=restore(save), target=C.DEFAULT_TUNING.firstSlideTrayTarget;
    assert.equal(actual.slides,progress>=target?1:0);
    assert.equal(actual.slideProgress,progress>=target?progress-target:progress);
    const again=restore(JSON.parse(JSON.stringify({...actual,version:6})));
    assert.equal(again.slides,actual.slides,'Reload must not award the first slide twice');
    assert.equal(again.slideProgress,actual.slideProgress);
  }
  // Pet bonus is relative to the same board profile, including sleep and recall.
  P.data.pets.fox.level=10;
  const petGame=C.newGame();P.attach(petGame);
  assert.equal(C.slideTarget(petGame),size===5?4:3);
  P.action('sleep','fox');P.tune(petGame);
  assert.equal(C.slideTarget(petGame),size===5?5:4);
  P.action('wake','fox');assert(P.recall(petGame));
  assert.equal(C.slideTarget(petGame),size===5?4:3);
}
const eight=core.createCore(8), rng=eight.mulberry32(2048), counts={}, samples=30000;
let noSingle=0,largeTrays=0;
for(let i=0;i<samples;i++) {
  const tray=eight.genTray(eight.emptyBoard(),rng,4);
  assert(tray.some(p=>p.cells.length<=2));
  assert(tray.filter(p=>p.cells.length>=5).length<=1);
  if(!tray.some(p=>p.cells.length===1))noSingle++;
  if(tray.some(p=>p.cells.length>=5))largeTrays++;
  for(const p of tray)counts[p.cells.length]=(counts[p.cells.length]||0)+1;
}
for(const [cells,min,max] of [[1,8,10],[2,28,32],[3,22,25],[4,21,24],[5,10,12],[6,4,6]]) {
  const share=counts[cells]/(samples*3)*100;
  assert(share>=min&&share<=max,`8x8 ${cells} cells: ${share}%`);
}
assert(noSingle/samples>0.6,'A forced single must not trivialize every 8x8 tray');
assert(largeTrays/samples<0.55,'Large pieces must remain an occasional challenge');
const shapes=eight.SHAPES.filter(s=>s.cells.length<=eight.MAX_PIECE_CELLS);
assert.equal(shapes.length,33);
for(const shape of shapes) {
  const p={...shape,value:2};
  assert(eight.canPlace(eight.emptyBoard(),p,8-p.h,8-p.w));
  assert(!eight.canPlace(eight.emptyBoard(),p,9-p.h,8-p.w));
  const res=eight.resolve(eight.emptyBoard(),p,0,0,'soft');
  assert.equal(res.board.filter(Boolean).length,p.cells.length);
  assert.equal(res.board.reduce((s,v)=>s+v,0),p.cells.length*2);
}
for(const size of [5,8]) {
  const C=core.createCore(size);let calls=0;
  const tray=C.genTray(Array(C.N).fill(4096),()=>{calls++;return .999999;},4096);
  assert(tray.some(p=>p.cells.length>2),'Full boards keep a normal draw instead of compact-only rescue');
  assert(calls<1600,'Retries must be bounded');
}
console.log('PASS: four-board save round-trips, earlier reward migration, pet bonus, 8x8 distribution/geometry and bounded support.');
