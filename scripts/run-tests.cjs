const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const groups = {
  core: ['difficulty', 'game-over', 'paws', 'seven-shapes', 'shape-balance'],
  browser: ['preview', 'safe-area', 'pets', 'pet-motion', 'difficulty-ui', 'sound', 'sound-settings', 'voice'],
  performance: ['performance'],
};
const group = process.argv[2] || 'all';
const tests = group === 'all' ? [...groups.core, ...groups.browser] : groups[group];
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.json': 'application/json', '.webp': 'image/webp', '.webm': 'video/webm',
};
let child;
let server;

function run(name, env) {
  return new Promise(resolve => {
    console.log(`\n--- ${name} ---`);
    child = spawn(process.execPath, [path.join(__dirname, `test-${name}.cjs`)], {
      cwd: root, env, stdio: 'inherit', timeout: 180000,
    });
    child.once('error', error => console.error(error.message));
    child.once('close', code => { child = null; resolve(code === 0); });
  });
}

async function main() {
  if (!tests) throw new Error('Usage: node scripts/run-tests.cjs [all|core|browser|performance]');
  const env = { ...process.env };
  if (group !== 'core') {
    // Serve only public game assets, on loopback and an available port.
    server = http.createServer(async (req, res) => {
      try {
        const url = new URL(req.url, 'http://localhost');
        const relative = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
        const file = path.resolve(root, relative);
        const inside = path.relative(root, file);
        const publicPath = inside === 'index.html' || /^(src|assets)[\\/]/.test(inside);
        if (!publicPath || inside.startsWith('..') || path.isAbsolute(inside)) {
          res.writeHead(404).end(); return;
        }
        const stat = await fs.stat(file);
        const range = req.headers.range;
        const contentType = mime[path.extname(file)] || 'application/octet-stream';
        if (range) {
          const parts = range.replace(/bytes=/, '').split('-');
          const start = parseInt(parts[0], 10);
          const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
          const chunksize = (end - start) + 1;
          const handle = await fs.open(file, 'r');
          const buffer = Buffer.alloc(chunksize);
          await handle.read(buffer, 0, chunksize, start);
          await handle.close();
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': chunksize,
            'Content-Type': contentType,
          });
          res.end(buffer);
          return;
        }
        const data = await fs.readFile(file);
        res.writeHead(200, {
          'Content-Length': stat.size,
          'Accept-Ranges': 'bytes',
          'Content-Type': contentType,
          'Cache-Control': 'no-store'
        });
        res.end(data);
      } catch {
        res.writeHead(404).end();
      }
    });
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    env.PREVIEW_URL = `http://127.0.0.1:${server.address().port}`;
    env.TEST_HTML = path.join(root, 'index.html');
    console.log(`Testing workspace: ${env.PREVIEW_URL}`);
  }
  const failed = [];
  try {
    for (const name of tests) if (!await run(name, env)) failed.push(name);
  } finally {
    if (server) {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
  }
  console.log(`\n${tests.length - failed.length}/${tests.length} test scripts passed.`);
  if (failed.length) {
    console.error(`Failed: ${failed.join(', ')}`);
    process.exitCode = 1;
  }
}

process.once('SIGINT', () => {
  if (child) child.kill();
  if (server) server.close();
  process.exit(130);
});
main().catch(error => { console.error(error); process.exitCode = 1; });
