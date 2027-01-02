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
  const standing = legStraight(hL, kL, aL) && legStraight(hR, kR, aR), legH = (avg(aL.y, aR.y) - hipY) / torso, hipsIn = inside(hL) && inside(hR) && hipY - headTop > d * 6, toes = (inside(aL) || inside(aR)) && Math.max(aL.y, aR.y) < H * .99 && footY < H; // 坐着蹲着，常有一只脚被挡住
  const seated = !standing && hipsIn && toes && legH < 1.3 && footY - headTop > d * 7, squat = seated && legH < .85 && kneeY < hipY + torso * .35, tbl = !hipsIn && Math.max(hL.v, hR.v) < .55 && hipY < H * .97 && shoulderY < H * .7 && shoulderY - headTop < H * .34;
  const headHalf = Math.max(d * 1.6, earD * .6), core = [sL.x, sR.x, ...(hL.v > .3 || hR.v > .3 ? [hL.x, hR.x] : [])], legs = [kL, kR, aL, aR].filter(q => q.v > .3).map(q => q.x);
  return {
    coreL: Math.min(...core), coreR: Math.max(...core), legL: Math.min(...core, ...legs), legR: Math.max(...core, ...legs), headHalf,
    eye, d, headTop, top, handsUp: up.length > 0, upBox: up.length ? { l: Math.min(...up.map(h => h.x)) - d * 1.4, r: Math.max(...up.map(h => h.x)) + d * 1.4, t: Math.min(...up.map(h => h.y)) - d * 1.4 } : null, footY, shoulderY, hipY, kneeY, shoulderW, torso,
    chinY: mouthY + d * .95, square: Math.abs(sL.x - sR.x) / torso, // 肩膀多正：1 左右是正对镜头
    ankleY: avg(aL.y, aR.y),
    hasFeet: toes && (seated || footY - headTop > d * 13), seated, squat, tbl, // 身体比例不对就不信
    feetIn: toes, // 坐着时用：脚在画面里就行
    hasHips: hipsIn,
    hasKnees: inside(kL) && inside(kR),
    standing,
    legRatio: (avg(aL.y, aR.y) - hipY) / torso,
    minX: Math.min(...all.map(q => q.x), eye.x - headHalf), maxX: Math.max(...all.map(q => q.x), eye.x + headHalf),
    cx: avg(eye.x, sL.x, sR.x, hL.v > .5 ? avg(hL.x, hR.x) : avg(sL.x, sR.x)),
    look: clamp((p(0).x - avg(p(7).x, p(8).x)) / (d * 2.2), -1, 1) // 脸朝向：负=画面左
  };
}

/** 两个人（大人带孩子、情侣）当成一个整体来取景：谁都不能切 */
export function join(a, b) {
  const big = a.footY - a.headTop >= b.footY - b.headTop ? a : b, sm = big === a ? b : a, l = Math.min(a.minX, b.minX), r = Math.max(a.maxX, b.maxX), mn = k => Math.min(a[k], b[k]), mx = k => Math.max(a[k], b[k]), up = [a.upBox, b.upBox].filter(Boolean);
  const ex = [a, b].map(q => q.eye.x), box = { l: Math.min(...ex) - big.d * 2, r: Math.max(...ex) + big.d * 2, t: mn('headTop') - big.d * .5 }; for (const u of up) { box.l = Math.min(box.l, u.l); box.r = Math.max(box.r, u.r); box.t = Math.min(box.t, u.t); }
  return { ...big, two: true, other: sm, minX: l, maxX: r, top: mn('top'), headTop: mn('headTop'), footY: mx('footY'), coreL: mn('coreL'), coreR: mx('coreR'), legL: mn('legL'), legR: mx('legR'), hasFeet: big.hasFeet && (sm.hasFeet || sm.footY <= big.footY + big.d * 2), shoulderW: Math.max(big.shoulderW, mx('coreR') - mn('coreL') + big.d * 2), headHalf: (Math.max(...ex) - Math.min(...ex)) / 2 + big.headHalf, eye: { x: (ex[0] + ex[1]) / 2, y: (a.eye.y + b.eye.y) / 2 }, cx: (l + r) / 2, look: 0, square: 0, upBox: box };
}
/** 旁边这个人是一起的，还是路人：离得近、大小差不多才算一起 */
export const together = (a, b) => { const h = Math.max(a.footY - a.headTop, a.d * 9), gap = Math.max(a.minX, b.minX) - Math.min(a.maxX, b.maxX); return b.d > a.d * .42 && b.d < a.d * 2.4 && gap < h * .22 && Math.abs(b.headTop - a.headTop) < h * .75 && Math.hypot(a.eye.x - b.eye.x, a.eye.y - b.eye.y) > a.d * 1.5; };

