// 相机设置、水平仪、动态短片、自己裁切、拼图
import { rotateFill, clone } from './photo.js';
const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

/* ---------- 设置 ---------- */
const BASE = { ratio: '3:4', timer: 0, torch: false, grid: true, level: false, touch: false, clip: false, raw: false, fav: 'auto', who: 'auto', direct: false, coach: true, strip: false, size: 'std', auto: true, ghost: true, score: true };
export const cfg = (() => { try { return { ...BASE, ...JSON.parse(localStorage.getItem('cp_cfg') || '{}') }; } catch { return { ...BASE }; } })();
cfg.torch = false; // 补光灯每次打开都是关的，免得突然亮
export const saveCfg = () => { try { localStorage.setItem('cp_cfg', JSON.stringify(cfg)); } catch { } };
export const RATIO = { '3:4': 3 / 4, '1:1': 1, '9:16': 9 / 16, '2:3': 2 / 3 };
/** rows: [{ k, name, note, opts:[[值,字]] } 或 { k, name, note }（开关）] */
export function sheet(box, rows, onSet) {
  box.innerHTML = ''; const top = el('div', 'st'), x = el('button', 'ic'); top.append(el('b', '', '相机设置'), x); x.setAttribute('aria-label', '关闭设置'); x.innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'; x.onclick = () => { box.hidden = true; }; box.append(top);
  for (const r of rows) {
    const d = el('div', 'sr' + (r.opts ? ' o' : '')), t = el('div', 'sn'); t.append(el('span', '', r.name)); if (r.note) t.append(el('small', '', r.note)); d.append(t);
    if (r.opts) { const g = el('div', 'sg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', r.name); for (const [v, n] of r.opts) { const b = el('button', '', n); b.dataset.v = v; b.setAttribute('aria-pressed', r.get() === v); b.onclick = () => { onSet(r.k, v); for (const q of g.children) q.setAttribute('aria-pressed', q === b); }; g.append(b); } d.append(g); }
    else { const b = el('button', 'sw'); b.setAttribute('role', 'switch'); b.setAttribute('aria-label', r.name); b.setAttribute('aria-checked', !!r.get()); b.append(el('i')); b.onclick = async () => { const v = await onSet(r.k, b.getAttribute('aria-checked') !== 'true'); b.setAttribute('aria-checked', !!v); }; d.append(b); } box.append(d);
  }
  box.hidden = false;
}

/* ---------- 手机端得平不平、仰俯多少 ---------- */
export const tilt = { on: false, roll: 0, up: 0 };
export const feel = e => { const g = e.accelerationIncludingGravity; if (!g || g.y == null) return; const s = (Math.abs(g.y) > Math.abs(g.x) ? g.y : g.x) < 0 ? -1 : 1, x = g.x * s, y = g.y * s, z = g.z * s, n = Math.hypot(x, y); if (n < 1.5) { tilt.on = false; return; }
  let r = Math.atan2(x, y) * 180 / Math.PI; r = ((r + 45) % 90 + 90) % 90 - 45; const u = -Math.atan2(z, n) * 180 / Math.PI, k = tilt.on ? .22 : 1; tilt.roll += (r - tilt.roll) * k; tilt.up += (u - tilt.up) * k; tilt.on = true; };
let felt = !!window.__ios; // 苹果 App 里由手机自己报，不用再问
export async function startTilt(ask) { // iPhone 要先点允许；安卓不用
  if (felt) return true; const M = window.DeviceMotionEvent; if (!M) return false;
  const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1); if (apple && M.requestPermission) { if (!ask) return false; try { if (await M.requestPermission() !== 'granted') return false; } catch { return false; } }
  window.addEventListener('devicemotion', feel); felt = true; return true;
}

/* ---------- 动态短片：快门前后各一点 ---------- */
export class Clip {
  constructor(stream) { this.parts = []; const T = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported?.(t)); if (!T) return; try { this.r = new MediaRecorder(stream, { mimeType: T, videoBitsPerSecond: 8e6 }); this.r.ondataavailable = e => e.data?.size && this.parts.push(e.data); this.t0 = performance.now(); this.r.start(); this.type = T.split(';')[0]; } catch { this.r = null; } }
  static get ok() { return !!window.MediaRecorder; }
  stop() { return new Promise(r => { if (!this.r || this.r.state === 'inactive') return r(null); const t = setTimeout(() => r(null), 20000); this.r.onstop = () => { clearTimeout(t); r(this.parts.length ? new Blob(this.parts, { type: this.type }) : null); }; try { this.r.stop(); } catch { r(null); } }); }
  drop() { try { if (this.r && this.r.state !== 'inactive') this.r.stop(); } catch { } this.parts = []; }
}

