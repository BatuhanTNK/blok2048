// Estimate empty-board appearances using the real tray generator, including
// its compact-piece guarantee and placement checks. Never touches player saves.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function build() {
  const root=path.resolve(__dirname,'..'),target=path.join(root,'src/shape-chances.js');
  const coreHash=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'src/core.js'))).digest('hex');
  const trays=100000;
  if(fs.existsSync(target)) {
    const existing=fs.readFileSync(target,'utf8');
    if(existing.includes('"schemaVersion":4,')&&existing.includes('"coreHash":"'+coreHash+'"')&&existing.includes('"trays":'+trays+','))return;
  }
  delete require.cache[require.resolve('../src/core.js')];
  const bySize={};
  for(const size of [5,6,7,8]) {
    const core=require('../src/core.js').createCore(size),rng=core.mulberry32(2048),board=core.emptyBoard();
    const counts=Object.fromEntries(core.SHAPES.filter(s=>s.cells.length<=core.MAX_PIECE_CELLS).map(s=>[s.name,0]));
    for(let i=0;i<trays;i++)for(const piece of core.genTray(board,rng,4))counts[piece.name]++;
    if(Object.values(counts).reduce((sum,n)=>sum+n,0)!==trays*3)throw Error('Invalid shape sample');
    bySize[size]={boardSize:size,trays,counts};
  }
  fs.writeFileSync(target,'// Empty 5x5/6x6/7x7/8x8 boards, real generator, approximate per-piece appearance; not a per-tray chance.\nconst BlokShapeChances = '+JSON.stringify({schemaVersion:4,trays,coreHash,bySize})+';\n');
  console.log('5x5, 6x6, 7x7 and 8x8 reference chances calculated from '+trays+' trays each.');
}
module.exports=build;
if(require.main===module)build();
