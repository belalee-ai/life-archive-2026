// 《2026 人生存档》本地/自托管服务器：静态文件 + MOSS-Live WebSocket 透传代理（BYOK）
// 浏览器无法在 WebSocket 握手里带 Authorization 头，所以由这里把用户自己的 Key 放进上游握手头。
// Key 只在内存里转手一次，不落盘、不打日志。
//
//   npm install && npm start        → http://localhost:8787
//   MOSS_API_KEY=sk-xxx npm start   → 仅 localhost 访问时可免填 Key（实拍用）

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const DESIGN_DIR = path.join(__dirname, 'design');
const PORT = Number(process.env.PORT || 8787);
const UPSTREAM = process.env.MOSS_WS_URL || 'wss://api.mosi.cn/v1/realtime';
const DEFAULT_MODEL = process.env.MOSS_MODEL || 'moss-live-1.1';
const LOCAL_KEY = process.env.MOSS_API_KEY || '';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/config.json') {
    const local = isLocal(req);
    res.writeHead(200, { 'content-type': MIME['.json'], 'cache-control': 'no-store' });
    res.end(JSON.stringify({ serverKey: local && !!LOCAL_KEY, model: DEFAULT_MODEL }));
    return;
  }
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  // 本地预览设计样稿：/design/xxx.html（不参与线上部署）
  const base = p.startsWith('/design/') ? DESIGN_DIR : PUBLIC_DIR;
  if (base === DESIGN_DIR) p = p.slice('/design'.length);
  const file = path.normalize(path.join(base, p));
  if (!file.startsWith(base)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, {
      'content-type': MIME[path.extname(file)] || 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    res.end(buf);
  });
});

function isLocal(req) {
  const a = req.socket.remoteAddress || '';
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}

function keyFromProtocols(header) {
  if (!header) return '';
  for (const p of header.split(',').map(s => s.trim())) {
    if (p.startsWith('bearer.')) {
      try { return Buffer.from(p.slice(7), 'base64url').toString('utf8'); } catch { return ''; }
    }
  }
  return '';
}

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 16 * 1024 * 1024,
  handleProtocols: (protocols) => (protocols.has('moss-live') ? 'moss-live' : false),
});

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname !== '/ws') { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, (client) => bridge(client, req, url));
});

function bridge(client, req, url) {
  let key = keyFromProtocols(req.headers['sec-websocket-protocol']);
  if (!key && isLocal(req)) key = LOCAL_KEY;
  if (!key) { client.close(4001, 'missing api key'); return; }

  const model = (url.searchParams.get('model') || DEFAULT_MODEL).replace(/[^\w.\-]/g, '');
  const up = new URL(UPSTREAM);
  up.searchParams.set('model', model);

  const upstream = new WebSocket(up.toString(), {
    headers: { Authorization: `Bearer ${key}` },
    maxPayload: 32 * 1024 * 1024,
  });
  key = '';
  const pending = [];

  upstream.on('open', () => {
    for (const [d, b] of pending) upstream.send(d, { binary: b });
    pending.length = 0;
  });
  upstream.on('message', (d, isBinary) => {
    if (client.readyState === WebSocket.OPEN) client.send(d, { binary: isBinary });
  });
  upstream.on('unexpected-response', (_req, res) => {
    const code = res.statusCode === 401 || res.statusCode === 403 ? 4001 : 4502;
    client.close(code, `upstream http ${res.statusCode}`);
  });
  upstream.on('close', (code, reason) => {
    if (client.readyState === WebSocket.OPEN) client.close(safeCode(code), reason.toString().slice(0, 120));
  });
  upstream.on('error', (e) => {
    if (client.readyState === WebSocket.OPEN) client.close(4502, String(e.message || 'upstream error').slice(0, 120));
  });

  client.on('message', (d, isBinary) => {
    if (upstream.readyState === WebSocket.OPEN) upstream.send(d, { binary: isBinary });
    else if (upstream.readyState === WebSocket.CONNECTING) pending.push([d, isBinary]);
  });
  client.on('close', () => { try { upstream.close(); } catch {} });
  client.on('error', () => { try { upstream.close(); } catch {} });
}

function safeCode(c) {
  return c === 1000 || (c >= 3000 && c <= 4999) ? c : (c === 1008 ? 4008 : 1000);
}

server.listen(PORT, () => {
  console.log(`\n  《2026 人生存档》 → http://localhost:${PORT}`);
  console.log(`  上游: ${UPSTREAM}?model=${DEFAULT_MODEL}${LOCAL_KEY ? '   (已读取本地 MOSS_API_KEY，仅 localhost 可用)' : ''}\n`);
});
