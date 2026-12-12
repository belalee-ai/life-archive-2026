// 《2026 人生存档》主程序 —— 2008 家用蓝窗口桌面 × MOSS-Live 1.1 实时语音 + 主动视觉 + 存档卡
import {
  PRESET1, SCENARIO, OPENING, RESTART1, PRESET2, PRESET3, FORCE_TOOL,
  LOOK_PHOTO, LOOK_CAMERA, PHOTO_OPENING, CARD_TOOL, BELA_CARD, AUTO_RULES, MODE_TOOL, PHOTO_TOOL,
  BELA_SCRIPT, BELA_CONTEXT,
} from './prompts.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const log = (...a) => DEBUG && console.log('[archive]', ...a);
const store = {
  get(k, d = null) { try { const v = localStorage.getItem('la26.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('la26.' + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem('la26.' + k); } catch {} },
};

/* ======================= 配置 ======================= */
const BELA = params.get('preset') === 'bela' || params.has('bela');
const cfg = {
  who: params.get('name') || store.get('who', BELA ? '30 岁的我' : ''),
  age: Number(params.get('age') || store.get('age', BELA ? 30 : 0)) || 0,
  autoLook: store.get('autoLook', true),
  // 自动切换模式：所有人默认开（含博主模式）；?auto=0 或工具栏取消勾选可关闭
  autoMode: params.has('auto') ? params.get('auto') !== '0' : store.get('autoMode', true),
  scan: store.get('scan', true),
  wall: params.get('wall') || store.get('wall', 'meadow'), // 桌面壁纸：meadow 青青草原（默认）/ sea 海边
  model: params.get('model') || 'moss-live-1.1',
  date: params.get('date') || (BELA ? '2026.12.14' : null), // 博主模式固定实拍日 12.14（还剩 18 天）
};
let serverKey = false;
const pad = n => String(n).padStart(2, '0');
const fmtDate = d => `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;

/* ======================= 屏幕：逻辑像素 + 等比放大 ======================= */
const vp = $('#vp'), desk = $('#desk'), screenEl = $('#screen');
// 仅公开插画走 R2。导出时绘入画布的封面、字体和用户图片不经过该域名。
const artBase = 'https://cdn.belaleeai.com/life-archive-2026/';
function loadArt(img, file) {
  const local = 'assets/' + file;
  if (location.hostname !== '2026life.belaleeai.com') {
    img.src = local;
    return;
  }
  // 切换壁纸时取消上一次的超时回退，避免旧图覆盖新选择。
  clearTimeout(img.fallbackTimer);
  const finish = () => {
    clearTimeout(img.fallbackTimer);
    img.onload = img.onerror = null;
  };
  const fallback = () => { finish(); img.src = local; };
  img.onload = finish;
  img.onerror = fallback;
  img.fallbackTimer = setTimeout(fallback, 4500);
  img.src = artBase + file;
}
function setWallpaper() {
  const sea = cfg.wall === 'sea';
  desk.dataset.wall = sea ? 'sea' : 'meadow';
  loadArt($('.wall img'), sea ? 'wallpaper.jpg' : 'wallpaper-meadow.jpg');
}
const V = { W: 1024, H: 640, k: 1, portrait: false };
function fitScreen() {
  const vw = innerWidth, vh = innerHeight;
  V.portrait = vw / vh < 0.9;
  if (V.portrait) { V.W = 420; V.k = vw / 420; V.H = Math.round(vh / V.k); }
  else { V.H = 640; V.k = vh / 640; V.W = Math.round(vw / V.k); if (V.W < 900) { V.W = 900; V.k = vw / 900; V.H = Math.round(vh / V.k); } }
  vp.style.width = V.W + 'px'; vp.style.height = V.H + 'px';
  vp.style.transform = `scale(${V.k})`;
  desk.classList.toggle('portrait', V.portrait);
  $$('.win.open').forEach(w => place(w, true));
  if ($('#w-card').classList.contains('open')) fitCard();
  resizeWave();
}

/* ======================= 提示音（合成，不用任何系统原声） ======================= */
let sfx = null;
function sfxCtx() {
  if (!sfx) { try { sfx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (sfx.state === 'suspended') sfx.resume().catch(() => {});
  return sfx;
}
function tone(freq = 880, dur = 0.16, type = 'square', vol = 0.035, when = 0) {
  const ac = sfxCtx(); if (!ac) return;
  const t = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}
const ding = (f = 880) => tone(f, 0.18);
const thunk = () => tone(220, 0.05, 'square', 0.03);
const chime = (f = 660, d = 0.16, type = 'triangle', vol = 0.05, when = 0) => tone(f, d, type, vol, when);
function clickSound() { tone(1800, 0.02, 'square', 0.03); tone(880, 0.16, 'square', 0.03, 0.05); tone(1318, 0.22, 'square', 0.025, 0.14); }
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => sfxCtx(), { once: true, capture: true }));

/* ======================= 窗口管理（打开即出现，无缓动） ======================= */
let zTop = 10;
function resolve(spec, size, total, bottomPad = 0) {
  if (spec == null) return Math.round((total - size) / 2);
  const s = String(spec);
  if (s.startsWith('c')) return Math.round(total / 2 + Number(s.slice(1) || 0));
  if (s.startsWith('r')) return Math.round(total - bottomPad - size + Number(s.slice(1) || 0));
  return Number(s);
}
function place(w, refit) {
  if (w.dataset.dragged && !refit) return;
  const id = w.id, taskH = 32;
  if (id === 'w-main') {
    if (V.portrait) Object.assign(w.style, { left: '0px', top: '0px', width: V.W + 'px', height: V.H - taskH + 'px' });
    else {
      const visOpen = $('#w-vis').classList.contains('open') && !$('#w-vis').dataset.min && $('#w-vis').style.display !== 'none';
      const right = visOpen ? 14 + 344 : 14;
      const left = 104, width = Math.min(920, V.W - left - right), height = V.H - taskH - 20;
      Object.assign(w.style, { left: Math.round(left + (V.W - left - right - width) / 2) + 'px', top: '10px', width: width + 'px', height: height + 'px' });
    }
    return;
  }
  if (id === 'w-vis' && !V.portrait && !w.dataset.dragged) {
    w.style.left = V.W - 344 + 'px'; w.style.top = '10px';
    return;
  }
  if (id === 'w-card') {
    const height = V.H - taskH - (V.portrait ? 0 : 16);
    const width = V.portrait ? V.W : Math.min(V.W - 20, Math.round((height - 30 - 18) * 0.75) + 26 + 300);
    Object.assign(w.style, { left: Math.round((V.W - width) / 2) + 'px', top: (V.portrait ? 0 : 8) + 'px', width: width + 'px', height: height + 'px' });
    return;
  }
  if (w.dataset.hook != null) {
    const n = +w.dataset.hook, L = hookLayout(), dw = Math.min(V.W - 12, w.offsetWidth || 384);
    w.style.width = dw + 'px';
    const cx = L.P ? (V.W - dw) / 2 : V.W * 0.4 - dw / 2;
    w.style.left = Math.round(Math.min(V.W - dw - 4, Math.max(4, cx + n * (L.P ? 6 : 16) - 16))) + 'px';
    w.style.top = Math.round(Math.min(V.H - taskH - w.offsetHeight - 4, L.dlgY + n * 22)) + 'px';
    return;
  }
  if (V.portrait) {
    const width = Math.min(V.W - 12, w.offsetWidth || 400);
    w.style.width = width + 'px';
    w.style.left = Math.round((V.W - width) / 2) + 'px';
    const h = w.offsetHeight;
    // 开场三连：第一个靠上、第三个贴着任务栏，第二个在中间，保证三个叠起来都能看见、按钮不被挡
    const y = id === 'w-vis' ? V.H - taskH - h - 6 : Math.round((V.H - taskH - h) / 2);
    w.style.top = Math.max(4, y) + 'px';
    return;
  }
  if (w.dataset.dragged && refit) return;
  w.style.left = Math.max(4, resolve(w.dataset.x, w.offsetWidth, V.W)) + 'px';
  w.style.top = Math.max(4, resolve(w.dataset.y, w.offsetHeight, V.H, taskH)) + 'px';
}
function openWin(id, { sound = true } = {}) {
  const w = document.getElementById(id); if (!w) return;
  const was = w.classList.contains('open') && !w.dataset.min;
  delete w.dataset.min;
  if (!w.classList.contains('open')) {
    if (!w.dataset.origW && w.style.width) w.dataset.origW = w.style.width;
    if (w.dataset.origW) w.style.width = w.dataset.origW;
    w.classList.add('open'); place(w);
  }
  focusWin(w);
  if (sound && !was) ding(id === 'w2' ? 660 : id === 'w-msg' ? 440 : 880);
  const def = w.querySelector('.b.def'); if (def && w.classList.contains('dlg')) def.focus({ preventScroll: true });
  if (id === 'w-dt') tickClock();
  if (id === 'w-vis') relayoutMain();
}
function relayoutMain() { const m = $('#w-main'); if (m.classList.contains('open')) { place(m, true); resizeWave(); } }
function closeWin(id) {
  const w = typeof id === 'string' ? document.getElementById(id) : id; if (!w) return;
  w.classList.remove('open'); delete w.dataset.min; w.style.display = '';
  if (w.id === 'w-vis') relayoutMain();
  const top = topWin(); if (top) focusWin(top); else renderTasks();
}
function topWin() { return $$('.win.open').filter(w => !w.dataset.min && w.style.display !== 'none').sort((a, b) => (+b.style.zIndex || 0) - (+a.style.zIndex || 0))[0]; }
function focusWin(w) {
  if (w.dataset.min) { delete w.dataset.min; }
  w.style.display = '';
  w.style.zIndex = ++zTop;
  $$('.win').forEach(x => x.classList.toggle('inactive', x !== w));
  renderTasks();
  if (w.id === 'w-vis') relayoutMain();
}
function renderTasks() {
  const top = topWin();
  const open = $$('.win.open').filter(w => w.id !== 'w-load' && w.id !== 'w-printing' && !w.classList.contains('glyph'));
  $('.js-tasks').innerHTML = open.map(w =>
    `<button class="task ${w === top ? 'on' : ''}" data-task="${w.id}">${w.dataset.title || ''}</button>`).join('');
}
function showMsg(title, big, sub = '', icon = 'info') {
  $('.js-msg-title').textContent = title;
  $('.js-msg-big').textContent = big;
  $('.js-msg-sub').textContent = sub;
  $('.js-msg-ico').className = 'ico js-msg-ico ' + icon;
  closeWin('w-msg'); openWin('w-msg', { sound: false }); ding(icon === 'err' ? 330 : 660);
}
function toast(msg, ms = 3200) {
  const t = $('.js-toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), ms);
}
function openKeyModal(msg) {
  $('.js-key-input').value = store.get('key', '') || '';
  openWin('w-key');
  if (msg) showMsg('MOSS_API_KEY.cfg', msg, '', 'warn');
  setTimeout(() => $('.js-key-input').focus(), 30);
}
function busy(on) { document.body.classList.toggle('busy', !!on); }

/* 拖动窗口：逐像素跟手 */
let drag = null;
document.addEventListener('pointerdown', e => {
  const tb = e.target.closest('.tb');
  if (!tb || e.target.closest('button') || V.portrait) return;
  const w = tb.parentElement;
  if (w.id === 'w-main' || w.id === 'w-card') return;
  focusWin(w);
  drag = { w, sx: e.clientX, sy: e.clientY, l: w.offsetLeft, t: w.offsetTop };
  tb.setPointerCapture?.(e.pointerId);
});
document.addEventListener('pointermove', e => {
  if (!drag) return;
  drag.w.dataset.dragged = '1';
  drag.w.style.left = Math.round(Math.max(-200, Math.min(V.W - 60, drag.l + (e.clientX - drag.sx) / V.k))) + 'px';
  drag.w.style.top = Math.round(Math.max(0, Math.min(V.H - 64, drag.t + (e.clientY - drag.sy) / V.k))) + 'px';
});
document.addEventListener('pointerup', () => (drag = null));

/* ======================= 时钟 / 倒计时 ======================= */
function nowShown() {
  const now = new Date();
  if (!cfg.date) return now;
  const [y, m, d] = cfg.date.split('.').map(Number);
  return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds());
}
function buildCalendar() {
  const t = nowShown(), y = t.getFullYear(), m = t.getMonth();
  const first = new Date(y, m, 1).getDay(), dim = new Date(y, m + 1, 0).getDate(), prev = new Date(y, m, 0).getDate();
  let h = '日一二三四五六'.split('').map(c => `<span class="h">${c}</span>`).join('');
  for (let i = 0; i < first; i++) h += `<span class="dim">${prev - first + 1 + i}</span>`;
  for (let d = 1; d <= dim; d++) h += `<span class="${d === t.getDate() ? 'today' : (m === 11 && d === 31 ? 'eoy' : '')}">${d}</span>`;
  $('.js-cal').innerHTML = h;
  $('.js-cal-title').textContent = `${y} 年 ${m + 1} 月`;
}
function drawFace(t) {
  let s = '<circle cx="60" cy="60" r="56" fill="#fff" stroke="#000" stroke-width="2"/>';
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; s += `<rect x="${(58 + Math.sin(a) * 46).toFixed(1)}" y="${(58 - Math.cos(a) * 46).toFixed(1)}" width="4" height="4" fill="${i % 3 ? '#000' : '#1F4FC2'}"/>`; }
  const hand = (deg, len, w, c) => { const a = deg * Math.PI / 180; return `<line x1="60" y1="60" x2="${(60 + Math.sin(a) * len).toFixed(1)}" y2="${(60 - Math.cos(a) * len).toFixed(1)}" stroke="${c}" stroke-width="${w}"/>`; };
  s += hand((t.getHours() % 12) * 30 + t.getMinutes() / 2, 28, 4, '#000') + hand(t.getMinutes() * 6, 40, 3, '#000') + hand(t.getSeconds() * 6, 46, 1.5, '#C00');
  s += '<rect x="57" y="57" width="6" height="6" fill="#000"/>';
  $('.js-face').innerHTML = s;
}
function tickClock() {
  const t = nowShown();
  const ms = new Date(t.getFullYear() + 1, 0, 1) - t, sec = Math.floor(ms / 1000);
  const days = Math.ceil(ms / 864e5);
  $$('.js-days').forEach(e => (e.textContent = days));
  $$('.js-clock').forEach(e => (e.textContent = `${pad(t.getHours())}:${pad(t.getMinutes())}`));
  if ($('#w-dt').classList.contains('open')) {
    $('.js-dt-time').textContent = `${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())}`;
    $('.js-precise').textContent = `（${Math.floor(sec / 86400)} 天 ${pad(Math.floor(sec % 86400 / 3600))}:${pad(Math.floor(sec % 3600 / 60))}:${pad(sec % 60)}）`;
    drawFace(t);
  }
}

/* ======================= 幕 1：开机 + 开场 =======================
   安静的桌面，正中一个文件「给 X 岁的我」。双击后停 0.85 秒，
   「终 于 见 到 你 了」一个字一个窗口踩着节拍弹出，停两格，再弹「X 岁 的 我」（最后一个“我”大一号、红色）。
   然后四个对话框一个接一个叠上来，字一个一个打出来：12 岁的你 → 快乐吗 → 接住你 → 打开存档。
   没有配乐（后期自己配）：每 0.4 秒一个字 = 150 BPM 的八分音符，方便剪辑对拍。 */
const HOOK_STEP = 0.4;
let hookTimers = [];
const hookAge = () => (cfg.age >= 16 && cfg.age <= 99 ? cfg.age : 0);
const hookWho = () => (hookAge() ? hookAge() + '岁的我' : '长大的我');
function applyWho() {
  const who = cfg.who || '2026 年底的你';
  $('.js-who-sm').textContent = who;
  $('.js-hook-name').textContent = '给' + hookWho();
  if (!$('.js-ac-who').dataset.edited) $('.js-ac-who').textContent = cfg.who || '2026 年底的我';
}
// 声音：真实一点的鼠标“咔哒”、八音盒“叮”（不加和弦，也不加配乐）
let hookNoise = null;
function noiseHit(t, dur, freq, q, vol) {
  const ac = sfxCtx(); if (!ac) return;
  if (!hookNoise) { hookNoise = ac.createBuffer(1, Math.round(ac.sampleRate * 0.25), ac.sampleRate); const d = hookNoise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = hookNoise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(ac.destination); src.start(t); src.stop(t + dur + 0.02);
}
function mouseClick() {
  const ac = sfxCtx(); if (!ac) return; const t = ac.currentTime;
  noiseHit(t, 0.012, 3800, 2.5, 0.9); tone(180, 0.03, 'sine', 0.25); noiseHit(t + 0.055, 0.01, 4600, 3, 0.5);
}
function bell(f, when, vol, dur = 1.2) { tone(f, dur, 'sine', vol, when); tone(f * 2, dur * 0.4, 'sine', vol * 0.35, when); tone(f * 3, dur * 0.15, 'sine', vol * 0.12, when); }
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5, 1568, 1760, 2093];
function popBlip() { keyClick(); } // 大字一个字一个“嗒”：和对话框打字同一个声音
const dialogDing = () => { bell(1318.5, 0, 0.05, 0.6); bell(987.77, 0.12, 0.05, 0.9); };

function clearGlyphs() { $('.js-glyphs').innerHTML = ''; }
function glyphWin(ch, x, y, size, color, w) {
  const el = document.createElement('section');
  el.className = 'win glyph open';
  el.style.cssText = `left:${Math.round(x)}px;top:${Math.round(y)}px;width:${w}px;z-index:${++zTop};--gs:${size}px;--gc:${color}`;
  el.innerHTML = `<div class="tb"><span class="t">给${hookWho()}</span><button class="x" tabindex="-1">×</button></div><div class="g">${ch}</div>`;
  el.querySelector('.x').onclick = e => { e.stopPropagation(); el.remove(); };
  $$('.win').forEach(x => x.classList.add('inactive')); el.classList.remove('inactive');
  $('.js-glyphs').append(el);
}
// 两排大字的位置（逻辑像素）；对话框放在它们下面（竖屏）或偏左（横屏），避开红色的“我”
function hookLayout() {
  const P = V.portrait, taskH = 32;
  const top = P ? Math.round(V.H * 0.1) : Math.max(40, Math.round((V.H - taskH - 560) / 2));
  return { P, top, y2: top + (P ? 118 : 190), dlgY: P ? top + 228 : top + 250 };
}
function playHook() {
  restorePersonalCard();
  hookTimers.forEach(t => { clearTimeout(t); clearInterval(t); }); hookTimers = [];
  $$('.win').forEach(w => w.classList.remove('open'));
  clearGlyphs(); mood = ''; hookDlgN = 0; hookStarted = false;
  $('#startmenu').hidden = true;
  renderTasks();
  const f = $('.js-hookfile'); f.hidden = false; f.classList.add('sel');
  screenEl.classList.remove('booting'); void screenEl.offsetWidth; screenEl.classList.add('booting'); screenEl.classList.remove('preboot');
  tone(110, 0.35, 'sine', 0.05);
  hookTimers.push(setTimeout(() => screenEl.classList.remove('booting'), 1100));
}
let hookStarted = false;
function startHook() {
  if (hookStarted) return;
  hookStarted = true;
  const L = hookLayout(), P = L.P, step = HOOK_STEP * 1000;
  const ROW1 = ['终', '于', '见', '到', '你', '了'];
  const ROW2 = hookAge() ? [...String(hookAge()), '岁', '的', '我'] : ['长', '大', '的', '我'];
  const gs = P ? 48 : 96, w = P ? 78 : 140, wBig = P ? 104 : 180, gsBig = P ? 72 : 132;
  const span = V.W - (P ? 16 : 80), left = (V.W - span) / 2, step1 = (span - w) / (ROW1.length - 1);
  const span2 = span * 0.82, left2 = (V.W - span2) / 2, step2 = (span2 - wBig) / (ROW2.length - 1);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const t0 = 850; // 双击后停一下（后期配乐可以从这里进）
  ROW1.forEach((ch, i) => hookTimers.push(setTimeout(() => {
    glyphWin(ch, left + i * step1 + rnd(-6, 6), L.top + rnd(-10, 10), gs, '#0A3FB8', w); popBlip(i);
  }, t0 + i * step)));
  const t2 = t0 + (ROW1.length + 2) * step;
  ROW2.forEach((ch, i) => hookTimers.push(setTimeout(() => {
    const last = i === ROW2.length - 1;
    glyphWin(ch, left2 + i * step2 + rnd(-6, 6), L.y2 + rnd(-10, 10) - (last ? 18 : 0), last ? gsBig : gs, last ? '#D6455B' : '#1E7A2E', last ? wBig : w);
    popBlip(ROW1.length + i);
  }, t2 + i * step)));
  hookTimers.push(setTimeout(() => hookDialog('w1'), t2 + (ROW2.length + 3) * step));
}
const HOOK_TEXT = {
  w1: () => '我是 12 岁的你。\n那时候以为，\n' + (hookAge() ? hookAge() + ' 岁' : '长大了') + '什么都有了。',
  w2: () => '所以，现在的你，\n快乐吗？',
  w3: () => (mood === '开心' ? '真的吗？\n那我要听听，\n是什么让你开心的。' : '没关系。\n在我面前，\n不用假装。'),
  w4: () => '这一年，\n我们一起把它存个档吧。',
};
let hookDlgN = 0;
function hookDialog(id) {
  const w = document.getElementById(id), p = w.querySelector('.js-type'), btns = w.querySelector('.btns');
  const text = HOOK_TEXT[id]();
  p.textContent = ''; btns.classList.add('wait');
  if (id === 'w4') $('.js-later').hidden = true;
  w.dataset.hook = hookDlgN++;
  openWin(id, { sound: false });
  dialogDing();
  let i = 0;
  const t = setInterval(() => {
    if (i >= text.length || !w.classList.contains('open')) { clearInterval(t); btns.classList.remove('wait'); const d = w.querySelector('.b.def'); d && d.focus({ preventScroll: true }); return; }
    const ch = text[i++]; p.textContent += ch;
    if (!/[，。、？！\s…]/.test(ch)) keyClick();
  }, 85);
  hookTimers.push(t);
}
let mood = '';
function chooseMood(m) {
  if ($('#w2 .btns').classList.contains('wait') || $('#w3').classList.contains('open')) return;
  mood = m; mouseClick();
  hookDialog('w3');
}
function moodNote() {
  return mood ? `\n（开场时我在弹窗里回答自己现在“${mood}”。先用一句话自然地接住这一点，再问问题。）` : '';
}
function closeHook() {
  hookTimers.forEach(t => { clearTimeout(t); clearInterval(t); }); hookTimers = [];
  ['w1', 'w2', 'w3', 'w4'].forEach(closeWin);
  clearGlyphs(); $('.js-hookfile').hidden = true;
}
function openArchive() {
  closeHook();
  clickSound();
  openWin('w-load', { sound: false });
  busy(true);
  const p = $('.js-prog'); p.innerHTML = ''; let n = 0;
  const t = setInterval(() => {
    p.insertAdjacentHTML('beforeend', '<i></i>');
    if (++n >= 24) { clearInterval(t); closeWin('w-load'); busy(false); openWin('w-main', { sound: false }); tone(1046, 0.1); tone(1318, 0.18, 'square', 0.03, 0.1); resizeWave(); }
  }, 32);
}
function later(w) {
  ding(330);
  const l = $('.js-later'); l.hidden = false;
  l.textContent = '别躲啦，2026 只剩 ' + $('.js-days').textContent + ' 天了，打开看一眼嘛～';
  const x = w.offsetLeft; let k = 0;
  const s = setInterval(() => { w.style.left = x + (k % 2 ? -6 : 6) + 'px'; if (++k > 5) { clearInterval(s); w.style.left = x + 'px'; } }, 45);
}

/* ======================= 会话状态 ======================= */
const S = {
  ws: null,
  phase: 'idle', // idle | connecting | ready
  mode: 1,
  micOn: true,
  t0: 0,
  outRate: 48000,
  videoCodec: null,
  videoTried: false,
  // 说话检测
  serverVad: false,
  serverSpeaking: false,
  userActiveAt: 0,
  waitingSince: 0,
  // AI 播放
  aiAudioRuns: new Set(),
  // 打断 / 附和
  bargeAt: 0,
  flash: null, // {s, text, until}
  thinking: false,
  // 对话
  utter: [], // {key, role, text, final}
  turns: 0,
  // 收尾
  cardPending: false,
  cardTimer: null,
  cardRetry: false,
  lastResponseAt: 0,
  pendingOpening: false,
};

/* ======================= MOSS-Live 连接 ======================= */
function b64url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = ''; bytes.forEach(b => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function wsUrl() {
  if (params.get('ws')) return params.get('ws');
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?model=${encodeURIComponent(cfg.model)}`;
}
function send(obj) {
  if (S.ws && S.ws.readyState === 1) { S.ws.send(JSON.stringify(obj)); log('→', obj.action, obj); }
}
function sendBin(buf) { if (S.ws && S.ws.readyState === 1 && S.ws.bufferedAmount < 2e6) S.ws.send(buf); }

async function connect({ opening = true, resume = false } = {}) {
  if (S.phase !== 'idle') return;
  const key = store.get('key', '') || S.sessionKey || '';
  if (!key && !serverKey) { S.afterKey = () => connect({ opening }); openKeyModal(); return; }
  if (!S.micAsked) { S.micAsked = true; S.afterMic = () => connect({ opening }); openWin('w-mic'); return; }

  // 必须在用户手势里初始化音频
  try { await audio.init(); } catch (e) {
    showMsg('语音深聊', '没拿到麦克风权限。', '请点浏览器地址栏左边的图标，允许这个网页使用麦克风，再点一次“开始语音深聊”。', 'warn');
    console.error(e); return;
  }
  S.phase = 'connecting';
  S.pendingOpening = opening;
  S.videoTried = false;
  renderConnect();
  const protocols = ['moss-live'];
  if (key) protocols.push('bearer.' + b64url(key));
  let ws;
  document.body.classList.add('busy');
  try { ws = new WebSocket(wsUrl(), protocols); } catch (e) { fail('连接地址无效'); return; }
  ws.binaryType = 'arraybuffer';
  S.ws = ws;
  // 断线重连时带上原来的 session_id，MOSS 会接着刚才的对话（记忆和模式都还在）
  const sid = resume ? S.sessionId || null : null;
  if (!resume) { S.sessionId = null; S.photoAsked = false; }
  ws.onopen = () => send({ action: 'attach_session', session_id: sid });
  ws.onmessage = e => (typeof e.data === 'string' ? onEvent(e.data) : onAudio(e.data));
  ws.onerror = () => log('ws error');
  ws.onclose = e => {
    log('ws close', e.code, e.reason);
    const wasReady = S.phase === 'ready', wasResuming = S.resuming;
    teardown();
    if (e.code === 4001 || /401|403|auth|key/i.test(e.reason || '')) {
      S.resuming = false;
      store.del('key'); S.sessionKey = '';
      openKeyModal('MOSS API Key 无效或已过期，请重新填一下');
    } else if ((wasReady || wasResuming) && autoReconnect()) {
      // 网络抖动或服务器断开：自动重连，接着聊
    } else if (e.code !== 1000 || !wasReady) {
      S.resuming = false;
      toast(`连接断开${e.reason ? '：' + e.reason : ''}（${e.code}）`, 5000);
      setChip('err', '⚠ 连接已断开');
    }
  };
}

// 通话中意外断开：最多连续重试 3 次（稳定聊过 30 秒后重新计数），重连时带原 session_id
function autoReconnect() {
  if (S.readyAt && performance.now() - S.readyAt > 30000) S.reconnTries = 0;
  if ((S.reconnTries || 0) >= 3 || !S.sessionId) return false;
  S.reconnTries = (S.reconnTries || 0) + 1;
  S.resuming = true;
  toast('网络波动，正在重连，接着刚才聊', 3000);
  setTimeout(() => { if (S.phase === 'idle' && S.resuming) connect({ opening: false, resume: true }); }, 600 * S.reconnTries);
  return true;
}

function fail(msg) { S.resuming = false; teardown(); setChip('err', '⚠ ' + msg); showMsg('出错了', msg, '', 'err'); }

function hangup() {
  S.resuming = false;
  if (!S.ws) return;
  send({ action: 'session.close' });
  const ws = S.ws;
  setTimeout(() => { try { ws.close(1000); } catch {} }, 600);
  teardown();
}

function teardown() {
  S.phase = 'idle';
  document.body.classList.remove('busy');
  try { S.ws && S.ws.readyState <= 1 && S.ws.close(1000); } catch {}
  S.ws = null;
  audio.stopMic();
  audio.clear(false);
  vision.stopStream();
  S.thinking = false; S.serverSpeaking = false;
  clearTimeout(S.cardTimer);
  renderConnect();
}

function onEvent(txt) {
  let m; try { m = JSON.parse(txt); } catch { return; }
  const a = m.action || m.type; const d = m.data || {};
  if (DEBUG && !/transcript\.updated|audio\.context/.test(a)) log('←', a, d);
  switch (a) {
    case 'session_attached':
      if (d.session_id) S.sessionId = d.session_id;
      send({
        action: 'session.update',
        session: { instructions: sessionInstructions(), scenario: SCENARIO, reply_language: 'zh', tools: sessionTools() },
      });
      break;
    case 'session.updated':
      if (S.phase !== 'connecting') break;
      if (d.error) {
        // 保守降级：去掉 scenario/tools 再试一次
        if (!S.retriedSession) {
          S.retriedSession = true;
          send({ action: 'session.update', session: { instructions: sessionInstructions(), scenario: { preset: 'cautious' }, tools: sessionTools() } });
          break;
        }
        fail('会话配置失败：' + d.error); break;
      }
      send({ action: 'media.mode', binary_protocol: 'tagged-v1' });
      configureMedia(true);
      break;
    case 'media.configured':
      if (d.error) {
        if (!S.videoTried) { S.videoTried = true; configureMedia(false); break; }
        if (S.phase === 'connecting') { fail('音频配置失败：' + d.error); }
        break;
      }
      S.outRate = d.output_audio?.sample_rate || 48000;
      S.videoCodec = d.video?.stream?.codec || (d.video ? 'vp8' : null);
      if (S.phase === 'connecting') onReady();
      break;
    case 'input.speech.started':
      S.userSpeechCount = (S.userSpeechCount || 0) + 1;
      S.serverVad = true; S.serverSpeaking = true; S.userActiveAt = performance.now();
      if (audio.aiPlaying()) S.bargeAt = performance.now();
      break;
    case 'input.speech.stopped':
      S.serverVad = true; S.serverSpeaking = false; S.userActiveAt = performance.now();
      if (S.bargeAt) setTimeout(checkBackchannel, 650);
      break;
    case 'input.transcript.updated':
    case 'input.transcript.done':
    case 'input.transcript.revised': {
      const turn = d.turn ?? 'x';
      if (!d.text) break;
      upsertUtter('u' + turn, 'you', d.text, a !== 'input.transcript.updated');
      if (a === 'input.transcript.updated') {
        S.userActiveAt = performance.now();
        if (audio.aiPlaying() && !S.bargeAt) S.bargeAt = performance.now();
      }
      break;
    }
    case 'input.completed':
      if (d.outcome === 'response') S.thinking = true;
      break;
    case 'response.created':
      S.lastResponseAt = performance.now();
      if (E.on && E.awaitRun && d.kind !== 'backchannel') { E.run = d.run_id; E.awaitRun = false; }
      if (d.kind === 'backchannel') flash('ack', '● 边听边附和 · 不抢话', 1600);
      break;
    case 'response.audio.started':
      S.thinking = false; S.waitingSince = 0; S.userActiveAt = 0;
      S.lastResponseAt = performance.now();
      if (E.on && E.belaText && d.run_id === E.run) { const run = E.run; setTimeout(() => { if (E.on && E.run === run && !E.capTarget) captionTo(E.belaText); }, 1200); }
      break;
    case 'response.audio.context':
      audio.expect(d);
      break;
    case 'response.audio.done':
      audio.runDone(d.run_id, d.turn_id);
      break;
    case 'response.audio.stop':
      // 语义打断：立刻清空本地 PCM 队列，物理级秒停
      audio.stopRun(d.run_id, d.turn_id, d.reason || 'interrupted');
      if (d.reason !== 'completed') onBarge();
      break;
    case 'response.interrupted':
      if (d.text != null) upsertUtter('a' + d.run_id, 'ai', d.text.replace(/\s+$/, '') + ' ——', true);
      if (d.reason !== 'failed') onBarge();
      break;
    case 'output.transcript.updated':
    case 'output.transcript.done':
      if (d.text) upsertUtter('a' + d.run_id, 'ai', d.text, a === 'output.transcript.done');
      if (d.text && E.on && E.run && d.run_id === E.run) captionTo(d.text);
      break;
    case 'response.ended':
      S.thinking = false;
      if (E.on && E.run && d.run_id === E.run && d.status !== 'completed') finishEnding();
      break;
    case 'response.function_call_arguments.done':
      onToolCall(d);
      break;
    case 'error': {
      const er = d.error || d;
      console.warn('MOSS error', er);
      toast(`MOSS：${er.message || er.code || '出错了'}`, 4500);
      break;
    }
    case 'session.closing':
      toast('MOSS 会话即将结束' + (d.reason ? '：' + d.reason : ''), 4000);
      break;
    default:
      break;
  }
}

function configureMedia(withVideo) {
  const msg = {
    action: 'media.configure',
    input_audio: { format: 'pcm16', sample_rate: 16000 },
    output_audio: { format: 'pcm16', sample_rate: 48000 },
    playback: 'client',
  };
  if (withVideo && 'VideoEncoder' in window) {
    msg.video = { stream: { codecs: ['vp8'], fps: 2, bitrate_kbps: 600, keyframe_interval_ms: 4000, max_long_side: 768 } };
  } else S.videoTried = true;
  send(msg);
}

function onReady() {
  S.phase = 'ready';
  S.readyAt = performance.now();
  const resumed = S.resuming;
  if (resumed) { S.resuming = false; flash('ack', '✓ 已重连，接着聊', 1800); }
  document.body.classList.remove('busy');
  if (!resumed) S.t0 = performance.now(); // 重连不重置通话计时
  send({ action: 'client_context.update', context: { time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai' } });
  send({ action: 'mic_state', enabled: S.micOn });
  audio.startMic();
  renderConnect();
  chime(880, 0.2); chime(1320, 0.22, 'sine', 0.03, 0.08);
  if (vision.active) vision.startStream();
  if (S.pendingOpening) {
    S.pendingOpening = false;
    // 先放了照片再开聊：把照片一起给 MOSS，开场就接住它
    if (BELA) say(BELA_SCRIPT.q1, false);
    else {
      const withPhoto = vision.active === 'photo' && vision.sendFrame();
      respond(OPENING + moodNote() + (withPhoto ? PHOTO_OPENING : ''), false);
    }
  }
  if (S.queued) { const q = S.queued; S.queued = null; q(); }
}

// 你真正说过的话（语音转写）——② ③ 只允许基于这些原话下判断，防止 MOSS 编造
function userQuotes(max = 2500) {
  return S.utter.filter(u => u.role === 'you' && u.text.trim()).map(u => '· ' + u.text.trim()).join('\n').slice(-max);
}
function spokeEnough() {
  const n = userQuotes().replace(/[\s·]/g, '').length;
  if (n >= 8) return true;
  // 万一转写事件没收到，但确实检测到你说过好几次话，也放行（指令里会要求它听不清就直说）
  return !S.utter.some(u => u.role === 'you') && (S.userSpeechCount || 0) >= 3;
}
function grounded(base) {
  const q = userQuotes();
  return `${base}

【我在这场对话里说过的原话（语音转写，可能有错字）】
${q || '（没有转写到文字）'}

硬性要求：只能根据上面这些原话下判断，引用时要和原话意思一致；绝对不要编造、补充我没说过的话。如果原话太少、不足以判断，就直接说“你说得还不多，我先不下结论”，然后只问一个问题。`;
}
function notYet(title, what) {
  showMsg(title, '你还没开口呢。', `先回答 MOSS 的问题，多聊几句，再点 ${what}。`);
}

function respond(instructions, interrupt = true) {
  send({ action: 'response.create', response: { instructions, interrupt } });
}
// 让 MOSS 一字不差地念一段话（博主实拍用：口播稿里 MOSS 的台词）
function say(speech, interrupt = true) {
  send({ action: 'response.create', response: { speech, interrupt } });
}

/* ---------- 打断 / 附和 / 静候 ---------- */
function onBarge() {
  S.bargeAt = 0;
  flash('cut', '⚡ 已接住插话', 2200);
  const ly = $('.paper'); ly.classList.remove('flash'); void ly.offsetWidth; ly.classList.add('flash');
  chime(1320, 0.06, 'square', 0.02);
}
function checkBackchannel() {
  if (!S.bargeAt) return;
  if (audio.aiPlaying()) flash('ack', '● 听到附和 · 不断流', 1800);
  S.bargeAt = 0;
}
function flash(s, text, ms) { S.flash = { s, text, until: performance.now() + ms }; }

function setChip(s, html) {
  const c = $('.js-state');
  if (c.dataset.s !== s) c.dataset.s = s;
  if (c.innerHTML !== html) c.innerHTML = html;
}

function userSpeaking(now) {
  if (S.serverVad) return S.serverSpeaking || now - S.userActiveAt < 350;
  return S.userActiveAt && now - S.userActiveAt < 700;
}

function renderState() {
  const now = performance.now();
  if (demo.on) return;
  if (S.resuming && S.phase !== 'ready') { setChip('idle', '↻ 网络波动，正在重连…'); return; }
  if (S.phase === 'idle') {
    setChip('idle', '○ 未连接'); return;
  }
  if (S.phase === 'connecting') { setChip('idle', '◌ 正在接通…'); return; }
  if (S.flash && now < S.flash.until) { setChip(S.flash.s, S.flash.text); return; }
  S.flash = null;
  const ai = audio.aiPlaying();
  if (ai) { S.waitingSince = 0; setChip('ai', '● 边说边听中'); return; }
  if (userSpeaking(now)) { S.waitingSince = 0; setChip('you', '● 正在听你说'); return; }
  if (S.userActiveAt) {
    const gap = (now - S.userActiveAt) / 1000;
    if (gap > 1.2) {
      setChip('wait', `● 静候思考中（未抢话）<span class="sec">${gap.toFixed(1)}s</span>`);
      return;
    }
  }
  if (S.cardPending) { setChip('look', '✎ 正在写你的存档卡…'); return; }
  if (vision.looking && now < vision.looking) { setChip('look', '👁 正在看画面'); return; }
  setChip('wait', '● 在听 · 随时开口');
}


/* ======================= 音频 ======================= */
/* ======================= 音频 ======================= */
const audio = {
  inCtx: null, outCtx: null, mic: null, micNode: null, player: null, outAnalyser: null,
  youLevel: 0, aiLevel: 0,
  queued: 0, played: 0, playing: false,
  chunks: [], // {end, run_id, turn_id, chunk_id}
  runs: new Map(), // run_id -> {turn_id, start, done}
  stopped: new Set(),
  nextMeta: null,

  async init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    // 分两段初始化：播放端只建一次；麦克风这段如果上次被拒绝，这次允许后可以重新拿，不用刷新页面
    if (!this.outCtx) {
    this.outCtx = new AC({ sampleRate: 48000, latencyHint: 'interactive' });
    await this.outCtx.audioWorklet.addModule('worklets.js');
    this.player = new AudioWorkletNode(this.outCtx, 'pcm-player', { outputChannelCount: [1] });
    this.outAnalyser = this.outCtx.createAnalyser();
    this.outAnalyser.fftSize = 512;
    this.player.connect(this.outAnalyser);
    this.player.connect(this.outCtx.destination);
    this.player.port.onmessage = e => this.onPlayer(e.data);
    }
    if (this.inCtx) { await this.outCtx.resume(); await this.inCtx.resume(); return; }

    this.mic = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    try { this.inCtx = new AC({ sampleRate: 16000 }); } catch { this.inCtx = new AC(); }
    await this.inCtx.audioWorklet.addModule('worklets.js');
    const src = this.inCtx.createMediaStreamSource(this.mic);
    this.micNode = new AudioWorkletNode(this.inCtx, 'mic-capture');
    const sink = this.inCtx.createGain(); sink.gain.value = 0;
    src.connect(this.micNode).connect(sink).connect(this.inCtx.destination);
    this.micNode.port.onmessage = e => this.onMic(e.data);
    await this.outCtx.resume(); await this.inCtx.resume();
  },
  streaming: false,
  startMic() { this.streaming = true; },
  stopMic() { this.streaming = false; },
  onMic({ pcm, rms }) {
    this.youLevel = Math.max(rms * 6, this.youLevel * 0.82);
    if (!this.streaming || S.phase !== 'ready') return;
    if (!S.micOn) return;
    // 本地 VAD 兜底（AI 说话时不判，避免回声误判）
    if (!S.serverVad && rms > 0.03 && !this.aiPlaying()) S.userActiveAt = performance.now();
    const out = new Uint8Array(pcm.byteLength + 1);
    out[0] = 0x00; out.set(new Uint8Array(pcm), 1);
    sendBin(out.buffer);
  },
  expect(meta) { this.nextMeta = meta; },
  push(buf) {
    const meta = this.nextMeta; this.nextMeta = null;
    if (meta && this.stopped.has(meta.run_id)) return;
    const i16 = new Int16Array(buf, 0, buf.byteLength >> 1);
    let f = new Float32Array(i16.length);
    for (let i = 0; i < i16.length; i++) f[i] = i16[i] / 32768;
    const rate = this.outCtx.sampleRate;
    if (S.outRate !== rate) f = resample(f, S.outRate, rate);
    if (meta && !this.runs.has(meta.run_id)) this.runs.set(meta.run_id, { turn_id: meta.turn_id, start: this.queued, done: false });
    this.queued += f.length;
    if (meta) this.chunks.push({ end: this.queued, run_id: meta.run_id, turn_id: meta.turn_id, chunk_id: meta.chunk_id });
    this.player.port.postMessage({ type: 'push', data: f }, [f.buffer]);
    this.playing = true;
  },
  onPlayer(m) {
    if (m.type === 'tick') {
      this.played = m.played; this.playing = m.playing;
      while (this.chunks.length && this.chunks[0].end <= this.played) {
        const c = this.chunks.shift();
        send({ action: 'playback.chunk.completed', run_id: c.run_id, turn_id: c.turn_id, chunk_id: c.chunk_id });
      }
      this.maybeComplete();
    } else if (m.type === 'cleared') {
      const st = this.pendingStop; this.pendingStop = null;
      if (st) {
        const r = this.runs.get(st.run_id);
        const ms = r ? Math.max(0, Math.round(((m.played - r.start) / this.outCtx.sampleRate) * 1000)) : 0;
        send({ action: 'playback.stopped', run_id: st.run_id, turn_id: st.turn_id, played_audio_ms: ms, reason: st.reason });
      }
      this.queued = 0; this.played = 0; this.chunks = []; this.runs.clear(); this.playing = false;
    }
  },
  runDone(run_id) { const r = this.runs.get(run_id); if (r) r.done = true; this.maybeComplete(); },
  maybeComplete() {
    for (const [id, r] of this.runs) {
      if (r.done && !this.chunks.some(c => c.run_id === id) && (!this.playing || this.played >= this.queued)) {
        send({ action: 'playback.completed', run_id: id, turn_id: r.turn_id });
        if (E.on && id === E.run) setTimeout(finishEnding, 500);
        this.runs.delete(id);
      }
    }
  },
  stopRun(run_id, turn_id, reason) {
    if (run_id) this.stopped.add(run_id);
    this.pendingStop = { run_id, turn_id, reason };
    this.clear(true);
  },
  clear(report) {
    if (!this.player) return;
    if (!report) this.pendingStop = null;
    this.player.port.postMessage({ type: 'clear' });
    this.playing = false;
  },
  aiPlaying() { return this.playing && this.queued > this.played; },
  levels() {
    if (this.outAnalyser) {
      const a = new Float32Array(this.outAnalyser.fftSize);
      this.outAnalyser.getFloatTimeDomainData(a);
      let s = 0; for (const v of a) s += v * v;
      this.aiLevel = Math.max(Math.sqrt(s / a.length) * 5, this.aiLevel * 0.85);
    }
    this.youLevel *= 0.94;
    return [Math.min(1, this.youLevel), Math.min(1, this.aiLevel)];
  },
};
function onAudio(buf) { if (audio.outCtx) audio.push(buf); }
function resample(f, from, to) {
  const n = Math.round(f.length * to / from), out = new Float32Array(n), r = from / to;
  for (let i = 0; i < n; i++) { const x = i * r, j = Math.floor(x), t = x - j; out[i] = (f[j] || 0) * (1 - t) + (f[j + 1] ?? f[j] ?? 0) * t; }
  return out;
}


/* ======================= 字幕（大字） ======================= */
function upsertUtter(key, role, text, final) {
  let u = S.utter.find(x => x.key === key);
  if (!u) { u = { key, role, text: '', final: false }; S.utter.push(u); if (role === 'you') S.turns++; }
  u.text = text; u.final = u.final || final;
  renderLyrics();
}
function renderLyrics() {
  const box = $('.js-lines');
  const last = S.utter.slice(-3);
  if (!last.length) return;
  box.innerHTML = '';
  last.forEach((u, i) => {
    const p = document.createElement('p');
    const cur = i === last.length - 1;
    p.className = `ly ${u.role}${cur ? ' cur' : ''}${cur && u.text.length > 60 ? ' long' : ''}${cur && u.text.length > 120 ? ' xlong' : ''}`;
    const who = document.createElement('span');
    who.className = 'who';
    who.textContent = u.role === 'ai' ? 'MOSS：' : (BELA ? 'BELA：' : '我：');
    p.append(who, document.createTextNode(u.text));
    box.append(p);
  });
}

/* ======================= VU 表（像素格子声波：上绿=你，下橙=MOSS） ======================= */
const wave = { ctx: null, you: [], ai: [], w: 0, h: 0 };
function resizeWave() {
  const cv = $('.js-wave'); if (!cv) return;
  const w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
  const dpr = Math.min(3, (window.devicePixelRatio || 1) * V.k);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  wave.ctx = cv.getContext('2d'); wave.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  wave.w = w; wave.h = h;
  const n = Math.max(20, Math.floor(w / 6));
  wave.you = new Array(n).fill(0); wave.ai = new Array(n).fill(0);
}
let waveTick = 0;
function drawWave() {
  if (!wave.ctx) return;
  const [y, a] = demo.on ? demo.levels() : audio.levels();
  if (++waveTick % 3 === 0) { wave.you.push(y); wave.you.shift(); wave.ai.push(a); wave.ai.shift(); }
  const { ctx, w, h } = wave, n = wave.you.length, cw = w / n, mid = h / 2, cell = 3, rows = Math.floor((mid - 1) / cell);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(i * cw) + 1, bw = Math.max(2, Math.floor(cw) - 2);
    const ry = Math.round(Math.min(1, wave.you[i]) * rows), ra = Math.round(Math.min(1, wave.ai[i]) * rows);
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = r < ry ? (r > rows * 0.8 ? '#F6D35B' : '#3BD16F') : '#102A14';
      ctx.fillRect(x, mid - 1 - (r + 1) * cell + 1, bw, cell - 1);
      ctx.fillStyle = r < ra ? (r > rows * 0.8 ? '#F05A3C' : '#F2A33A') : '#2A1C0C';
      ctx.fillRect(x, mid + 1 + r * cell, bw, cell - 1);
    }
  }
}

/* ======================= 预设 ======================= */
function setMode(n) {
  S.mode = n;
  $('.paper').dataset.mode = n;
  $$('.preset').forEach(b => b.classList.toggle('on', Number(b.dataset.preset) === n));
}
function ensureMain() { if (!$('#w-main').classList.contains('open') || $('#w-main').dataset.min) { closeHook(); openWin('w-main', { sound: false }); resizeWave(); } }
function preset(n) {
  ensureMain();
  $('#startmenu').hidden = true;
  thunk();
  if (BELA && S.phase === 'ready' && (n === 2 || n === 3)) { n === 2 ? belaRoast() : belaSoul(); return; }
  if (n === 3) {
    if (S.phase === 'ready') { if (!spokeEnough()) { notYet('Archive.exe', '③ 灵魂'); return; } openWin('w-archive'); return; }
    if (store.get('card')?.pattern || BELA) { openCard(); return; }
    showMsg('Archive.exe', '还没开始聊呢。', '先点 ① 倾听 和 MOSS 聊一聊，再来存档。'); return;
  }
  if (n === 2 && S.phase !== 'ready') { showMsg('② 毒舌', '还没开始聊呢。', '先点 ① 倾听，和 MOSS 聊几句再暂停。'); return; }
  if (n === 2 && !spokeEnough()) { notYet('② 毒舌', '② 毒舌'); return; }
  setMode(n);
  if (S.phase === 'ready') { respond(n === 2 ? grounded(PRESET2) : spokeEnough() ? grounded(RESTART1) : '我还没回答你。请把刚才的问题换一个更好回答的说法再问一次，一两句就好，不要总结、不要替我回答。', true); return; }
  if (S.phase === 'connecting') return;
  connect({ opening: n === 1 });
}

/* ======================= 博主实拍台本（?preset=bela） =======================
   按 2（或点 ②）：页面显示“MOSS 切到 毒舌”，MOSS 一字不差地念口播里的那段毒舌。
   按 4：MOSS 念“能给我看一张你今年印象最深刻的照片吗？”，然后按 C 开镜头举照片。
   按 3（或点 ③）：页面显示“MOSS 切到 灵魂”，直接刻光盘 → 弹出预置存档卡 → MOSS 念收尾。
   开场问题在接通后自动念；看照片那段不给任何预设，MOSS 完全看实时画面自己说。 */
function autoFlash(n, name) {
  setMode(n);
  flash('look', `↻ MOSS 切到 ${name}`, 3200);
  tone(660, 0.08, 'square', 0.03); tone(990, 0.12, 'square', 0.03, 0.08);
}
function belaRoast() {
  if (S.mode === 2) return;
  autoFlash(2, '毒舌');
  say(BELA_SCRIPT.roast, true);
}
function belaSoul() {
  if (E.on) return;
  autoFlash(3, '灵魂');
  fillCard(BELA_CARD);
  openBurn();
  eAt(2600, () => finishBurn(BELA_CARD.moments, () => {
    E.phase = 'speaking'; E.awaitRun = true; E.belaText = BELA_SCRIPT.closing;
    say(BELA_SCRIPT.closing, true);
    E.finishT = setTimeout(finishEnding, 40000);
  }));
}

/* ======================= 幕 5：把 2026 刻成一张光盘 ======================= */
// 流程：确认 → 刻录（曲目=你说过的今年瞬间）→ 出仓 → 存档卡升起 → MOSS 边说边亮模块（打字声）→ 盖章
const E = { on: false, phase: '', run: null, awaitRun: false, timers: [], prog: 0, progT: null, capTarget: '', capShown: 0, capT: null, finishT: null };
const eAt = (ms, fn) => E.timers.push(setTimeout(fn, ms));

let whirr = null, noiseBuf = null;
function spinSound(on) {
  const ac = sfxCtx(); if (!ac) return;
  try {
    if (on && !whirr) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 70; g.gain.value = 0.012; o.connect(g).connect(ac.destination); o.start(); o.frequency.linearRampToValueAtTime(140, ac.currentTime + 1.2); whirr = { o, g }; }
    else if (!on && whirr) { const w = whirr; whirr = null; w.o.frequency.linearRampToValueAtTime(40, ac.currentTime + 0.8); w.g.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.9); w.o.stop(ac.currentTime + 1); }
  } catch {}
}
function keyClick() { // 打字声：很短的噪声“嗒”，随机音高
  const ac = sfxCtx(); if (!ac) return;
  try {
    if (!noiseBuf) { noiseBuf = ac.createBuffer(1, Math.round(ac.sampleRate * 0.03), ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 6); }
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = 1800 + Math.random() * 1400; f.Q.value = 1.2; g.gain.value = 0.3 + Math.random() * 0.15;
    src.connect(f).connect(g).connect(ac.destination); src.start();
  } catch {}
}

