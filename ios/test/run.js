// 在模拟 iPhone 里自动点一遍：开相机 → 自动拍 → 修图 → 存相册 → 换滤镜
(() => {
  const L = t => window.webkit.messageHandlers.cam.postMessage({ k: 'log', v: t }), t0 = performance.now(), T = () => ((performance.now() - t0) / 1000).toFixed(1) + 's', $ = i => document.getElementById(i);
  const ce = console.error, cw = console.warn; console.error = (...a) => { L('E ' + a.map(x => x?.message || String(x)).join(' ').slice(0, 300)); ce(...a); }; console.warn = (...a) => { const t = a.map(x => x?.message || String(x)).join(' '); if (!/^[WI]\d{4}/.test(t)) L('W ' + t.slice(0, 200)); cw(...a); };
  localStorage.cp_lang = 'zh'; localStorage.cp_cfg = JSON.stringify({ clip: true, raw: true, size: 'hd' });
  const wait = (f, ms) => new Promise(r => { const a = Date.now(), i = setInterval(() => { let v; try { v = f(); } catch { } if (v || Date.now() - a > ms) { clearInterval(i); r(v); } }, 150); }), sleep = ms => new Promise(r => setTimeout(r, ms)), shot = async n => { L('SHOT ' + n); await sleep(3500); };
  (async () => {
    await wait(() => window.__cp, 60000); L('home ' + T() + ' ' + navigator.userAgent); const g = document.createElement('canvas').getContext('webgl2'); L('gl ' + (g ? g.getParameter(g.VERSION) + ' max ' + g.getParameter(g.MAX_TEXTURE_SIZE) + ' ' + (g.getExtension('WEBGL_debug_renderer_info') ? g.getParameter(37446) : '') : 'none')); await shot('home');
    try { await Promise.race([__cp.ready, sleep(120000).then(() => { throw new Error('ai timeout'); })]); L('ai ' + T()); } catch (e) { L('ai fail ' + e.message); }
    $('go').click(); await wait(() => !$('cam').hidden, 30000); L('cam ' + T() + ' ' + $('warn').textContent); await sleep(1500); const v = $('vid'); L('vid ' + v.tagName + ' ' + v.videoWidth + 'x' + v.videoHeight); let n = 0; const d0 = v.bmp; const c = setInterval(() => { if (v.bmp !== c.p) { n++; c.p = v.bmp; } }, 10); const f0 = performance.now(); let k = 0, p = v.bmp; while (performance.now() - f0 < 3000) { await new Promise(requestAnimationFrame); if (v.bmp !== p) { p = v.bmp; k++; } } clearInterval(c); L('fps ' + (k / 3).toFixed(1)); await shot('cam');
    let last = ''; const go = setInterval(() => { const S = __cp.S, s = [S.phase, S.kind, S.cue, $('cue').textContent].join('/'); if (s !== last) { last = s; L(T() + ' ' + s); } }, 300); await wait(() => __cp.S.busy || __cp.items.length, 60000); if (!__cp.items.length && !__cp.S.busy) { L('no auto shot, press'); window.__shutter(); }
    await wait(() => __cp.items.length && !__cp.S.busy, 240000); clearInterval(go); const it = __cp.items[0]; L('item ' + T() + ' ' + (it ? JSON.stringify({ nid: it.nid, live: it.live, px: it.px, op: it.op, part: it.part, look: it.autoKey }) : 'NONE')); if (!it) return L('DONE fail');
    await wait(() => it.saved, 60000); L('autosaved ' + it.saved + ' ' + T()); await wait(() => it.mov, 15000); L('mov ' + (it.mov ? it.mov.size + ' ' + it.mov.type : 'none')); $('thumb').click(); await shot('view'); L('tip ' + $('tip').textContent);
    if (!$('movB').hidden) { $('movB').click(); await shot('live'); L('playing ' + !$('mov').paused + ' ' + $('mov').videoWidth + 'x' + $('mov').videoHeight + ' err ' + ($('mov').error?.code || 0)); $('movB').click(); }
    await wait(() => it.pros?.length === 4, 240000); await shot('pros'); $('tabs').children[2].click(); await sleep(1000); await shot('look'); L('DONE ok ' + T());
  })();
})();
