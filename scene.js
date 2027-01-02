// 取景 AI：看一眼画面，算出最好看的取景框；手机移动时，让目标一直贴在原来的景物上
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), gs = (x, s) => Math.exp(-x * x / (2 * s * s));
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };

const blur = (a, w, h, r) => { // 两次方框模糊，够用又快
  const o = new Float32Array(a.length), t = new Float32Array(a.length);
  for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * w + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { t[y * w + x] = s / (2 * r + 1); s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = s / (2 * r + 1); s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
  return o;
};
const norm = a => { let m = 0, n = 1e9; for (const v of a) { if (v > m) m = v; if (v < n) n = v; } const k = 1 / (m - n || 1); return a.map(v => (v - n) * k); };

/** 画面里什么最抢眼。返回 0~1 的热度图 */
export function saliency(src, W, H, tap, flat) {
  const w = W >= H ? 128 : Math.round(128 * W / H), h = W >= H ? Math.round(128 * H / W) : 128, [c, x] = cv(w, h); x.drawImage(src, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, n = w * h, L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n), m = [0, 0, 0];
  for (let i = 0; i < n; i++) { const r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255; L[i] = r * .3 + g * .59 + b * .11; A[i] = (r - g) * 1.1; B[i] = (r + g) / 2 - b; }
  const l1 = blur(L, w, h, 1), a1 = blur(A, w, h, 2), b1 = blur(B, w, h, 2); for (let i = 0; i < n; i++) { m[0] += l1[i]; m[1] += a1[i]; m[2] += b1[i]; } m.forEach((v, i) => { m[i] = v / n; });
  const big = Math.round(Math.max(w, h) * .2), l2 = blur(L, w, h, big), a2 = blur(A, w, h, big), b2 = blur(B, w, h, big), e = new Float32Array(n);
  for (let y = 1; y < h - 1; y++) for (let q = 1; q < w - 1; q++) { const i = y * w + q; e[i] = Math.hypot(L[i + 1] - L[i - 1], L[i + w] - L[i - w]); }
  const ed = norm(blur(e, w, h, 5)), f = new Float32Array(n), cs = new Float32Array(n);
  for (let i = 0; i < n; i++) { f[i] = Math.hypot((l1[i] - m[0]) * .8, (a1[i] - m[1]) * 2, (b1[i] - m[2]) * 1.5); cs[i] = Math.hypot((l1[i] - l2[i]) * .9, (a1[i] - a2[i]) * 2, (b1[i] - b2[i]) * 1.5); }
  const F = norm(f), C = norm(cs), S = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) { const i = y * w + q, u = q / w, v = y / h, pr = flat ? 1 : .45 + .55 * gs(Math.hypot((u - .5) * .9, v - .52), .32), t = tap ? .12 + gs(Math.hypot((u - tap[0]) * w / h, v - tap[1]), .13) * 1.6 : 1; S[i] = (F[i] * .35 + C[i] * .75) * (.45 + .55 * ed[i]) * pr * t; }
  return { s: norm(blur(S, w, h, 2)), w, h, L, e };
}

/** 横贯画面的长线（海平线、桌沿、地平线）在多高，没有就是 null */
export function horizon({ L, w, h }) {
  let best = 0, at = null; const r = 2;
  for (let y = Math.round(h * .12); y < h * .88; y++) { let pos = 0, neg = 0, n = 0; for (let x = 0; x < w; x += 2) { const g = L[(y + r) * w + x] - L[(y - r) * w + x]; if (g > .07) pos++; else if (g < -.07) neg++; n++; } const k = Math.max(pos, neg) / n; if (k > best) { best = k; at = y / h; } }
  return best > .68 ? at : null;
}

