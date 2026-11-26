// Separate deterministic playthroughs; never touches player saves or changes game rules.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');
const root=path.resolve(__dirname,'..');
const soundContext={localStorage:{getItem:()=>null,removeItem:()=>{}},document:{addEventListener(){}},window:{addEventListener(){}}};
vm.createContext(soundContext);vm.runInContext(fs.readFileSync(path.join(root,'src/sound.js'),'utf8')+';globalThis.selectTier=BlokSound.tierFor;',soundContext);
const labels={combo:'Great',flawless_victory:'Wow',winner:'Woo'};
const reports=[];
let current;
function observe(res,sliding){
  const lines=res.lines.length, merges=Array.isArray(res.merges)?res.merges.length:res.merges+res.lineMerges.length;
  current.moves++;current.slides+=Number(sliding);current.clears+=Number(lines>0);current.mergesWithoutLines+=Number(!lines&&merges>0);
  current.strictStreak=lines?Math.min(3,current.strictStreak+1):0;
  if(lines){current.graceStreak=Math.min(3,current.graceStreak+1);current.gap=0;}
  else if(++current.gap>2)current.graceStreak=0;
  if(!lines)current.gapBeforeCycle++;
  const special=res.over||res.reachedGoal;
  if(!special&&lines){
    const strict=labels[soundContext.selectTier(current.strictStreak)];current.strict[strict]++;
    current.grace[labels[soundContext.selectTier(current.graceStreak)]]++;
    if(current.gapBeforeCycle>2)current.cycleStreak=0;
    current.cycleStreak=current.cycleStreak%3+1;current.gapBeforeCycle=0;
    current.cycle[labels[soundContext.selectTier(current.cycleStreak)]]++;
  }
  if(current.trace.length<60)current.trace.push({move:current.moves,type:sliding?'slide':'place',lines,merges,announcement:special?(res.over?'Game over':'Woo (2048)'):lines?labels[soundContext.selectTier(current.strictStreak)]:null});
}
for(const size of [5,6,7,8]){
  let source=fs.readFileSync(path.join(root,'scripts/test-playability.cjs'),'utf8');
  source=source.replace('const LIMIT = 600;','const LIMIT = 160;');
  source=source.replace('let limited = false;',`let limited = false; startRun(seed,careful);`);
  source=source.replace('const score = g.score;','const score = g.score; const priorSlides = slides;');
  source=source.replace('assert(g.score >= score);','observe(res,slides>priorSlides); assert(g.score >= score);');
  source=source.replace("fs.writeFileSync(output,JSON.stringify(report,null,2)+'\\n');",'');
  source=source.replace("console.log('PASS: game invariants; report saved to '+output);",'');
  const context={require:createRequire(path.join(root,'scripts/test-playability.cjs')),process:{env:{BOARD_SIZE:String(size),PLAY_SEEDS:'17,42,104'}},console:{log(){}},observe,startRun(seed,careful){current={size,seed,policy:careful?'merge_and_space':'random_legal',moves:0,slides:0,clears:0,mergesWithoutLines:0,strictStreak:0,graceStreak:0,gap:0,cycleStreak:0,gapBeforeCycle:0,cycle:{Great:0,Wow:0,Woo:0},strict:{Great:0,Wow:0,Woo:0},grace:{Great:0,Wow:0,Woo:0},trace:[]};reports.push(current);}};
  vm.runInNewContext(source,context,{filename:path.join(root,'scripts/test-playability.cjs')});
  const group=reports.filter(x=>x.size===size);
  const total=key=>group.reduce((sum,r)=>sum+r[key],0);
  const counts=kind=>Object.fromEntries(['Great','Wow','Woo'].map(k=>[k,group.reduce((sum,r)=>sum+r[kind][k],0)]));
  console.log(JSON.stringify({size,games:group.length,moves:total('moves'),slides:total('slides'),clears:total('clears'),mergesWithoutLines:total('mergesWithoutLines'),strict:counts('strict'),twoMoveGrace:counts('grace'),twoMoveGraceWithResetAfterWoo:counts('cycle')}));
}
fs.writeFileSync(path.join(root,'announcer-playtest.json'),JSON.stringify({note:'Automated game-engine playthroughs, not manual UI play or listening. Six seeds/policies per size, at most 160 placements. Grace is comparison only, not an applied game change.',reports},null,2)+'\n');
