// 打开相机后先认出这是哪里：海边、餐厅、街上、古镇……认出来才知道该怎么拍。全部在手机里算，照片不上传
import { brain } from './brain.js';
import { FN, square, toHeads } from './yunet.js';
import { KEYS, PLACE, BIAS, STEP, DIM, VEC } from './tags.js';
const N = 320, cv = document.createElement('canvas'); cv.width = cv.height = N;
const T = (() => { const t = atob(VEC), a = new Float32Array(t.length); for (let i = 0; i < a.length; i++) a[i] = (t.charCodeAt(i) << 24 >> 24) * STEP; return a; })();
/** 把她从画面里抹掉，只看背景；人太大就不抹 */
export function shrink(src, W, H, b) {
  const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, N, N); const im = x.getImageData(0, 0, N, N), d = im.data;
  if (b) { const kx = N / W, ky = N / H, c = (v, hi) => Math.max(0, Math.min(hi, Math.round(v))), X0 = c((b.minX - b.d * 1.1) * kx, N - 1), X1 = c((b.maxX + b.d * 1.1) * kx, N - 1), Y0 = c((b.top - b.d * 1.2) * ky, N - 1), Y1 = c((b.hasFeet ? b.footY + b.d * .6 : H) * ky, N - 1);
    if (X1 - X0 < N * .62) for (let y = Y0; y <= Y1; y++) { const l = X0 > 3 ? (y * N + X0 - 3) * 4 : -1, r = X1 < N - 4 ? (y * N + X1 + 3) * 4 : -1, A = l >= 0 ? l : r, B = r >= 0 ? r : l; if (A < 0) continue; const a = [d[A], d[A + 1], d[A + 2]], z = [d[B], d[B + 1], d[B + 2]]; for (let q = X0; q <= X1; q++) { const t = (q - X0) / Math.max(1, X1 - X0), j = (y * N + q) * 4; for (let k = 0; k < 3; k++) d[j + k] = a[k] + (z[k] - a[k]) * t; } } }
  const n = N * N, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) { f[i] = d[i * 4] / 127.5 - 1; f[i + n] = d[i * 4 + 1] / 127.5 - 1; f[i + 2 * n] = d[i * 4 + 2] / 127.5 - 1; } return f;
}
/** 向量 → 每个标签、每种地点有多像（加起来是 1） */
export function read(v) {
  const s = KEYS.map((k, i) => { let a = 0; for (let j = 0; j < DIM; j++) a += v[j] * T[i * DIM + j]; return (a - BIAS[i] * .6) * 100; }), m = Math.max(...s), e = s.map(x => Math.exp(x - m)), t = e.reduce((a, b) => a + b, 0), tags = {}, place = {};
  KEYS.forEach((k, i) => { tags[k] = e[i] / t; place[PLACE[i]] = (place[PLACE[i]] || 0) + e[i] / t; }); return { tags, place };
}
/** 认场景、数人头。look(src, W, H, body) → {tags, place}；heads(src, W, H) → 每张脸。pause() 之后内存全部还给手机，下次要用会自己重新装好 */
export async function loadWhere(buf) {
  let B = null, off = false, busy = false; const open = async () => { const b = await brain(buf, ['models/see.json', 'models/yunet.json']); if (off) { b.close(); return; } B = b; }; await open();
  const job = async f => { if (busy) return null; busy = true; off = false; try { if (!B) { await open(); return null; } return await f(); } catch (e) { if (e.message !== 'closed') console.warn('where', e.message); return null; } finally { busy = false; } };
  return {
    get slow() { return !!B?.slow; }, get busy() { return busy; }, get on() { return !!B; }, pause() { off = true; if (B) { B.close(); B = null; } },
    look: (src, W, H, b) => job(async () => read(await B.run(shrink(src, W, H, b), [1, 3, N, N]))),
    heads: (src, W, H) => job(async () => toHeads(await B.run(square(src, W, H), [1, 3, FN, FN], 1, true), W, H)),
    /** 照片里找人脸：不管后台线程开没开，都要给个结果；once 表示用完就关 */
    async find(src, W, H) { for (let i = 0; i < 60 && busy; i++) await new Promise(r => setTimeout(r, 50)); if (B) try { busy = true; return toHeads(await B.run(square(src, W, H), [1, 3, FN, FN], 1, true), W, H); } catch { } finally { busy = false; } let b = null; try { b = await brain(buf, 'models/yunet.json'); return toHeads(await b.run(square(src, W, H), [1, 3, FN, FN], 0, true), W, H); } catch (e) { console.warn('heads', e.message); return []; } finally { b?.close(); } }
  };
}
