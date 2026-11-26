const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const target = process.env.PREVIEW_URL || pathToFileURL(path.resolve(process.env.TEST_HTML || 'index.html')).href;
const effects = ['pickup', 'place', 'invalid', 'slide', 'merge', 'line', 'pati', 'level', 'over'];
const voiceClips = ['ready', 'begin', 'combo', 'winner', 'flawless_victory', 'game_over', 'level_up', 'new_highscore'];
const near = (actual, expected, message) => assert(Math.abs(actual - expected) < .00001, `${message}: ${actual} != ${expected}`);

// Every page belongs to a fresh, temporary browser context. No user browser,
// profile, cookies, or storage are opened or changed by this regression suite.
async function fixture(browser, saved = {}, viewport = { width: 390, height: 844 }) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(({ saved }) => {
    if (!sessionStorage.getItem('__soundSettingsSeeded')) {
      for (const [key, value] of Object.entries(saved)) localStorage.setItem(key, value);
      sessionStorage.setItem('__soundSettingsSeeded', 'true');
    }
    window.__BLOK_TEST = {};
    const qa = window.__soundQA = { gains: [], starts: [], stops: [], holdDecodes: false, deferred: [] };
    if (!window.AudioContext) return;
    const originalGain = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function () {
      const gain = originalGain.call(this); qa.gains.push(gain); return gain;
    };
    for (const [method, kind] of [['createBufferSource', 'buffer'], ['createOscillator', 'tone']]) {
      const original = AudioContext.prototype[method];
      AudioContext.prototype[method] = function () {
        const source = original.call(this), start = source.start.bind(source), stop = source.stop.bind(source);
        source.start = function (time) { qa.starts.push({ kind, duration: source.buffer?.duration, time }); return start(time); };
        source.stop = function (time) { qa.stops.push({ kind, time }); return stop(time); };
        return source;
      };
    }
    const originalDecode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = function (...args) {
      const decoded = originalDecode.apply(this, args);
      return qa.holdDecodes ? decoded.then(buffer => new Promise(resolve => qa.deferred.push(() => resolve(buffer)))) : decoded;
    };
  }, { saved });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(target);
  return { page, context, errors };
}

async function unlock(page) {
  await page.click('#settings > summary');
  await page.waitForFunction(() => BlokSound.status().state === 'running');
}

