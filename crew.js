// 多人合照：数人头、把一群人当成一个整体取景、教大家怎么站。纯计算，不碰页面
const med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] || 0; }, avg = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
/** 一张脸 → 一个大概的身体（只看到脸的时候，肩膀、胯、脚都按人的比例估） */
export function asBody(h, W, H) {
  const ex = h.e[0] * W, ey = h.e[1] * H, my = h.m[1] * H, d = Math.max(Math.abs(my - ey), h.h * H * .36), sy = ey + d * 3.6, t = d * 7.2, hy = sy + t;
  return { eye: { x: ex, y: ey }, d, headTop: ey - d * 2.2, top: ey - d * 2.2, chinY: my + d * .95, shoulderY: sy, torso: t, hipY: hy, kneeY: hy + d * 6.4, ankleY: hy + d * 12.8, footY: hy + d * 14, shoulderW: d * 6, coreL: ex - d * 2.9, coreR: ex + d * 2.9, legL: ex - d * 2.9, legR: ex + d * 2.9, minX: ex - d * 3.5, maxX: ex + d * 3.5, headHalf: d * 1.6, cx: ex, look: 0, square: 1, hasFeet: false, feetIn: false, hasHips: hy < H, hasKnees: false, seated: false, squat: false, tbl: false, standing: true, legRatio: 1.7, handsUp: false, upBox: null, guess: true };
}
/** 哪些脸是一起的：挨着的、大小差不多的算一群；挑最像主角的那一群。远处的路人、旁边不认识的人、看错的都不算。main：正在跟着的那个人的眼睛 */
export function grouping(heads, W, H, main = null) {
  const L = heads.filter(h => h.s > .64 && h.w * W > 9).map(h => ({ ...h, d: Math.max(Math.abs(h.m[1] - h.e[1]) * H, h.h * H * .36), X: h.e[0] * W, Y: h.e[1] * H })); if (!L.length) return []; let best = null;
  for (const big of [...L].sort((a, b) => b.d - a.d).slice(0, 10)) {
    const top = med(L.filter(h => h.d > big.d * .5 && h.d <= big.d).map(h => h.d)), G = [big], rest = L.filter(h => h !== big && h.d > top * .5 && h.d <= big.d * 1.01);
    for (let i = 0; i < G.length; i++) for (let j = rest.length; j--;) { const a = G[i], b = rest[j], d = (a.d + b.d) / 2; if (Math.abs(a.X - b.X) < d * 13 && Math.abs(a.Y - b.Y) < d * 15) { G.push(b); rest.splice(j, 1); } }
    let v = 0; for (const h of G) v += (h.d / W) ** 1.5 * (h.s - .6) * (1.25 - Math.abs(h.X / W - .5)); if (main && G.some(h => Math.hypot(h.X - main.x, h.Y - main.y) < h.d * 2.5)) v *= 1.8; if (!best || v > best.v) best = { v, G };
  } return best.G.sort((a, b) => a.X - b.X);
}
/** 一群人当成一个整体：谁都不能切。main 是跟得最准的那个人（有的话） */
export function groupBody(G, W, H, main, more = []) {
  const B = G.map(h => asBody(h, W, H)), d = med(B.map(b => b.d)), near = main && !main.guess && B.some(b => Math.hypot(b.eye.x - main.eye.x, b.eye.y - main.eye.y) < Math.max(main.d, d) * 3) ? main : null, mine = more.filter(q => q !== near && !q.faceOnly && B.some(b => Math.hypot(b.eye.x - q.eye.x, b.eye.y - q.eye.y) < d * 2.2)), all = [...B, ...(near ? [near] : []), ...mine], mn = k => Math.min(...all.map(b => b[k])), mx = k => Math.max(...all.map(b => b[k])), ex = B.map(b => b.eye.x), l = mn('minX'), r = mx('maxX'), low = B.reduce((a, b) => b.eye.y > a.eye.y ? b : a), bk = near || low, foot = near?.hasFeet ? Math.max(near.footY, Math.min(H * .999, low.eye.y > near.eye.y + d * 4 && !near.seated ? near.footY + d * .9 : 0)) : bk.footY;
  return { ...bk, guess: false, two: true, crew: G.length, G, list: B, other: B[0] === bk ? B[1] : B[0], d, minX: l, maxX: r, top: mn('top'), headTop: Math.min(...B.map(b => b.headTop)), chinLow: Math.max(...B.map(b => b.chinY)), lowY: low.shoulderY, torso: near?.hasHips ? near.torso : d * 7.2, footY: foot, hasFeet: !!near?.hasFeet, feetIn: !!near?.feetIn, hasHips: near ? near.hasHips : low.hipY < H * .99, standing: near ? near.standing : true, seated: !!near?.seated, squat: false, tbl: false, coreL: mn('coreL'), coreR: mx('coreR'), legL: mn('legL'), legR: mx('legR'), shoulderW: mx('coreR') - mn('coreL'), headHalf: (Math.max(...ex) - Math.min(...ex)) / 2 + d * 1.6, eye: { x: (Math.min(...ex) + Math.max(...ex)) / 2, y: avg(B.map(b => b.eye.y)) }, cx: (l + r) / 2, look: 0, square: 0, handsUp: !!near?.handsUp, upBox: near?.upBox || null };
}
/** 合照用多宽的画幅：人站得宽就用方的或横的，窄就用竖的。base 是原来的比例 */
export function groupAspect(b, shot, base = 3 / 4) {
  const B = shot === 'full' ? b.footY : shot === 'half' ? b.lowY + b.torso * .95 : b.chinLow + b.d * 2.6, h = (B - b.headTop) / (shot === 'full' ? .73 : shot === 'half' ? .8 : .86), r = ((b.maxX - b.minX) + b.d * 3.2) / Math.max(1, h); return base > 1 ? base : r < .92 ? base : r < 1.22 ? 1 : 4 / 3;
}
/**
 * 看一眼站得好不好，返回最要紧的一件事。看不出问题返回 null
 * line: 这种拍法本来就要站一排；look: 要不要看镜头
 */