function startClosing() {
  setMode(3);
  S.cardPending = true; S.cardRetry = false;
  respond(grounded(PRESET3), true);
  openBurn();
  clearTimeout(S.cardTimer);
  S.cardTimer = setTimeout(() => {
    if (!S.cardPending) return;
    if (!S.cardRetry && S.phase === 'ready') {
      S.cardRetry = true; respond(FORCE_TOOL, false);
      $('.js-burn-status').textContent = '再等一下，正在落笔……';
      S.cardTimer = setTimeout(() => S.cardPending && fallbackCard(), 25000);
    } else fallbackCard();
  }, 40000);
}
function resetEnding() {
  E.timers.forEach(clearTimeout); E.timers = [];
  clearInterval(E.progT); clearInterval(E.capT); clearTimeout(E.finishT);
  Object.assign(E, { on: false, phase: '', run: null, awaitRun: false, capTarget: '', capShown: 0, capT: null, belaText: '' });
  spinSound(false);
  const c = $('.js-caption'); c.hidden = true; c.innerHTML = '';
}
function openBurn() {
  resetEnding();
  E.on = true; E.phase = 'burning';
  const list = $('.js-tracks'); list.innerHTML = '';
  for (let i = 0; i < 5; i++) list.insertAdjacentHTML('beforeend', `<li class="wait"><span>${pad(i + 1)}</span><span>正在读取今晚的对话……</span><span>--:--</span></li>`);
  $('.js-burn-status').textContent = '正在写入……';
  $('.js-burn-prog').innerHTML = ''; E.prog = 0;
  const w = $('#w-burn'); w.classList.remove('slowing', 'ejected'); w.classList.add('burning');
  closeWin('w-card');
  openWin('w-burn', { sound: false });
  spinSound(true);
  E.progT = setInterval(() => { if (E.prog < 18) { E.prog++; $('.js-burn-prog').insertAdjacentHTML('beforeend', '<i></i>'); } }, 650);
}
function deriveMoments() {
  const out = [];
  S.utter.filter(u => u.role === 'you').forEach(u => {
    const t = u.text.replace(/^[嗯啊呃哦那就其实然后]+[，,、\s]*/, '').split(/[，。！？,.!?；;]/)[0].trim().slice(0, 12);
    if (t.length >= 3 && !out.includes(t)) out.push(t);
  });
  return out.slice(0, 5);
}
function finishBurn(moments, then) {
  E.phase = 'writing';
  clearInterval(E.progT);
  const ms = (moments && moments.length ? moments : ['今年的一些瞬间']).slice(0, 5).map(m => String(m).replace(/[《》“”"]/g, '').slice(0, 14));
  const list = $('.js-tracks'); list.innerHTML = '';
  ms.forEach((m, i) => {
    const dur = `0${2 + Math.floor(Math.random() * 3)}:${pad(Math.floor(Math.random() * 60))}`;
    list.insertAdjacentHTML('beforeend', `<li class="hide"><span>${pad(i + 1)}</span><span></span><span>${dur}</span></li>`);
    list.lastElementChild.children[1].textContent = m;
  });
  const lis = $$('.js-tracks li');
  lis.forEach((li, i) => eAt(200 + i * 520, () => { lis.forEach(x => x.classList.remove('now')); li.classList.remove('hide'); li.classList.add('now'); tone(1200, 0.04); }));
  const fill = setInterval(() => { if (E.prog < 30) { E.prog++; $('.js-burn-prog').insertAdjacentHTML('beforeend', '<i></i>'); } else clearInterval(fill); }, 60);
  const t = 200 + ms.length * 520 + 300;
  eAt(t, () => {
    lis.forEach(x => x.classList.remove('now'));
    $('.js-burn-status').textContent = '刻录完成 ✓';
    const w = $('#w-burn'); w.classList.remove('burning'); w.classList.add('slowing');
    spinSound(false); tone(1046, 0.12); tone(1318, 0.2, 'square', 0.03, 0.12);
  });
  eAt(t + 1000, () => { $('#w-burn').classList.add('ejected'); tone(160, 0.08); tone(120, 0.1, 'square', 0.04, 0.12); });
  eAt(t + 1600, () => { closeWin('w-burn'); openCard({ ending: true }); then && eAt(1400, then); });
}
function sessionInstructions() { return BELA ? PRESET1 + BELA_CONTEXT : PRESET1 + (cfg.autoMode ? AUTO_RULES : ''); }
function sessionTools() { return BELA ? [] : cfg.autoMode ? [CARD_TOOL, MODE_TOOL, PHOTO_TOOL] : [CARD_TOOL]; }
function setAutoMode(on) {
  cfg.autoMode = !!on; store.set('autoMode', cfg.autoMode);
  $$('.js-auto-mode').forEach(x => (x.checked = cfg.autoMode));
  if (S.phase === 'ready') send({ action: 'session.update', session: { instructions: sessionInstructions(), tools: sessionTools() } });
}
// MOSS 自己切换模式：倾听 ↔ 毒舌，聊透了且用户同意后 → 灵魂
const MODE_NAMES = { listen: [1, '倾听'], roast: [2, '毒舌'], soul: [3, '灵魂'] };
let lastAutoSwitch = 0;
function toolReply(d, obj, cont = true) {
  send({ action: 'conversation.item.create', item: { type: 'function_call_output', call_id: d.call_id, output: JSON.stringify(obj) } });
  if (cont) send({ action: 'response.create', response: { call_ids: [d.call_id] } });
}
function onSwitchMode(d) {
  let a = {};
  try { a = typeof d.arguments === 'string' ? JSON.parse(d.arguments) : (d.arguments || {}); } catch {}
  const m = MODE_NAMES[a.mode];
  if (!m) return toolReply(d, { ok: false, reason: '未知模式' });
  if (!cfg.autoMode) return toolReply(d, { ok: false, reason: '用户关闭了自动切换，保持当前模式继续聊' });
  if (m[0] === S.mode) return toolReply(d, { ok: true, mode: m[1], note: '已经是这个模式了，继续' });
  if (m[0] !== 3 && performance.now() - lastAutoSwitch < 40000) return toolReply(d, { ok: false, reason: '刚切换过，先继续当前模式' });
  if (m[0] >= 2 && !spokeEnough()) return toolReply(d, { ok: false, reason: '用户说得还不多，先继续倾听' });
  if (m[0] === 3 && S.cardPending) return toolReply(d, { ok: false, reason: '正在存档中' }, false);
  lastAutoSwitch = performance.now();
  const reason = String(a.reason || '').slice(0, 20);
  setMode(m[0]);
  flash('look', `↻ MOSS 切到 ${m[1]}${reason ? '：' + reason : ''}`, 3200);
  tone(660, 0.08, 'square', 0.03); tone(990, 0.12, 'square', 0.03, 0.08);
  if (m[0] === 2) return toolReply(d, { ok: true, mode: '毒舌', instructions: grounded(PRESET2) });
  if (m[0] === 1) return toolReply(d, { ok: true, mode: '倾听', instructions: '回到倾听：只问一个更往下挖一层的问题，2~3 句以内。' });
  // 灵魂：页面接手，开始刻录存档
  toolReply(d, { ok: true, mode: '灵魂', note: '页面开始刻录存档，接下来会请你写存档卡' }, false);
  startClosing();
}
// MOSS 主动要照片：打开照片窗口，让用户开镜头或选照片（整场一次）
function onAskPhoto(d) {
  if (S.photoAsked || vision.active) return toolReply(d, { ok: false, reason: vision.active ? '用户已经在展示画面了，直接看画面聊' : '这场已经要过照片了，继续聊' });
  S.photoAsked = true;
  vision.show(); // 只打开窗口（标题“摄像头”），等用户自己点「打开摄像头」或「选照片」
  flash('look', '📷 MOSS 想看一张你今年的照片', 3200);
  tone(660, 0.08, 'square', 0.03);
  toolReply(d, { ok: true, note: '照片窗口已经打开。现在用一句话问用户要一张今年印象最深刻的照片：可以点「打开摄像头」举给你看，也可以点「选照片」。然后安静等用户展示。' });
}
function onToolCall(d) {
  if (d.name === 'switch_mode') { onSwitchMode(d); return; }
  if (d.name === 'ask_photo') { onAskPhoto(d); return; }
  if (d.name !== 'save_archive_card') {
    send({ action: 'conversation.item.create', item: { type: 'function_call_output', call_id: d.call_id, output: JSON.stringify({ error: 'unknown tool' }) } });
    return;
  }
  let args = {};
  try { args = typeof d.arguments === 'string' ? JSON.parse(d.arguments) : (d.arguments || {}); } catch {}
  S.cardPending = false; clearTimeout(S.cardTimer);
  fillCard(args); savePersonalCard();
  if (!E.on) openBurn();
  const moments = Array.isArray(args.moments) && args.moments.length ? args.moments : deriveMoments();
  finishBurn(moments, () => {
    E.phase = 'speaking'; E.awaitRun = true;
    send({ action: 'conversation.item.create', item: { type: 'function_call_output', call_id: d.call_id, output: JSON.stringify({ saved: true, note: '存档卡已经刻好并展示给用户，现在开口做语音收尾。' }) } });
    send({ action: 'response.create', response: { call_ids: [d.call_id] } });
    E.finishT = setTimeout(finishEnding, 30000);
  });
}
function fallbackCard() {
  S.cardPending = false;
  const lastAi = [...S.utter].reverse().find(u => u.role === 'ai');
  fillCard({ pattern: lastAi ? lastAi.text : '' }, true); savePersonalCard();
  if (!E.on) openBurn();
  finishBurn(deriveMoments(), () => { toast('MOSS 这次没写完卡片，已用最后的收尾话垫上——卡片上的字可以直接点击修改', 6000); eAt(1200, finishEnding); });
}
// 收尾语音的字幕：一个字一个字打出来（带打字声），说到哪一块，卡片上哪一块亮起来
function captionTo(text) {
  if (!E.on) return;
  E.capTarget = text;
  const shown = $('.js-caption').dataset.shown || '';
  if (!text.startsWith(shown.slice(0, E.capShown))) { let k = 0; while (k < shown.length && text[k] === shown[k]) k++; E.capShown = k; }
  if (E.capT) return;
  E.capT = setInterval(() => {
    if (E.capShown >= E.capTarget.length) return;
    E.capShown++;
    const t = E.capTarget.slice(0, E.capShown), ch = t[t.length - 1];
    const c = $('.js-caption'); c.hidden = false; c.dataset.shown = t;
    c.innerHTML = '<b>MOSS：</b>'; c.append(document.createTextNode(t)); c.insertAdjacentHTML('beforeend', '<span class="cur"></span>');
    if (!/[，。、：；！？—…\s,.]/.test(ch)) keyClick();
    lightFor(t);
  }, 62);
}
function lightFor(t) {
  const fig = $('.js-ac-figname').textContent.trim(), book = $('.js-ac-book').textContent.trim(), quote = $('.js-ac-quote').textContent.trim();
  let m = 1;
  if (fig && t.includes(fig.slice(0, 2))) m = 2;
  const author = $('.js-ac-author').textContent.trim();
  if ((book && t.includes(book.slice(0, 3))) || (quote && t.includes(quote.slice(0, 5))) || (author && t.includes(author.slice(0, 3)))) m = 3;
  $$('.js-acard .ac-mod').forEach(x => { const n = +x.dataset.m; if (n <= m) x.classList.add('in'); x.classList.toggle('lit', n === m); });
}
// 隐藏实拍辅助 Alt+E：不连 MOSS，完整预演一遍收尾存档动效（博主预置内容）
function rehearseEnding() {
  previewBelaCard();
  openBurn();
  eAt(2600, () => finishBurn(BELA_CARD.moments, () => {
    E.phase = 'speaking';
    const text = BELA_SCRIPT.closing;
    captionTo(text);
    eAt(text.length * 62 + 900, finishEnding);
  }));
}
function finishEnding() {
  if (!E.on) return;
  const keepCaption = $('.js-caption');
  E.timers.forEach(clearTimeout); E.timers = []; clearTimeout(E.finishT);
  clearInterval(E.capT); E.capT = null;
  if (E.capTarget) { keepCaption.innerHTML = '<b>MOSS：</b>'; keepCaption.append(document.createTextNode(E.capTarget)); }
  E.on = false; E.run = null; E.phase = 'done';
  const card = $('.js-acard');
  $$('.js-acard .ac-mod').forEach(x => { x.classList.add('in'); x.classList.remove('lit'); });
  $$('.js-ac-keys span').forEach(x => x.classList.add('in'));
  $('.js-ac-stamp').classList.add('in');
  desk.classList.remove('shake'); void desk.offsetWidth; desk.classList.add('shake');
  tone(90, 0.25, 'square', 0.06); tone(60, 0.3, 'sine', 0.08, 0.02);
  setTimeout(() => { desk.classList.remove('shake'); card.classList.remove('reveal'); }, 400);
}

let cardReport = null;
// 实拍页和快捷键预演只在内存里编辑示例卡。关闭预演时连同空字段一起还原。
let personalCard = null;
function isSampleCard() { return BELA || !!personalCard; }
function savePersonalCard() {
  if (!isSampleCard()) store.set('card', readCard());
}
function previewBelaCard() {
  if (!isSampleCard()) {
    personalCard = {
      fields: $$('.js-acard [contenteditable]').map(el => [el, el.textContent]),
      report: cardReport, theme: cardTheme(), edited: $('.js-ac-who').dataset.edited,
    };
  }
  fillCard(BELA_CARD);
}
function restorePersonalCard() {
  if (!personalCard) return;
  for (const [el, text] of personalCard.fields) el.textContent = text;
  if (!personalCard.edited) delete $('.js-ac-who').dataset.edited;
  cardReport = personalCard.report;
  if (cardTheme() !== personalCard.theme) setCardTheme(personalCard.theme);
  personalCard = null;
}
function setText(sel, v) { const e = $(sel); if (v != null) e.textContent = v; }
function fillCard(c, partial = false) {
  if (c !== BELA_CARD) restorePersonalCard();
  const keys = $$('.js-ac-keys span');
  const kw = Array.isArray(c.keywords) ? c.keywords : (typeof c.keywords === 'string' ? c.keywords.split(/[、,，·\s]+/) : []);
  keys.forEach((s, i) => { if (kw[i]) s.textContent = kw[i].replace(/^#\s*/, ''); });
  setText('.js-ac-pattern', c.pattern || (partial ? '（点击这里，写下你今年反复出现的选择模式）' : null));
  setText('.js-ac-figname', c.figure_name || (partial ? '同频人物' : null));
  setText('.js-ac-figstory', c.figure_story || (partial ? '（点击补上 TA 的处境与破局方式）' : null));
  const book = (c.book_title || (partial ? '一本书' : '')).replace(/[《》]/g, ''); if (book) setText('.js-ac-book', book);
  setText('.js-ac-author', c.book_author ?? (partial ? '' : null));
  const q = (c.quote || (partial ? '专治你那个死结的一句话' : '')).replace(/^[“"']|[”"']$/g, ''); if (q) setText('.js-ac-quote', q);
  setText('.js-ac-cure', c.cure || (partial ? '（点击补上它专治哪里）' : null));
  setText('.js-ac-closing', c.closing_note || (partial ? '慢一点没关系，每一步都算数。' : null));
  if (c.who) $('.js-ac-who').textContent = c.who;
  if (Array.isArray(c.report) && c.report.length) cardReport = c.report;
}
function readCard() {
  return {
    who: $('.js-ac-who').textContent, keywords: $$('.js-ac-keys span').map(s => s.textContent),
    pattern: $('.js-ac-pattern').textContent, figure_name: $('.js-ac-figname').textContent,
    figure_story: $('.js-ac-figstory').textContent, book_title: $('.js-ac-book').textContent,
    book_author: $('.js-ac-author').textContent, quote: $('.js-ac-quote').textContent,
    cure: $('.js-ac-cure').textContent, closing_note: $('.js-ac-closing').textContent,
    report: cardReport,
  };
}
function openCard(opts = {}) {
  if (!$('.js-ac-pattern').textContent.trim()) {
    const saved = isSampleCard() ? BELA_CARD : store.get('card');
    if (saved && saved.pattern) fillCard(saved);
    else { showMsg('我的存档', '还没有存档卡。', '聊完后点 ③ 灵魂 就会生成。'); return; }
  }
  const t = nowShown();
  $('.js-ac-date').textContent = fmtDate(t);
  $('.js-ac-no').textContent = `${pad(t.getMonth() + 1)}${pad(t.getDate())}`;
  applyCardPhoto();
  $('.js-caption').hidden = !opts.ending;
  openWin('w-card', { sound: false });
  fitCard(); shrinkCard();
  const ac = $('.js-acard'), parts = $$('.js-acard .ac-mod, .js-ac-keys span, .js-ac-stamp');
  if (opts.ending) {
    ac.classList.add('reveal'); parts.forEach(x => x.classList.remove('in', 'lit'));
    const sc = $('.js-card-scale'); sc.classList.remove('rise'); void sc.offsetWidth; sc.classList.add('rise');
    tone(523, 0.1); tone(659, 0.1, 'square', 0.03, 0.1);
    $$('.js-ac-keys span').forEach((k, i) => eAt(900 + i * 260, () => { k.classList.add('in'); tone(880 + i * 120, 0.05); }));
    const c = $('.js-caption'); c.hidden = false; c.dataset.shown = ''; c.innerHTML = '<b>MOSS：</b><span class="cur"></span>';
  } else {
    ac.classList.remove('reveal'); parts.forEach(x => { x.classList.add('in'); x.classList.remove('lit'); });
    $('.js-caption').hidden = true;
  }
}
// 存档卡照片：按样式处理——窗口=降分辨率彩色；打印纸/DOS/港风=误差扩散成两色像素画
const CARD_TWO = { print: ['#111111', '#F5F3EC'], dos: ['#0C0A06', '#FFB000'], hk: ['#5E0710', '#F3E6C8'] };
let defaultCover = null;
function cardTheme() { return $('.js-acard').dataset.cardtheme || 'win'; }
function setCardTheme(t) {
  if (!['win', 'print', 'dos', 'hk'].includes(t)) t = 'win';
  $('.js-acard').dataset.cardtheme = t;
  $$('.js-themes [data-ct]').forEach(b => b.classList.toggle('on', b.dataset.ct === t));
  if (!isSampleCard()) store.set('cardTheme', t);
  applyCardPhoto().then(shrinkCard);
}
async function applyCardPhoto() {
  let src = vision.photoEl;
  if (!src && vision.photo) src = vision.photoEl = await loadImg(vision.photo);
  if (!src) { if (!defaultCover) defaultCover = await loadImg('assets/cover-default.jpg'); src = defaultCover; }
  const theme = cardTheme(), cv = $('.js-ac-photo');
  const W = 600, H = theme === 'win' ? 250 : 290, s = theme === 'win' ? 3 : 2;
  const w = Math.floor(W / s), h = Math.floor(H / s);
  const t = document.createElement('canvas'); t.width = w; t.height = h; const x = t.getContext('2d');
  const k = Math.max(w / src.naturalWidth, h / src.naturalHeight);
  x.drawImage(src, (w - src.naturalWidth * k) / 2, (h - src.naturalHeight * k) / 2, src.naturalWidth * k, src.naturalHeight * k);
  if (CARD_TWO[theme]) {
    const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const [a, b] = CARD_TWO[theme].map(hex), d = x.getImageData(0, 0, w, h), p = d.data, L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = Math.min(1, Math.max(0, ((p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11) / 255 - 0.5) * 1.25 + 0.55));
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const i = yy * w + xx, nv = L[i] > 0.5 ? 1 : 0, e = L[i] - nv;
      if (xx + 1 < w) L[i + 1] += e * 7 / 16;
      if (yy + 1 < h) { if (xx > 0) L[i + w - 1] += e * 3 / 16; L[i + w] += e * 5 / 16; if (xx + 1 < w) L[i + w + 1] += e / 16; }
      const c = nv ? b : a; p[i * 4] = c[0]; p[i * 4 + 1] = c[1]; p[i * 4 + 2] = c[2];
    }
    x.putImageData(d, 0, 0);
  }
  cv.width = W; cv.height = H;
  const o = cv.getContext('2d'); o.imageSmoothingEnabled = false; o.drawImage(t, 0, 0, w * s, h * s);
}
// 完整报告：像记事本一样展开，每一节一个标题 + 几段话
function openReport() {
  const r = cardReport || (isSampleCard() ? BELA_CARD.report : store.get('card')?.report);
  if (!r || !r.length) { showMsg('2026_完整报告.txt', '这次还没有完整报告。', '聊完后点 ③ 灵魂，MOSS 会同时写好存档卡和完整报告。'); return; }
  cardReport = r;
  const box = $('.js-report'); box.innerHTML = '';
  const hd = document.createElement('div'); hd.className = 'hd';
  hd.textContent = `2026 人生存档 · 完整报告 —— ${$('.js-ac-who').textContent} · ${$('.js-ac-date').textContent}`;
  box.append(hd);
  r.forEach(sec => {
    const h = document.createElement('h3'); h.textContent = '■ ' + (sec.title || ''); box.append(h);
    String(sec.body || '').split(/\n+/).forEach(par => { if (!par.trim()) return; const p = document.createElement('p'); p.textContent = par.trim(); box.append(p); });
  });
  openWin('w-report'); box.scrollTop = 0;
}
function reportText() {
  const r = cardReport || [];
  return '2026 人生存档 · 完整报告\n\n' + r.map(x => `■ ${x.title}\n${x.body}`).join('\n\n');
}
function fitCard() {
  const stage = $('.js-card-stage'), sc = $('.js-card-scale');
  const k = Math.max(0.2, Math.min((stage.clientWidth - 16) / 720, (stage.clientHeight - 16) / 960));
  sc.style.width = 720 * k + 'px'; sc.style.height = 960 * k + 'px';
  $('.js-acard').style.transform = `scale(${k})`;
}
function shrinkCard() {
  const c = $('.js-acard');
  let k = 1; c.style.setProperty('--k', k);
  while (c.scrollHeight > 962 && k > 0.72) { k -= 0.04; c.style.setProperty('--k', k.toFixed(2)); }
}
function closeCard() { if (E.on) finishEnding(); closeWin('w-card'); restorePersonalCard(); S.cardPending = false; clearTimeout(S.cardTimer); }

async function exportCard() {
  if (!window.html2canvas) { toast('导出组件还在加载，稍等一秒再点'); return; }
  savePersonalCard();
  const src = $('.js-acard');
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:720px;height:960px;';
  const clone = src.cloneNode(true);
  clone.style.transform = 'none';
  clone.classList.remove('print-in'); clone.classList.add('exporting');
  const so = $$('svg, svg *', src), sc = $$('svg, svg *', clone);
  so.forEach((el, i) => {
    const cs = getComputedStyle(el); const t = sc[i]; if (!t) return;
    ['fill', 'stroke', 'opacity', 'color'].forEach(p => { const v = cs.getPropertyValue(p); if (v) t.style.setProperty(p, v); });
  });
  // html2canvas 不支持 object-fit：封面换成 background-size: cover
  const pc = clone.querySelector('.js-ac-photo'), po = src.querySelector('.js-ac-photo');
  if (pc && po) { const im = document.createElement('img'); im.src = po.toDataURL('image/png'); im.style.cssText = 'display:block;width:100%;image-rendering:pixelated;'; pc.replaceWith(im); }
  clone.querySelectorAll('.ac-mod, .js-ac-keys span, .js-ac-stamp').forEach(e => e.classList.add('in'));
  clone.classList.remove('reveal');
  holder.append(clone); document.body.append(holder);
  busy(true);
  try {
    const canvas = await window.html2canvas(clone, { scale: 2.5, backgroundColor: null, useCORS: true, logging: false, width: 720, height: 960 });
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url; a.download = `2026人生存档卡-${fmtDate(new Date()).replace(/\./g, '')}.png`;
    document.body.append(a); a.click(); a.remove();
    if (/iPhone|iPad|iPod|Android|MicroMessenger|XiaoHongShu|discover/i.test(navigator.userAgent)) {
      $('.js-export-img').src = url; $('.js-export').hidden = false;
    } else toast('已保存 1800×2400 高清存档卡 ♡');
    tone(988, 0.12); tone(1318, 0.2, 'square', 0.03, 0.1);
  } catch (e) {
    console.error(e); showMsg('保存图片', '保存失败了。', String(e.message || e), 'err');
  } finally { holder.remove(); busy(false); }
}

/* ======================= 幕 4：摄像头 / 照片 ======================= */
const vision = {
  active: null, stream: null, photo: null, photoEl: null, sentPhoto: false,
  enc: null, timer: null, n: 0, canvas: document.createElement('canvas'),
  looking: 0, openedAt: 0,
  show(kind) {
    ensureMain();
    openWin('w-vis', { sound: !$('#w-vis').classList.contains('open') });
    $('.js-vis-title').textContent = kind === 'camera' ? '摄像头 - LIVE' : kind === 'photo' ? '今年照片' : '摄像头';
  },
  async openCamera() {
    this.show('camera');
    try {
      if (!this.stream) this.stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } });
    } catch (e) { showMsg('摄像头', '没拿到摄像头权限。', '可以改用 选照片…，直接选一张今年的照片给它看。', 'warn'); return; }
    const v = $('.js-video');
    v.srcObject = this.stream; v.hidden = false; v.classList.add('mirror');
    $('.js-photo').hidden = true; $('.js-vf-empty').hidden = true;
    this.active = 'camera'; this.openedAt = performance.now();
    $('.js-vis-note').textContent = '画面实时给 MOSS 看 · 定格 存成存档卡封面';
    this.startStream();
    this.scheduleAutoLook(LOOK_CAMERA, BELA ? 5500 : 4200); // 博主模式多等 1 秒，留时间举照片
  },
  closeCamera() {
    if (this.stream) { this.stream.getTracks().forEach(t => t.stop()); this.stream = null; }
    $('.js-video').srcObject = null; $('.js-video').hidden = true;
  },
  async setPhoto(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const img = await loadImg(await readAsDataURL(file));
    this.photo = downscale(img, 1600, 0.9);
    this.photoEl = await loadImg(this.photo);
    this.sentPhoto = false;
    this.closeCamera();
    this.show('photo');
    const p = $('.js-photo'); p.src = this.photo; p.hidden = false;
    $('.js-vf-empty').hidden = true;
    this.active = 'photo'; this.openedAt = performance.now();
    $('.js-vis-note').textContent = '这张照片会成为《2026 人生存档卡》的封面';
    applyCardPhoto();
    if (S.phase === 'ready') { this.startStream(); setTimeout(() => this.look(), 700); }
    else toast('照片已放进存档 ♡ 开始语音深聊后，MOSS 会看着它聊');
  },
  snap() {
    if (this.active !== 'camera' || !this.stream) { showMsg('摄像头', '先打开摄像头，再定格。'); return; }
    const v = $('.js-video'), c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    const x = c.getContext('2d'); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(v, 0, 0);
    this.photo = c.toDataURL('image/jpeg', 0.9); this.photoEl = null;
    const f = $('.vf-flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
    tone(1760, 0.04, 'square', 0.03); tone(880, 0.1, 'square', 0.03, 0.05);
    applyCardPhoto();
    toast('已定格 ♡ 存为《2026 人生存档卡》封面');
  },
  frameDataURL(maxSide = 768) {
    if (this.active === 'photo' && this.photoEl) return downscale(this.photoEl, maxSide, 0.82);
    const v = $('.js-video'); if (!v.videoWidth) return null;
    const k = Math.min(1, maxSide / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82);
  },
  // 把当前画面作为一张图发给 MOSS（照片只发一次）
  sendFrame() {
    const img = this.frameDataURL();
    if (!img || (this.active === 'photo' && this.sentPhoto)) return false;
    send({ action: 'conversation.item.create', item: { type: 'message', role: 'user', content: [
      { type: 'input_text', text: this.active === 'photo' ? '（我在页面上放了一张今年的照片）' : '（这是我镜头里的画面）' },
      { type: 'input_image', image_url: img },
    ] } });
    if (this.active === 'photo') this.sentPhoto = true;
    return true;
  },
  look(instr) {
    if (S.phase !== 'ready') { showMsg('摄像头', '还没连上 MOSS。', '先点 ① 倾听，再让它看。'); return; }
    if (!this.active) { showMsg('摄像头', '还没有画面。', '先打开摄像头，或者选一张照片。'); return; }
    this.sendFrame();
    respond(instr || (this.active === 'photo' ? LOOK_PHOTO : LOOK_CAMERA), false);
    this.looking = performance.now() + 2500;
    $('.js-eye').hidden = false; setTimeout(() => ($('.js-eye').hidden = true), 3000);
  },
  scheduleAutoLook(instr, ms) {
    if (!cfg.autoLook) return;
    const opened = this.openedAt;
    setTimeout(() => {
      if (this.openedAt !== opened || !this.active || S.phase !== 'ready') return;
      if (S.lastResponseAt > opened || audio.aiPlaying() || userSpeaking(performance.now())) return;
      this.look(instr);
    }, ms);
  },
  // 连续视觉帧：VP8 编码后按 tagged-v1 协议推给 MOSS（0x05 + 采集时间 + flags + 数据）
  startStream() {
    this.stopStream(true);
    if (S.phase !== 'ready' || !S.videoCodec || !('VideoEncoder' in window) || !this.active) return;
    const codecMap = { vp8: 'vp8', vp9: 'vp09.00.10.08', h264: 'avc1.42E01F' };
    const codec = codecMap[S.videoCodec] || 'vp8';
    const src = this.active === 'photo' ? this.photoEl : $('.js-video');
    const sw = src.videoWidth || src.naturalWidth || 1280, sh = src.videoHeight || src.naturalHeight || 720;
    const k = Math.min(1, 768 / Math.max(sw, sh));
    const w = Math.max(16, Math.round(sw * k / 2) * 2), h = Math.max(16, Math.round(sh * k / 2) * 2);
    this.canvas.width = w; this.canvas.height = h;
    const cx = this.canvas.getContext('2d');
    try {
      this.enc = new VideoEncoder({
        output: chunk => {
          const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
          const pkt = new Uint8Array(10 + data.length), dv = new DataView(pkt.buffer);
          pkt[0] = 0x05;
          dv.setBigUint64(1, BigInt(Math.max(0, Math.round((performance.now() - S.t0) * 16))), true);
          pkt[9] = chunk.type === 'key' ? 1 : 0;
          pkt.set(data, 10);
          sendBin(pkt.buffer);
        },
        error: e => { console.warn('video encoder', e); this.stopStream(); },
      });
      const conf = { codec, width: w, height: h, bitrate: 600_000, framerate: 2, latencyMode: 'realtime' };
      if (codec.startsWith('avc1')) conf.avc = { format: 'annexb' };
      this.enc.configure(conf);
    } catch (e) { console.warn('VideoEncoder 不可用', e); this.enc = null; return; }
    send({ action: 'video.state', source: 'camera', enabled: true });
    this.n = 0;
    const tick = () => {
      if (!this.enc || this.enc.state !== 'configured') return;
      try {
        const s = this.active === 'photo' ? this.photoEl : $('.js-video'); if (!s) return;
        if (this.active === 'camera') { cx.save(); cx.translate(w, 0); cx.scale(-1, 1); cx.drawImage(s, 0, 0, w, h); cx.restore(); }
        else cx.drawImage(s, 0, 0, w, h);
        const frame = new VideoFrame(this.canvas, { timestamp: Math.round(performance.now() * 1000) });
        if (this.enc.encodeQueueSize < 3) this.enc.encode(frame, { keyFrame: this.n % 8 === 0 });
        frame.close(); this.n++;
      } catch (e) { log('frame', e); }
    };
    tick();
    this.timer = setInterval(tick, 500);
  },
  stopStream(silent) {
    clearInterval(this.timer); this.timer = null;
    if (this.enc) { try { this.enc.close(); } catch {} this.enc = null; if (!silent || S.phase === 'ready') send({ action: 'video.state', source: 'camera', enabled: false }); }
  },
  close() { this.stopStream(); this.closeCamera(); this.active = null; closeWin('w-vis'); },
};
function readAsDataURL(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); }); }
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
function downscale(img, max, q) {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}

/* ======================= 连接按钮 / 计时 ======================= */
function renderConnect() {
  const b = $('.js-connect'), t = $('.js-connect-t'), mic = $('.js-mic');
  b.classList.toggle('live', S.phase === 'ready');
  b.classList.toggle('busy', S.phase === 'connecting');
  t.textContent = S.phase === 'ready' ? '结束对话' : S.phase === 'connecting' ? '正在连接…' : '开始语音深聊';
  mic.disabled = S.phase !== 'ready';
  mic.classList.toggle('off', !S.micOn);
  mic.textContent = S.micOn ? '🎙 麦克风' : '🔇 已静音';
}
function tickTimer() {
  if (S.phase !== 'ready' || !$('.js-timer')) return;
  const s = Math.floor((performance.now() - S.t0) / 1000);
  $('.js-timer').textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}
function toggleMic() {
  if (S.phase !== 'ready') return;
  S.micOn = !S.micOn;
  send({ action: 'mic_state', enabled: S.micOn });
  renderConnect();
}

/* ======================= 离线演示（?demo=1，无需 Key） ======================= */
const demo = {
  on: false, t0: 0,
  script: [
    [0, () => { setMode(1); upsertUtter('a1', 'ai', BELA_SCRIPT.q1, true); }, 'ai', 4200],
    [4600, () => upsertUtter('u1', 'you', '有……去年我裸辞了，本来是想当健身教练的，结果……', true), 'you', 3000],
    [7800, () => {}, 'wait', 2900],
    [10700, () => upsertUtter('u1', 'you', '有……去年我裸辞了，本来是想当健身教练的，结果阴差阳错变成了 AI 博主。', true), 'you', 2600],
    [13800, () => { setMode(2); upsertUtter('a2', 'ai', BELA_SCRIPT.roast, true); }, 'ai', 2800],
    [16700, () => {}, 'ack', 1700],
    [18400, () => {}, 'ai', 1400],
    [19800, () => { upsertUtter('a2', 'ai', '你裸辞初衷是想慢下来照顾自己，先是去健身训练营狂练——', true); upsertUtter('u2', 'you', '不是不是，我不是不敢停……', true); }, 'cut', 2400],
    [22400, () => upsertUtter('a3', 'ai', '嗯，这一点很关键。那我们接着刚才往下捋：你拿回来的时间，现在花在哪里了？', true), 'ai', 4000],
  ],
  start() {
    this.on = true; this.t0 = performance.now();
    ensureMain();
    this.script.forEach(([at, fn]) => setTimeout(fn, at + 400));
    setTimeout(() => { this.on = false; }, 27500);
  },
  stateAt(now) {
    const t = now - this.t0 - 400; let cur = null;
    for (const s of this.script) if (t >= s[0] && t < s[0] + s[3]) cur = s;
    return cur ? [cur[2], t - cur[0]] : ['idle', 0];
  },
  levels() {
    const [st] = this.stateAt(performance.now());
    const r = () => 0.25 + Math.random() * 0.6;
    return [st === 'you' || st === 'cut' ? r() : st === 'ack' ? r() * 0.4 : 0, st === 'ai' || st === 'ack' ? r() : 0];
  },
  render() {
    const [st, dt] = this.stateAt(performance.now());
    const map = {
      ai: ['ai', '● 边说边听中'], you: ['you', '● 正在听你说'], ack: ['ack', '● 听到附和 · 不断流'],
      cut: ['cut', '⚡ 已接住插话'], idle: ['wait', '● 在听 · 随时开口'],
      wait: ['wait', `● 静候思考中（未抢话）<span class="sec">${(1.2 + dt / 1000).toFixed(1)}s</span>`],
    };
    setChip(...map[st]);
    if (st === 'cut' && dt < 120) { const ly = $('.paper'); ly.classList.remove('flash'); void ly.offsetWidth; ly.classList.add('flash'); }
  },
};

/* ======================= 事件 ======================= */
const actions = {
  'hook-start': () => startHook(),
  'hook-next': e => { mouseClick(); const n = e.target.closest('[data-next]').dataset.next; if (!document.getElementById(n).classList.contains('open')) hookDialog(n); },
  'open-archive': openArchive,
  later: (e) => later(e.target.closest('.win')),
  'replay-hook': () => { $('#startmenu').hidden = true; playHook(); },
  start: () => { const m = $('#startmenu'); m.hidden = !m.hidden; $('.start').classList.toggle('on', !m.hidden); thunk(); },
  connect: () => (S.phase === 'idle' ? (setMode(1), connect({ opening: true })) : S.phase === 'ready' ? openWin('w-end') : null),
  'end-go': () => { closeWin('w-end'); hangup(); },
  'mic-go': () => { closeWin('w-mic'); const f = S.afterMic; S.afterMic = null; if (f) f(); },
  'toggle-mic': toggleMic,
  'toggle-auto': e => { setAutoMode(e.target.checked); toast(cfg.autoMode ? '已开启自动切换：MOSS 会随聊天深入自己换模式' : '已关闭自动切换：模式由你手动点'); },
  'save-key': () => {
    const k = $('.js-key-input').value.trim();
    if (!k) { showMsg('MOSS_API_KEY.cfg', '先填入 MOSS API Key。', '', 'warn'); return; }
    if ($('.js-key-remember').checked) store.set('key', k); else { store.del('key'); S.sessionKey = k; }
    closeWin('w-key');
    S.micAsked = true; // 刚点过“连接”，就直接开麦
    const f = S.afterKey; S.afterKey = null;
    if (f) f(); else toast('Key 已保存 ♡');
  },
  'clear-key': () => { store.del('key'); S.sessionKey = ''; $('.js-key-input').value = ''; toast('已清除这台电脑上保存的 Key'); },
  'save-settings': () => {
    cfg.who = $('.js-who-input').value.trim();
    cfg.age = Number($('.js-age-input').value) || 0;
    if (cfg.age && !cfg.who) cfg.who = `${cfg.age} 岁的我`;
    cfg.autoLook = $('.js-auto-look').checked;
    cfg.scan = $('.js-scan').checked;
    cfg.wall = $('.js-wall').value; store.set('wall', cfg.wall); setWallpaper();
    store.set('who', cfg.who); store.set('age', cfg.age); store.set('autoLook', cfg.autoLook); store.set('scan', cfg.scan);
    screenEl.classList.toggle('noscan', !cfg.scan);
    applyWho(); closeWin('w-settings');
  },
  camera: () => vision.openCamera(),
  photo: () => { vision.show(vision.active === 'camera' ? 'camera' : 'photo'); if (!vision.active) $('.js-file-main').click(); },
  'pick-photo': () => $('.js-file-main').click(),
  'close-vision': () => vision.close(),
  snap: () => vision.snap(),
  look: () => vision.look(),
  card: () => openCard(),
  'close-card': closeCard,
  'card-photo': () => $('.js-file-main').click(),
  'regen-card': () => { if (S.phase !== 'ready') { showMsg('2026_人生存档卡', '还没连上 MOSS。', '先开始语音深聊，才能让 MOSS 重新写卡。'); return; } closeCard(); startClosing(); },
  'archive-go': () => { closeWin('w-archive'); startClosing(); },
  'export-card': exportCard,
  'open-report': openReport,
  'copy-report': () => { navigator.clipboard?.writeText(reportText()).then(() => toast('完整报告已复制'), () => toast('复制失败，请手动选中复制')); },
  'close-export': () => { $('.js-export').hidden = true; },
};
let lastClick = { el: null, t: 0 };
document.addEventListener('click', e => {
  const t = e.target;
  // 开始菜单：点外面就收起
  if (!t.closest('#startmenu') && !t.closest('.start')) { $('#startmenu').hidden = true; $('.start').classList.remove('on'); }
  // 桌面图标：单击选中，双击打开（竖屏单击就打开）
  const icon = t.closest('.icon');
  $$('.icon').forEach(i => i.classList.toggle('sel', i === icon));
  if (icon) {
    const now = Date.now();
    const dbl = lastClick.el === icon && now - lastClick.t < 450;
    lastClick = { el: icon, t: now };
    if (dbl || V.portrait) { if (icon.dataset.open) openWin(icon.dataset.open); else actions[icon.dataset.act]?.(e); lastClick.el = null; }
    mouseClick();
    return;
  }
  const task = t.closest('[data-task]');
  if (task) { const w = document.getElementById(task.dataset.task); if (w === topWin()) { w.dataset.min = '1'; w.style.display = 'none'; if (w.id === 'w-vis') relayoutMain(); const n = topWin(); n ? focusWin(n) : renderTasks(); } else focusWin(w); thunk(); return; }
  const w = t.closest('.win'); if (w && w.classList.contains('open')) focusWin(w);
  const ct = t.closest('[data-ct]'); if (ct) { thunk(); setCardTheme(ct.dataset.ct); return; }
  const pz = t.closest('[data-preset]'); if (pz) { $('#startmenu').hidden = true; preset(Number(pz.dataset.preset)); return; }
  const mood = t.closest('[data-mood]'); if (mood) { thunk(); chooseMood(mood.dataset.mood); return; }
  if (t.closest('[data-min]')) { w.dataset.min = '1'; w.style.display = 'none'; const n = topWin(); n ? focusWin(n) : renderTasks(); return; }
  if (t.closest('[data-close]')) { thunk(); if (w.id === 'w-mic') S.afterMic = null; closeWin(w); return; }
  const op = t.closest('[data-open]'); if (op) { $('#startmenu').hidden = true; openWin(op.dataset.open); if (op.dataset.open === 'w-settings') fillSettings(); return; }
  const el = t.closest('[data-act]');
  if (el && actions[el.dataset.act]) { e.preventDefault(); if (el.closest('#startmenu')) $('#startmenu').hidden = true; actions[el.dataset.act](e); }
});
function fillSettings() {
  $('.js-who-input').value = cfg.who; $('.js-age-input').value = cfg.age || '';
  $('.js-auto-look').checked = !!cfg.autoLook; $('.js-scan').checked = !!cfg.scan; $('.js-wall').value = cfg.wall;
}
$('.js-key-input').addEventListener('keydown', e => e.key === 'Enter' && actions['save-key']());
$$('.js-auto-mode').forEach(x => x.addEventListener('change', e => actions['toggle-auto'](e)));
$('.js-file-main').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) vision.setPhoto(f); });
$('.js-acard').addEventListener('input', e => { if (e.target.closest('.js-ac-who')) $('.js-ac-who').dataset.edited = '1'; savePersonalCard(); shrinkCard(); });

