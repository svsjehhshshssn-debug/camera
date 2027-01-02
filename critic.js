// 摄影师点评：看光线、机位、姿势、构图，挑最该改的一处说
import { readBody, pickShot, cutSide } from './coach.js';

/** 从照片里读出等效焦距，判断是不是用 1x 贴脸拍的 */
export async function focal(file) {
  try {
    const b = new DataView(await file.slice(0, 131072).arrayBuffer()); if (b.getUint16(0) !== 0xFFD8) return null; let o = 2;
    while (o < b.byteLength - 4) {
      const m = b.getUint16(o), n = b.getUint16(o + 2); if (m === 0xFFE1 && b.getUint32(o + 4) === 0x45786966) {
        const t = o + 10, le = b.getUint16(t) === 0x4949, u2 = p => b.getUint16(p, le), u4 = p => b.getUint32(p, le); let sub = 0;
        const scan = (d, want) => { const c = u2(d); for (let i = 0; i < c; i++) { const e = d + 2 + i * 12; if (u2(e) === want) return want === 0x8769 ? u4(e + 8) : u2(e + 8); } return 0; };
        sub = scan(t + u4(t + 4), 0x8769); return sub ? scan(t + sub, 0xA405) || null : null;
      }
      if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) return null; o += 2 + n;
    }
  } catch { } return null;
}

