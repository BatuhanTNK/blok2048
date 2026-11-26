const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const clips = {};
const names = ['pickup', 'place', 'merge', 'line', 'invalid', 'slide', 'pati', 'level', 'over'];
for (const kind of names) {
  const wav = fs.readFileSync(path.join(root, 'assets/sfx', kind + '.wav'));
  if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') throw Error('Invalid WAV: ' + kind);
  let format, data;
  for (let offset = 12; offset + 8 <= wav.length;) {
    const name = wav.toString('ascii', offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (name === 'fmt ') format = { encoding: wav.readUInt16LE(start), channels: wav.readUInt16LE(start + 2), sampleRate: wav.readUInt32LE(start + 4), bits: wav.readUInt16LE(start + 14) };
    if (name === 'data') data = wav.subarray(start, start + size);
    offset = start + size + (size % 2);
  }
  if (!data || format?.encoding !== 1 || format.channels !== 1 || format.bits !== 16) throw Error('Expected mono PCM16: ' + kind);
  clips[kind] = { sampleRate: format.sampleRate, pcm: data.toString('base64') };
}
fs.writeFileSync(
  path.join(root, 'src/effect-clips.js'),
  '// Blok 2048 original Warm Wood, Marimba & Crystal gameplay effects. See assets/sfx/SOURCES.md.\n' +
  'const BlokEffectClips = ' + JSON.stringify(clips) + ';\n'
);
console.log(names.length + ' offline acoustic gameplay effects bundled.');