const NAMES = ['远景', '中景', '近景'];
/** 给出远、中、近几种取景框（0~1 坐标，可以稍微超出画面 = 要把手机挪过去），最好的放第一个 */
export function compose(src, W, H, { tap = null, aspect = null } = {}) {
  const M = saliency(src, W, H, tap), { s, w, h } = M, hz = horizon(M), n = w * h; let tot = 0; for (const v of s) tot += v;
  // 积分图，快速算任意框里有多少“看点”
  const I = new Float32Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r += s[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + r; } }
  const sum = (l, t, r, b) => { l = clamp(Math.round(l * w), 0, w); r = clamp(Math.round(r * w), 0, w); t = clamp(Math.round(t * h), 0, h); b = clamp(Math.round(b * h), 0, h); return I[b * (w + 1) + r] - I[t * (w + 1) + r] - I[b * (w + 1) + l] + I[t * (w + 1) + l]; };
  // 主体：最热那一团的中心和范围
  const srt = Float32Array.from(s).sort(), th = Math.max(.42, srt[Math.floor(n * .88)]), lab = new Int32Array(n); let blob = null, id = 0; const st = [];
  for (let i = 0; i < n; i++) { if (lab[i] || s[i] < th) continue; id++; let m = 0, mx = 0, my = 0, l = w, r = 0, t = h, b = 0; st.push(i); lab[i] = id; while (st.length) { const j = st.pop(), x = j % w, y = (j / w) | 0, v = s[j]; m += v; mx += x * v; my += y * v; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); for (const q of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1]) if (q >= 0 && !lab[q] && s[q] >= th) { lab[q] = id; st.push(q); } } if (!blob || m > blob.m) blob = { m, x: mx / m / w, y: my / m / h, l: l / w, r: (r + 1) / w, t: t / h, b: (b + 1) / h }; }
  const sub = blob || { x: .5, y: .5, l: .3, r: .7, t: .3, b: .7, m: 0 };
  if (blob) { // 塔、雕像、树这类竖着的东西，顺着往上找到真正的顶，别切头
    const c0 = Math.round(sub.x * w), hw = Math.max(2, Math.round(w * .05)); let y = Math.round(sub.t * h), gap = 0, top = y; const row = y => { let m = 0; for (let x = Math.max(1, c0 - hw); x < Math.min(w - 1, c0 + hw); x++) m = Math.max(m, M.e[y * w + x]); return m; };
    while (y > 1 && gap < 4) { y--; if (row(y) > .09) { top = y; gap = 0; } else gap++; } const t2 = Math.max(0, top / h - .075); if (sub.t - t2 > .09 && top > h * .03) { sub.y = (sub.y * 2 + (t2 + sub.b) / 2) / 3; sub.t = t2; }
  } if (tap) { sub.x = sub.x * .5 + tap[0] * .5; sub.y = sub.y * .5 + tap[1] * .5; }
  // 左右像不像镜像：像的话放正中更好看
  let sym = 0; { let a = 0, k = 0; for (let y = 0; y < h; y += 3) for (let x = 0; x < w / 2; x += 3) { a += Math.abs(M.L[y * w + x] - M.L[y * w + w - 1 - x]); k++; } sym = a / k < .07 ? 1 : 0; }
  const ax = aspect ? Math.min(1, aspect * H / W) : 1, ay = aspect ? Math.min(1, W / H / aspect) : 1, tiers = [[.96, .84], [.72, .64], [.54, .47]], out = [];
  tiers.forEach((T, ti) => { let best = null; for (const k of T) {
    const fw = ax * k, fh = ay * k, over = ti ? .04 : .1, [x0, x1] = [-over, 1 + over - fw], [y0, y1] = [-over, 1 + over - fh];
    for (let yi = 0; yi <= 14; yi++) for (let xi = 0; xi <= 14; xi++) {
      const x = x0 + (x1 - x0) * xi / 14, y = y0 + (y1 - y0) * yi / 14, u = (sub.x - x) / fw, v = (sub.y - y) / fh; if (u < .08 || u > .92 || v < .08 || v > .92) continue;
      const third = Math.max(...[1 / 3, 2 / 3].flatMap(p => [1 / 3, 2 / 3].map(q => gs(Math.hypot(u - p, (v - q) * .9), .085)))), mid = gs(Math.hypot(u - .5, (v - .53) * .8), .085), vert = Math.max(gs(u - 1 / 3, .05), gs(u - 2 / 3, .05)) * gs(v - .5, .2) * .85;
      const wide = (sub.r - sub.l) / fw, place = Math.max((sym || tap || wide > .5 ? 1.08 : .86) * mid, wide > .5 ? .5 * third : third, wide > .5 ? 0 : vert), inside = sum(x, y, x + fw, y + fh) / tot;
      const hv = hz == null ? null : (hz - y) / fh, line = hv == null || hv < .05 || hv > .95 ? 0 : Math.max(gs(hv - 1 / 3, .05), gs(hv - 2 / 3, .05)) - .5 * gs(hv - .5, .05);
      const cut = Math.max(0, x - sub.l) + Math.max(0, sub.r - x - fw) + Math.max(0, y - sub.t) + Math.max(0, sub.b - y - fh), e = .03, edge = (sum(x, y, x + e, y + fh) + sum(x + fw - e, y, x + fw, y + fh) + sum(x, y, x + fw, y + e) + sum(x, y + fh - e, x + fw, y + fh)) / (2 * e * (fw + fh) * n), off = Math.max(0, -x) + Math.max(0, x + fw - 1) + Math.max(0, -y) + Math.max(0, y + fh - 1);
      const sc = place * 1.1 + inside * 1.0 + line * .45 - cut * 2.4 - edge * .9 - off * 1.6; if (!best || sc > best.sc) best = { x, y, w: fw, h: fh, sc, tier: ti };
    } } if (best) out.push({ ...best, name: NAMES[ti] }); });
  // 看点占多大，决定先推荐远、中还是近
  const size = Math.max((sub.r - sub.l) / ax, (sub.b - sub.t) / ay), want = tap ? 1 : size > .62 ? 0 : size > .34 ? 1 : hz != null ? 0 : 1;
  out.forEach(o => { o.sc -= Math.abs(o.tier - want) * .22; }); out.sort((a, b) => b.sc - a.sc); return { list: out, sub, hz };
}

