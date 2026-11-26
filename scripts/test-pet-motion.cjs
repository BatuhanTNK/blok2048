// Test sprite-sheet canvas pet motion, interactive reactions, sleep/wake and lifecycle cleanup.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const out = path.resolve('tmp/pet-sharp-qa');
fs.mkdirSync(out, { recursive: true });
const card = id => `[data-pet-card="${id}"]`;
const waitPlaying = (page, id) => page.waitForFunction(selector => {
  const scene = document.querySelector(selector + ' .pet-avatar-scene');
  const canvas = scene && scene.querySelector('canvas.pet-art-motion');
  return Boolean(scene && canvas && scene.dataset.petLayer === 'motion' && canvas.dataset.drawn === '1' && scene.dataset.petFrame);
}, card(id));
(async () => {
  const browser = await chromium.launch();
  try {
    for (const html of ['index.html', 'Blok 2048 - tek dosya.html']) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
      const page = await context.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => { window.__BLOK_TEST = {}; });
      await page.goto(html === 'index.html' && process.env.PREVIEW_URL ? process.env.PREVIEW_URL : pathToFileURL(path.resolve(html)).href);
      await page.evaluate(() => { BlokPets.data.wallet = 1000; for (const id of ['owl', 'squirrel']) BlokPets.action('buy', id); BlokPets.commit(); });
      await page.reload(); await page.click('#petOpen');
      assert.equal(await page.locator('video').count(), 0, 'Pet scenes must use canvas sprite sheets, not <video>');
      assert.equal(await page.locator('[data-action="pet-interact"], [data-pet-react], .pet-special-trait').count(), 0, 'Sev / Oyna button and click reactions must be removed');
      for (const id of ['fox', 'owl', 'squirrel']) await waitPlaying(page, id);
      const snapshot = await page.evaluate(() => JSON.stringify(BlokPets.data));
      const timeline = await page.evaluate(() => window.__BLOK_TEST.petTimeline('fox'));
      for (const phase of ['curious', 'run', 'jump', 'stretch', 'idle']) {
        const entry = timeline.find(([name]) => name === phase);
        assert(entry, `Missing phase ${phase}`);
        await page.evaluate(ms => window.__BLOK_TEST.petSeek('fox', ms), entry[1] + Math.min(200, Math.floor(entry[2] / 2)));
        await page.waitForFunction(expected => document.querySelector('[data-pet-card="fox"] .pet-avatar-scene').dataset.petActivity === expected, phase);
        assert.equal(await page.locator(card('fox') + ' .pet-avatar-scene').evaluate(s => Array.from(s.querySelectorAll('.pet-art')).filter(e => getComputedStyle(e).opacity === '1').length), 1, 'Never dissolve two characters together');
      }
      assert.equal(await page.evaluate(() => JSON.stringify(BlokPets.data)), snapshot, 'Visual animation must not change progression');
      const seenFrames = { fox: new Set(), owl: new Set(), squirrel: new Set() };
      for (let sample = 0; sample < 10; sample++) {
        const frames = await page.evaluate(() => ['fox', 'owl', 'squirrel'].map(id => document.querySelector(`[data-pet-card="${id}"] .pet-avatar-scene`).dataset.petFrame));
        frames.forEach((f, i) => seenFrames[['fox', 'owl', 'squirrel'][i]].add(f));
        await page.waitForTimeout(120);
      }
      const frameCounts = Object.fromEntries(Object.entries(seenFrames).map(([k, v]) => [k, v.size]));
      assert(Object.values(frameCounts).every(n => n >= 3), 'Sprite frames must advance over time');
      await page.screenshot({ path: path.join(out, html === 'index.html' ? 'garden.png' : 'standalone.png') });
      for (const id of ['fox', 'owl', 'squirrel']) {
        await page.click(`[data-action="sleep"][data-pet="${id}"]`);
        assert.equal(await page.locator(card(id) + ' .pet-avatar-scene').getAttribute('data-pet-activity'), 'sleep');
        assert.equal(await page.locator(card(id) + ' .pet-avatar-scene').getAttribute('data-pet-layer'), 'sleep');
        assert.equal(await page.locator(card(id) + ' .pet-avatar-scene').evaluate(s => Array.from(s.querySelectorAll('.pet-art')).filter(e => getComputedStyle(e).opacity === '1').length), 1);
        assert(await page.locator(card(id) + ' .pet-art-sleep').evaluate(im => im.complete && im.naturalWidth > 0));
        assert(await page.locator(card(id) + ' canvas.pet-art-motion').evaluate(c => !c.dataset.drawn));
        await page.click(`[data-action="wake"][data-pet="${id}"]`); await waitPlaying(page, id);
        assert.notEqual(await page.locator(card(id) + ' .pet-avatar-scene').getAttribute('data-pet-activity'), 'sleep');
      }
      // A covered lobby must not run a background canvas ticker behind the garden.
      assert(await page.locator('#lobby canvas.pet-art-motion').evaluateAll(es => es.every(c => !c.dataset.drawn)));
      await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
      assert(await page.locator('#petCards canvas.pet-art-motion').evaluateAll(es => es.every(c => !c.dataset.drawn)));
      await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
      for (const id of ['fox', 'owl', 'squirrel']) await waitPlaying(page, id);
      for (const width of [390, 320]) {
        await page.setViewportSize({ width, height: 844 });
        for (const id of ['fox', 'owl', 'squirrel']) {
          await page.locator(card(id) + ' .pet-portrait').scrollIntoViewIfNeeded(); await waitPlaying(page, id);
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        }
        await page.screenshot({ path: path.join(out, `mobile-${width}-${html === 'index.html' ? 'source' : 'standalone'}.png`) });
      }
      await page.evaluate(() => document.querySelector('input[name="motion"][value="off"]').dispatchEvent(new Event('change')));
      assert(await page.locator('canvas.pet-art-motion').evaluateAll(es => es.every(c => !c.dataset.drawn)));
      assert.deepEqual(errors, []);
      console.log('PASS', html, 'canvas sprite playback, six phases, one visible layer, seek interaction, sleep/wake, offscreen/background, reduced motion, mobile', frameCounts);
      await context.close();
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