/* ---------- 自己裁：照片在框里拖动、双指放大 ---------- */
export const turned = (src, rot, ang) => { const W = src.naturalWidth || src.width, H = src.naturalHeight || src.height; let c = src; if (rot % 4) { const q = rot % 2; c = mk(q ? H : W, q ? W : H); const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(rot % 4 * Math.PI / 2); x.drawImage(src, -W / 2, -H / 2); } return ang ? rotateFill(c === src ? clone(src, W, H) : c, -ang) : c; };
export function cropper(src, init, done) {
  const box = $('crop'), cv = $('cropC'), x = cv.getContext('2d'), W0 = src.naturalWidth || src.width, H0 = src.naturalHeight || src.height, k0 = Math.min(1, 1400 / Math.max(W0, H0)), base = clone(src, W0 * k0, H0 * k0);
  let rot = init.rot || 0, ang = init.ang || 0, ar = init.ar || 3 / 4, img, f; // f 是裁切框，按照片宽高的比例记
  const fit = (cx = .5, cy = .5, s = 1) => { const a = img.width / img.height, w = Math.min(1, ar / a) * s, h = w * a / ar; f = { w, h }; f.x = clamp(cx - w / 2, 0, 1 - w); f.y = clamp(cy - h / 2, 0, 1 - h); };
  const make = () => { img = turned(base, rot, ang); }; make(); if (init.rect) { f = { ...init.rect }; ar = f.w * img.width / (f.h * img.height); } else fit();
  let V; const paint = () => {
    const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!r.width) return; if (cv.width !== Math.round(r.width * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); } const w = cv.width, h = cv.height, p = 22 * d, bw = Math.min(w - 2 * p, (h - 2 * p) * ar), bh = bw / ar, bx = (w - bw) / 2, by = (h - bh) / 2, z = bw / (f.w * img.width); V = { bw: bw / d, bh: bh / d };
    x.fillStyle = '#0d060e'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(img, bx - f.x * img.width * z, by - f.y * img.height * z, img.width * z, img.height * z);
    x.fillStyle = 'rgba(13,6,14,.66)'; x.beginPath(); x.rect(0, 0, w, h); x.rect(bx, by, bw, bh); x.fill('evenodd'); x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = d; x.beginPath(); for (const t of [1 / 3, 2 / 3]) { x.moveTo(bx + bw * t, by); x.lineTo(bx + bw * t, by + bh); x.moveTo(bx, by + bh * t); x.lineTo(bx + bw, by + bh * t); } x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 2.5 * d; x.strokeRect(bx, by, bw, bh);
  };
  const P = new Map(); let last; const mid = () => { const a = [...P.values()], n = a.length, cx = a.reduce((s, p) => s + p[0], 0) / n, cy = a.reduce((s, p) => s + p[1], 0) / n; return { cx, cy, d: n > 1 ? Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) : 0, n }; };
  const zoom = s => { const cx = f.x + f.w / 2, cy = f.y + f.h / 2, a = img.width / img.height, m = Math.min(1, ar / a), w = clamp(f.w * s, Math.max(m * .18, 320 / (img.width / k0)), m); f.w = w; f.h = w * a / ar; f.x = clamp(cx - f.w / 2, 0, 1 - f.w); f.y = clamp(cy - f.h / 2, 0, 1 - f.h); };
  cv.onpointerdown = e => { try { cv.setPointerCapture(e.pointerId); } catch { } P.set(e.pointerId, [e.clientX, e.clientY]); last = mid(); };
  cv.onpointermove = e => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, [e.clientX, e.clientY]); const m = mid(); if (m.n === last.n) { if (m.d && last.d) zoom(last.d / m.d); f.x = clamp(f.x - (m.cx - last.cx) / V.bw * f.w, 0, 1 - f.w); f.y = clamp(f.y - (m.cy - last.cy) / V.bh * f.h, 0, 1 - f.h); paint(); } last = m; };
  cv.onpointerup = cv.onpointercancel = e => { P.delete(e.pointerId); if (P.size) last = mid(); };
  cv.onwheel = e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.06 : .94); paint(); };
  const R = $('cropR'); R.innerHTML = ''; for (const [n, v] of [['3:4', 3 / 4], ['1:1', 1], ['4:5', 4 / 5], ['9:16', 9 / 16], ['4:3', 4 / 3], ['16:9', 16 / 9], ['原比例', 0]]) { const b = el('button', '', n); b.setAttribute('aria-pressed', Math.abs((v || W0 / H0) - ar) < .01); b.onclick = () => { ar = v || img.width / img.height; fit(f.x + f.w / 2, f.y + f.h / 2); for (const q of R.children) q.setAttribute('aria-pressed', q === b); paint(); }; R.append(b); }
  const A = $('cropA'), out = $('cropV'), deg = () => { out.textContent = (ang > 0 ? '+' : '') + ang + '°'; }; A.value = ang; deg(); A.oninput = () => { ang = +A.value; deg(); make(); paint(); };
  $('cropT').onclick = () => { rot = (rot + 1) % 4; make(); fit(); paint(); };
  const off = () => { box.hidden = true; window.removeEventListener('resize', paint); }; $('cropX').onclick = off; $('cropO').onclick = () => { off(); done({ rot, ang, rect: { ...f } }); };
  box.hidden = false; window.addEventListener('resize', paint); requestAnimationFrame(paint);
}

