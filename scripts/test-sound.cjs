const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      window.__BLOK_TEST = {};
      window.audioCalls = [];
      window.audioImpacts = [];
      window.audioSpeechStarts = [];
      window.audioMixGains = [];
      const originalGain = AudioContext.prototype.createGain;
      AudioContext.prototype.createGain = function () {
        const gain = originalGain.call(this);
        window.audioMixGains.push(gain);
        return gain;
      };
      const originalBuffer = AudioContext.prototype.createBufferSource;
      AudioContext.prototype.createBufferSource = function () {
        const source = originalBuffer.call(this), start = source.start.bind(source);
        source.start = function (time) {
          if (source.buffer && source.buffer.numberOfChannels === 1) {
            const samples = source.buffer.getChannelData(0);
            let peak = 0, energy = 0;
            for (const sample of samples) { peak = Math.max(peak, Math.abs(sample)); energy += sample * sample; }
            window.audioImpacts.push({ time, duration: source.buffer.duration, rate: source.playbackRate.value, peak, energy, first: samples[0], last: samples.at(-1) });
          } else if (source.buffer) {
            window.audioSpeechStarts.push({ time });
          }
          return start(time);
        };
        return source;
      };
    });
    await page.goto(pathToFileURL(path.resolve(process.env.TEST_HTML || 'index.html')).href);
    assert.equal(await page.evaluate(() => BlokSound.status().state), 'idle');
    await page.evaluate(() => {
      const original = BlokSound.play;
      BlokSound.play = (kind, options) => { window.audioCalls.push({ kind, options }); return original(kind, options); };
      localStorage.setItem('blok2048.motion', '"off"');
    });
    await page.click('#size8');
    await page.waitForFunction(() => BlokSound.status().state === 'running');
    const initialMix = await page.evaluate(() => audioMixGains.slice(0, 2).map(g => g.gain.value));
    assert(Math.abs(initialMix[0] - .45 * .95) < .00001 && Math.abs(initialMix[1] - .45 * .65) < .00001, 'Effects and celebration buses must match the warm wood mix defaults');
    await page.evaluate(() => {
      const g = window.__BLOK_TEST.g, c = BlokCore.createCore(8);
      g.board.fill(0); g.over = false; g.tray[0] = { ...c.SHAPES.find(p => p.name === 'dot'), value: 2, pawCell: -1 };
      window.__BLOK_TEST.renderAll();
    });
    const target = await page.evaluate(() => {
      const a = document.querySelector('.cell').getBoundingClientRect(), s = document.querySelector('.slot').getBoundingClientRect();
      return { x: a.left + a.width / 2, y: a.top + a.height, sx: s.left + s.width / 2, sy: s.top + s.height / 2 };
    });
    await page.mouse.move(target.sx, target.sy); await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 8 }); await page.mouse.up();
    await page.waitForFunction(() => !window.__BLOK_TEST.isBusy());
    assert((await page.evaluate(() => audioCalls.map(x => x.kind))).includes('pickup'));
    assert((await page.evaluate(() => audioCalls.map(x => x.kind))).includes('place'));
    assert(await page.evaluate(() => ['pickup', 'place'].every(kind => audioImpacts.some(x => Math.abs(x.duration - atob(BlokEffectClips[kind].pcm).length / 2 / BlokEffectClips[kind].sampleRate) < .00005))), 'Dragging must trigger both bundled wood effects');
    await page.evaluate(async () => {
      const t = window.__BLOK_TEST, g = t.g, c = BlokCore.createCore(8);
      g.board.fill(0); g.board[0] = 2; g.tray[0] = { ...c.SHAPES.find(p => p.name === 'dot'), value: 2, pawCell: -1 }; g.over = false; t.renderAll();
      await t.play(0, 0, 1, g.tray[0]);
    });
    assert((await page.evaluate(() => audioCalls.map(x => x.kind))).includes('merge'));
    await page.evaluate(async () => {
      const t = window.__BLOK_TEST, g = t.g, c = BlokCore.createCore(8);
      g.board.fill(0); for (let i = 0; i < 7; i++) g.board[i] = 2;
      g.tray[0] = { ...c.SHAPES.find(p => p.name === 'dot'), value: 2, pawCell: -1 }; g.over = false; t.renderAll();
      await t.play(0, 0, 7, g.tray[0]);
    });
    assert((await page.evaluate(() => audioCalls.map(x => x.kind))).includes('line'));
    await page.waitForFunction(() => BlokSound.status().lastCelebration === 'combo');
    assert(await page.evaluate(() => audioSpeechStarts.at(-1).time - audioImpacts.at(-1).time >= .075), 'The clear impact must lead the celebration melody');
    await page.evaluate(() => {
      for (const kind of ['invalid', 'slide', 'pati', 'level', 'over']) BlokSound.play(kind);
    });
    const impacts = await page.evaluate(() => audioImpacts);
    const clipKeys = await page.evaluate(() => Object.keys(BlokEffectClips));
    assert.deepEqual(clipKeys.sort(), ['invalid', 'level', 'line', 'merge', 'over', 'pati', 'pickup', 'place', 'slide'], 'All 9 gameplay effects must be bundled acoustic PCM clips');
    const durations = await page.evaluate(() => Object.values(BlokEffectClips).map(c => atob(c.pcm).length / 2 / c.sampleRate));
    for (const duration of durations) assert(impacts.some(x => Math.abs(x.duration - duration) < .00005), 'Every bundled acoustic effect must be scheduled');
    assert(impacts.every(x => x.peak > .1 && x.peak <= .76 && x.energy > 0 && Math.abs(x.first) < .001 && Math.abs(x.last) < .001), 'Acoustic samples must be audible, bounded and smoothly faded');
    await page.waitForTimeout(70);
    const chain = await page.evaluate(() => { const before = audioImpacts.length; BlokSound.play('merge', { count: 4 }); return audioImpacts.slice(before); });
    assert.equal(chain.length, 4);
    assert(chain.every((s, i) => !i || (s.rate > chain[i - 1].rate && s.time > chain[i - 1].time)), 'Chain effects must rise in musical pitch in sequence');
    await page.click('#soundToggle'); assert.equal(await page.evaluate(() => BlokSound.enabled), false);
    const muted = await page.evaluate(() => {
      const n = audioImpacts.length;
      for (const kind of ['pickup', 'place', 'merge', 'line', 'slide', 'level', 'pati', 'invalid', 'over']) BlokSound.play(kind);
      return { before: n, after: audioImpacts.length, voices: BlokSound.status().voices };
    });
    assert.equal(muted.before, muted.after); assert.equal(muted.voices, 0);
    await page.reload(); assert.equal(await page.evaluate(() => BlokSound.enabled), false);
    assert.equal(await page.evaluate(() => BlokSound.status().state), 'idle');
    await page.click('#settings summary'); await page.check('#soundEnabled');
    await page.waitForFunction(() => BlokSound.status().state === 'running');
    await page.locator('#soundVolume').fill('25');
    assert.equal(await page.evaluate(() => BlokSound.volume), .25);
    await page.waitForFunction(() => Math.abs(audioMixGains[0].gain.value - .25 * .95) < .00001 && Math.abs(audioMixGains[1].gain.value - .25 * .65) < .00001);
    const quietMix = await page.evaluate(() => audioMixGains.slice(0, 2).map(g => g.gain.value));
    assert(Math.abs(quietMix[0] - .25 * .95) < .00001 && Math.abs(quietMix[1] - .25 * .65) < .00001, 'Changing volume must preserve the effect/celebration balance: ' + JSON.stringify(quietMix));
    await page.click('#soundPreview');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForFunction(() => BlokSound.status().state === 'suspended');
    assert.equal(await page.evaluate(() => BlokSound.status().voices), 0);
    await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await page.reload(); assert.equal(await page.evaluate(() => BlokSound.volume), .25);
    for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
      await page.setViewportSize({ width, height }); await page.click('#resumeBtn');
      await page.waitForFunction(() => document.querySelector('#tray').getBoundingClientRect().bottom <= innerHeight + 2);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.click('#lobbyBtn');
    }
    assert.deepEqual(errors, []);
    const silent = await browser.newPage();
    const silentErrors = []; silent.on('pageerror', e => silentErrors.push(e.message));
    await silent.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
    await silent.goto(pathToFileURL(path.resolve(process.env.TEST_HTML || 'index.html')).href);
    await silent.click('#size8');
    assert.equal(await silent.evaluate(() => BlokSound.status().state), 'idle');
    assert.deepEqual(silentErrors, []); await silent.close();
    await browser.close();
    console.log('PASS: 9 bundled warm wood/marimba/crystal acoustic effects, rising pentatonic chain pitch, bounded zero-click waveforms, real drag/drop, mute, background stop, volume persistence and mobile layouts.');
  } catch (e) { await browser.close(); throw e; }
})().catch(e => { console.error(e); process.exitCode = 1; });
