// Cloudflare Worker 版：一键公开部署（静态页面 + MOSS-Live WebSocket 透传，BYOK）
//   npx wrangler deploy        （在项目根目录执行，读取 wrangler.toml）
// Key 由粉丝自己在网页里填，经 Sec-WebSocket-Protocol 传到这里，只用于上游握手，不存储。

const UPSTREAM = 'https://api.mosi.cn/v1/realtime';
const DEFAULT_MODEL = 'moss-live-1.1';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/config.json') {
      return Response.json({ serverKey: false, model: env.MOSS_MODEL || DEFAULT_MODEL }, { headers: { 'cache-control': 'no-store' } });
    }
    if (url.pathname === '/ws') return bridge(request, url, env);
    return env.ASSETS.fetch(request);
  },
};

function keyFromProtocols(h) {
  for (const p of (h || '').split(',').map(s => s.trim())) {
    if (p.startsWith('bearer.')) {
      const b64 = p.slice(7).replace(/-/g, '+').replace(/_/g, '/');
      try { return new TextDecoder().decode(Uint8Array.from(atob(b64 + '==='.slice((b64.length + 3) % 4)), c => c.charCodeAt(0))); } catch { return ''; }
    }
  }
  return '';
}

async function bridge(request, url, env) {
  if (request.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
  const key = keyFromProtocols(request.headers.get('Sec-WebSocket-Protocol'));
  if (!key) return new Response('missing key', { status: 401 });

  const model = (url.searchParams.get('model') || env.MOSS_MODEL || DEFAULT_MODEL).replace(/[^\w.\-]/g, '');
  const up = new URL(env.MOSS_UPSTREAM || UPSTREAM);
  up.searchParams.set('model', model);

  const upRes = await fetch(up.toString(), { headers: { Upgrade: 'websocket', Authorization: `Bearer ${key}` } });
  const upstream = upRes.webSocket;
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  if (!upstream) {
    server.close(upRes.status === 401 || upRes.status === 403 ? 4001 : 4502, `upstream http ${upRes.status}`);
    return new Response(null, { status: 101, webSocket: client, headers: { 'Sec-WebSocket-Protocol': 'moss-live' } });
  }
  upstream.accept();
  const code = c => (c === 1000 || (c >= 3000 && c <= 4999) ? c : 1000);
  upstream.addEventListener('message', e => { try { server.send(e.data); } catch {} });
  server.addEventListener('message', e => { try { upstream.send(e.data); } catch {} });
  upstream.addEventListener('close', e => { try { server.close(code(e.code), (e.reason || '').slice(0, 120)); } catch {} });
  server.addEventListener('close', () => { try { upstream.close(1000); } catch {} });
  upstream.addEventListener('error', () => { try { server.close(4502, 'upstream error'); } catch {} });
  return new Response(null, { status: 101, webSocket: client, headers: { 'Sec-WebSocket-Protocol': 'moss-live' } });
}
