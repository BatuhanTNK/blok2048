const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const labels = {
  ready: 'Açılış esintisi',
  begin: 'Oyun başlangıcı',
  combo: '1. seri · Neşeli tını',
  flawless_victory: '2. seri · Kristal şelale',
  winner: '3. seri · Büyük fanfar',
  game_over: 'Sakin kapanış',
  level_up: 'Pet seviye coşkusu',
  new_highscore: 'Yeni rekor parıltısı',
};
const clips = {};
for (const name of Object.keys(labels)) {
  const clip = fs.readFileSync(path.join(root, 'assets/voice/melody-' + name + '.ogg'));
  if (clip.toString('ascii', 0, 4) !== 'OggS') throw new Error('Expected OGG recording: ' + name);
  clips[name] = clip.toString('base64');
}
fs.writeFileSync(
  path.join(root, 'src/voice-clips.js'),
  '// Blok 2048 original Warm Wood, Marimba, Crystal & Pet celebration melodies. See assets/voice/SOURCES.md.\n' +
  'const BlokVoicePack = ' + JSON.stringify({ label: 'Ahşap & Kristal', performer: 'Blok 2048 Stüdyo', clips, labels }) + ';\n'
);
console.log('Eight offline musical celebrations bundled.');
