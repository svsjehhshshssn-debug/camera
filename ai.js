// 载入本地 AI：人体姿势、人脸关键点、人像抠图。照片不上传，全部在手机里算。
import { PoseLandmarker, FaceLandmarker, ImageSegmenter } from './vendor/vision.js';
import { loadWhere } from './where.js';
import { brain } from './brain.js';

const FILES = [['wasm', 'vendor/vision_wasm_internal.wasm', 9574032], ['pose', 'models/pose.json', 7703443], ['face', 'models/face.json', 5010935], ['seg', 'models/selfie.json', 332816]];

const bytes = s => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < a.length; i++) a[i] = t.charCodeAt(i); return a; };
const parts = buf => Object.entries(JSON.parse(new TextDecoder().decode(buf)).parts).map(([n, d]) => [n, bytes(d)]);
// MediaPipe 要求多个权重放在一个不压缩的 zip 里，且每段按 4 字节对齐，这里在内存里拼好
function bundle(list) {
  const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = a => { let c = -1; for (let i = 0; i < a.length; i++) c = T[(c ^ a[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const out = [], dir = []; let at = 0; const push = u => { out.push(u); at += u.length; };
  for (const [name, d] of list) {
    const nm = new TextEncoder().encode(name), pad = (4 - (at + 30 + nm.length) % 4) % 4, c = crc(d), head = new DataView(new ArrayBuffer(30)), cen = new DataView(new ArrayBuffer(46));
    head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint32(14, c, true); head.setUint32(18, d.length, true); head.setUint32(22, d.length, true); head.setUint16(26, nm.length, true); head.setUint16(28, pad, true);
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint32(16, c, true); cen.setUint32(20, d.length, true); cen.setUint32(24, d.length, true); cen.setUint16(28, nm.length, true); cen.setUint32(42, at, true);
    dir.push(new Uint8Array(cen.buffer), nm); push(new Uint8Array(head.buffer)); push(nm); push(new Uint8Array(pad)); push(d);
  }
  const start = at; dir.forEach(push); const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, list.length, true); end.setUint16(10, list.length, true); end.setUint32(12, at - start, true); end.setUint32(16, start, true); push(new Uint8Array(end.buffer));
  const r = new Uint8Array(at); let o = 0; for (const u of out) { r.set(u, o); o += u.length; } return r;
}

// 大文件下载一次就存在手机里，下次直接用。文件换了就改版本号
const BOX = 'cp-big-1', hasSW = () => { try { return !!document.querySelector('link[rel=manifest]') || !!navigator.serviceWorker?.controller || !!window.Android; } catch { return false; } }; // 装到桌面的版本自己会存，不用存两份
async function kept(url) { if (hasSW()) return null; try { const c = await Promise.race([caches.open(BOX), new Promise((_, j) => setTimeout(j, 1500))]), r = await c.match(url); return r ? new Uint8Array(await r.arrayBuffer()) : null; } catch { return null; } }
function keepBig(url, b) { if (hasSW()) return; try { caches.open(BOX).then(c => c.put(url, new Response(b.slice()))).catch(() => { }); } catch { } }
const bigBuf = async url => { const a = new URL(url, import.meta.url).href, k = await kept(a); if (k) return k.buffer; const r = await fetch(a); if (!r.ok) throw new Error(url + ' ' + r.status); const b = new Uint8Array(await r.arrayBuffer()); keepBig(a, b); return b.buffer; };

/** 有的老手机显卡跑 AI 会崩：崩过一次就记住，以后改用处理器 */
const safeMode = () => { try { return localStorage.getItem('cp_cpu3') === '1'; } catch { return false; } };
export function rescue(e) { if (!(e instanceof WebAssembly.RuntimeError) || safeMode()) return false; try { localStorage.setItem('cp_cpu3', '1'); } catch { return false; } location.reload(); return true; }

export async function loadAI(onProgress = () => {}, onLive = () => {}) {
  const total = FILES.reduce((s, f) => s + f[2], 0); let got = 0;
  const grab = async ([k, url]) => {
    const full = new URL(url, import.meta.url).href, old = await kept(full); if (old) { got += old.length; onProgress(Math.min(1, got / total)); return [k, old]; }
    const r = await fetch(full); if (!r.ok) throw new Error(url + ' ' + r.status);
    if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); got += b.length; onProgress(got / total); return [k, b]; }
    const rd = r.body.getReader(), got_ = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; got_.push(value); n += value.length; got += value.length; onProgress(Math.min(1, got / total)); }
    const b = new Uint8Array(n); let o = 0; for (const p of got_) { b.set(p, o); o += p.length; } keepBig(full, b); return [k, b];
  };
  const jobs = Object.fromEntries(FILES.map(f => [f[0], grab(f)])); for (const j of Object.values(jobs)) j.catch(() => { }); const F = {};
  for (const k of ['wasm', 'pose']) F[k] = (await jobs[k])[1]; // 取景只要这两个，先用起来
  F.pose = bundle(parts(F.pose));
  const set = { wasmLoaderPath: new URL('vendor/vision_wasm_internal.js', import.meta.url).href, wasmBinaryPath: URL.createObjectURL(new Blob([F.wasm], { type: 'application/wasm' })) };
  // 四个模型共用一份编译好的程序：装得快，内存省很多
  const WA = WebAssembly, i0 = WA.instantiate, s0 = WA.instantiateStreaming; let prog = null, shared = false; try { prog = await WA.compile(F.wasm); WA.instantiateStreaming = async (r, imp) => { (await r)?.body?.cancel?.().catch(() => { }); return { module: prog, instance: await i0.call(WA, prog, imp) }; }; WA.instantiate = async (x, imp) => x instanceof WA.Module ? i0.call(WA, x, imp) : { module: prog, instance: await i0.call(WA, prog, imp) }; shared = true; } catch (e) { console.warn('compile', e.message); }
  // 优先用显卡，不行就用处理器
  const make = async (C, model, opt) => {
    for (const delegate of safeMode() ? ['CPU'] : ['GPU', 'CPU']) {
      try { return await C.createFromOptions(set, { ...opt, baseOptions: { modelAssetBuffer: model.slice(), delegate } }); } catch (e) { if (delegate === 'CPU') throw e; }
    }
  };
  const live = await make(PoseLandmarker, F.pose, { runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5 });
  // 一边识别一边装载其他模型，老内核会卡死；只有确认过的新版 Chrome 才提前开始识别
  const early = (() => { try { return navigator.userAgentData.brands.some(b => /Chrom/.test(b.brand) && +b.version >= 120); } catch { return false; } })();
  let last = 0; const see = v => { last = Math.max(last + 1, performance.now()); return live.detectForVideo(v, last).landmarks[0] || null; }; if (early) { onLive(see); await new Promise(r => setTimeout(r, 30)); }
  for (const k of ['face', 'seg']) F[k] = (await jobs[k])[1]; F.face = bundle(parts(F.face)); F.seg = parts(F.seg)[0][1];
  const still = await make(PoseLandmarker, F.pose, { runningMode: 'IMAGE', numPoses: 3, minPoseDetectionConfidence: .5, outputSegmentationMasks: true });
  const face = await make(FaceLandmarker, F.face, { runningMode: 'IMAGE', numFaces: 4, outputFaceBlendshapes: true, minFaceDetectionConfidence: .35 });
  const seg = await make(ImageSegmenter, F.seg, { runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false });
  if (shared) { WA.instantiate = i0; WA.instantiateStreaming = s0; } for (const k in F) delete F[k]; URL.revokeObjectURL(set.wasmBinaryPath);
  onLive(see);
  // 发丝级抠图（MODNet）比较大，先让软件能用，再在后台载入
  const num = k => { try { return +localStorage.getItem(k) || 0; } catch { return 0; } }, put = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { } };
  let lite = num('cp_hq3') >= 3; if (num('cp_run3')) { put('cp_hq3', num('cp_hq3') + 1); put('cp_run3', 0); lite = true; } // 上次算到一半手机内存不够：这次先用轻量模式；三次都这样，以后都用轻量模式
  const whereReady = loadWhere(bigBuf).catch(e => { console.warn(e.message); return null; }); // 先装认场景的（小）
  const matteReady = (async () => { await Promise.race([whereReady, new Promise(r => setTimeout(r, 9000))]); if (lite) return false; await bigBuf('models/matte.json'); return true; })().catch(e => { console.warn('matte', e); return false; }); // 抠图的（大）只下载好，拍照时才开，用完就关
  let M = null; const warm = () => { if (!lite) { M ||= brain(bigBuf, 'models/matte.json'); M.catch(() => { M = null; }); } };
  const matte = async c => {
    if (lite) return null; let k = 512 / Math.min(c.width, c.height), W = c.width * k, H = c.height * k; const q = Math.min(1, 736 / Math.max(W, H)); W = Math.round(W * q / 32) * 32; H = Math.round(H * q / 32) * 32;
    const s = document.createElement('canvas'); s.width = W; s.height = H; const x = s.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data, n = W * H, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) { f[i] = d[i * 4] / 127.5 - 1; f[i + n] = d[i * 4 + 1] / 127.5 - 1; f[i + 2 * n] = d[i * 4 + 2] / 127.5 - 1; } s.width = 0;
    put('cp_run3', 1); warm(); const mine = M; let b = null; try { b = await mine; return { data: await b.run(f, [1, 3, H, W]), w: W, h: H }; } catch (e) { console.warn('matte', e.message); return null; } finally { put('cp_run3', 0); if (b?.slow) ; else { b?.close(); if (M === mine) M = null; } }
  };
  addEventListener('pagehide', () => put('cp_run3', 0)); // 自己关掉页面不算出错
  return {
    matte, matteReady, whereReady, warm, heads: async c => { const w = await whereReady; return w ? w.find(c, c.width, c.height) : []; }, cool() { const m = M; M = null; m?.then(b => b.close(), () => { }); },
    live: see,
    pose: (c, mask) => {
      let q = c; const big = Math.max(c.width || 0, c.height || 0); if (big > 1100) { q = document.createElement('canvas'); q.width = Math.round(c.width * 960 / big); q.height = Math.round(c.height * 960 / big); const x = q.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, q.width, q.height); } // 大图先缩小再认人：又快又省内存
      const r = still.detect(q), ms = r.segmentationMasks || [], out = r.landmarks; if (q !== c) q.width = 0;
      if (mask && ms[0]) { const d = new Float32Array(ms[0].getAsFloat32Array()); for (const m of ms.slice(1)) { const q = m.getAsFloat32Array(); for (let i = 0; i < d.length; i++) if (q[i] > d[i]) d[i] = q[i]; } out.mask = { data: d, w: ms[0].width, h: ms[0].height }; }
      r.close && r.close(); return out;
    },
    faces: c => { const r = face.detect(c); return r.faceLandmarks.map((lm, i) => ({ lm, blend: Object.fromEntries((r.faceBlendshapes[i]?.categories || []).map(x => [x.categoryName, x.score])) })); },
    seg: c => { const r = seg.segment(c), m = r.confidenceMasks[r.confidenceMasks.length - 1], o = { data: new Float32Array(m.getAsFloat32Array()), w: m.width, h: m.height }; r.close(); return o; }
  };
}