// 拖入照片
let dragDepth = 0;
window.addEventListener('dragenter', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { dragDepth++; $('.drop-mask').hidden = false; } });
window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('.drop-mask').hidden = true; } });
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => {
  e.preventDefault(); dragDepth = 0; $('.drop-mask').hidden = true;
  const f = [...(e.dataTransfer?.files || [])].find(x => x.type.startsWith('image/'));
  if (f) vision.setPhoto(f);
});

// 键盘
window.addEventListener('keydown', e => {
  const tgt = e.target;
  if (tgt.closest && tgt.closest('input, textarea, [contenteditable="true"]')) return;
  if (e.altKey && e.code === 'KeyD') { e.preventDefault(); previewBelaCard(); openCard(); return; } // 隐藏实拍辅助
  if (e.altKey && e.code === 'KeyE') { e.preventDefault(); ensureMain(); rehearseEnding(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if ($('#w2').classList.contains('open') && !$('#w3').classList.contains('open') && (k === 'y' || k === 'n')) { chooseMood(k === 'y' ? '开心' : '不太开心'); return; }
  if (e.key === 'Escape') { const w = topWin(); if (w && w.id !== 'w-main') { w.id === 'w-card' ? closeCard() : closeWin(w); } $('#startmenu').hidden = true; return; }
  if (e.key === 'Enter') { const w = topWin(); const d = w && w.querySelector('.btns .b.def'); if (d && !d.disabled) { e.preventDefault(); d.click(); } return; }
  if ($('#w-card').classList.contains('open') && k === 's') { exportCard(); return; }
  if (BELA && e.key === '4' && S.phase === 'ready') { say(BELA_SCRIPT.photoAsk, true); return; } // 博主实拍：毒舌之后问要照片
  if (['1', '2', '3'].includes(e.key)) { preset(Number(e.key)); return; }
  if (e.code === 'Space' && S.phase === 'ready') { e.preventDefault(); toggleMic(); return; }
  if (k === 'c') actions.camera();
  if (k === 'p') actions['pick-photo']();
  if (k === 'r') actions['replay-hook']();
});
window.addEventListener('resize', fitScreen);

/* ======================= 启动 ======================= */
(async function boot() {
  screenEl.classList.toggle('noscan', !cfg.scan);
  setWallpaper();
  $$('img[data-art]').forEach(img => loadArt(img, img.dataset.art));
  applyWho();
  buildCalendar();
  fitScreen();
  tickClock(); setInterval(tickClock, 1000);
  setCardTheme(params.get('card') || store.get('cardTheme', 'win'));
  $$('.js-auto-mode').forEach(x => (x.checked = cfg.autoMode));
  const saved = BELA ? null : store.get('card');
  if (BELA) fillCard(BELA_CARD); else if (saved && saved.pattern) fillCard(saved);
  try { const r = await fetch('config.json', { cache: 'no-store' }); if (r.ok) serverKey = !!(await r.json()).serverKey; } catch {}
  renderConnect();
  const loop = () => { if (demo.on) demo.render(); else renderState(); drawWave(); tickTimer(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  if (params.has('demo') || params.get('stage') === 'work') screenEl.classList.remove('preboot');
  if (params.has('demo')) { setTimeout(() => demo.start(), 200); }
  else if (params.get('stage') === 'work') { openWin('w-main', { sound: false }); resizeWave(); }
  else playHook();
})();
