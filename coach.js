// 构图教练：输入人体 33 个关键点（像素坐标），输出裁切框和走位提示。纯计算，不碰页面。
const avg = (...n) => n.reduce((a, b) => a + b, 0) / n.length;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const SHOTS = { full: '全身', half: '半身', close: '特写' };

// 从关键点读出头顶、脚底、肩、胯、朝向
export function readBody(lm, W, H) {
  const p = i => ({ x: lm[i].x * W, y: lm[i].y * H, v: lm[i].visibility ?? 1 });
  const eye = { x: avg(p(2).x, p(5).x), y: avg(p(2).y, p(5).y) };
  const mouthY = avg(p(9).y, p(10).y), earD = Math.abs(p(7).x - p(8).x);
  const sL = p(11), sR = p(12), hL = p(23), hR = p(24), kL = p(25), kR = p(26), aL = p(27), aR = p(28);
  const shoulderY = avg(sL.y, sR.y), hipY = avg(hL.y, hR.y), kneeY = avg(kL.y, kR.y);
  const torso = Math.max(1, hipY - shoulderY);
  const d = Math.max(Math.abs(mouthY - eye.y), earD * .36, torso * .1);
  const shoulderW = Math.max(Math.abs(sL.x - sR.x), d * 4);
  const inside = q => q.v > .5 && q.y < H * .99 && q.y > 0 && q.x > 0 && q.x < W;
  const feet = [27, 28, 29, 30, 31, 32].map(p).filter(q => q.v > .4);
  const headTop = eye.y - 2.2 * d;
  const all = lm.map((_, i) => p(i)).filter(q => q.v > .5);
  const hands = [15, 16, 19, 20].map(p).filter(q => q.v > .5);
  const top = Math.min(headTop, ...hands.map(h => h.y - d * .5)), up = hands.filter(h => h.y < shoulderY - d && (h.y < headTop || Math.abs(h.x - eye.x) > d * 3.4));
  const footY = feet.length ? Math.max(...feet.map(f => f.y)) + d * .15 : aL.y;
  const legStraight = (h, k, a) => {
    const u = [h.x - k.x, h.y - k.y], w = [a.x - k.x, a.y - k.y];
    return (u[0] * w[0] + u[1] * w[1]) / (Math.hypot(...u) * Math.hypot(...w) || 1) < -.93;
  };
  const headHalf = Math.max(d * 1.6, earD * .6), core = [sL.x, sR.x, ...(hL.v > .3 || hR.v > .3 ? [hL.x, hR.x] : [])], legs = [kL, kR, aL, aR].filter(q => q.v > .3).map(q => q.x);
  return {
    coreL: Math.min(...core), coreR: Math.max(...core), legL: Math.min(...core, ...legs), legR: Math.max(...core, ...legs), headHalf,
    eye, d, headTop, top, handsUp: up.length > 0, upBox: up.length ? { l: Math.min(...up.map(h => h.x)) - d * 1.4, r: Math.max(...up.map(h => h.x)) + d * 1.4, t: Math.min(...up.map(h => h.y)) - d * 1.4 } : null, footY, shoulderY, hipY, kneeY, shoulderW, torso,
    chinY: mouthY + d * .95, square: Math.abs(sL.x - sR.x) / torso, // 肩膀多正：1 左右是正对镜头
    ankleY: avg(aL.y, aR.y),
    hasFeet: inside(aL) && inside(aR) && footY < H && footY - headTop > d * 13, // 身体比例不对就不信
    feetIn: inside(aL) && inside(aR) && footY < H, // 坐着时用：脚在画面里就行
    hasHips: inside(hL) && inside(hR) && hipY - headTop > d * 6,
    hasKnees: inside(kL) && inside(kR),
    standing: legStraight(hL, kL, aL) && legStraight(hR, kR, aR),
    legRatio: (avg(aL.y, aR.y) - hipY) / torso,
    minX: Math.min(...all.map(q => q.x), eye.x - headHalf), maxX: Math.max(...all.map(q => q.x), eye.x + headHalf),
    cx: avg(eye.x, sL.x, sR.x, hL.v > .5 ? avg(hL.x, hR.x) : avg(sL.x, sR.x)),
    look: clamp((p(0).x - avg(p(7).x, p(8).x)) / (d * 2.2), -1, 1) // 脸朝向：负=画面左
  };
}

/** 身子有没有一边出画：-1 左边切了，1 右边切了，0 没事 */
export function cutSide(b, shot, W) {
  const [l, r] = shot === 'close' ? [b.eye.x - b.headHalf, b.eye.x + b.headHalf] : shot === 'full' ? [b.legL, b.legR] : [b.coreL, b.coreR], m = b.d * (shot === 'close' ? 0 : .5);
  if (r - l + 2 * m > W * .86) return 0; // 太近了，左右挪没用
  return r + m > W ? 1 : l - m < 0 ? -1 : 0;
}
export function pickShot(b) { return b.hasFeet ? 'full' : b.hasHips || b.handsUp ? 'half' : 'close'; }
// 尊重拍的人原来的取景：裁剪最多裁到 keep 这个比例，没拍到脚的裁得更少
export function relax(f, W, H, keep, b) {
  if (!b?.hasFeet) keep = Math.max(keep, .84); const q = Math.max(1, Math.min(keep * W / f.w, keep * H / f.h)); if (q <= 1) return f;
  const w = Math.min(W, f.w * q), h = Math.min(H, f.h * q); return { x: clamp(f.x - (w - f.w) / 2, 0, W - w), y: clamp(f.y - (h - f.h) * .4, 0, H - h), w, h };
}

