// Original Warm Wood, Marimba & Crystal sound engine; all audio works offline.
const BlokSound = (() => {
  let context = null, master = null, enabled = true, volume = .45;
  let voiceEnabled = true, speechGain = null, activeSpeech = null, pendingSpeech = false;
  // Effects stay crisp in front while musical celebrations sit warmly alongside them.
  let effectsEnabled = true, effectsVolume = .95, voiceVolume = .65, previewEpoch = 0;
  let speechEpoch = 0, lastSpeech = -100, lastCelebration = null;
  const speechBuffers = new Map();
  const effectBuffers = new Map();
  const voices = new Set(), lastPlayed = new Map();
  const effectKinds = new Set(['pickup', 'place', 'invalid', 'slide', 'merge', 'line', 'pati', 'level', 'over']);
  const MERGE_PENTATONIC = [0, 2, 4, 7];
  const LINE_TRIAD = [0, 4, 7];
  function readSaved(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) ?? JSON.stringify(fallback)); } catch (_) { return fallback; }
  }
  function savedVolume(key, fallback) {
    const saved = readSaved(key, fallback);
    return Number.isFinite(saved) ? Math.max(0, Math.min(1, saved)) : fallback;
  }
  function finiteVolume(value) {
    try { const number = Number(value); return Number.isFinite(number) ? Math.max(0, Math.min(1, number)) : null; } catch (_) { return null; }
  }
  enabled = readSaved('blok2048.sound', true) !== false;
  voiceEnabled = readSaved('blok2048.voice', true) !== false;
  effectsEnabled = readSaved('blok2048.effects', true) !== false;
  volume = savedVolume('blok2048.volume', .45);
  effectsVolume = savedVolume('blok2048.effectsVolume', .95);
  voiceVolume = savedVolume('blok2048.voiceVolume', .65);
  try { localStorage.removeItem('blok2048.voicePack'); } catch (_) {}
  function effectsAudible() { return enabled && effectsEnabled && volume > 0 && effectsVolume > 0; }
  function speechAudible() { return enabled && voiceEnabled && volume > 0 && voiceVolume > 0; }
  function gain() {
    if (master) master.gain.setValueAtTime(effectsAudible() ? volume * effectsVolume : 0, context.currentTime);
    if (speechGain) speechGain.gain.setValueAtTime(speechAudible() ? volume * voiceVolume : 0, context.currentTime);
  }
  function stopSpeech() {
    speechEpoch++; pendingSpeech = false;
    if (activeSpeech) { try { activeSpeech.stop(); } catch (_) {} activeSpeech = null; }
  }
  function stopEffects() {
    previewEpoch++;
    for (const voice of [...voices]) { try { voice.stop(); } catch (_) {} }
    voices.clear();
  }
  function stop() { stopSpeech(); stopEffects(); }
  function unlock() {
    if ((!effectsAudible() && !speechAudible()) || document.hidden) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!context) {
        context = new Audio();
        master = context.createGain(); master.connect(context.destination); gain();
        speechGain = context.createGain(); speechGain.connect(context.destination); gain();
      }
      if (context.state === 'suspended') return context.resume().catch(() => {});
    } catch (_) { /* Sound must never interrupt a game. */ }
  }
  function tierFor(clearStreak) {
    if (clearStreak >= 3) return 'winner';
    if (clearStreak === 2) return 'flawless_victory';
    if (clearStreak === 1) return 'combo';
    return null;
  }
  async function celebrate(kind, options = {}) {
    if (!speechAudible() || !context || context.state !== 'running' || document.hidden) return false;
    if (options.preview || options.priority) stopSpeech();
    else if (pendingSpeech || activeSpeech || context.currentTime - lastSpeech < 3.5) return false;
    const sequence = kind === 'start' ? ['ready', 'begin'] : [kind];
    const pack = typeof BlokVoicePack !== 'undefined' && BlokVoicePack;
    if (!pack || !sequence.every(name => Object.hasOwn(pack.clips, name))) return false;
    const epoch = speechEpoch;
    const cacheKey = kind;
    pendingSpeech = true;
    try {
      if (!speechBuffers.has(cacheKey)) {
        speechBuffers.set(cacheKey, (async () => {
          const buffers = [];
          for (const name of sequence) {
            const bytes = Uint8Array.from(atob(pack.clips[name]), c => c.charCodeAt(0));
            buffers.push(await context.decodeAudioData(bytes.buffer));
          }
          if (buffers.length === 1) return buffers[0];
          const gap = Math.round(context.sampleRate * .06);
          const length = buffers.reduce((sum, buffer) => sum + buffer.length, gap * (buffers.length - 1));
          const channels = Math.max(...buffers.map(buffer => buffer.numberOfChannels));
          const combined = context.createBuffer(channels, length, context.sampleRate);
          let offset = 0;
          for (const buffer of buffers) {
            for (let channel = 0; channel < channels; channel++) combined.getChannelData(channel).set(buffer.getChannelData(Math.min(channel, buffer.numberOfChannels - 1)), offset);
            offset += buffer.length + gap;
          }
          return combined;
        })());
      }
      const buffer = await speechBuffers.get(cacheKey);
      if (epoch !== speechEpoch || !speechAudible() || document.hidden || context.state !== 'running') return false;
      const source = context.createBufferSource();
      source.buffer = buffer; source.connect(speechGain);
      activeSpeech = source; lastSpeech = context.currentTime; lastCelebration = kind;
      source.onended = () => { if (activeSpeech === source) activeSpeech = null; source.disconnect(); };
      source.start(context.currentTime + Math.max(0, Math.min(.3, options.delay || 0)));
      return true;
    } catch (_) {
      speechBuffers.delete(cacheKey); return false;
    } finally { if (epoch === speechEpoch) pendingSpeech = false; }
  }
  function effectBuffer(kind) {
    if (effectBuffers.has(kind)) return effectBuffers.get(kind);
    const clip = typeof BlokEffectClips !== 'undefined' && BlokEffectClips[kind];
    if (!clip) return null;
    const bytes = Uint8Array.from(atob(clip.pcm), c => c.charCodeAt(0));
    const pcm = new DataView(bytes.buffer);
    const buffer = context.createBuffer(1, bytes.length / 2, clip.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = pcm.getInt16(i * 2, true) / 32768;
    effectBuffers.set(kind, buffer);
    return buffer;
  }
  function impact(kind, start, loudness, rate = 1) {
    if (voices.size >= 16) return;
    const buffer = effectBuffer(kind);
    if (!buffer) return;
    const source = context.createBufferSource(), envelope = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    envelope.gain.value = loudness;
    source.connect(envelope); envelope.connect(master); voices.add(source);
    source.onended = () => { voices.delete(source); source.disconnect(); envelope.disconnect(); };
    source.start(start);
  }
  function play(kind, options = {}) {
    if (!effectsAudible() || !context || context.state !== 'running' || document.hidden) return;
    try {
      const now = context.currentTime;
      if (now - (lastPlayed.get(kind) ?? -100) < .055) return;
      lastPlayed.set(kind, now);
      const t = now + Math.max(0, Math.min(.3, options.delay || 0));
      if (kind === 'pickup') impact('pickup', t, .68);
      else if (kind === 'place') impact('place', t, .84);
      else if (kind === 'invalid') impact('invalid', t, .72);
      else if (kind === 'slide') impact('slide', t, .78);
      else if (kind === 'merge') {
        const count = Math.max(1, Math.min(4, options.count || 1));
        for (let i = 0; i < count; i++) {
          const semitones = MERGE_PENTATONIC[i] ?? (i * 2);
          impact('merge', t + i * .068, .72 / (1 + i * .22), Math.pow(2, semitones / 12));
        }
      } else if (kind === 'line') {
        const count = Math.max(1, Math.min(4, options.count || 1));
        impact('place', t, .36, 1.06);
        for (let i = 0; i < Math.min(3, count); i++) {
          const semitones = (LINE_TRIAD[i] ?? (i * 4)) + (count - 1);
          impact('line', t + .018 + i * .070, .58 / (1 + i * .28), Math.pow(2, semitones / 12));
        }
      } else if (kind === 'pati') impact('pati', t, .76);
      else if (kind === 'level') impact('level', t, .82);
      else if (kind === 'over') impact('over', t, .74);
    } catch (_) { /* Unsupported audio devices keep gameplay silent and usable. */ }
  }
  async function previewEffect(kind, options = {}) {
    if (!effectKinds.has(kind)) return false;
    stop();
    const epoch = previewEpoch;
    await unlock();
    if (epoch !== previewEpoch || !effectsAudible() || !context || context.state !== 'running' || document.hidden) return false;
    // Repeated preview clicks should replay immediately, without the gameplay debounce.
    lastPlayed.delete(kind);
    play(kind, options);
    return voices.size > 0;
  }
  function save() {
    const preferences = { sound: enabled, volume, voice: voiceEnabled, effects: effectsEnabled, effectsVolume, voiceVolume };
    for (const [key, value] of Object.entries(preferences)) {
      try { localStorage.setItem('blok2048.' + key, JSON.stringify(value)); } catch (_) {}
    }
  }
  function setEnabled(value) {
    enabled = !!value;
    if (!enabled) stop();
    gain(); save();
    if (enabled) unlock();
  }
  function setVolume(value) {
    const next = finiteVolume(value);
    if (next === null) return;
    volume = next;
    if (!volume) stop();
    gain(); save(); unlock();
  }
  function setVoiceEnabled(value) {
    voiceEnabled = !!value;
    if (!voiceEnabled) stopSpeech();
    gain(); save();
    if (voiceEnabled) unlock();
  }
  function setEffectsEnabled(value) {
    effectsEnabled = !!value;
    if (!effectsEnabled) stopEffects();
    gain(); save();
    if (effectsEnabled) unlock();
  }
  function setEffectsVolume(value) {
    const next = finiteVolume(value);
    if (next === null) return;
    effectsVolume = next;
    if (!effectsVolume) stopEffects();
    gain(); save(); unlock();
  }
  function setVoiceVolume(value) {
    const next = finiteVolume(value);
    if (next === null) return;
    voiceVolume = next;
    if (!voiceVolume) stopSpeech();
    gain(); save(); unlock();
  }
  document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  document.addEventListener('keydown', unlock, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop();
      if (context?.state === 'running') context.suspend().catch(() => {});
    }
  });
  window.addEventListener('pagehide', stop);
  return { play, unlock, setEnabled, setVolume, setVoiceEnabled, setEffectsEnabled, setEffectsVolume, setVoiceVolume, celebrate, tierFor, previewEffect, stopPreview: stop,
    samples: () => typeof BlokVoicePack !== 'undefined' ? BlokVoicePack.labels : {},
    get enabled() { return enabled; }, get volume() { return volume; }, get voiceEnabled() { return voiceEnabled; },
    get effectsEnabled() { return effectsEnabled; }, get effectsVolume() { return effectsVolume; }, get voiceVolume() { return voiceVolume; },
    status: () => ({ enabled, volume, voiceEnabled, effectsEnabled, effectsVolume, voiceVolume, state: context?.state || 'idle', voices: voices.size, speaking: !!activeSpeech, lastCelebration }) };
})();
