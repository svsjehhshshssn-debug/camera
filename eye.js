// 摄影师的眼睛：看光从哪来、看姿势哪里最该改、按快门前教她做什么表情。规则都来自人像摄影的基本功
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fc = document.createElement('canvas'); fc.width = fc.height = 96;

/** 把脸单独放大看。ratio 两边脸的明暗比，dir 亮的一边（-1 画面左），lid 眼窝、pouch 眼袋比脸颊暗多少 */
export function readLight(src, b, lm, W, H) {
  const R = b.d * 2.4, X = b.eye.x - R, Y = b.eye.y - R * .8, x = fc.getContext('2d', { willReadFrequently: true }); if (b.d < 18) return null; // 太远了，看不清脸
  x.drawImage(src, X, Y, R * 2, R * 2, 0, 0, 96, 96); const D = x.getImageData(0, 0, 96, 96).data, k = 96 / (R * 2), r = Math.max(1, Math.round(b.d * k * .17));
  const at = (px, py) => { const a = [], cx = Math.round((px - X) * k), cy = Math.round((py - Y) * k); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const u = cx + i, v = cy + j; if (u < 0 || v < 0 || u > 95 || v > 95) continue; const q = (v * 96 + u) * 4; a.push([(D[q] * .3 + D[q + 1] * .59 + D[q + 2] * .11) / 255, D[q], D[q + 1], D[q + 2]]); } a.sort((m, n) => m[0] - n[0]); return a[a.length >> 1] || [0, 0, 0, 0]; };
  const e = i => ({ x: lm[i].x * W, y: lm[i].y * H }), A = e(2), B = e(5), [l, q] = A.x < B.x ? [A, B] : [B, A], row = y => [at(l.x - b.d * .04, l.y + b.d * y), at(q.x + b.d * .04, q.y + b.d * y)], [C1, C2] = row(.62), low = row(.86), pouch = row(.2), lids = row(-.16), c1 = Math.max(C1[0], low[0][0]), c2 = Math.max(C2[0], low[1][0]), hi = Math.max(c1, c2, .01), red = c => c[1] / (c[1] + c[2] + c[3] + 1);
  const skin = Math.min(red(C1), red(C2)) > .36 && Math.abs(red(C1) - red(C2)) < .07; // 两边都真的是皮肤，不是头发、手、墨镜
  return { ratio: Math.min(c1, c2) / hi, dir: c1 > c2 ? -1 : 1, lid: (lids[0][0] + lids[1][0]) / 2 / hi, pouch: (pouch[0][0] + pouch[1][0]) / 2 / hi, skin: skin ? 1 : 0, lo: Math.min(c1, c2), face: (c1 + c2) / 2, hi };
}
/** 手臂离身体多远、脚分开多少、脖子露出多少，都按身体大小算 */
export function readPose(b, lm, W, H) {
  const p = i => ({ x: lm[i].x * W, y: lm[i].y * H, v: lm[i].visibility ?? 1 });
  const gap = (s, e, h, w) => { const S = p(s), E = p(e), Q = p(h), N = p(w), t = y => S.x + (Q.x - S.x) * clamp((y - S.y) / Math.max(1, Q.y - S.y), 0, 1.1); return { g: Math.max(Math.abs(E.x - t(E.y)), Math.abs(N.x - t(N.y))) / b.torso, v: Math.min(E.v, S.v) }; }, L = gap(11, 13, 23, 15), R = gap(12, 14, 24, 16);
  return { arm: Math.max(L.g, R.g), armV: Math.min(L.v, R.v), feet: Math.abs(p(27).x - p(28).x) / b.torso, knee: Math.abs(p(25).y - p(26).y) / b.torso, slope: Math.abs(p(11).y - p(12).y) / b.torso };
}
// 这几种姿势本来就该这样，不提醒
const ARMOK = ['back', 'backlook', 'walk', 'cup', 'chin', 'umbrella', 'hand', 'twirl', 'sit', 'sitside', 'squat', 'chop', 'plate', 'pull', 'cart', 'hold', 'hug', 'lay', 'profile'], LEGOK = ['walk', 'back', 'backlook', 'twirl', 'sit', 'sitside', 'squat', 'hand', 'pull', 'cart', 'hold', 'hug', 'lay', 'profile', 'stretch', 'toss'], SIDE = ['back', 'backlook', 'farlook', 'windowlook', 'profile', 'lookup', 'shade', 'lay'];
/** 最该说的一句：光最要紧，然后是姿势。返回 null 就是都挺好 */
export function tip({ L, P, b, light, shot, pose, spec, noon = (h => h >= 10 && h < 16)(new Date().getHours()) }) {
  const dark = (light?.scene ?? .5) < .3, side = SIDE.includes(pose) || spec?.light === 'window' || spec?.d.sil || spec?.d.prop === 'blinds';
  if (L && !spec?.d.sil && Math.abs(b.look) < .55) {
    if (!dark && !side && noon && L.ratio > .6 && L.skin && L.lid < .5 && L.lid > .2 && L.pouch < .72 && L.hi > .42) return 'top'; // 中午的太阳在头顶：眼窝和眼袋都黑
    if (!side && L.skin && L.ratio < .45 && L.lo > .07 && L.hi > .25) return 'split';
  }
  if (!P || b.two || shot === 'close') return null;
  if (!ARMOK.includes(pose) && b.hasHips && !b.seated && !b.tbl && P.armV > .6 && P.arm < .19) return 'arm';
  if (shot === 'full' && b.standing && b.hasFeet && !LEGOK.includes(pose) && P.feet < .22 && P.knee < .045) return 'leg';
  return null;
}
// 表情：先让她动一下，自然的表情在动作刚结束的那一秒
export const SAY = { x1: '闭上眼睛，再慢慢睁开看镜头', x2: '深吸一口气，慢慢呼出来', x3: '想一件最开心的事，笑出来', x4: '额头往前一点，下巴收一点', x5: '先大笑一下，再慢慢收住', x6: '嘴巴放松，眼睛看镜头后面一点', x7: '下巴抬一点，眼睛看远处', x8: '肩膀往下沉，手指放松', x9: '头靠近一点，看着对方笑', x10: '看看旁边的人，一起笑', x11: '都先闭上眼，听到一再睁开', x12: '肩膀挨着肩膀，再靠近一点' };
export function mood(n, { shot, pose, two, sil, wear, crew, kid }) {
  if (sil || pose === 'back') return null; if (crew > 2) return ['x10', 'x12', 'x5', 'x2'][n % 4]; if (two) return ['x9', 'x5', 'x2'][n % 3]; if (SIDE.includes(pose)) return ['x7', 'x2', 'x8'][n % 3];
  return (shot === 'full' ? ['x2', 'x3', 'x8', 'x5'] : shot === 'close' ? ['x1', 'x4', 'x3', 'x6'] : ['x3', 'x1', 'x8', 'x4', 'x5', 'x2'])[n % (shot === 'half' ? 6 : 4)];
}
