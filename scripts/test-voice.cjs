const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      window.__BLOK_TEST = {};
      let seed = 2048;
      Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      localStorage.setItem('blok2048.motion', JSON.stringify('off'));
      localStorage.setItem('blok2048.voicePack', 'arcade');
    });
    await page.goto(pathToFileURL(path.resolve(process.env.TEST_HTML || 'index.html')).href);
    assert.equal(await page.locator('#voicePack').count(), 0, 'No old profile picker');
    assert.equal(await page.evaluate(() => localStorage.getItem('blok2048.voicePack')), null);
    assert.equal(await page.evaluate(() => typeof BlokVoicePacks), 'undefined');
    assert.equal(await page.evaluate(() => BlokVoicePack.label), 'Ahşap & Kristal');
    assert.equal(await page.evaluate(() => BlokVoicePack.performer), 'Blok 2048 Stüdyo');
    for (const name of Object.keys(await page.evaluate(() => BlokVoicePack.clips))) {
      assert.equal(
        await page.evaluate(name => BlokVoicePack.clips[name], name),
        fs.readFileSync(path.resolve('assets/voice/melody-' + name + '.ogg')).toString('base64'),
        'Only original Blok 2048 celebration melodies may be bundled'
      );
    }
    const clips = await page.evaluate(async () => {
      const ctx = new OfflineAudioContext(2, 44100 * 2, 44100), info = [];
      for (const [name, encoded] of Object.entries(BlokVoicePack.clips)) {
        const buffer = await ctx.decodeAudioData(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)).buffer);
        let peak = 0;
        for (const sample of buffer.getChannelData(0)) peak = Math.max(peak, Math.abs(sample));
        info.push({ name, duration: buffer.duration, channels: buffer.numberOfChannels, peak });
      }
      return info;
    });
    assert.equal(clips.length, 8);
    assert(clips.every(c => c.peak > .01 && c.duration > .1 && c.duration < 4 && c.channels === 2), 'All 8 stereo celebration clips must decode cleanly');
    assert.deepEqual(
      await page.evaluate(() => [BlokVoicePack.labels.combo, BlokVoicePack.labels.flawless_victory, BlokVoicePack.labels.winner]),
      ['1. seri · Neşeli tını', '2. seri · Kristal şelale', '3. seri · Büyük fanfar']
    );
    assert.equal(await page.evaluate(() => BlokSound.status().state), 'idle');
    const tiers = await page.evaluate(() => [0, 1, 2, 3, 4, 10].map(n => BlokSound.tierFor(n)));
    assert.deepEqual(tiers, [null, 'combo', 'flawless_victory', 'winner', 'winner', 'winner']);
    await page.click('#settings summary'); await page.click('#voicePreview');
    await page.waitForFunction(() => BlokSound.status().speaking && BlokSound.status().lastCelebration === 'combo');
    assert.equal(await page.locator('#voiceSample option').count(), 8);
    assert.equal(await page.locator('.sound-settings').innerText().then(t => /Meghan|Kenney|Great!|Woo!/i.test(t)), false, 'Old voice/license copy must be removed');
    assert.equal(await page.evaluate(() => BlokSound.celebrate('combo')), false, 'Repeated celebrations must be throttled');
    await page.uncheck('#voiceEnabled'); assert.equal(await page.evaluate(() => BlokSound.status().speaking), false);
    assert.equal(await page.evaluate(() => BlokSound.enabled), true, 'Disabling melodies must preserve effects');
    assert.equal(await page.evaluate(() => BlokSound.celebrate('combo')), false);
    await page.reload(); assert.equal(await page.evaluate(() => BlokSound.voiceEnabled), false);
    await page.click('#settings summary'); await page.check('#voiceEnabled');
    await page.click('#voicePreview'); await page.waitForFunction(() => BlokSound.status().speaking);
    await page.uncheck('#soundEnabled'); assert.equal(await page.evaluate(() => BlokSound.status().speaking), false);
    await page.check('#soundEnabled');
    const canceled = await page.evaluate(async () => {
      const pending = BlokSound.celebrate('combo', { preview: true }); BlokSound.setVoiceEnabled(false); return await pending;
    });
    assert.equal(canceled, false, 'Muting during decode must prevent late playback');
    await page.uncheck('#voiceEnabled');
    await page.check('#voiceEnabled');
    for (const name of ['ready', 'begin', 'combo', 'winner', 'flawless_victory', 'game_over', 'level_up', 'new_highscore']) {
      await page.selectOption('#voiceSample', name); await page.click('#voicePreview');
      await page.waitForFunction(name => BlokSound.status().lastCelebration === name && BlokSound.status().speaking, name);
    }
    await page.click('#size8');
    await page.waitForFunction(() => BlokSound.status().lastCelebration === 'start' && BlokSound.status().speaking);
    await page.evaluate(() => {
      const original = BlokSound.celebrate; window.voiceEvents = [];
      BlokSound.celebrate = (kind, options) => { voiceEvents.push(kind); return original(kind, options); };
      window.testClear = async rows => {
        const t = window.__BLOK_TEST, g = t.g, c = BlokCore.createCore(8);
        g.board.fill(0); for (let r = 0; r < rows; r++) for (let col = 1; col < 8; col++) g.board[r * 8 + col] = 2;
        g.over = false; g.won = false; g.tray = [{ ...c.SHAPES.find(p => p.name === (rows === 1 ? 'dot' : 'v' + rows)), value: 2, pawCell: -1 }, null, { ...c.SHAPES.find(p => p.name === 'dot'), value: 2, pawCell: -1 }];
        t.renderAll(); await t.play(0, 0, 0, g.tray[0]);
      };
    });
    for (const [rows, streak, expected] of [[2, 1, 'combo'], [1, 2, 'flawless_victory'], [1, 3, 'winner'], [1, 1, 'combo']]) {
      await page.evaluate(rows => testClear(rows), rows);
      assert.equal(await page.evaluate(() => window.__BLOK_TEST.g.clearStreak), streak);
      assert.equal(await page.evaluate(() => voiceEvents.at(-1)), expected);
      await page.waitForFunction(kind => BlokSound.status().lastCelebration === kind && BlokSound.status().speaking, expected);
    }
    assert.deepEqual(await page.evaluate(() => voiceEvents), ['combo', 'flawless_victory', 'winner', 'combo'], 'Clears must cycle streak melodies cleanly');
    await page.evaluate(() => {
      window.testNoClear = async () => {
        const t = window.__BLOK_TEST, g = t.g, c = BlokCore.createCore(8);
        g.board.fill(0); [2, 4, 8, 16].forEach((v, i) => { g.board[i + 1] = v; });
        g.over = false; g.won = false; g.tray = [{ ...c.SHAPES.find(p => p.name === 'dot'), value: 2, pawCell: -1 }, null, { ...c.SHAPES.find(p => p.name === 'dot'), value: 2, pawCell: -1 }];
        t.renderAll(); await t.play(0, 0, 0, g.tray[0]);
      };
    });
    for (const misses of [1, 2]) {
      await page.evaluate(() => testNoClear());
      assert.deepEqual(await page.evaluate(() => [window.__BLOK_TEST.g.clearStreak, window.__BLOK_TEST.g.clearMisses]), [1, misses], 'Two preparation moves must preserve the streak');
      assert.equal(await page.evaluate(() => voiceEvents.length), 4, 'Preparation moves must not repeat praise');
    }
    await page.evaluate(() => testClear(1));
    assert.equal(await page.evaluate(() => voiceEvents.at(-1)), 'flawless_victory', 'Two preparation moves must still allow step 2');
    assert.equal(await page.evaluate(() => window.__BLOK_TEST.g.clearMisses), 0, 'Clearing a line resets the miss counter');
    await page.evaluate(async () => { await testNoClear(); await testNoClear(); await testClear(1); });
    assert.equal(await page.evaluate(() => voiceEvents.at(-1)), 'winner', 'Two more preparation moves must still allow step 3');
    await page.evaluate(() => testClear(1));
    assert.equal(await page.evaluate(() => voiceEvents.at(-1)), 'combo', 'The clear after step 3 must restart at step 1');
    await page.evaluate(async () => { await testNoClear(); await testNoClear(); await testNoClear(); });
    assert.deepEqual(await page.evaluate(() => [window.__BLOK_TEST.g.clearStreak, window.__BLOK_TEST.g.clearMisses]), [0, 3], 'The third move without a clear must reset the streak');
    assert.equal(await page.evaluate(() => voiceEvents.length), 7, 'Neighbor-only merges must not trigger line celebration');
    await page.evaluate(() => testClear(1));
    assert.equal(await page.evaluate(() => voiceEvents.at(-1)), 'combo', 'A new streak must restart at step 1');
    await page.evaluate(async () => {
      const t = window.__BLOK_TEST, g = t.g; g.board[0] = 2; t.renderAll(); await t.play(2, 0, 0, g.tray[2]);
    });
    assert.equal(await page.evaluate(() => window.__BLOK_TEST.g.clearStreak), 1, 'Invalid drops must not break the streak');
    await page.evaluate(() => BlokSound.setVoiceEnabled(false));
    await page.evaluate(() => testClear(1));
    assert.equal(await page.evaluate(() => window.__BLOK_TEST.g.clearStreak), 2, 'Muting must not affect gameplay streaks');
    await page.evaluate(async () => { await testNoClear(); await testNoClear(); });
    await page.waitForFunction(() => {
      const saved = JSON.parse(localStorage.getItem('blok2048.progress.v1'))?.games?.['blok2048.game.v1.8'];
      return saved?.clearStreak === 2 && saved.clearMisses === 2;
    });
    await page.reload();
    assert.deepEqual(await page.evaluate(() => [window.__BLOK_TEST.g.clearStreak, window.__BLOK_TEST.g.clearMisses]), [2, 2], 'Saved games must restore both the streak and its preparation moves');
    await page.click('#size8');
    await page.evaluate(() => {
      BlokSound.setVoiceEnabled(true);
      const original = BlokSound.celebrate; window.voiceEvents = [];
      BlokSound.celebrate = (kind, options) => { voiceEvents.push(kind); return original(kind, options); };
    });
    // Beating a prior positive best score on a normal merge triggers new_highscore once.
    await page.evaluate(async () => {
      const t = window.__BLOK_TEST, g = t.g, c = BlokCore.createCore(8);
      g.board.fill(0); g.board[0] = 4; g.score = 95; g.recordToBeat = 100; g.bestCelebrated = false; g.won = false; g.over = false;
      g.tray = [{ ...c.SHAPES.find(p => p.name === 'dot'), value: 4, pawCell: -1 }, null, { ...c.SHAPES.find(p => p.name === 'dot'), value: 2, pawCell: -1 }];
      t.renderAll(); await t.play(0, 0, 1, g.tray[0]);
    });
    assert.equal(await page.evaluate(() => voiceEvents.at(-1)), 'new_highscore', 'Passing an existing board record must play new_highscore');
    await page.waitForFunction(() => BlokSound.status().lastCelebration === 'new_highscore');
    await page.evaluate(async () => {
      const t = window.__BLOK_TEST, g = t.g, c = BlokCore.createCore(8);
      g.board.fill(0); g.board[0] = 1024; g.won = false; g.over = false;
      g.tray = [{ ...c.SHAPES.find(p => p.name === 'dot'), value: 1024, pawCell: -1 }, null, { ...c.SHAPES.find(p => p.name === 'dot'), value: 2, pawCell: -1 }];
      t.renderAll(); await t.play(0, 0, 1, g.tray[0]);
    });
    assert.equal(await page.evaluate(() => voiceEvents.at(-1)), 'winner');
    await page.waitForFunction(() => BlokSound.status().lastCelebration === 'winner');
    await page.evaluate(async () => {
      const t = window.__BLOK_TEST, g = t.g, c = BlokCore.createCore(8);
      g.board = g.board.map((_, i) => 2 ** (1 + (Math.floor(i / 8) + i % 8) % 8)); g.board[0] = 0; g.slides = 0; g.over = false;
      g.tray = [{ ...c.SHAPES.find(p => p.name === 'dot'), value: 2, pawCell: -1 }, null, { ...c.SHAPES.find(p => p.name === 'h3'), value: 2, pawCell: -1 }];
      t.renderAll(); await t.play(0, 0, 0, g.tray[0]);
    });
    assert.equal(await page.evaluate(() => voiceEvents.at(-1)), 'game_over');
    await page.waitForFunction(() => BlokSound.status().lastCelebration === 'game_over');
    await page.evaluate(() => {
      const t = window.__BLOK_TEST, g = t.g, c = BlokCore.createCore(8);
      g.board = g.board.map((_, i) => (Math.floor(i / 8) + i % 8) % 2 ? 0 : 2); g.slides = 0;
      g.tray = [{ ...c.SHAPES.find(p => p.name === 'h3'), value: 2, pawCell: -1 }, null, null]; g.over = true; t.showOver();
    });
    assert.equal(await page.locator('#rescueBtn').count(), 0);
    assert.equal(await page.locator('#voiceSample option[value="prepare_yourself"]').count(), 0);
    assert.equal(await page.locator('#againBtn').isVisible(), true);
    assert.equal(await page.evaluate(() => window.__BLOK_TEST.g.tray[0].cells.length), 3, 'Game over must not shrink the blocked piece');
    await page.click('#againBtn');
    await page.waitForFunction(() => BlokSound.status().lastCelebration === 'start');
    assert.equal(await page.evaluate(() => window.__BLOK_TEST.g.over), false);
    assert.deepEqual(errors, []);
    console.log('PASS: original Ahşap & Kristal celebration pack, 8 stereo decoded melodies, Turkish studio labels, streak cycle, new_highscore trigger, save/restore, previews, mute and game integration.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