export function arrange(b, W, H, { line = false, look = true, shot = 'full', self = false } = {}) {
  const L = b.list, G = b.G, n = L.length; if (!n || n < 2) return null; const fw = G.map(h => h.w * W), fh = G.map(h => h.h * H), X = L.map(q => q.eye.x), Y = L.map(q => q.eye.y), d = b.d;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const dx = Math.abs(X[i] - X[j]), dy = Math.abs(Y[i] - Y[j]), w = (fw[i] + fw[j]) / 2, h = (fh[i] + fh[j]) / 2; if (dx < w * .52 && dy < h * .85) return 'gHide'; } // 两张脸叠在一起
  if (self) if (X[0] - fw[0] * .95 < 0 || X[n - 1] + fw[n - 1] * .95 > W) return 'gEdge'; // 自拍伸不远，只能人靠拢；别人拍就往后退
  let gap = 0; for (let i = 1; i < n; i++) gap = Math.max(gap, X[i] - X[i - 1]); if (gap > d * 9.5) return 'gGap'; // 中间空出一个人的位置
  if (n >= 3 && !line) { const hi = Y.indexOf(Math.min(...Y)), nb = hi === 0 ? Y[1] : Y[n - 2]; if ((hi === 0 || hi === n - 1) && nb - Y[hi] > d * 3.2 && shot !== 'close') return 'gTall'; }
  if (n >= 5 && !line && Math.max(...Y) - Math.min(...Y) < d * 2.2) return 'gLine'; // 头全在一条线上
  const ds = L.map(q => q.d); if (Math.max(...ds) / Math.min(...ds) > 1.75) return 'gDepth';
  if (look && G.filter(h => h.turn > .5).length && G.filter(h => h.turn > .5).length <= Math.max(1, n * .4)) return 'gLook'; return null;
}
export const ARR = { gHide: '有人的脸被挡住了，往旁边挪半步', gEdge: '边上的人往中间靠一点', gGap: '中间空了，大家往里挤一挤', gTall: '个子最高的站到中间去', gLine: '头都一样高，前面的人蹲下来', gDepth: '后面的人往前一步，别离太远', gLook: '还有人没看镜头，喊他一声', gDark: '脸太暗，大家换到亮一点的地方' };