// 理想取景框（可能超出画面，超出的部分就是要提示走位的方向）
// style：center 居中 / third 三分线 / wide 人小景大 / auto 看她脸朝哪边
export const STYLE = { center: '居中', third: '三分线', thirdL: '三分线', thirdR: '三分线', wide: '人小景大', wideL: '人小景大', wideR: '人小景大' };
const spread = b => (b.maxX - b.minX) / Math.max(1, b.footY - b.top) > .62; // 手臂张开：放中间，不然手会被切掉
export const styleOf = (b, shot, style) => style && style !== 'auto' ? style : shot === 'close' || (shot === 'full' && spread(b)) ? 'center' : Math.abs(b.look) > .2 ? 'third' : 'center';
/** 定下来就不再变：三分线连左右也定住，免得她一转头圆点就跳 */
export const settle = (b, shot, style) => { const s = styleOf(b, shot, style); return s === 'third' ? (Math.abs(b.look) > .1 && b.look < 0 ? 'thirdL' : 'thirdR') : s; };
export function idealFrame(b, shot, aspect, style = 'auto') {
  style = styleOf(b, shot, style); const wide = style.startsWith('wide'); let top = b.headTop, bottom, head, foot;
  if (shot === 'full') { top = b.top; bottom = b.footY; head = wide ? .34 : .17; foot = wide ? .12 : .075; }
  else if (shot === 'half') { bottom = b.hasKnees || b.kneeY > b.hipY ? b.hipY + .42 * (b.kneeY - b.hipY) : b.hipY + b.torso * .35; head = wide ? .26 : .14; foot = 0; }
  else { bottom = b.shoulderY + b.shoulderW * .42; head = .1; foot = 0; }
  let h = (bottom - top) / (1 - head - foot), w = h * aspect, grow = 1;
  const need = shot === 'full' ? (b.maxX - b.minX) * 1.14 : shot === 'half' ? b.shoulderW * 1.5 : b.shoulderW * 1.05;
  if (w < need) { grow = need / w; w *= grow; h *= grow; }
  const mid = shot === 'full' ? (b.minX + b.maxX) / 2 * .5 + b.cx * .5 : b.eye.x * .6 + b.cx * .4;
  // 脸朝哪边，哪边多留一点空间
  const side = /L$/.test(style) ? -1 : /R$/.test(style) ? 1 : Math.abs(b.look) > .1 ? Math.sign(b.look) : 1, x = mid - w / 2 + (/^third|[LR]$/.test(style) ? side * w * .155 : b.look * w * .05);
  const y = shot === 'full' ? bottom + h * foot - h : bottom - h + (grow > 1 ? (h - h / grow) * .35 : 0);
  const box = shot === 'full' ? { l: b.minX - b.d * 1.6, r: b.maxX + b.d * 1.6, t: top - b.d * .8, b: bottom + b.d * .5 } : { l: b.eye.x - b.d * 2, r: b.eye.x + b.d * 2, t: top - b.d * .4, b: b.chinY };
  if (b.upBox) { box.l = Math.min(box.l, b.upBox.l); box.r = Math.max(box.r, b.upBox.r); box.t = Math.min(box.t, b.upBox.t); } // 举起来的手不能切
  return { x, y, w, h, box };
}

// 塞回画面里，得到真正能裁出来的框
export function fitFrame(f, W, H) {
  const k = Math.min(1, W / f.w, H / f.h), w = f.w * k, h = f.h * k;
  const x = clamp(f.x + (f.w - w) / 2, 0, W - w), y = clamp(f.y + (f.h - h) * .35, 0, H - h);
  if (!f.box) return { x, y, w, h };
  // 宁可改一点画幅，也不切掉手脚和头顶
  const l = Math.max(0, Math.min(x, f.box.l)), t = Math.max(0, Math.min(y, f.box.t)), r = Math.min(W, Math.max(x + w, f.box.r)), b = Math.min(H, Math.max(y + h, f.box.b));
  return { x: l, y: t, w: r - l, h: b - t };
}

// 给一句最要紧的提示；ok=true 表示可以拍了
export function judge(b, shot, aspect, W, H, light = {}, style = 'auto') {
  if (!b) return { cue: 'none', ok: false, score: 0 };
  const f = idealFrame(b, shot, aspect, style), crop = fitFrame(f, W, H);
  const tx = f.w * .05, ty = f.h * .04;
  const L = -f.x, R = f.x + f.w - W, T = -f.y, B = f.y + f.h - H;
  let cue = null;
  if (shot === 'full' && !b.hasFeet) cue = b.headTop > H * .22 ? 'down' : 'back';
  else if (shot === 'half' && !b.hasHips) cue = b.headTop > H * .25 ? 'down' : 'back';
  else if (f.h > H * 1.16 || f.w > W * 1.16) cue = 'back';
  else if (f.h < H * .5) cue = 'fwd';
  else if (T > ty && B > ty) cue = 'back';
  else if (T > ty) cue = 'up';
  else if (B > ty) cue = 'down';
  else if (L > tx && R > tx) cue = 'back';
  else if (L > tx) cue = 'left';
  else if (R > tx) cue = 'right';
  let soft = null;
  if (!cue) {
    if (shot === 'full' && b.standing && b.legRatio < 1.36) soft = 'low';
    else if (light.face != null && light.face < .24 && light.scene - light.face > .1) soft = 'dark';
    else if (light.face > .93) soft = 'bright';
  }
  const over = Math.max(0, L / f.w, R / f.w, T / f.h, B / f.h), size = f.h < H * .5 ? 1 - f.h / (H * .5) : Math.max(0, f.h / H - 1);
  return { cue, soft, ok: !cue, crop, ideal: f, score: Math.round(100 * clamp(1 - over * 2.2 - size * 1.2 - (soft ? .1 : 0), 0, 1)) };
}
