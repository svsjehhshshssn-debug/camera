// 找画面里的每一张脸，很小很远的也能找到。模型：YuNet（MIT 许可）
export const FN = 640;
/** 模型的 12 组输出 → [分数, x, y, w, h, 左右眼、鼻、左右嘴角] × 每张脸，坐标在 640 的方图里 */
export function faces(o, th = .6) {
  const R = []; for (const st of [8, 16, 32]) { const c = o['cls_' + st].data, b = o['obj_' + st].data, q = o['bbox_' + st].data, k = o['kps_' + st].data, n = FN / st;
    for (let i = 0; i < n * n; i++) { const s = Math.sqrt(Math.max(0, Math.min(1, c[i])) * Math.max(0, Math.min(1, b[i]))); if (s < th) continue; const X = i % n, Y = i / n | 0, w = Math.exp(q[i * 4 + 2]) * st, h = Math.exp(q[i * 4 + 3]) * st, r = [s, (X + q[i * 4]) * st - w / 2, (Y + q[i * 4 + 1]) * st - h / 2, w, h]; for (let j = 0; j < 5; j++) r.push((k[i * 10 + j * 2] + X) * st, (k[i * 10 + j * 2 + 1] + Y) * st); R.push(r); } }
  R.sort((a, b) => b[0] - a[0]); const K = [], iou = (a, b) => { const w = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]), h = Math.min(a[2] + a[4], b[2] + b[4]) - Math.max(a[2], b[2]); if (w <= 0 || h <= 0) return 0; return w * h / (a[3] * a[4] + b[3] * b[4] - w * h); };
  for (const r of R) { if (K.length > 60) break; if (K.every(q => iou(r, q) < .3)) K.push(r); } return new Float32Array(K.flat());
}
const cv = typeof document === 'undefined' ? null : document.createElement('canvas');
/** 画面缩到 640 的方图里，变成模型要的数 */
export function square(src, W, H) {
  cv.width = cv.height = FN; const x = cv.getContext('2d', { willReadFrequently: true }), k = FN / Math.max(W, H); x.fillStyle = '#000'; x.fillRect(0, 0, FN, FN); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W * k, H * k); const d = x.getImageData(0, 0, FN, FN).data, n = FN * FN, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) { f[i] = d[i * 4 + 2]; f[i + n] = d[i * 4 + 1]; f[i + 2 * n] = d[i * 4]; } return f;
}
/** 换算成画面里的比例（0~1）：x y w h 是脸框，e 两眼中点，m 嘴中点，turn 脸转了多少（0 正对镜头） */
export function toHeads(v, W, H) {
  const k = Math.max(W, H) / FN, o = []; for (let i = 0; i < v.length; i += 15) { const g = j => v[i + j] * k, ex = (g(5) + g(7)) / 2, ey = (g(6) + g(8)) / 2, mx = (g(11) + g(13)) / 2, my = (g(12) + g(14)) / 2, ed = Math.abs(g(7) - g(5)); o.push({ s: v[i], x: g(1) / W, y: g(2) / H, w: g(3) / W, h: g(4) / H, e: [ex / W, ey / H], m: [mx / W, my / H], turn: Math.min(2, Math.abs(g(9) - (ex + mx) / 2) / Math.max(1, ed, g(3) * .22)) }); } return o;
}
