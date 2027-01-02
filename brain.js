import { faces } from './yunet.js';
// 开一个后台线程跑 AI 模型（可以几个一起）。close() 之后，它占的内存全部还给手机
const dead = new Set(); let ready = null; // 手机不支持后台线程，就记住，改在主线程里跑
/** buf(url) → ArrayBuffer；urls 是模型文件。返回 { run(px, dims, n 第几个模型, face 是不是找脸) → Float32Array, close() } */
export async function brain(buf, url, again) {
  const urls = [url].flat();
  if (dead.has('all')) return local(buf, url); let id = 0, err = null; const wait = new Map();
  const [m, w] = await Promise.all([Promise.all(urls.map(u => buf(u))), buf('vendor/ort.wasm')]); let K;
  try { K = new Worker(new URL('./see_worker.js', import.meta.url), { type: 'module' }); } catch (e) { console.warn('worker', e.message); dead.add('all'); return local(buf, url); }
  const fail = e => { err = e; for (const r of wait.values()) r({ err }); wait.clear(); }; K.onerror = e => { e.preventDefault?.(); fail(e.message || 'worker'); }; K.onmessage = e => { const r = wait.get(e.data.id); wait.delete(e.data.id); r?.(e.data); };
  const ask = (o, ms, tr = []) => new Promise(r => { if (err) return r({ err }); const i = ++id, t = setTimeout(() => { if (wait.delete(i)) r({ err: 'timeout' }); }, ms); wait.set(i, v => { clearTimeout(t); r(v); }); K.postMessage({ ...o, id: i }, tr); });
  const r = await ask({ models: m, wasm: w }, 30000, [...m, w]); if (r.err) { K.terminate(); if (r.err === 'closed') throw new Error('closed'); if (r.err === 'timeout') { if (again) throw new Error('timeout'); return brain(buf, url, true); } // 切到别的 App 再回来会超时：重开一次就好，不改用占内存的老办法
  console.warn('worker', r.err); dead.add('all'); return local(buf, url); } // 两个文件直接移交过去，主线程不留
  return { run: async (px, dims, n = 0, face = false) => { const o = await ask(px.buffer ? { px, dims, n, face } : { feed: px, n }, 90000, px.buffer ? [px.buffer] : Object.values(px).map(q => q[0].buffer)); if (o.err) throw new Error(o.err); return o.v; }, close() { fail('closed'); K.terminate(); } };
}
async function local(buf, url) {
  const urls = [url].flat(), ort = await import('./vendor/ort.js'); if (!ready) { ready = true; ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = { mjs: new URL('vendor/ort_loader.js', import.meta.url).href }; ort.env.wasm.wasmBinary = await buf('vendor/ort.wasm'); }
  const S = []; for (const u of urls) { const f = new Uint8Array(await buf(u)); let a = f; if (f[0] === 123) { const t = atob(Object.values(JSON.parse(new TextDecoder().decode(f)).parts)[0]); a = new Uint8Array(t.length); for (let i = 0; i < a.length; i++) a[i] = t.charCodeAt(i); } S.push(await ort.InferenceSession.create(a, { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false })); }
  return { slow: true, run: async (px, dims, n = 0, face = false) => { const o = await S[n].run(px.buffer ? { input: new ort.Tensor('float32', px, dims) } : Object.fromEntries(Object.entries(px).map(([k, [v, d]]) => [k, new ort.Tensor('float32', v, d)]))); return face ? faces(o) : new Float32Array(Object.values(o)[0].data); }, close() { for (const s of S) s.release?.().catch?.(() => { }); } };
}