/** 看一眼光线和颜色，用来推荐滤镜 */
export function mood(src) {
  const [c, x] = cv(48, 64); x.drawImage(src, 0, 0, 48, 64); const d = x.getImageData(0, 0, 48, 64).data; let r = 0, g = 0, b = 0, gr = 0, n = 0;
  for (let y = 0; y < 64; y++) for (let q = 0; q < 48; q++) { if (q > 14 && q < 34 && y > 14) continue; const i = (y * 48 + q) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; if (d[i + 1] > d[i] * 1.04 && d[i + 1] > d[i + 2] * 1.1) gr++; }
  return { bgMean: (r * .3 + g * .59 + b * .11) / n / 255, warm: (r + 1) / (b + 1), nature: gr / n };
}

/** 跟踪：手机移动以后，原来的景物跑到哪去了。返回相对起点的位移（0~1） */
export class Tracker {
  constructor(W, H) { this.w = W >= H ? 96 : Math.round(96 * W / H); this.h = W >= H ? Math.round(96 * H / W) : 96; [this.c, this.x] = cv(this.w, this.h); this.ref = null; this.off = [0, 0]; this.base = [0, 0]; this.bad = 0; }
  grab(v) { const { w, h } = this; this.x.drawImage(v, 0, 0, w, h); const d = this.x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h), o = new Float32Array(w * h); for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; o[i] = g[i] - (g[i - 1] + g[i + 1] + g[i - w] + g[i + w]) * .25 + (g[i + 1] - g[i - 1]) * .5 + (g[i + w] - g[i - w]) * .5; } return blur(o, w, h, 1); }
  reset(v) { this.ref = this.grab(v); this.off = [0, 0]; this.base = [0, 0]; this.bad = 0; this.vel = [0, 0]; }
  cost(f, dx, dy, st) { const { w, h, ref } = this; let s = 0, n = 0, e = 0; for (let y = Math.max(2, dy + 2); y < Math.min(h - 2, h + dy - 2); y += st) for (let x = Math.max(2, dx + 2); x < Math.min(w - 2, w + dx - 2); x += st) { const a = f[y * w + x], b = ref[(y - dy) * w + x - dx]; s += Math.abs(a - b); e += Math.abs(a) + Math.abs(b); n++; } return n < 40 ? 9 : s / (e || 1); }
  step(v) {
    if (!this.ref) this.reset(v); const f = this.grab(v), g = [Math.round(this.off[0] + this.vel[0]), Math.round(this.off[1] + this.vel[1])]; let b = [9, 0, 0];
    for (let dy = -12; dy <= 12; dy += 2) for (let dx = -12; dx <= 12; dx += 2) { const c = this.cost(f, g[0] + dx, g[1] + dy, 3); if (c < b[0]) b = [c, g[0] + dx, g[1] + dy]; }
    const m = [b[1], b[2]]; b = [9, 0, 0]; const C = {}; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const c = C[dx + ',' + dy] = this.cost(f, m[0] + dx, m[1] + dy, 2); if (c < b[0]) b = [c, dx, dy]; }
    const par = (l, c, r) => { const q = l + r - 2 * c; return q > 1e-6 ? clamp((l - r) / (2 * q), -.5, .5) : 0; }, at = (x, y) => C[x + ',' + y] ?? b[0], o = [m[0] + b[1] + par(at(b[1] - 1, b[2]), b[0], at(b[1] + 1, b[2])), m[1] + b[2] + par(at(b[1], b[2] - 1), b[0], at(b[1], b[2] + 1))];
    if (b[0] < .82) { this.vel = [(o[0] - this.off[0]) * .6, (o[1] - this.off[1]) * .6]; this.off = o; this.bad = 0; } else { this.bad++; this.vel = [0, 0]; }
    const r = { x: (this.base[0] + this.off[0]) / this.w, y: (this.base[1] + this.off[1]) / this.h, q: b[0], lost: this.bad > 14 };
    // 挪远了就把现在当新起点，接着往下跟
    if (b[0] < .7 && (Math.abs(this.off[0]) > this.w * .22 || Math.abs(this.off[1]) > this.h * .22)) { this.base = [this.base[0] + this.off[0], this.base[1] + this.off[1]]; this.ref = f; this.off = [0, 0]; }
    return r;
  }
}
