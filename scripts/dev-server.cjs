const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { exec } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.webm': 'video/webm',
};

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost');
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(root, rel);
    const inside = path.relative(root, file);
    if (inside.startsWith('..') || path.isAbsolute(inside)) {
      res.writeHead(404).end();
      return;
    }
    const stat = await fs.stat(file);
    const ct = mime[path.extname(file)] || 'application/octet-stream';
    const r = req.headers.range;
    if (r) {
      const parts = r.replace(/bytes=/, '').split('-');
      const s = parseInt(parts[0], 10);
      const e = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      const len = (e - s) + 1;
      const h = await fs.open(file, 'r');
      const b = Buffer.alloc(len);
      await h.read(b, 0, len, s);
      await h.close();
      res.writeHead(206, {
        'Content-Range': 'bytes ' + s + '-' + e + '/' + stat.size,
        'Accept-Ranges': 'bytes',
        'Content-Length': len,
        'Content-Type': ct,
      });
      res.end(b);
      return;
    }
    const data = await fs.readFile(file);
    res.writeHead(200, {
      'Content-Length': stat.size,
      'Accept-Ranges': 'bytes',
      'Content-Type': ct,
      'Cache-Control': 'no-store',
    });
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});

server.listen(5173, '127.0.0.1', () => {
  const url = 'http://localhost:' + server.address().port;
  console.log('Listening on ' + url);
});
