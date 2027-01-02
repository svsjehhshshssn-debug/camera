// 在后台线程里跑 AI：不卡画面，用完整个关掉，内存马上还给手机
import * as ort from './vendor/ort.js';
let sess = null; const bytes = s => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < a.length; i++) a[i] = t.charCodeAt(i); return a; };
self.onmessage = async e => {
  const { id, model, wasm, px, dims } = e.data;
  try {
    if (model) { ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = { mjs: new URL('vendor/ort_loader.js', import.meta.url).href }; ort.env.wasm.wasmBinary = wasm; sess = await ort.InferenceSession.create(bytes(Object.values(JSON.parse(new TextDecoder().decode(model)).parts)[0]), { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false }); ort.env.wasm.wasmBinary = null; return self.postMessage({ id, ok: 1 }); }
    const o = await sess.run({ input: new ort.Tensor('float32', px, dims) }), v = new Float32Array(Object.values(o)[0].data); self.postMessage({ id, v }, [v.buffer]);
  } catch (x) { self.postMessage({ id, err: String(x?.message || x).slice(0, 200) }); }
};
