import http from 'http';
import fs from 'fs';
import path from 'path';

const OUT_DIR = '/app/applet/tmp/live_bot';
const RENDER_DIR = '/app/applet/tmp/render_60fps';
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(RENDER_DIR, { recursive: true });

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', 'http://127.0.0.1');

  if (req.method === 'GET' && url.pathname.startsWith('/live_bot/')) {
    const file = url.pathname.replace('/live_bot/', '').replace(/[^a-zA-Z0-9._-]/g, '');
    const fullPath = path.join(OUT_DIR, file);
    if (fs.existsSync(fullPath)) {
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, {
        'Content-Type': ext === '.json' ? 'application/json' : 'image/jpeg',
      });
      fs.createReadStream(fullPath).pipe(res);
      return;
    }
    res.writeHead(404);
    res.end('not found');
    return;
  }

  if (req.method === 'GET' && url.pathname === '/audio_envelope.json') {
    const p = '/app/applet/tmp/audio_envelope.json';
    if (fs.existsSync(p)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      fs.createReadStream(p).pipe(res);
      return;
    }
    res.writeHead(404);
    res.end('{}');
    return;
  }

  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const buf = Buffer.concat(chunks);
    if (url.pathname === '/frame') {
      const name = (url.searchParams.get('name') || 'frame.jpg').replace(/[^a-zA-Z0-9._-]/g, '');
      fs.writeFileSync(path.join(OUT_DIR, name), buf);
      res.writeHead(200);
      res.end('ok');
      return;
    }
    if (url.pathname === '/render_frame') {
      const name = (url.searchParams.get('name') || 'r_0000.jpg').replace(/[^a-zA-Z0-9._-]/g, '');
      fs.writeFileSync(path.join(RENDER_DIR, name), buf);
      res.writeHead(200);
      res.end('ok');
      return;
    }
    if (url.pathname === '/telemetry') {
      fs.writeFileSync(path.join(OUT_DIR, 'telemetry.json'), buf.toString('utf8'));
      res.writeHead(200);
      res.end('ok');
      return;
    }
    res.writeHead(404);
    res.end('not found');
  });
});

server.listen(39111, '127.0.0.1', () => {
  console.log('RX_READY');
});