/** 身子有没有一边出画：-1 左边切了，1 右边切了，0 没事 */
export function cutSide(b, shot, W) {
  const [l, r] = b.crew ? [b.minX + b.d, b.maxX - b.d] : shot === 'close' ? [b.eye.x - b.headHalf, b.eye.x + b.headHalf] : shot === 'full' ? [b.legL, b.legR] : [b.coreL, b.coreR], m = b.d * (shot === 'close' ? 0 : .5);
  if (r - l + 2 * m > W * .86) return 0; // 太近了，左右挪没用
  return r + m > W ? 1 : l - m < 0 ? -1 : 0;
}
export function pickShot(b) { return b.hasFeet ? 'full' : b.hasHips || b.handsUp || b.tbl ? 'half' : 'close'; }
// 尊重拍的人原来的取景：裁剪最多裁到 keep 这个比例，没拍到脚的裁得更少
export function relax(f, W, H, keep, b, live) { // live：刚刚对着格子拍的，按格子裁；别处来的照片少裁一点
  if (!b?.hasFeet && !live) keep = Math.max(keep, .84); const q = Math.max(1, Math.min(keep * W / f.w, keep * H / f.h)); if (q <= 1) return f;
  const w = Math.min(W, f.w * q), h = Math.min(H, f.h * q); return { x: clamp(f.x - (w - f.w) / 2, 0, W - w), y: clamp(f.y - (h - f.h) * .4, 0, H - h), w, h };
}

// 理想取景框（可能超出画面，超出的部分就是要提示走位的方向）
// 用九宫格放人：上面一整排留给花、天、楼，人在下面两排。全身脚贴着底边，显高
// center 中下两格 / thirdL 人在右下四格、左边留景 / thirdR 人在左下四格 / wide 人更小、景更大 / table 坐在桌边，菜放最下面一排
export const STYLE = { center: '中下两格', both: '下面两排', group: '大家都在中间', third: '靠边四格', thirdL: '右下四格', thirdR: '左下四格', wide: '头顶多留景', wideL: '右下角', wideR: '左下角', table: '菜在最下一排', tableL: '人在右上四格', tableR: '人在左上四格', tableT: '人在中上两排' };
/** 该站进哪几格：[左列, 右列, 上排, 下排]，都从 0 数 */
export const CELL = { center: [1, 1, 1, 2], both: [0, 2, 1, 2], group: [0, 2, 1, 2], thirdL: [1, 2, 1, 2], thirdR: [0, 1, 1, 2], wide: [1, 1, 1, 2], wideL: [2, 2, 1, 2], wideR: [0, 0, 1, 2], table: [0, 2, 0, 1], tableL: [1, 2, 0, 1], tableR: [0, 1, 0, 1], tableT: [0, 2, 0, 1] };
const spread = b => (b.maxX - b.minX) / Math.max(1, b.footY - b.top) > .62; // 手臂张开：放中间，不然手会被切掉
export const styleOf = (b, shot, style) => b.crew ? 'group' : style && style !== 'auto' ? style : b.two && shot !== 'close' ? 'both' : b.tbl && shot === 'half' ? 'table' : shot === 'close' || (shot === 'full' && spread(b)) ? 'center' : Math.abs(b.look) > .2 ? 'third' : 'center';
/** 定下来就不再变：三分线连左右也定住，免得她一转头圆点就跳 */
export const settle = (b, shot, style) => { const s = styleOf(b, shot, style); return s === 'third' ? (Math.abs(b.look) > .1 && b.look < 0 ? 'thirdL' : 'thirdR') : s; };
export function idealFrame(b, shot, aspect, style = 'auto') {
  style = styleOf(b, shot, style); if (style === 'group' && b.crew) return crowd(b, shot, aspect); const wide = style.startsWith('wide'), third = style.startsWith('third'), tab = style.startsWith('table'), land = aspect > 1; let top = b.headTop, bottom, head, foot = 0;
  if (tab) { head = style === 'tableT' ? .1 : style === 'table' ? .2 : .13; bottom = b.headTop + (b.shoulderY - b.headTop) * (1 - head) / (land ? .32 : .21); }
  else if (shot === 'full') { top = b.top; bottom = b.footY; head = b.handsUp && b.headTop - b.top > b.d ? (wide ? .32 : .2) : wide ? .43 : .315; foot = b.seated ? .06 : wide ? .045 : .035; }
  else if (shot === 'half') { const knee = b.hasKnees || b.kneeY > b.hipY ? b.kneeY - b.hipY : b.torso * .85; bottom = land ? b.hipY - b.torso * (wide ? .25 : .05) : b.hipY + knee * (wide ? .5 : third ? .5 : .58); head = wide ? .42 : land ? .2 : third ? .32 : .25; }
  else { bottom = b.shoulderY + b.shoulderW * (land ? .2 : .42); head = .13; }
  let h = (bottom - top) / (1 - head - foot), w = h * aspect, grow = 1;
  const need = tab ? 0 : shot === 'full' ? (b.maxX - b.minX) * (b.seated ? 1.22 : 1.14) : shot === 'half' ? b.shoulderW * 1.5 : b.shoulderW * 1.05;
  if (w < need) { grow = need / w; w *= grow; h *= grow; }
  const mid = tab ? b.eye.x * .5 + b.cx * .5 : shot === 'full' ? (b.minX + b.maxX) / 2 * .5 + b.cx * .5 : b.eye.x * .6 + b.cx * .4;
  // 脸朝哪边，哪边多留一点空间
  const side = /L$/.test(style) ? -1 : /R$/.test(style) ? 1 : Math.abs(b.look) > .1 ? Math.sign(b.look) : 1, x = mid - w / 2 + (/^third|[LR]$/.test(style) ? side * w * (wide ? .19 : .155) : b.look * w * .04), cut = shot === 'full' ? 0 : Math.max(0, b.maxX + b.d * .35 - x - w) - Math.max(0, x - b.minX + b.d * .35), xx = x + clamp(cut, -w * .12, w * .12); // 手肘和手也要留在画面里
  const y = tab ? top - head * h : shot === 'full' ? bottom + h * foot - h : bottom - h + (grow > 1 ? (h - h / grow) * .35 : 0);
  const box = shot === 'full' ? { l: b.minX - b.d * 1.4, r: b.maxX + b.d * 1.4, t: top - b.d * .8, b: bottom + b.d * .15 } : { l: b.eye.x - b.d * 2, r: b.eye.x + b.d * 2, t: top - b.d * .4, b: b.chinY };
  if (b.upBox) { box.l = Math.min(box.l, b.upBox.l); box.r = Math.max(box.r, b.upBox.r); box.t = Math.min(box.t, b.upBox.t); } // 举起来的手不能切
  return { x: xx, y, w, h, box, head, foot };
}

