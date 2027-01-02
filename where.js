// 打开相机后先认出这是哪里：海边、餐厅、街上、古镇……认出来才知道该怎么拍。全部在手机里算，照片不上传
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
/** load：把模型和运行库准备好。返回 look(src, W, H, body) → {tags, place}。优先在后台线程里算；手机不支持就在主线程里少算几次（slow） */
export async function loadWhere(buf, parts) {
  const [m, w] = await Promise.all([buf('models/see.json'), buf('vendor/ort.wasm')]), model = parts(m)[0][1]; let run = null, slow = false;
  try { run = await inWorker(model, w); } catch (e) {
    console.warn('where', e.message); slow = true; const ort = await import('./vendor/ort.js'); ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = { mjs: new URL('vendor/ort_loader.js', import.meta.url).href }; ort.env.wasm.wasmBinary = w;
    const s = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false }); run = async px => new Float32Array((await s.run({ input: new ort.Tensor('float32', px, [1, 3, N, N]) })).out.data);
  }
  let busy = false; return { slow, get busy() { return busy; }, look: async (src, W, H, b) => { if (busy) return null; busy = true; try { return read(await run(shrink(src, W, H, b))); } catch (e) { console.warn('where', e.message); return null; } finally { busy = false; } } };
}
async function inWorker(model, w) {
  let id = 0, dead = null; const wait = new Map(), K = new Worker(new URL('./see_worker.js', import.meta.url), { type: 'module' }), fail = e => { dead = e || 'worker'; for (const [, r] of wait) r({ err: dead }); wait.clear(); };
  K.onerror = e => fail(e.message || 'worker'); K.onmessage = e => { const r = wait.get(e.data.id); wait.delete(e.data.id); r?.(e.data); };
  const ask = (o, ms) => new Promise(r => { if (dead) return r({ err: dead }); const i = ++id; wait.set(i, r); K.postMessage({ ...o, id: i }); setTimeout(() => { if (wait.delete(i)) r({ err: 'timeout' }); }, ms); });
  const r = await ask({ model, wasm: w }, 30000); if (r.err) { K.terminate(); throw new Error(r.err); }
  return async px => { const o = await ask({ px }, 20000); if (o.err) throw new Error(o.err); return o.v; };
}
