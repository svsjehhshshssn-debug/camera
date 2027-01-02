// 苹果 App：取景、快门、变焦、补光、存相册都走苹果自己的相机（ios/ 里的 Swift 那边）。网页版和安卓用不到这里
import { feel } from './tools.js';
export const ios = window.__ios || null;
const call = (k, d = {}) => window.webkit.messageHandlers.cam.postMessage({ k, ...d }), sleep = ms => new Promise(r => setTimeout(r, ms));
let cv, cx, on = 0, seen = 0, side = 0;

/** 把 <video> 换成画布：苹果相机的画面一张一张画上去，其余程序照旧当它是视频 */
export function screen(v) {
  cv = document.createElement('canvas'); cv.id = v.id; cv.width = 3; cv.height = 4; cx = cv.getContext('2d', { alpha: false });
  Object.defineProperties(cv, { videoWidth: { get: () => seen ? cv.width : 0 }, videoHeight: { get: () => seen ? cv.height : 0 } }); v.replaceWith(cv); return cv;
}
async function pump(me) {
  let n = 0, bad = 0, k = 0, sum = 0; side ||= 1440;
  while (me === on) {
    if (document.hidden) { await sleep(200); continue; }
    try {
      const t0 = performance.now(), r = await fetch(`/__cam/frame?n=${n}&s=${side}`, { cache: 'no-store' }); if (!r.ok) { await sleep(60); continue; } const b = await createImageBitmap(await r.blob()); if (me !== on) { b.close(); return; }
      n = +r.headers.get('X-N') || n + 1; bad = 0; const turn = cv.width !== b.width || cv.height !== b.height; if (turn) { cv.width = b.width; cv.height = b.height; } cx.drawImage(b, 0, 0); cv.bmp?.close(); cv.bmp = b; seen++; sum += performance.now() - t0; if (++k === 40) { if (sum / k > 52 && side > 800) side = side > 1080 ? 1080 : 800; k = sum = 0; } if (turn) cv.dispatchEvent(new Event('resize'));
    } catch (e) { if (++bad === 20) console.warn('frame', e.message); await sleep(80); }
  }
}
/** 打开相机，返回一个和网页摄像头长得一样的对象 */
export async function open(front, live) {
  const me = ++on; seen = 0; const r = await call('open', { front, live: !!live }); if (r.err) { const e = new Error(r.err); e.name = r.err === 'denied' ? 'NotAllowedError' : 'NotFoundError'; throw e; }
  ios.mp = r.mp || 0; ios.ev = 0; pump(me); for (let i = 0; i < 160 && !seen && me === on; i++) await sleep(25); if (!seen && me === on) { on++; call('close'); throw new Error('no frame'); }
  const tr = {
    kind: 'video', muted: false, get readyState() { return me === on ? 'live' : 'ended'; }, getSettings: () => ({ facingMode: r.front ? 'user' : 'environment' }),
    getCapabilities: () => ({ torch: r.torch, ...(r.max > 1.4 ? { zoom: { min: r.min, max: r.max } } : {}) }),
    applyConstraints: async c => { for (const a of c.advanced || []) { if ('zoom' in a) await call('zoom', { v: a.zoom }); if ('torch' in a) await call('torch', { v: !!a.torch }); } },
    stop: () => { if (me === on) { on++; cv.bmp?.close(); cv.bmp = null; call('close'); } }
  }; return { getTracks: () => [tr], getVideoTracks: () => [tr] };
}
/** 按一次真快门。max 是交给修图的最长边；原图（最高 4800 万）留在手机里，用 id 找 */
export async function photo(o) {
  const r = await fetch(`/__cam/photo?max=${o.max}&live=${+!!o.live}&quick=${+!!o.quick}&t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw new Error('photo ' + r.status);
  return { blob: await r.blob(), id: r.headers.get('X-Id') || '', w: +r.headers.get('X-W'), h: +r.headers.get('X-H'), live: r.headers.get('X-Live') === '1' };
}
export const movie = async id => { try { const r = await fetch(`/__cam/mov?id=${encodeURIComponent(id)}`, { cache: 'no-store' }); return r.ok ? await r.blob() : null; } catch { return null; } };
export const save = d => call('save', d);
export const setLive = v => call('live', { v });
export const focus = (x, y) => call('focus', { x, y });
export const buzz = k => call('buzz', { v: k });
/** 逆光脸黑：按快门之前就让相机多进点光，比拍完再提亮干净 */
export function expose(face) {
  const d = face == null ? 0 : .5 - face, v = face == null ? 0 : Math.max(0, Math.min(.9, ios.ev + (Math.abs(d) > .05 ? d * 1.8 : 0))); if (Math.abs(v - ios.ev) < .06 && !(v === 0 && ios.ev)) return; ios.ev = v; call('ev', { v });
}
if (ios) { ios.ev = 0; window.__tilt = (x, y, z) => feel({ accelerationIncludingGravity: { x, y, z } }); window.addEventListener('error', e => call('log', { v: String(e.message) + ' ' + (e.filename || '') + ':' + (e.lineno || 0) })); window.addEventListener('unhandledrejection', e => call('log', { v: 'rej ' + String(e.reason?.message || e.reason) })); }
