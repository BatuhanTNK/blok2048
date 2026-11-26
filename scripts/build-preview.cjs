const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = path.resolve(__dirname, '..');
require('./build-shape-chances.cjs')();
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
// Refresh asset URLs whenever their contents change, avoiding mixed old/new scripts.
for (const asset of ['styles.css', 'pets.css', 'core.js', 'shape-chances.js', 'voice-clips.js', 'effect-clips.js', 'sound.js', 'pets.js', 'pet-rig.js', 'game.js']) {
  const digest = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'src', asset))).digest('hex').slice(0, 12);
  const pattern = new RegExp('src/' + asset.replace('.', '\\.') + '(?:\\?v=[^"\\s]*)?(?=")', 'g');
  html = html.replace(pattern, 'src/' + asset + '?v=' + digest);
}
fs.writeFileSync(path.join(root, 'index.html'), html);
html = html.replace(/<link rel="stylesheet" href="src\/pets\.css(?:\?v=[^"]*)?">/, () => '<style>' + fs.readFileSync(path.join(root, 'src/pets.css'), 'utf8') + '</style>');
html = html.replace(/<link rel="stylesheet" href="src\/styles\.css(?:\?v=[^"]*)?">/, () => '<style>' + fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8') + '</style>');
for (const name of ['core', 'shape-chances', 'voice-clips', 'effect-clips', 'sound', 'pets', 'pet-rig', 'game']) {
  let source = fs.readFileSync(path.join(root, 'src', name + '.js'), 'utf8');
  if (name === 'game') {
    // Keep character artwork available when the standalone HTML is moved.
    for (const asset of new Set(source.match(/assets\/pets\/[a-z0-9-]+\.(?:png|webp|webm)/g) || [])) {
      const extension = path.extname(asset).slice(1);
      const mime = extension === 'webm' ? 'video/webm' : 'image/' + extension;
      source = source.replaceAll(asset, 'data:' + mime + ';base64,' + fs.readFileSync(path.join(root, asset)).toString('base64'));
    }
  }
  html = html.replace(new RegExp('<script src="src/' + name + '\\.js(?:\\?v=[^"]*)?"></script>'), () => '<script>' + source + '</script>');
}
fs.writeFileSync(path.join(root, 'Blok 2048 - tek dosya.html'), html);
console.log('Tek dosyalık HTML önizlemesi hazır. Android dosyaları değiştirilmedi.');
