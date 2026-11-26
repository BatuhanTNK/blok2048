const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const core = require('../src/core.js');
function model(profile, now) {
  const storage = new Map();
  if (profile) storage.set('blok2048.progress.v1',JSON.stringify(profile));
  const Clock = now === undefined ? Date : class extends Date { static now() { return now; } };
  const ctx = vm.createContext({ BlokCore: core, localStorage: { getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v) }, document:{getElementById:()=>null}, Date:Clock });
  vm.runInContext(fs.readFileSync('src/pets.js','utf8')+';globalThis.P=BlokPets;',ctx);
  return ctx.P;
}
function res() { return { gained:{total:100},refilled:false,placed:[],merges:[],moves:[],lineMerges:[] }; }
(async()=>{
  for (const size of [5,6,7,8]) {
    const pace=model(null,1000000), run=core.createCore(size).newGame(); pace.attach(run);
    for(let move=1;move<=600;move++) {
      const result=res(); result.refilled=move%3===0; pace.reward(run,result,true);
      if(move===150) {
        assert(Math.abs(pace.energy(pace.data.pets.fox)-75)<1e-8,'Original 150-move budget now retains 75 energy');
        assert(pace.active(run)); assert(!run.petRestNotice);
      }
      if(move<600) assert(pace.active(run),'Companion should last 600 placements from full energy');
    }
    assert.equal(pace.energy(pace.data.pets.fox),0);
    assert(!pace.active(run)); assert(run.petRestNotice);
    assert.equal(pace.restMinutes(pace.data.pets.fox),25);
    assert.equal(pace.energy(pace.data.pets.fox,1150000),10,'2.5 minutes of sleep restores 10 energy');
    assert.equal(pace.energy(pace.data.pets.fox,2500000),100,'25 minutes restores full energy');
    assert.equal(pace.energy(pace.data.pets.fox,900000),0,'Clock moving backwards must not subtract energy');
    const snapshot=JSON.parse(JSON.stringify(pace.data));
    snapshot.wallet=321; snapshot.pets.fox.level=3; snapshot.games.sample={score:456,pet:run.pet};
    const reloaded=model(snapshot,1150000);
    assert.equal(reloaded.energy(reloaded.data.pets.fox),10,'Existing sleeping profiles recover offline');
    reloaded.action('wake','fox');
    assert.equal(reloaded.data.pets.fox.energy,10); assert.equal(reloaded.data.pets.fox.sleepAt,null);
    assert.equal(reloaded.data.wallet,321); assert.equal(reloaded.data.pets.fox.level,3);
    assert.equal(reloaded.data.pets.fox.xp,snapshot.pets.fox.xp); assert.equal(reloaded.data.games.sample.score,456);
    assert.equal(reloaded.energy(reloaded.data.pets.fox,2500000),10,'Awake pets do not regenerate as if sleeping');
  }
  console.log('600-placement endurance, 25-minute rest and existing-profile recovery passed on all boards.');
  const p=model();
  for (const size of [5,6,7,8]) {
    const g=core.createCore(size).newGame(); p.attach(g);
    const before=p.data.wallet;
    for(let i=0;i<3;i++) p.reward(g,res(),true);
    assert.equal(p.data.wallet,before);
  }
  p.data.wallet=1000; p.action('buy','owl'); p.action('select','owl');
  let g=core.newGame(); p.attach(g);
  let r=res(); p.reward(g,r,false); assert.equal(r.gained.total,105);
  const old=p.data.wallet; p.reward(g,res(),false); assert.equal(p.data.wallet,old);
  // New balanced long-term progression curve & offline training timer checks:
  assert.equal(p.needed(1), 1200, 'Lv 1 -> 2 requires 1200 XP (~3 games)');
  assert.equal(p.cost(1), 50, 'Lv 1 -> 2 requires 50 Pati');
  assert.equal(p.upgradeDurationMs(1), 15 * 60000, 'Lv 1 -> 2 training takes 15 minutes');
  assert.equal(p.needed(9), 5000, 'Lv 9 -> 10 requires 5000 XP');
  assert.equal(p.cost(9), 360, 'Lv 9 -> 10 requires 360 Pati');
  assert.equal(p.upgradeDurationMs(9), 12 * 3600000, 'Lv 9 -> 10 training takes 12 hours');
  // Small XP (like old 30 XP) must NOT allow instant upgrade anymore!
  p.data.pets.owl.xp = 100; p.action('upgrade', 'owl', 2000000);
  assert.equal(p.data.pets.owl.level, 1); assert.equal(p.isUpgrading(p.data.pets.owl, 2000000), false);
  // Full XP + Pati starts timed offline training (does NOT jump level instantly!)
  const walletBeforeUpgrade = p.data.wallet;
  p.data.pets.owl.xp = 1200; p.action('upgrade', 'owl', 2000000);
  assert.equal(p.data.pets.owl.level, 1, 'Level stays 1 until training timer completes');
  assert.equal(p.data.pets.owl.xp, 0);
  assert.equal(p.data.wallet, walletBeforeUpgrade - 50);
  assert.equal(p.isUpgrading(p.data.pets.owl, 2000000), true);
  assert.equal(p.upgradeRemainingMs(p.data.pets.owl, 2000000), 15 * 60000);
  assert.equal(p.upgradeRemainingMs(p.data.pets.owl, 1000000), 15 * 60000, 'Clock moving backwards clamps remaining time safely');
  // Cannot double-start upgrade while already training
  p.data.pets.owl.xp = 5000; p.action('upgrade', 'owl', 2300000);
  assert.equal(p.data.wallet, walletBeforeUpgrade - 50);
  // Offline completion once timer reaches upgradeUntil (even after closing & reloading!)
  const doneNow = 2000000 + 15 * 60000;
  assert.deepEqual(Array.from(p.syncUpgrades(doneNow)), ['owl']);
  assert.equal(p.data.pets.owl.level, 2);
  assert.equal(p.isUpgrading(p.data.pets.owl, doneNow), false);
  assert.equal(g.pet.level, 1, 'In-progress game keeps its original level snapshot');
  // Offline reload test: saved training finishes automatically on startup
  const offlineSnap = JSON.parse(JSON.stringify(p.data));
  offlineSnap.pets.owl.upgradeStart = 2000000;
  offlineSnap.pets.owl.upgradeUntil = 2000000 + 30 * 60000;
  const offlineReloaded = model(offlineSnap, 2000000 + 31 * 60000);
  assert.equal(offlineReloaded.data.pets.owl.level, 3, 'Offline training completes automatically on reload');
  assert.equal(offlineReloaded.isUpgrading(offlineReloaded.data.pets.owl, 2000000 + 31 * 60000), false);
  p.action('sleep','owl'); assert(!p.active(g));
  assert.equal(p.recall(g),false);
  r=res();p.reward(g,r,false);assert.equal(r.gained.total,100);
  p.data.pets.owl.energy=50; p.data.pets.owl.sleepAt=Date.now()-150000;
  assert(Math.abs(p.energy(p.data.pets.owl)-60)<.01); p.action('wake','owl'); assert(!p.active(g));
  p.action('select','fox');assert(p.recall(g));assert.equal(g.pet.id,'owl');assert.equal(g.pet.level,1);
  r=res();p.reward(g,r,false);assert.equal(r.gained.total,105);
  assert.equal(p.recall(g),false);
  p.action('select','fox'); g=core.newGame(); p.attach(g); p.data.pets.fox.energy=.1;
  p.reward(g,res(),true); assert(p.active(g));
  r=res();r.refilled=true;p.reward(g,r,true);assert(!p.active(g));assert(g.petRestNotice);assert.notEqual(p.data.pets.fox.sleepAt,null);
  p.data.pets.fox.energy=100;p.action('wake','fox');p.data.pets.fox.level=10;g=core.newGame();p.attach(g);assert.equal(g.tune.slideCap,3);assert.equal(g.tune.slideTrayTarget,7);
  for(const size of [5,6,7,8]) {
    const run=core.createCore(size).newGame();p.attach(run);assert.equal(run.tune.slideTrayTarget,size-1);
    assert.equal(core.createCore(size).slideTarget(run),size===5?4:3);
    run.pet.active=false;p.tune(run);assert.equal(run.tune.slideTrayTarget,size);
  }
  g.slides=0;
  for(let i=0;i<3;i++){p.action('sleep','fox');p.tune(g);assert.equal(g.tune.slideCap,2);p.action('wake','fox');assert(p.recall(g));assert.equal(g.slides,0);assert.equal(g.tune.slideCap,3);}
  p.action('sleep','fox');p.action('wake','fox');p.data.pets.fox.energy=0;assert.equal(p.recall(g),false);
  assert.equal(p.recall(core.newGame()),false);
  console.log('Economy, sleep, level snapshots, exhaustion and abilities passed.');
  const browser=await chromium.launch({headless:true});
  try {
    const restPage=await browser.newPage();
    await restPage.goto(pathToFileURL(require('node:path').resolve(process.env.TEST_HTML || 'index.html')).href);
    await restPage.evaluate(()=>{BlokPets.data.pets.fox.energy=0;BlokPets.data.pets.fox.sleepAt=Date.now();BlokPets.commit();});
    await restPage.reload(); await restPage.click('#petOpen');
    assert((await restPage.locator('.pet-meter.energy small').innerText()).includes('25 dakika'),'Rest countdown uses the new recovery rate');
    assert((await restPage.locator('.pet-rules').textContent()).includes('15 saniyede 1 enerji'));
    await restPage.close();
    for(const [width,height] of [[320,568],[390,844],[844,390],[1280,800]]) {
      const page=await browser.newPage({viewport:{width,height}}); const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>{window.__BLOK_TEST={};});
      await page.goto(pathToFileURL(require('node:path').resolve(process.env.TEST_HTML || 'index.html')).href);
      await page.evaluate(()=>{ localStorage.setItem('blok2048.motion','"off"'); });
      await page.reload();
      await page.click('#petOpen');assert(await page.locator('#petDialog').isVisible());
      await page.click('[data-pet-tab="market"]');assert.equal(await page.locator('.pet-card').count(),3);
      assert(await page.locator('[data-action="buy"]').first().isDisabled());
      await page.evaluate(()=>{BlokPets.data.wallet=1000;document.querySelector('[data-pet-tab="market"]').click();});
      await page.click('[data-action="buy"][data-pet="owl"]');
      await page.click('[data-action="select"][data-pet="owl"]');
      await page.evaluate(()=>{BlokPets.data.pets.owl.xp=BlokPets.needed(1);document.querySelector('[data-pet-tab="owned"]').click();});
      await page.click('[data-action="upgrade"][data-pet="owl"]');
      assert.equal(await page.evaluate(()=>BlokPets.data.pets.owl.level),1,'Upgrade starts training timer rather than instant level jump');
      assert.equal(await page.evaluate(()=>BlokPets.isUpgrading(BlokPets.data.pets.owl)),true);
      assert(await page.locator('[data-pet-card="owl"] .pet-meter.upgrading').isVisible(),'Training countdown meter is visible');
      // Finish training via Test Tools button and verify upgrade completes to Lv. 2
      await page.locator('.pet-test-tools summary').click();
      await page.click('#petTestFinishUpgrade');
      await page.locator('.pet-test-tools summary').click();
      assert.equal(await page.evaluate(()=>BlokPets.data.pets.owl.level),2);
      await page.click('#petClose');await page.click('#size5');
      assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.pet.id),'owl');
      await page.evaluate(async()=>{
        const t=window.__BLOK_TEST, g=t.g, c=BlokCore.createCore(g.size);
        for(let slot=0;slot<3;slot++) {const piece=g.tray[slot]; if(!piece)continue;for(let r=0;r<g.size;r++)for(let col=0;col<g.size;col++)if(c.canPlace(g.board,piece,r,col)){await t.play(slot,r,col);return;}}
      });
      const wallet=await page.evaluate(()=>BlokPets.data.wallet);
      assert(wallet>=710);
      await page.reload();assert.equal(await page.evaluate(()=>BlokPets.data.wallet),wallet);
      await page.click('#resumeBtn');
      page.once('dialog',d=>d.accept());await page.click('#gamePetSleep');
      assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.pet.active),false);
      await page.click('#lobbyBtn');await page.click('#petOpen');
      await page.click('[data-action="wake"][data-pet="owl"]');
      assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.pet.active),false);
      await page.locator('#petDialog').evaluate(el=>el.scrollTop=0); await page.screenshot({path:'preview-pets-'+width+'.png',fullPage:true});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.click('#petClose');
      await page.click('#resumeBtn');
      assert.equal(await page.locator('#gamePetSleep').textContent(),'Geri çağır');
      const beforeRecall=await page.evaluate(()=>({score:window.__BLOK_TEST.g.score,slides:window.__BLOK_TEST.g.slides,wallet:BlokPets.data.wallet}));
      await page.click('#gamePetSleep');
      assert(await page.evaluate(()=>BlokPets.active(window.__BLOK_TEST.g)));
      assert.deepEqual(await page.evaluate(()=>({score:window.__BLOK_TEST.g.score,slides:window.__BLOK_TEST.g.slides,wallet:BlokPets.data.wallet})),beforeRecall);
      await page.reload();assert(await page.evaluate(()=>BlokPets.active(window.__BLOK_TEST.g)));
      for(const size of [6,7,8]) { await page.click('#size'+size);await page.waitForFunction(()=>document.querySelector('#tray').getBoundingClientRect().bottom<=innerHeight+2, null, {timeout:3000}).catch(async e=>{console.log(width,height,size,await page.evaluate(()=>({bottom:document.querySelector('#tray').getBoundingClientRect().bottom,board:document.querySelector('#board').getBoundingClientRect().height, h:innerHeight})));throw e;});await page.click('#lobbyBtn'); }
      assert.deepEqual(errors,[]);await page.close();
    }
    const page=await browser.newPage();
    await page.addInitScript(()=>{window.__BLOK_TEST={};});
    await page.goto(pathToFileURL(require('node:path').resolve(process.env.TEST_HTML || 'index.html')).href);
    await page.evaluate(()=>{
      localStorage.clear();const old=BlokCore.createCore(5).newGame();
      old.version=4;old.score=123;old.slides=2;
      localStorage.setItem('blok2048.game.v1',JSON.stringify(old));
      localStorage.setItem('blok2048.best.5','456');
      localStorage.setItem('blok2048.motion','"off"');
    });
    await page.reload();
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.score),123);
    assert.equal(await page.evaluate(()=>!!window.__BLOK_TEST.g.petRun),false);
    assert.equal(await page.locator('#collectedPati').textContent(),'0');
    assert((await page.locator('#record5').textContent()).includes('456'));
    await page.click('#size8');
    await page.evaluate(async()=>{
      const t=window.__BLOK_TEST,g=t.g,c=BlokCore.createCore(8);
      BlokPets.data.pets.fox.energy=.1;
      g.board.fill(0);g.tray[1]=null;g.tray[2]=null;t.renderAll();
      for(let r=0;r<8;r++)for(let col=0;col<8;col++)if(c.canPlace(g.board,g.tray[0],r,col)){await t.play(0,r,col);return;}
    });
    assert(await page.locator('#petRestDialog').isVisible());
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.pet.active),false);
    await page.click('#petRestContinue');await page.reload();
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.pet.active),false);
    await page.click('#resumeBtn');
    const pawWallet = await page.evaluate(async()=>{
      const t=window.__BLOK_TEST,g=t.g,c=BlokCore.createCore(g.size);
      const one=c.SHAPES.find(s=>s.cells.length===1);
      g.board.fill(0);g.paws=g.board.map(()=>false);g.over=false;g.winPending=false;
      g.tray=[{...one,value:2,pawCell:0},{...one,value:2,pawCell:0},{...one,value:8,pawCell:-1}];
      t.renderAll();const before=BlokPets.data.wallet;
      await t.play(0,2,2,g.tray[0]);return before;
    });
    assert.equal(await page.evaluate(()=>BlokPets.data.wallet),pawWallet);
    assert.equal(await page.locator('#layer .paw-tile').count(),1);
    await page.reload();await page.click('#resumeBtn');
    assert.equal(await page.locator('#layer .paw-tile').count(),1);
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.tray[1].pawCell),0);
    await page.evaluate(async()=>{const t=window.__BLOK_TEST;await t.play(1,2,3,t.g.tray[1]);});
    assert.equal(await page.evaluate(()=>BlokPets.data.wallet),pawWallet+2);
    assert.equal(await page.locator('#collectedPati').textContent(),'2');
    assert.equal(await page.locator('#layer .paw-tile').count(),0);
    assert((await page.locator('#hint').textContent()).includes('+2 Pati'));
    await page.reload();assert.equal(await page.evaluate(()=>BlokPets.data.wallet),pawWallet+2);
    assert.equal(await page.locator('#collectedPati').textContent(),'2');
    await page.click('#resumeBtn');
    await page.evaluate(async()=>{
      const t=window.__BLOK_TEST,g=t.g,c=BlokCore.createCore(g.size),one=c.SHAPES.find(s=>s.cells.length===1);
      g.board.fill(0);g.paws.fill(false);g.board[0]=1024;g.won=false;g.over=false;
      g.tray=[{...one,value:1024,pawCell:-1},{...one,value:2,pawCell:-1},{...one,value:8,pawCell:-1}];
      t.renderAll();await t.play(0,0,1,g.tray[0]);
    });
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.winPending),false);
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.maxTile),2048);
    assert.equal(await page.locator('#win').count(),0);
    const moves=await page.evaluate(()=>window.__BLOK_TEST.g.moves);
    await page.evaluate(async()=>{const t=window.__BLOK_TEST;await t.play(1,3,3,t.g.tray[1]);});
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.moves),moves+1);
    for(const [version,progress,expected] of [[5,7,7],[4,5,8],[4,3,3]]) {
      await page.evaluate(({version,progress})=>{
        for(const s of Object.values(BlokPets.data.games)) if(s.size===8){s.version=version;s.slideProgress=progress;s.slides=2;s.slidesEarned=3;if(s.pet)s.pet.active=false;}
        BlokPets.commit();
      },{version,progress});
      await page.reload();
      assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.size),8);
      assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.slideProgress),expected);
      assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.slides),2);
      assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.tune.slideTrayTarget),8);
    }
    await page.evaluate(()=>{
      for(const s of Object.values(BlokPets.data.games))if(s.size===8){s.version=6;s.firstSlideDone=false;s.slidesEarned=0;s.slides=0;s.slideProgress=3;delete s.pet;}
      BlokPets.commit();
    });
    await page.reload();await page.click('#resumeBtn');
    assert.equal(await page.locator('#more').textContent(),'%75');
    await page.evaluate(async()=>{
      const t=window.__BLOK_TEST,g=t.g,c=BlokCore.createCore(8),dot=c.SHAPES.find(s=>s.cells.length===1);
      g.board.fill(0);g.over=false;g.tray=[{...dot,value:2,pawCell:-1},null,null];t.renderAll();
      await t.play(0,0,0,g.tray[0]);
    });
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.slides),1);
    assert.equal(await page.evaluate(()=>BlokCore.slideTarget(window.__BLOK_TEST.g)),8);
    assert((await page.locator('#hint').textContent()).includes('4 tepsi tamamlandı'));
    await page.reload();assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.firstSlideDone),true);
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.slides),1);
    const beforeShrink=await page.evaluate(()=>{
      for(const s of Object.values(BlokPets.data.games))if(s.size===8){
        s.tray=[{name:'sq3',value:8,pawCell:8},{name:'r23',value:2,pawCell:-1},{name:'r32',value:4,pawCell:5}];
      }
      BlokPets.commit();
      return {score:window.__BLOK_TEST.g.score,wallet:BlokPets.data.wallet,board:window.__BLOK_TEST.g.board};
    });
    await page.reload();
    assert.deepEqual(await page.evaluate(()=>window.__BLOK_TEST.g.tray.map(p=>p.cells.length)),[2,6,2]);
    assert.deepEqual(await page.evaluate(()=>window.__BLOK_TEST.g.tray.map(p=>p.pawCell)),[0,-1,0]);
    assert.deepEqual(await page.evaluate(()=>({score:window.__BLOK_TEST.g.score,wallet:BlokPets.data.wallet,board:window.__BLOK_TEST.g.board})),beforeShrink);
    const endedWallet=await page.evaluate(()=>{
      for(const s of Object.values(BlokPets.data.games))if(s.size===8){
        s.board=s.board.map((_,i)=>(Math.floor(i/8)+i%8)%2?0:2);
        s.tray=[{name:'h3',value:16,pawCell:2},null,null];s.slides=0;s.over=true;s.rescueUsed=false;s.score=1234;
      }
      BlokPets.commit();return BlokPets.data.wallet;
    });
    await page.reload();await page.click('#resumeBtn');
    assert.equal(await page.locator('#rescueBtn').count(),0);
    assert.equal(await page.locator('#over').isVisible(),true);
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.over),true);
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.tray[0].cells.length),3);
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.tray[0].pawCell),2);
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.score),1234);
    assert.equal(await page.evaluate(()=>BlokPets.data.wallet),endedWallet);
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.rescueUsed),undefined,'Old saved rescue flags must be ignored');
    await page.reload();await page.click('#resumeBtn');
    assert.equal(await page.locator('#over').isVisible(),true);
    assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.tray[0].cells.length),3);
    await page.close();
    console.log('Legacy saves, classic records and exhaustion/reload passed.');
    console.log('Browser: purchase, select, reward, reload, sleep, wake and four viewport layouts passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