/* ---------- 拼图 ---------- */
// 每种排法：[列,行,宽,高]，按 6×8 的格子算
const G = {
  2: [[[0, 0, 3, 8], [3, 0, 3, 8]], [[0, 0, 6, 4], [0, 4, 6, 4]]],
  3: [[[0, 0, 4, 8], [4, 0, 2, 4], [4, 4, 2, 4]], [[0, 0, 6, 4], [0, 4, 3, 4], [3, 4, 3, 4]], [[0, 0, 2, 8], [2, 0, 2, 8], [4, 0, 2, 8]]],
  4: [[[0, 0, 3, 4], [3, 0, 3, 4], [0, 4, 3, 4], [3, 4, 3, 4]], [[0, 0, 6, 5], [0, 5, 2, 3], [2, 5, 2, 3], [4, 5, 2, 3]]],
  5: [[[0, 0, 3, 4], [3, 0, 3, 4], [0, 4, 2, 4], [2, 4, 2, 4], [4, 4, 2, 4]]],
  6: [[[0, 0, 2, 4], [2, 0, 2, 4], [4, 0, 2, 4], [0, 4, 2, 4], [2, 4, 2, 4], [4, 4, 2, 4]], [[0, 0, 4, 5], [4, 0, 2, 2.5], [4, 2.5, 2, 2.5], [0, 5, 2, 3], [2, 5, 2, 3], [4, 5, 2, 3]]],
  9: [Array.from({ length: 9 }, (_, i) => [i % 3 * 2, (i / 3 | 0) * 8 / 3, 2, 8 / 3])]
};
export const layouts = n => G[n] || [];
export function collage(imgs, L, W, gap) { // 人脸一般在上半边，裁的时候偏上
  const c = mk(W, W * 4 / 3), x = c.getContext('2d'), g = gap * W; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; const iw = W - g, ih = c.height - g;
  L.forEach(([a, b, w, h], i) => { const im = imgs[i]; if (!im) return; const X = g + a / 6 * iw, Y = g + b / 8 * ih, cw = w / 6 * iw - g, ch = h / 8 * ih - g, iW = im.naturalWidth || im.width, iH = im.naturalHeight || im.height, k = Math.max(cw / iW, ch / iH), sw = cw / k, sh = ch / k; x.drawImage(im, (iW - sw) / 2, (iH - sh) * .28, sw, sh, X, Y, cw, ch); }); return c;
}
export function maker(items, load, done) {
  const box = $('col'), cv = $('colC'), S = $('colS'), R = $('colR'); let pick = items.slice(-4), li = 0, gap = .014, ims = new Map(); const need = [2, 3, 4, 5, 6, 9];
  const valid = () => layouts(pick.length).length > 0, draw = async () => { const me = draw.n = (draw.n || 0) + 1; $('colO').disabled = !valid(); $('colM').textContent = valid() ? `选了 ${pick.length} 张` : pick.length < 2 ? '至少选 2 张' : pick.length > 9 ? '最多 9 张' : `再选 ${need.find(n => n > pick.length) - pick.length} 张，或去掉 1 张`; if (!valid()) return; for (const it of pick) if (!ims.has(it)) { const im = await load(it.out), k = Math.min(1, 700 / im.naturalHeight); ims.set(it, clone(im, im.naturalWidth * k, im.naturalHeight * k)); } if (me !== draw.n) return; const L = layouts(pick.length); li %= L.length; const c = collage(pick.map(i => ims.get(i)), L[li], 720, gap); cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); };
  const ui = () => { S.innerHTML = ''; for (const it of items) { const b = el('button'); b.style.backgroundImage = `url(${it.url})`; const i = pick.indexOf(it); b.setAttribute('aria-pressed', i >= 0); b.setAttribute('aria-label', '第 ' + (items.indexOf(it) + 1) + ' 张'); if (i >= 0) b.append(el('span', '', i + 1)); b.onclick = () => { i >= 0 ? pick.splice(i, 1) : pick.push(it); ui(); draw(); }; S.append(b); } };
  R.innerHTML = ''; const a = el('button', '', '换排法'), b = el('button', '', '白边'); a.onclick = () => { li++; draw(); }; b.setAttribute('aria-pressed', true); b.onclick = () => { gap = gap ? 0 : .014; b.setAttribute('aria-pressed', !!gap); draw(); }; R.append(a, b);
  $('colX').onclick = () => { box.hidden = true; }; $('colO').onclick = async () => { const o = $('colO'), t = o.textContent; o.textContent = '正在拼…'; o.disabled = true; try { const full = []; for (const it of pick) { const im = await load(it.out), k = Math.min(1, 1600 / im.naturalHeight); full.push(clone(im, im.naturalWidth * k, im.naturalHeight * k)); } const c = collage(full, layouts(pick.length)[li], 2400, gap); full.forEach(f => { f.width = 0; }); box.hidden = true; await done(c); } finally { o.textContent = t; o.disabled = false; } };
  ui(); box.hidden = false; draw(); S.scrollLeft = 1e5;
}
