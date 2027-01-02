// 在后台线程里跑 AI：不卡画面，用完整个关掉，内存马上还给手机
import * as ort from './vendor/ort.js';
import { faces } from './yunet.js';
const sess = []; const bytes = s => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < a.length; i++) a[i] = t.charCodeAt(i); return a; };
self.onmessage = async e => {
  const { id, models, wasm, px, dims, n = 0, face } = e.data;
  try {
    if (models) { ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = { mjs: new URL('vendor/ort_loader.js', import.meta.url).href }; ort.env.wasm.wasmBinary = wasm; for (const m of models) sess.push(await ort.InferenceSession.create(bytes(Object.values(JSON.parse(new TextDecoder().decode(m)).parts)[0]), { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false })); ort.env.wasm.wasmBinary = null; return self.postMessage({ id, ok: 1 }); }
    const o = await sess[n].run({ input: new ort.Tensor('float32', px, dims) }), v = face ? faces(o) : new Float32Array(Object.values(o)[0].data); self.postMessage({ id, v }, [v.buffer]);
  } catch (x) { self.postMessage({ id, err: String(x?.message || x).slice(0, 200) }); }
};
