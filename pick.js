// 给照片打分、挑最好的、找出废片和差不多的照片。全部在手机里算
import { sharpness, findTilt } from './photo.js';
import { critique } from './critic.js';
import { grouping } from './crew.js';
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }, cl = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fit = (im, n) => { const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, k = Math.min(1, n / Math.max(W, H)), c = mk(W * k, H * k), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); return c; };
/** 一块地方清不清楚：把它放到固定大小，量最细的线条。1 是很清楚，0 是糊的 */
function crisp(im, x, y, w, h, n = 180) {
  const k = Math.min(1, n / w), c = mk(w * k, h * k), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, w, h, 0, 0, c.width, c.height); const W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data, L = new Float32Array(W * H); let m = 0; for (let i = 0; i < W * H; i++) { L[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; m += L[i]; } m /= W * H; c.width = 0;
  // 同一块再糊一遍，看少了多少细节：本来就糊的，再糊也差不多
  let a = 0, b = 0; for (let j = 2; j < H - 2; j++) for (let i = 2; i < W - 2; i++) { const p = j * W + i, g1 = Math.abs(L[p + 1] - L[p - 1]) + Math.abs(L[p + W] - L[p - W]), g4 = Math.abs(L[p + 2] - L[p - 2]) + Math.abs(L[p + 2 * W] - L[p - 2 * W]), l = Math.abs(4 * L[p] - L[p - 1] - L[p + 1] - L[p - W] - L[p + W]); a += l; b += g1 * .5 + g4 * .5; }
  return { v: a / Math.max(1, b), e: b / (W * H), m, k: w * k / w };
}
/** 打分。im 是成片，raw 是没修过的原图（清不清楚要看原图，磨过皮的不准），返回 { n 分数, good 优点, bad 毛病（第一条最要紧）, junk 是不是废片 } */
export async function score(im, ai, lab, raw = null) {
  const W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, c = fit(im, 1100), K = c.width / W, good = [], bad = [], put = (w, t, junk) => bad.push({ w, t, junk: !!junk }); let n = 82;
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lum = 0, hot = 0, dim = 0, N = 0; for (let i = 0; i < d.length; i += 28) { const l = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255; lum += l; if (l > .985) hot++; if (l < .035) dim++; N++; } lum /= N; hot /= N; dim /= N;
  const heads = grouping(await (ai.heads?.(c) ?? []), c.width, c.height), F = heads.length ? lab.each(c, heads).filter(Boolean) : []; let info = { lum, hot, dim, heads: heads.length };
  if (F.length) { // 有脸：先看脸
    let big = Math.max(...F.map(f => f.fw)), M = F.filter(f => f.fw > big * .55), A = [im, K, M]; if (raw) { const q = fit(raw, 1100), h = grouping(await (ai.heads?.(q) ?? []), q.width, q.height), G = h.length ? lab.each(q, h).filter(Boolean) : []; if (G.length) { const b = Math.max(...G.map(f => f.fw)); A = [raw, q.width / (raw.naturalWidth || raw.width), G.filter(f => f.fw > b * .55)]; } q.width = 0; }
    const S = A[2].map(f => { const X = f.pt.map(p => p[0]), Y = f.pt.map(p => p[1]), x = Math.min(...X) / A[1], y = Math.min(...Y) / A[1], w = f.fw / A[1], h = f.fh / A[1]; return crisp(A[0], x + w * .08, y + h * .12, w * .84, h * .5); }), v = Math.min(...S.map(s => s.v)), shut = M.filter(f => f.open < .42 && f.front > .35).length, smile = M.reduce((a, f) => a + (f.smile || 0), 0) / M.length; Object.assign(info, { v, open: M.map(f => +f.open.toFixed(2)), smile, fw: big / K });
    const big1 = big / K > 90; const lim = big / K > 150 ? .25 : .2; n += cl((v - .45) * 9, -2, 2); if (big1 && v < lim) put(44, '脸糊了', true); else if (big1 && v < lim + .05) put(12, '脸有点虚'); else if (v > .46) { n += 2; good.push('脸很清楚'); }
    if (shut) put(M.length > 1 ? 26 : 38, M.length > 1 ? `${shut} 个人闭眼了` : '闭眼了', true); else if (M.every(f => f.open > .7 && !f.glass)) { n += 1; good.push('眼睛有神'); }
    n += Math.min(1, smile * 1.3) * 5; if (smile > .45) good.push('笑得自然');
    const l = M.map(f => { const p = f.pt[4], q = f.fw * .22, e = c.getContext('2d').getImageData(cl(p[0] - q, 0, c.width - 2), cl(p[1] - q, 0, c.height - 2), Math.max(2, q * 2), Math.max(2, q * 2)).data; let a = 0, m = 0; for (let i = 0; i < e.length; i += 16) { a += e[i] * .3 + e[i + 1] * .59 + e[i + 2] * .11; m++; } return a / m / 255; }), lo = Math.min(...l), hi = Math.max(...l); info.face = lo; if (lo < .16) put(34, '脸太黑', true); else if (lo < .27) put(15, '脸有点暗'); else if (hi > .94) put(18, '脸太亮，没有细节'); else if (lo > .42) { n += 3; good.push('脸上的光好'); }
    for (const f of M) if (f.pt[152][1] > c.height * .985 || f.pt[234][0] < 0 || f.pt[454][0] > c.width) { put(36, '脸没拍全', true); break; } if (M.length === 1 && M[0].pt[10][1] < -c.height * .004 && M[0].fh < c.height * .5) put(12, '头顶切掉了');
  } else { const q = raw || im, w = (q.naturalWidth || q.width) / 4, h = (q.naturalHeight || q.height) / 4, T = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) T.push(crisp(q, i * w, j * h, w, h, 300)); T.sort((a, b) => b.e - a.e); const U = T.filter(t => t.e > 4), s = (U.length > 2 ? U : T.slice(0, 4)).sort((a, b) => b.v - a.v)[1]; info.e = s.e; /* 背景虚掉没关系，有一块清楚就行 */ info.v = s.v; if (s.v < .2) put(40, '整张糊了', true); else if (s.v < .27) put(12, '不够清楚'); else if (s.v > .42) { n += 3; good.push('很清楚'); } if (lum < .07) put(36, '太暗了', true); else if (lum < .15) put(10, '有点暗'); if (hot > .34) put(8, '太亮，没有细节'); }
  // 构图和姿势：听摄影师点评的，只扣一部分
  try { const r = heads.length > 1 ? null : critique(c, lab); if (r?.rows.length) { for (const q of r.rows) if (!q.ok) info[q.t] = 1; const has = k => r.rows.find(q => q.t === k && !q.ok); if (has('构图')) put(9, '构图可以更好'); else { n += 3; good.push('构图好'); } if (has('姿势') && !bad.some(b => /闭眼/.test(b.t))) put(5, '姿势有点僵'); else if (!has('姿势') && r.info) { n += 2; good.push('姿势好看'); } if (has('机位')) put(6, '机位偏高'); } else if (!heads.length) { const t = Math.abs(findTilt(c) || 0); if (t > 1.5) put(7, '画面歪了'); else { n += 2; good.push('画面端正'); } } } catch (e) { console.warn('score', e.message); }
  bad.sort((a, b) => b.w - a.w); bad.forEach((b, i) => { n -= b.w * (i ? .6 : 1); }); c.width = 0; return { n: Math.round(cl(n, 20, 99)), good: good.slice(0, 3), bad: bad.map(b => b.t).slice(0, 3), junk: bad.some(b => b.junk), info };
}
/** 认照片的指纹：16×16 的小图，去掉明暗色调的影响 */
export function print(im) { const c = mk(18, 18), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; const t = fit(im, 144); x.drawImage(t, 0, 0, 18, 18); t.width = 0; const d = x.getImageData(0, 0, 18, 18).data, v = new Float32Array(324); let m = 0; for (let i = 0; i < 324; i++) { v[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; m += v[i] / 324; } let s = 0; for (let i = 0; i < 324; i++) { v[i] -= m; s += v[i] * v[i]; } s = Math.sqrt(s) || 1; return Array.from(v, q => +(q / s).toFixed(4)); }
export const like = (a, b) => { // 手稍微动一下也算同一张：上下左右各挪一格再比
  let best = -1; for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { let s = 0, p = 0, q = 0; for (let y = 1; y < 17; y++) for (let x = 1; x < 17; x++) { const u = a[y * 18 + x], w = b[(y + dy) * 18 + x + dx]; s += u * w; p += u * u; q += w * w; } best = Math.max(best, s / Math.sqrt(p * q || 1)); } return best; };
/** 把差不多的照片放一组：同一阵子拍的、画面很像。同一张底片出的不同风格不算 */
export function groups(L) { // L: [{id, fp, src, sc}]
  const G = []; for (const q of [...L].sort((a, b) => a.id - b.id)) { const g = G.find(g => g.some(p => Math.abs(p.id - q.id) < 9e5 && (p.key === q.key || like(p.fp, q.fp) > .9))); g ? g.push(q) : G.push([q]); } return G.map(g => g.sort((a, b) => b.sc.n - a.sc.n || b.id - a.id));
}
