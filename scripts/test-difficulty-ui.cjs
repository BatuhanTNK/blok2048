const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const output=path.resolve('tmp/difficulty-2026-10-27/ui');fs.mkdirSync(output,{recursive:true});
(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    for(const [width,height] of [[320,568],[390,844],[844,390],[1280,800]]) {
      const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
      const page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>{window.__BLOK_TEST={};});
      await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:8000/index.html');
      const checkWidth=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await checkWidth();
      await page.screenshot({path:path.join(output,`${width}-lobby.png`),fullPage:true});
      for(const [size,label,count] of [[5,'Zor',22],[6,'Orta',33],[7,'Kolay',33],[8,'Rahat',33]]) {
        assert((await page.locator('#size'+size).innerText()).includes(label));
        await page.click('#inspectBlocks'+size);
        assert(await page.locator('#blockCatalog').isVisible());
        assert.equal(await page.locator('#blockCatalogBoard').innerText(),`${size}×${size} TAHTASI`);
        assert.equal(await page.locator('.catalog-variant').count(),count);
        assert(!/NaN|undefined/.test(await page.locator('#blockCatalog').innerText()));
        assert(await page.evaluate(()=>{const d=document.querySelector('#blockCatalog');return d.scrollWidth<=d.clientWidth+1;}));
        if(size===8){
          assert.equal(await page.locator('[data-shape="r23"]').count(),1);
          assert.equal(await page.locator('[data-shape="r32"]').count(),1);
          await page.screenshot({path:path.join(output,`${width}-catalog8.png`)});
        }
        await page.click('#blockCatalogClose');
        await page.click('#size'+size);
        assert.equal(await page.locator('#gameTitle').innerText(),`${size}×${size} · ${label}`);
        assert.equal(await page.locator('.cell').count(),size*size);
        assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.tune.firstSlideTrayTarget),size===5?5:4);
        await checkWidth();
        await page.click('#lobbyBtn');
      }
      await page.click('#size8');
      await page.evaluate(async()=>{
        const t=window.__BLOK_TEST,g=t.g,C=BlokCore.createCore(8);
        g.board.fill(0);g.paws.fill(false);g.over=false;
        g.tray=[{...C.SHAPES.find(p=>p.name==='r23'),value:64,pawCell:5},
          {...C.SHAPES.find(p=>p.name==='h2'),value:2,pawCell:-1},
          {...C.SHAPES.find(p=>p.name==='h3'),value:4,pawCell:-1}];
        t.renderAll();await t.play(0,0,0,g.tray[0]);
      });
      assert.equal(await page.evaluate(()=>window.__BLOK_TEST.g.board.filter(v=>v===64).length),6);
      const saved=await page.evaluate(()=>({board:window.__BLOK_TEST.g.board,score:window.__BLOK_TEST.g.score,moves:window.__BLOK_TEST.g.moves}));
      await page.reload();await page.click('#resumeBtn');
      assert.deepEqual(await page.evaluate(()=>({board:window.__BLOK_TEST.g.board,score:window.__BLOK_TEST.g.score,moves:window.__BLOK_TEST.g.moves})),saved);
      await page.screenshot({path:path.join(output,`${width}-game8.png`)});
      assert.deepEqual(errors,[]);
      await context.close();console.log('PASS: catalogs, labels, layout, pet interval and six-cell save at '+width+'x'+height);
    }
    const page=await browser.newPage();
    await page.goto(pathToFileURL(path.resolve('Blok 2048 - tek dosya.html')).href);
    await page.click('#inspectBlocks8');
    assert.equal(await page.locator('.catalog-variant').count(),33);
    assert(!/NaN|undefined/.test(await page.locator('#blockCatalog').innerText()));
    await page.click('#blockCatalogClose');await page.click('#size8');
    assert.equal(await page.locator('.cell').count(),64);
    console.log('PASS: standalone HTML includes current 8x8 catalog and game');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
