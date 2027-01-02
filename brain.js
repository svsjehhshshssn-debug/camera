// 开一个后台线程跑一个 AI 模型。close() 之后，它占的内存全部还给手机
const dead = new Set(); let ready = null; // 手机不支持后台线程，就记住，改在主线程里跑
/** buf(url) → ArrayBuffer；url 是模型文件。返回 { run(px, dims) → Float32Array, close() } */
export async function brain(buf, url, again) {
  if (dead.has('all')) return local(buf, url); let id = 0, err = null; const wait = new Map();
  const [m, w] = await Promise.all([buf(url), buf('vendor/ort.wasm')]); let K;
  try { K = new Worker(new URL('./see_worker.js', import.meta.url), { type: 'module' }); } catch (e) { console.warn('worker', e.message); dead.add('all'); return local(buf, url); }
  const fail = e => { err = e; for (const r of wait.values()) r({ err }); wait.clear(); }; K.onerror = e => { e.preventDefault?.(); fail(e.message || 'worker'); }; K.onmessage = e => { const r = wait.get(e.data.id); wait.delete(e.data.id); r?.(e.data); };
  const ask = (o, ms, tr = []) => new Promise(r => { if (err) return r({ err }); const i = ++id, t = setTimeout(() => { if (wait.delete(i)) r({ err: 'timeout' }); }, ms); wait.set(i, v => { clearTimeout(t); r(v); }); K.postMessage({ ...o, id: i }, tr); });
  const r = await ask({ model: m, wasm: w }, 30000, [m, w]); if (r.err) { K.terminate(); if (r.err === 'closed') throw new Error('closed'); if (r.err === 'timeout') { if (again) throw new Error('timeout'); return brain(buf, url, true); } // 切到别的 App 再回来会超时：重开一次就好，不改用占内存的老办法
  console.warn('worker', r.err); dead.add('all'); return local(buf, url); } // 两个文件直接移交过去，主线程不留
  return { run: async (px, dims) => { const o = await ask({ px, dims }, 40000, [px.buffer]); if (o.err) throw new Error(o.err); return o.v; }, close() { fail('closed'); K.terminate(); } };
}
async function local(buf, url) {
  const [m, ort] = await Promise.all([buf(url), import('./vendor/ort.js')]); if (!ready) { ready = true; ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = { mjs: new URL('vendor/ort_loader.js', import.meta.url).href }; ort.env.wasm.wasmBinary = await buf('vendor/ort.wasm'); }
  const t = atob(Object.values(JSON.parse(new TextDecoder().decode(m)).parts)[0]), a = new Uint8Array(t.length); for (let i = 0; i < a.length; i++) a[i] = t.charCodeAt(i);
  const s = await ort.InferenceSession.create(a, { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false });
  return { slow: true, run: async (px, dims) => new Float32Array(Object.values(await s.run({ input: new ort.Tensor('float32', px, dims) }))[0].data), close() { s.release?.().catch?.(() => { }); } };
}
