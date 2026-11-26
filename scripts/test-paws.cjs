const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const C=require('../src/core.js').createCore(5);
const ctx=vm.createContext({BlokCore:require('../src/core.js'),localStorage:{getItem:()=>null,setItem:()=>{}},document:{getElementById:()=>null},Date});
vm.runInContext(fs.readFileSync('src/pets.js','utf8')+';globalThis.P=BlokPets',ctx);const P=ctx.P;
function game(){const g=C.newGame();P.attach(g);g.board.fill(0);g.paws.fill(false);g.tray.forEach(p=>p.pawCell=-1);return g;}
function slide(g,dir){g.slides=2;const r=C.applySlide(g,dir);if(r)P.reward(g,r,false);return r;}
let g=game();g.board[4]=2;g.paws[4]=true;let r=slide(g,'left');assert.equal(r.patiGained,0);assert.equal(g.paws[0],true);
g.board[1]=2;g.paws[1]=true;r=slide(g,'left');assert.equal(r.patiGained,2);assert.equal(g.paws.some(Boolean),false);
g.board[1]=4;r=slide(g,'left');assert.equal(r.patiGained,0);
g=game();g.board[0]=2;g.board[1]=2;g.board[2]=4;g.board[3]=8;g.board[4]=16;g.paws[2]=true;
r=slide(g,'left');assert.equal(r.patiGained,0);assert.equal(g.paws[1],true);
// Placement can trigger successive line/neighbor merges; each mark pays once.
g=game();g.board[0]=2;g.board[1]=4;g.paws[0]=true;
let piece={cells:[[0,0]],value:2};r=C.resolve(g.board,piece,1,0,g.mode);g.board=r.board;P.reward(g,r,true,0);assert.equal(r.patiGained,2);assert(!g.paws.some(Boolean));
g=game();r=C.resolve(g.board,piece,2,2,g.mode);g.board=r.board;P.reward(g,r,true,0);assert.equal(r.patiGained,0);assert(g.paws[12]);
const saved=JSON.parse(JSON.stringify(g));assert(saved.paws[12]);
// Full line with no equal numbers leaves its marked tile unclaimed.
g=game();g.board.splice(0,5,2,4,8,16,0);g.paws[0]=true;piece={cells:[[0,0]],value:32};r=C.resolve(g.board,piece,0,4,g.mode);g.board=r.board;P.reward(g,r,true,-1);assert.equal(r.patiGained,0);assert(g.paws[0]);
P.data.wallet=1000;P.action('buy','squirrel');P.action('select','squirrel');P.data.pets.squirrel.level=10;g=game();assert(Math.abs(P.pawChance(g)-.092)<1e-10);
P.action('sleep','squirrel');assert.equal(P.pawChance(g),.08);P.action('wake','squirrel');P.recall(g);assert(Math.abs(P.pawChance(g)-.092)<1e-10);
g.tray.forEach(p=>delete p.pawCell);g.rng=()=>0;P.stampTray(g);assert(g.tray.every(p=>p.pawCell===0));g.rng=()=>.99;P.stampTray(g);assert(g.tray.every(p=>p.pawCell===0));
g.tray.forEach(p=>delete p.pawCell);P.stampTray(g);assert(g.tray.every(p=>p.pawCell===-1));
for(const size of [5,6,7,8]){g.size=size;g.pet.active=false;assert.equal(P.pawChance(g),.08);g.pet.active=true;assert(Math.abs(P.pawChance(g)-.092)<1e-10);}
console.log('PASS: marker movement, single/double rewards, chains, non-merging lines, saved markers, chance, squirrel sleep/recall, no rerolls.');