async function testMixer(browser) {
  const { page, context, errors } = await fixture(browser, { 'blok2048.volume': '.45', 'blok2048.voice': 'true' });
  try {
    assert.deepEqual(await page.evaluate(() => [BlokSound.enabled, BlokSound.volume, BlokSound.effectsEnabled, BlokSound.effectsVolume, BlokSound.voiceEnabled, BlokSound.voiceVolume]), [true, .45, true, .95, true, .65], 'Default mix uses warm wood/crystal levels');
    assert.equal(await page.evaluate(() => BlokSound.status().state), 'idle', 'Loading the lobby must not start audio');
    await unlock(page);
    const gains = await page.evaluate(() => __soundQA.gains.slice(0, 2).map(gain => gain.gain.value));
    near(gains[0], .45 * .95, 'Default effects gain'); near(gains[1], .45 * .65, 'Default celebration gain');
    const isolated = await page.evaluate(async () => {
      const S = BlokSound, qa = __soundQA, settle = () => new Promise(resolve => setTimeout(resolve, 20));
      S.setVolume(.6); S.setEffectsVolume(.75); S.setVoiceVolume(.3);
      await settle();
      const adjusted = qa.gains.slice(0, 2).map(gain => gain.gain.value);
      await S.celebrate('game_over', { preview: true });
      S.play('over'); S.setEffectsEnabled(false);
      await settle();
      const effectsMuted = { ...S.status(), gains: qa.gains.slice(0, 2).map(gain => gain.gain.value) };
      const before = qa.starts.length; S.play('pickup');
      const blockedEffects = qa.starts.length === before;
      S.setEffectsEnabled(true); S.play('slide'); S.setVoiceEnabled(false);
      await settle();
      const voiceMuted = { ...S.status(), gains: qa.gains.slice(0, 2).map(gain => gain.gain.value) };
      S.setVoiceEnabled(true); await S.celebrate('game_over', { preview: true });
      S.setEffectsVolume(0);
      const effectsZero = S.status();
      S.setEffectsVolume(.75); S.play('pati'); S.setVoiceVolume(0);
      const voiceZero = S.status();
      S.setEnabled(false);
      await settle();
      const masterMuted = { ...S.status(), gains: qa.gains.slice(0, 2).map(gain => gain.gain.value) };
      return { adjusted, effectsMuted, blockedEffects, voiceMuted, effectsZero, voiceZero, masterMuted };
    });
    near(isolated.adjusted[0], .45, 'Independent effects volume'); near(isolated.adjusted[1], .18, 'Independent voice volume');
    assert.equal(isolated.effectsMuted.voices, 0); assert.equal(isolated.effectsMuted.speaking, true);
    near(isolated.effectsMuted.gains[0], 0, 'Effects mute gain'); near(isolated.effectsMuted.gains[1], .18, 'Effects mute preserves voice gain');
    assert.equal(isolated.blockedEffects, true);
    assert(isolated.voiceMuted.voices > 0); assert.equal(isolated.voiceMuted.speaking, false);
    near(isolated.voiceMuted.gains[0], .45, 'Voice mute preserves effects gain'); near(isolated.voiceMuted.gains[1], 0, 'Voice mute gain');
    assert.equal(isolated.effectsZero.voices, 0); assert.equal(isolated.effectsZero.speaking, true);
    assert(isolated.voiceZero.voices > 0); assert.equal(isolated.voiceZero.speaking, false);
    assert.equal(isolated.masterMuted.voices, 0); assert.equal(isolated.masterMuted.speaking, false); assert.deepEqual(isolated.masterMuted.gains, [0, 0]);
    const invalid = await page.evaluate(() => {
      BlokSound.setVolume(.6); BlokSound.setEffectsVolume(.75); BlokSound.setVoiceVolume(.3);
      for (const setter of ['setVolume', 'setEffectsVolume', 'setVoiceVolume']) for (const value of [NaN, Infinity, 'no-volume']) BlokSound[setter](value);
      const unchanged = [BlokSound.volume, BlokSound.effectsVolume, BlokSound.voiceVolume];
      BlokSound.setEffectsVolume(2); BlokSound.setVoiceVolume(-1); BlokSound.setVolume('0.4');
      return { unchanged, clamped: [BlokSound.volume, BlokSound.effectsVolume, BlokSound.voiceVolume] };
    });
    assert.deepEqual(invalid.unchanged, [.6, .75, .3]); assert.deepEqual(invalid.clamped, [.4, 1, 0]);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function testPendingSpeech(browser) {
  for (const cancel of ['voiceEnabled', 'voiceVolume', 'enabled', 'volume', 'stopPreview', 'hidden', 'effectsEnabled']) {
    const { page, context, errors } = await fixture(browser);
    try {
      await unlock(page);
      await page.evaluate(() => {
        __soundQA.holdDecodes = true;
        window.__pendingPreview = BlokSound.celebrate('ready', { preview: true });
      });
      await page.waitForFunction(() => __soundQA.deferred.length === 1);
      const result = await page.evaluate(async cancel => {
        const S = BlokSound, before = __soundQA.starts.length;
        if (cancel === 'voiceEnabled') S.setVoiceEnabled(false);
        if (cancel === 'voiceVolume') S.setVoiceVolume(0);
        if (cancel === 'enabled') S.setEnabled(false);
        if (cancel === 'volume') S.setVolume(0);
        if (cancel === 'stopPreview') S.stopPreview();
        if (cancel === 'effectsEnabled') S.setEffectsEnabled(false);
        if (cancel === 'hidden') { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }
        __soundQA.holdDecodes = false; for (const release of __soundQA.deferred.splice(0)) release();
        const played = await __pendingPreview;
        return { played, added: __soundQA.starts.length - before, speaking: S.status().speaking };
      }, cancel);
      const shouldPlay = cancel === 'effectsEnabled';
      assert.equal(result.played, shouldPlay, `Pending voice result after ${cancel}`);
      assert.equal(result.added, shouldPlay ? 1 : 0, `No late voice after ${cancel}`);
      assert.equal(result.speaking, shouldPlay);
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  }
}

async function testEffectPreviews(browser) {
  const { page, context, errors } = await fixture(browser);
  try {
    await unlock(page);
    for (const kind of effects) {
      const result = await page.evaluate(async kind => {
        const before = __soundQA.starts.length;
        const played = await BlokSound.previewEffect(kind, { count: 3 });
        const active = BlokSound.status().voices;
        BlokSound.stopPreview();
        return { played, active, added: __soundQA.starts.length - before, stopped: BlokSound.status().voices };
      }, kind);
      assert(result.played && result.active > 0 && result.added > 0, `${kind} preview must schedule audio`);
      assert.equal(result.stopped, 0, `${kind} preview must stop immediately`);
    }
    const race = await page.evaluate(async () => {
      const before = __soundQA.starts.length, pending = BlokSound.previewEffect('merge');
      BlokSound.stopPreview();
      return { played: await pending, added: __soundQA.starts.length - before, voices: BlokSound.status().voices };
    });
    assert.deepEqual(race, { played: false, added: 0, voices: 0 }, 'Stopping during unlock prevents a late effect preview');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function testSettingsUI(browser) {
  const { page, context, errors } = await fixture(browser);
  try {
    await unlock(page);
    for (const id of ['soundEnabled', 'effectsEnabled', 'voiceEnabled', 'soundVolume', 'soundVolumeValue', 'effectsVolume', 'effectsVolumeValue', 'voiceVolume', 'voiceVolumeValue', 'effectSample', 'effectSampleDescription', 'effectPreview', 'voiceSample', 'voicePreview', 'soundPreview', 'soundStopPreview', 'soundPreviewStatus', 'soundToggle']) assert.equal(await page.locator('#' + id).count(), 1, `Stable #${id} hook`);
    assert.deepEqual(await page.evaluate(() => ['soundVolume', 'effectsVolume', 'voiceVolume'].map(id => Number(document.getElementById(id).value))), [45, 95, 65]);
    const options = await page.evaluate(() => ({ effects: [...document.querySelectorAll('#effectSample option')].map(option => ({ value: option.value, label: option.textContent })), voices: [...document.querySelectorAll('#voiceSample option')].map(option => ({ value: option.value, label: option.textContent })) }));
    assert.deepEqual(options.effects.map(option => option.value).sort(), [...effects].sort(), 'Each gameplay effect has a preview');
    assert.deepEqual(options.voices.map(option => option.value).sort(), [...voiceClips].sort(), 'Each bundled voice has a preview');
    assert(options.effects.every(option => option.label.trim().length > 2));
    assert.deepEqual(options.voices.map(option => option.label), await page.evaluate(() => [...document.querySelectorAll('#voiceSample option')].map(option => BlokSound.samples()[option.value])));
    const descriptions = new Set();
    for (const kind of effects) {
      await page.selectOption('#effectSample', kind);
      const description = (await page.locator('#effectSampleDescription').innerText()).trim();
      assert(description.length > 12, `${kind} must explain its gameplay trigger`); descriptions.add(description);
    }
    assert(descriptions.size >= 8, 'Effect descriptions must identify their separate triggers');
    const startsBeforeSliders = await page.evaluate(() => __soundQA.starts.length);
    for (const [id, value, output] of [['soundVolume', '60', 'soundVolumeValue'], ['effectsVolume', '35', 'effectsVolumeValue'], ['voiceVolume', '70', 'voiceVolumeValue']]) {
      await page.locator('#' + id).fill(value);
      assert((await page.locator('#' + output).innerText()).includes(value), `${id} output tracks the slider`);
    }
    assert.equal(await page.evaluate(() => __soundQA.starts.length), startsBeforeSliders, 'Moving sliders does not automatically audition audio');
    assert.deepEqual(await page.evaluate(() => [BlokSound.volume, BlokSound.effectsVolume, BlokSound.voiceVolume]), [.6, .35, .7]);
    await page.uncheck('#effectsEnabled');
    assert.equal(await page.locator('#effectPreview').isDisabled(), true); assert.equal(await page.locator('#voicePreview').isDisabled(), false);
    await page.uncheck('#voiceEnabled'); await page.check('#effectsEnabled');
    assert.equal(await page.locator('#voicePreview').isDisabled(), true); assert.equal(await page.locator('#effectPreview').isDisabled(), false);
    await page.check('#voiceEnabled'); await page.uncheck('#effectsEnabled'); await page.uncheck('#soundEnabled');
    assert.equal(await page.locator('#voicePreview').isDisabled(), true); assert.equal(await page.locator('#effectPreview').isDisabled(), true);
    assert.deepEqual(await page.evaluate(() => ['sound', 'effects', 'voice', 'volume', 'effectsVolume', 'voiceVolume'].map(key => JSON.parse(localStorage.getItem('blok2048.' + key)))), [false, false, true, .6, .35, .7]);
    await page.reload();
    assert.deepEqual(await page.evaluate(() => [BlokSound.enabled, BlokSound.effectsEnabled, BlokSound.voiceEnabled, BlokSound.volume, BlokSound.effectsVolume, BlokSound.voiceVolume]), [false, false, true, .6, .35, .7]);
    assert.equal(await page.evaluate(() => BlokSound.status().state), 'idle');
    await page.click('#settings > summary'); await page.check('#soundEnabled');
    assert.equal(await page.locator('#effectsEnabled').isChecked(), false); assert.equal(await page.locator('#voiceEnabled').isChecked(), true);
    assert.equal(await page.locator('#effectPreview').isDisabled(), true); assert.equal(await page.locator('#voicePreview').isDisabled(), false);
    await page.locator('#voiceVolume').fill('0'); assert.equal(await page.locator('#voicePreview').isDisabled(), true);
    await page.locator('#voiceVolume').fill('70'); await page.check('#effectsEnabled');
    await page.locator('#effectsVolume').fill('0'); assert.equal(await page.locator('#effectPreview').isDisabled(), true);
    await page.locator('#effectsVolume').fill('35'); await page.locator('#soundVolume').fill('0');
    assert.equal(await page.locator('#voicePreview').isDisabled(), true); assert.equal(await page.locator('#effectPreview').isDisabled(), true);
    await page.locator('#soundVolume').fill('60');
    const beforeMix = await page.evaluate(() => __soundQA.starts.length);
    await page.click('#soundPreview');
    await page.waitForFunction(() => BlokSound.status().speaking && BlokSound.status().lastCelebration === 'combo');
    assert(await page.evaluate(before => __soundQA.starts.length >= before + 4, beforeMix), 'Mixed preview plays a line effect and the Great announcer');
    await page.click('#soundStopPreview');
    assert.deepEqual(await page.evaluate(() => [BlokSound.status().voices, BlokSound.status().speaking]), [0, false], 'Stop preview cancels both channels');
    await page.selectOption('#voiceSample', 'game_over'); await page.click('#voicePreview');
    await page.waitForFunction(() => BlokSound.status().speaking);
    await page.uncheck('#effectsEnabled');
    assert.equal(await page.evaluate(() => BlokSound.status().speaking), true, 'Effects checkbox preserves an active announcer preview');
    await page.check('#effectsEnabled');
    await page.click('#settings > summary');
    await page.waitForFunction(() => !BlokSound.status().speaking);
    assert.equal(await page.evaluate(() => BlokSound.status().speaking), false, 'Closing settings stops its voice preview');
    await page.click('#settings > summary'); await page.selectOption('#effectSample', 'over'); await page.click('#effectPreview');
    await page.waitForFunction(() => BlokSound.status().voices > 0);
    await page.uncheck('#voiceEnabled');
    assert(await page.evaluate(() => BlokSound.status().voices > 0), 'Voice checkbox preserves an active effect preview');
    await page.click('#settings > summary');
    await page.waitForFunction(() => BlokSound.status().voices === 0);
    assert.equal(await page.evaluate(() => BlokSound.status().voices), 0, 'Closing settings stops its effect preview');
    for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
      await page.setViewportSize({ width, height }); await page.click('#settings > summary');
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px settings have no horizontal overflow`);
      const bounds = await page.evaluate(() => [...document.querySelectorAll('.sound-settings input, .sound-settings select, .sound-settings button')].map(node => { const r = node.getBoundingClientRect(); return { left: r.left, right: r.right }; }));
      assert(bounds.every(r => r.left >= 0 && r.right <= width + 1), `${width}px controls fit the viewport`);
      if (process.env.SOUND_QA_SCREENSHOTS) {
        const directory = path.resolve('tmp/sound-settings-qa'); await fs.mkdir(directory, { recursive: true });
        await page.screenshot({ path: path.join(directory, `settings-${width}.png`), fullPage: true });
      }
      await page.click('#settings > summary');
    }
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

async function testUIPreviewCancellation(browser) {
  for (const button of ['voicePreview', 'soundPreview']) {
    for (const mute of ['voiceEnabled', 'soundVolume', 'voiceVolume', 'hidden', 'pagehide']) {
      const { page, context, errors } = await fixture(browser);
      try {
        await unlock(page);
        await page.evaluate(button => {
          window.__voicePreviewRequests = 0;
          const celebrate = BlokSound.celebrate;
          BlokSound.celebrate = (...args) => { window.__voicePreviewRequests++; return celebrate(...args); };
          const hold = () => new Promise(resolve => { window.__releaseUIPreview = resolve; });
          if (button === 'voicePreview') BlokSound.unlock = hold;
          else {
            const preview = BlokSound.previewEffect;
            BlokSound.previewEffect = async (...args) => { const played = await preview(...args); await hold(); return played; };
          }
        }, button);
        await page.click('#' + button);
        await page.waitForFunction(() => typeof window.__releaseUIPreview === 'function');
        if (mute === 'hidden' || mute === 'pagehide') {
          await page.evaluate(mute => {
            if (mute === 'pagehide') window.dispatchEvent(new Event('pagehide'));
            else {
              Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'));
              delete document.hidden; document.dispatchEvent(new Event('visibilitychange'));
            }
          }, mute);
        }
        else if (mute === 'voiceEnabled') { await page.uncheck('#voiceEnabled'); await page.check('#voiceEnabled'); }
        else { await page.locator('#' + mute).fill('0'); await page.locator('#' + mute).fill(mute === 'soundVolume' ? '45' : '65'); }
        const result = await page.evaluate(async () => {
          __releaseUIPreview(); await new Promise(resolve => setTimeout(resolve, 30));
          return { requests: __voicePreviewRequests, speaking: BlokSound.status().speaking };
        });
        assert.deepEqual(result, { requests: 0, speaking: false }, `${button} cannot start late after ${mute} mute/restore`);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    await testMixer(browser); await testPendingSpeech(browser); await testEffectPreviews(browser);
    if (!process.env.MIXER_ONLY) { await testSettingsUI(browser); await testUIPreviewCancellation(browser); }
    console.log(process.env.MIXER_ONLY
      ? 'PASS: original mix, independent channel gains/mutes, numeric guards, all effect previews/stops and delayed decode cancellation.'
      : 'PASS: original mix, independent channel gains/mutes, persisted settings, preview coverage/stopping, delayed decode cancellation and responsive sound controls.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
