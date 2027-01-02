// 认场景的小模型在后台线程里跑，不卡取景画面
import * as ort from './vendor/ort.js';
let sess = null;
self.onmessage = async e => {
  const { id, model, wasm, px } = e.data;
  try {
    if (model) { ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = { mjs: new URL('vendor/ort_loader.js', import.meta.url).href }; ort.env.wasm.wasmBinary = wasm; sess = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false }); return self.postMessage({ id, ok: 1 }); }
    const o = await sess.run({ input: new ort.Tensor('float32', px, [1, 3, 320, 320]) }); const v = new Float32Array(o.out.data); self.postMessage({ id, v }, [v.buffer]);
  } catch (x) { self.postMessage({ id, err: String(x?.message || x).slice(0, 200) }); }
};