// 合照：从最左的肩膀到最右的肩膀、从最高的头到最低的脚，一个都不切
function crowd(b, shot, aspect) {
  const full = shot === 'full', hd = full ? .22 : shot === 'half' ? .2 : .14, ft = full ? .05 : 0, B = full ? b.footY : shot === 'half' ? b.lowY + b.torso * .95 : b.chinLow + b.d * 2.6, top = b.headTop, need = b.maxX - b.minX + b.d * (shot === 'close' ? 1.4 : 3.2); let h = (B - top) / (1 - hd - ft), w = h * aspect, more = 0; if (w < need) { more = need / aspect - h; w = need; h = w / aspect; }
  const x = (b.minX + b.maxX) / 2 - w / 2, y = full ? B + h * ft - h : B - h + more * (shot === 'close' ? .5 : .42), box = { l: b.minX - b.d * .6, r: b.maxX + b.d * .6, t: top - b.d * .7, b: full ? B + b.d * .15 : b.chinLow }; if (b.upBox) { box.l = Math.min(box.l, b.upBox.l); box.r = Math.max(box.r, b.upBox.r); box.t = Math.min(box.t, b.upBox.t); }
  return { x, y, w, h, box, head: hd, foot: ft };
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
  else if (shot === 'half' && !b.hasHips && !b.tbl && !String(style).startsWith('table')) cue = b.headTop > H * .25 ? 'down' : 'back';
  else if (f.h > H * 1.12 || f.w > W * 1.12) cue = 'back';
  else if (Math.max(f.h / H, b.crew ? f.w / W : 0) < .56) cue = 'fwd';
  else if (T > ty && B > ty) cue = 'back';
  else if (T > ty) cue = 'up';
  else if (B > ty) cue = 'down';
  else if (L > tx && R > tx) cue = 'back';
  else if (L > tx) cue = 'left';
  else if (R > tx) cue = 'right';
  let soft = null;
  if (!cue) {
    if (shot === 'full' && !b.crew && b.standing && b.legRatio < 1.3) soft = 'low';
    else if (light.face != null && light.face < .24 && light.scene - light.face > .1) soft = 'dark';
    else if (light.face > .93) soft = 'bright';
  }
  const over = Math.max(0, L / f.w, R / f.w, T / f.h, B / f.h), size = Math.max(f.h / H, b.crew ? f.w / W : 0) < .56 ? 1 - f.h / (H * .56) : Math.max(0, f.h / H - 1);
  return { cue, soft, ok: !cue, crop, ideal: f, score: Math.round(100 * clamp(1 - over * 2.2 - size * 1.2 - (soft ? .1 : 0), 0, 1)) };
}