const STILL = { hip: 1, lean: 1, farlook: 1, windowlook: 1, hair: 1 };
/** 她头后面乱不乱：看头周围一圈的细碎程度，0.17 以上算乱 */
export function clutter(c, b) { // c 是小图，b 是按小图坐标算的身体
  const W = c.width, H = c.height, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, L = (x, y) => { const i = ((y | 0) * W + (x | 0)) * 4; return (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255; }, R = b.d * 2.6; let e = 0, m = 0;
  for (let a = -200; a <= 20; a += 4) for (const q of [1.15, 1.45, 1.8]) { const t = a * Math.PI / 180, x = b.eye.x + Math.cos(t) * R * q, y = b.eye.y - b.d * .2 + Math.sin(t) * R * q; if (x < 2 || y < 2 || x > W - 3 || y > H - 3) continue; e += Math.abs(L(x + 2, y) - L(x - 2, y)) + Math.abs(L(x, y + 2) - L(x, y - 2)); m++; }
  return m > 30 ? e / m : 0;
}
export function critique(c, lab, spec = null, mm = null) {
  const k = 640 / Math.max(c.width, c.height), s = document.createElement('canvas'); s.width = Math.round(c.width * k); s.height = Math.round(c.height * k); const x = s.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, s.width, s.height);
  const W = s.width, H = s.height, lm = lab.ai.pose(s)[0], out = [], say = (kind, w, t) => { if (!(spec?.d?.two && kind === '姿势' && w < 80)) out.push({ kind, w, t }); }; // 两个人时不挑单个人的站姿
  const faceIn = lm => { const b = readBody(lm, c.width, c.height); return lab.face(c, { x: b.eye.x, y: b.eye.y + b.d * .4, s: b.d * 9 }); };
  if (!lm) { let a = 0, m = 0; const q = x.getImageData(0, 0, W, H).data; for (let i = 0; i < q.length; i += 52) { a += q[i + 1]; m++; } if (a / m < 42) return { rows: [{ t: '光线', ok: false }], fix: '太暗了，连人都看不清。走到亮一点的灯旁边，让光照在她脸上。', ok: false, info: null }; }
  if (!lm) return { rows: [], fix: '没认出人。让她正对你，离近两步再拍一张。', ok: false, info: null };
  const b = readBody(lm, W, H), f = faceIn(lm), d = x.getImageData(0, 0, W, H).data, L = (px, py) => { const i = ((Math.min(H - 1, Math.max(0, py | 0)) * W) + Math.min(W - 1, Math.max(0, px | 0))) * 4; return (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255; };
  const spot = (px, py, r = 2) => { let a = 0, n = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { a += L(px + i, py + j); n++; } return a / n; };
  let scene = 0, n = 0; for (let i = 0; i < d.length; i += 52) { scene += (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255; n++; } scene /= n;
  const pose = spec?.pose, shot = pickShot(b), info = { scene };
  // 光线
  if (spec?.d.sil) ; else if (f) {
    const P = j => [f.pt[j][0] * k, f.pt[j][1] * k], r = Math.max(1, Math.round(f.fw * k * .03)), at = j => spot(...P(j), r), cl = at(50), cr = at(280), fh = at(151), fl = (cl + cr + fh) / 3, eyes = (at(223) + at(443)) / 2, ratio = Math.min(cl, cr) / Math.max(cl, cr, .01);
    Object.assign(info, { face: fl, ratio, socket: eyes / Math.max(.01, fh) });
    if (fl < .2 && scene - fl > .16) say('光线', 90, '脸比背景暗太多。让她转向亮的一边，或者先点一下她的脸再拍。');
    else if (fl < .16) say('光线', 86, '太暗了。走到亮一点的灯旁边，让光照在她脸上。');
    else if (fl > .5 && eyes / fh < .42 && ratio > .7) say('光线', 66, '光从头顶直晒，眼窝有黑影。带她到树荫或屋檐下拍。');
    else if (ratio < .42 && f.front > .6) say('光线', 58, '脸一半太黑。让她往光那边转一点，两边都看得清。');
    if (Math.max(f.blend.eyeBlinkLeft || 0, f.blend.eyeBlinkRight || 0) > .62 && !['lookup', 'cup'].includes(pose) && f.front > .5) say('姿势', 84, '闭眼了。数“三、二、一”，让她在“一”的时候睁开。');
  } else if (scene < .1) say('光线', 86, '太暗了。走到亮一点的灯旁边，让光照在她脸上。');
  // 构图
  const tall = ((b.hasFeet ? b.footY : Math.min(H, b.hipY + b.torso)) - b.headTop) / H;
  { const c = cutSide(b, spec?.shot || shot, W); if (c) say('构图', 88, `她有一边没拍进来。镜头往${c < 0 ? '左' : '右'}挪一点，整个人都要在画面里。`); }
  if (b.headTop < -b.d * .4 && spec?.shot !== 'close') say('构图', 82, '头顶切掉了。镜头往上抬一点。');
  if (spec?.shot === 'full' && !b.hasFeet && b.hasHips) say('构图', 80, '脚没拍全。往后退两步，让脚贴近画面底边。');
  if ((spec?.shot === 'full' || !spec) && b.hasFeet && tall < (/^wide/.test(spec?.st) ? .2 : b.seated ? .3 : .38)) say('构图', 72, '人太小了。往前走几步，让她占到画面的三分之二。');
  if (spec?.shot === 'close' && shot === 'full') say('构图', 76, '这张要拍特写。走近，或者换 3x，只拍到胸口。');
  else if (spec?.shot === 'half' && shot === 'full' && tall < .8) say('构图', 70, '这张拍半身。走近一点，拍到大腿就行。');
  // 头后面乱不乱：看头周围一圈的细碎程度
  { const R = b.d * 2.6, cx = b.eye.x, cy = b.eye.y - b.d * .2; let e = 0, m = 0; for (let a = -200; a <= 20; a += 4) for (const q of [1.15, 1.45, 1.8]) { const t = a * Math.PI / 180, px = cx + Math.cos(t) * R * q, py = cy + Math.sin(t) * R * q; if (px < 2 || py < 2 || px > W - 3 || py > H - 3) continue; e += Math.abs(L(px + 2, py) - L(px - 2, py)) + Math.abs(L(px, py + 2) - L(px, py - 2)); m++; } info.clutter = m > 30 ? e / m : 0; if (info.clutter > .17) say('构图', 46, '她头后面太乱。你往旁边挪两步，换一块干净的背景。'); }
  // 机位
  if (b.hasFeet && b.standing) { info.leg = b.legRatio; if (b.legRatio < 1.28) say('机位', 78, '手机举得太高，腿被压短了。把手机放低到她胸口，人再往后退两步。'); }
  if (mm && mm < 35 && spec && parseFloat(spec.lens) >= 2) say('机位', 68, '这张是 1x 拍的，脸容易变形。点一下 2x，人往后退几步再拍。');
  // 姿势
  const p = i => ({ x: lm[i].x * W, y: lm[i].y * H, v: lm[i].visibility ?? 1 }), sh = Math.abs(p(11).x - p(12).x) / b.torso; info.square = sh;
  if (b.hasHips && sh > .72 && (!f || f.front > .7) && !['cup', 'twirl', 'stretch', 'hand', 'chin', 'sit', 'sitside', 'chop', 'plate', 'squat', 'spread', 'spread1', 'akimbo2', 'back', 'hat', 'toss', 'umbrella'].includes(pose) && !b.tbl) say('姿势', 62, '身体太正，像证件照。让她身体侧 45 度，只把脸转回来。');
  if (b.hasHips && (shot !== 'close')) {
    const gap = (s1, e1, h1, w1) => { const S = p(s1), E = p(e1), Hh = p(h1), Wr = p(w1), t = (E.y - S.y) / Math.max(1, Hh.y - S.y), lx = S.x + (Hh.x - S.x) * t; return Math.max(Math.abs(E.x - lx), Math.abs(Wr.x - (S.x + (Hh.x - S.x) * Math.min(1.1, (Wr.y - S.y) / Math.max(1, Hh.y - S.y))))) / b.torso; }, g = Math.max(gap(11, 13, 23, 15), gap(12, 14, 24, 16)); info.arm = g;
    if (g < .2 && (STILL[pose] || !spec)) say('姿势', 54, '手臂贴着身体，会显胖。让手离开腰一点，叉腰或者拨头发都行。');
  }
  if (b.hasFeet && b.standing && (STILL[pose] || !spec)) { const ank = Math.abs(p(27).x - p(28).x) / b.torso, kn = Math.abs(p(25).y - p(26).y) / b.torso; info.ank = ank; if (ank < .42 && kn < .07) say('姿势', 50, '两条腿站得太直。重心放在后腿，前脚往前点一下地。'); }
  out.sort((a, q) => q.w - a.w); const bad = new Set(out.map(o => o.kind));
  return { rows: ['光线', '机位', '姿势', '构图'].map(t => ({ t, ok: !bad.has(t) })), fix: out[0]?.t || '', more: out[1]?.t || '', ok: !out.length || out[0].w < 60, info, shot };
}
