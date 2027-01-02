// 摄影师的拍摄单：每个地点六个镜头。每个镜头都说清楚光、机位、动作和原因，并画出样子
import { CELL } from './coach.js';
import { MORE, ANYMORE, NEWPLACE } from './shots.js';
const R = Math.PI / 180, f1 = n => Math.round(n * 10) / 10;

/* ---------- 画人：用关节角度摆姿势 ---------- */
// 角度：0 = 竖直向下，正数 = 往画面右边抬。t 躯干倾斜，h 头歪，look 脸朝向 -1..1，back 背影
const POSE = {
  walk: { t: 3, aL: [-24, -8], aR: [22, 40], lL: [-20, -38], lR: [20, 12], look: .8, w: .72, wind: 1, swing: 1 },
  backlook: { t: -3, aL: [-16, -6], aR: [20, 10], lL: [-9, -16], lR: [9, 4], look: -1, w: .8, back: 1, wind: -1, h: -6 },
  farlook: { t: 3, aL: [-10, 28], aR: [14, 6], lL: [-5, -6], lR: [8, 2], look: 1, w: .62, wind: 1, h: -4, prof: 1 },
  lean: { t: -7, aL: [-20, 18], aR: [24, -26], lL: [-3, 2], lR: [34, -34], look: .55, w: .7, wind: 0, h: 5 },
  hip: { t: 4, aL: [-46, 42], aR: [12, 4], lL: [-4, -4], lR: [15, 4], look: .35, w: .74, wind: 0, h: -5 },
  hair: { t: 3, aL: [-14, 20], aR: [0, 0], eR: [50, -76], hR: [18, -106], lL: [-5, -3], lR: [11, 3], look: .45, w: .72, wind: 1, h: -8 },
  twirl: { t: 4, aL: [-72, -84], aR: [70, 92], lL: [-7, -30], lR: [7, 4], look: -.5, w: .8, wind: -1, flare: 1, h: 6 },
  lookup: { t: -5, aL: [-22, -14], aR: [20, 14], lL: [-6, -4], lR: [9, 4], look: .7, w: .68, wind: 1, h: -15, up: 1, prof: 1 },
  sit: { t: -9, aL: [-34, -14], aR: [26, 62], lL: [66, 70], lR: [82, 46], look: .5, w: .7, wind: 0, sit: 1, h: 4 },
  sitside: { t: 4, aL: [-20, 24], aR: [34, 60], lL: [78, 8], lR: [92, 22], look: -.35, w: .72, wind: 0, sit: 1, h: -6 },
  chin: { t: 8, aL: [-16, 72], aR: [0, 0], eR: [34, -18], hR: [13, -80], lL: [80, 6], lR: [88, 12], look: -.5, w: .8, wind: 0, sit: 1, h: 8 },
  cup: { t: 2, aL: [-30, 128], aR: [30, -128], lL: [80, 6], lR: [88, 12], look: .2, w: .84, wind: 0, sit: 1, h: -5, cup: 1, down: 1 },
  windowlook: { t: 2, aL: [-10, 34], aR: [18, 30], lL: [-4, -3], lR: [9, 4], look: 1, w: .6, wind: 0, prof: 1, h: -2 },
  hand: { t: 6, aL: [-18, -8], aR: [74, 84], lL: [-16, -30], lR: [16, 8], look: .9, w: .7, back: 0, wind: 1, h: -4, swing: 1 },
  shade: { t: 3, aL: [-14, -5], aR: [0, 0], eR: [50, -86], hR: [21, -113], lL: [-4, -4], lR: [9, 3], look: .8, w: .66, wind: 1, h: -4, prof: 1 },
  akimbo: { t: 2, aL: [-52, 46], aR: [13, 5], lL: [-3, -3], lR: [20, 9], look: .35, w: .74, wind: 0, h: -4 },
  akimbo2: { t: 1, aL: [-52, 46], aR: [52, -46], lL: [-5, -4], lR: [14, 6], look: .2, w: .8, wind: 0, h: -3 },
  skirt: { t: 2, aL: [-16, -10], aR: [0, 0], eR: [49, -78], hR: [19, -106], lL: [3, -2], lR: [9, -7], look: -.45, w: .72, wind: -1, h: 6 },
  squat: { t: 9, aL: [16, 62], aR: [0, 0], eR: [47, -22], hR: [22, -80], lL: [96, -24], lR: [106, -12], look: .4, w: .74, wind: 0, sit: 1, low: 1, h: -4 },
  spread: { t: 0, aL: [-82, -86], aR: [82, 86], lL: [-5, -3], lR: [7, 3], look: .3, w: .8, wind: 0, h: -9, up: 1 },
  spread1: { t: -4, aL: [-78, -84], aR: [17, 6], lL: [-4, -3], lR: [13, 4], look: .7, w: .74, wind: 1, h: -9, up: 1 },
  hat: { t: 3, aL: [-22, -8], aR: [0, 0], eR: [52, -84], hR: [29, -113], lL: [-5, -3], lR: [11, 4], look: -.3, w: .76, wind: -1, h: 8, hat: 1 },
  plate: { t: 3, aL: [-16, 58], aR: [26, 74], lL: [80, 6], lR: [88, 12], look: .25, w: .8, wind: 0, sit: 1, h: -5, dish: 1 },
  chop: { t: 2, aL: [-26, 50], aR: [0, 0], eR: [42, -30], hR: [30, -64], lL: [80, 6], lR: [88, 12], look: -.25, w: .84, wind: 0, sit: 1, h: 7, chop: 1 },
  profile: { t: -2, aL: [-24, -12], aR: [20, 26], lL: [-9, -11], lR: [10, 4], look: 1, w: .6, wind: 1, h: -9, prof: 1 },
  toss: { t: -2, aL: [-142, -164], aR: [140, 162], lL: [-7, -5], lR: [9, 4], look: .3, w: .78, wind: 0, h: -11, up: 1 },
  umbrella: { t: 2, aL: [-30, -52], aR: [0, 0], eR: [33, -30], hR: [20, -62], lL: [-4, -4], lR: [11, 4], look: -.4, w: .76, wind: 0, h: -7, umb: 1 },
  back: { t: 0, aL: [-15, -6], aR: [15, 6], lL: [-4, -3], lR: [5, 3], look: 0, w: .78, back: 1, wind: 0, h: 0 },
  stretch: { t: -3, aL: [-148, -172], aR: [146, 170], lL: [-6, -4], lR: [8, 3], look: .6, w: .72, wind: 0, h: -12, up: 1 }
};
const WEAR = { dress: ['#f3e3d2', '#d9b99c'], red: ['#c8453f', '#8f2a33'], white: ['#fbf6ee', '#d8cdbf'], blue: ['#7fa6c9', '#4f7397'], black: ['#33303a', '#1b1920'], green: ['#8ba583', '#5d7a58'], pink: ['#eba9a4', '#c67a7c'], camel: ['#cda47a', '#94704c'] };
const SKIN = '#f2c6a6', SKIN2 = '#dca482', HAIR = '#3a2422';

function person(name, { x, y, s, wear = 'dress', long = 0, pants = 0, flip = 0, sil = 0 }) {
  const P = POSE[name], [c1, c2] = WEAR[wear], go = (p, a, l) => [p[0] + Math.sin(a * R) * l, p[1] + Math.cos(a * R) * l], L = (a, b, w, c) => `<path d="M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}" stroke="${c}" stroke-width="${w}"/>`;
  const hip = [0, 0], up = [Math.sin(P.t * R), -Math.cos(P.t * R)], at = (d, o = 0) => [up[0] * d - up[1] * o, up[1] * d + up[0] * o], sw = 21 * P.w, ww = 12.5 * P.w, hw = 18 * P.w, chest = at(66);
  const shL = at(64, -sw), shR = at(64, sw), elL = go(shL, P.aL[0], 39), elR = P.eR || go(shR, P.aR[0], 39), haL = go(elL, P.aL[1], 36), haR = P.hR || go(elR, P.aR[1], 36);
  const hL = [-hw * .5, 4], hR = [hw * .5, 4], kL = go(hL, P.lL[0], 64), kR = go(hR, P.lR[0], 64), aL = go(kL, P.lL[1], 62), aR = go(kR, P.lR[1], 62);
  const hd = at(102), look = P.look, leg = pants ? c2 : SKIN, leg2 = pants ? c2 : SKIN2;
  const foot = (a, k) => { const d = P.sit ? 1 : look >= 0 ? 1 : -1; return `<path d="M${f1(a[0])} ${f1(a[1])}l${d * 11} 5" stroke="#5b3a34" stroke-width="8"/>`; };
  let o = '';
  // 远侧手臂和腿
  o += L(shL, elL, 10.5, SKIN2) + L(elL, haL, 8.5, SKIN2) + `<circle cx="${f1(haL[0])}" cy="${f1(haL[1])}" r="4.8" fill="${SKIN2}" stroke="none"/>`;
  const legs = L(hL, kL, pants ? 20 : 16, leg2) + L(kL, aL, pants ? 15 : 11, leg2) + foot(aL) + L(hR, kR, pants ? 20 : 17, leg) + L(kR, aR, pants ? 15 : 12, leg) + foot(aR);
  const wd = -P.wind, hx = hd[0], hy = hd[1];
  // 头发（后层）
  const tail = P.wind ? `C${f1(hx + wd * 30)} ${f1(hy + 2)} ${f1(hx + wd * 46)} ${f1(hy + 30)} ${f1(hx + wd * 58)} ${f1(hy + 40)}C${f1(hx + wd * 36)} ${f1(hy + 50)} ${f1(hx + wd * 12)} ${f1(hy + 48)} ${f1(hx - wd * 8)} ${f1(hy + 34)}` : `C${f1(hx + 27)} ${f1(hy + 6)} ${f1(hx + 24)} ${f1(hy + 40)} ${f1(hx + 19)} ${f1(hy + 52)}C${f1(hx + 4)} ${f1(hy + 58)} ${f1(hx - 12)} ${f1(hy + 56)} ${f1(hx - 20)} ${f1(hy + 50)}C${f1(hx - 24)} ${f1(hy + 30)} ${f1(hx - 24)} ${f1(hy + 8)} ${f1(hx - 17)} ${f1(hy - 8)}`;
  const hairB = `<path d="M${f1(hx)} ${f1(hy - 22)}${tail}Z" fill="${HAIR}" stroke="none"/>`;
  o += hairB;
  o += L(at(60), at(84), 11, SKIN2);
  // 裙子 / 裤子 / 上衣
  const wL = at(30, -ww), wR = at(30, ww), hemK = long ? .98 : .62;
  if (pants) o += legs;
  else {
    const mid = (k, a, t) => t <= 1 ? [0, 0] : [0, 0], hemP = (h, k, a) => long ? [k[0] + (a[0] - k[0]) * .72, k[1] + (a[1] - k[1]) * .72] : [k[0] + (a[0] - k[0]) * .1, k[1] + (a[1] - k[1]) * .1], L0 = hemP(hL, kL, aL), R0 = hemP(hR, kR, aR), fl = P.flare ? 46 : long ? 17 : 13, wn = P.sit ? 0 : P.wind * -12;
    o += legs;
    if (P.sit) { const a = [Math.min(-hw - 6, L0[0] - 30), 14], e = R0[1] > L0[1] ? R0 : L0; o += `<path d="M${f1(wL[0])} ${f1(wL[1])}C${f1(-hw - 6)} ${f1(-4)} ${f1(-hw - 10)} 10 ${f1(-hw - 4)} 17L${f1(L0[0] - 2)} ${f1(L0[1] + 15)}C${f1(L0[0] + 14)} ${f1(L0[1] + 14)} ${f1(R0[0] + 6)} ${f1(R0[1] + 12)} ${f1(R0[0] + 8)} ${f1(R0[1] - 9)}C${f1(hw + 14)} ${f1(-14)} ${f1(hw + 2)} ${f1(-12)} ${f1(wR[0])} ${f1(wR[1])}Z" fill="${c1}" stroke="none"/>`; }
    else { const xl = Math.min(L0[0], R0[0]) - fl + Math.min(0, wn), xr = Math.max(L0[0], R0[0]) + fl + Math.max(0, wn), yy = (L0[1] + R0[1]) / 2; o += `<path d="M${f1(wL[0])} ${f1(wL[1])}C${f1(-hw - 3)} ${f1(2)} ${f1(xl + 8)} ${f1(yy * .6)} ${f1(xl)} ${f1(yy - 3)}C${f1(xl + 18)} ${f1(yy + 9)} ${f1(xr - 24)} ${f1(yy + 9)} ${f1(xr)} ${f1(yy - 5)}C${f1(xr - 8)} ${f1(yy * .6)} ${f1(hw + 3)} ${f1(2)} ${f1(wR[0])} ${f1(wR[1])}Z" fill="${c1}" stroke="none"/><path d="M${f1(hw * .1)} 4C${f1((xl + xr) / 2)} ${f1(yy * .5)} ${f1((xl + xr) / 2 + 6)} ${f1(yy * .8)} ${f1((xl + xr) / 2 + 4)} ${f1(yy + 2)}" stroke="${c2}" stroke-width="2" opacity=".6"/>`; }
  }
  const top = pants ? WEAR.white[0] : c1, sU = at(70, -sw * .8), sV = at(70, sw * .8), w2 = pants ? [at(4, -hw), at(4, hw)] : [wL, wR];
  o += `<path d="M${f1(sU[0])} ${f1(sU[1])}C${f1(shL[0] - 3)} ${f1(shL[1])} ${f1(wL[0] - 1)} ${f1(wL[1] - 12)} ${f1(wL[0])} ${f1(wL[1])}L${f1(w2[0][0])} ${f1(w2[0][1])}L${f1(w2[1][0])} ${f1(w2[1][1])}L${f1(wR[0])} ${f1(wR[1])}C${f1(wR[0] + 1)} ${f1(wR[1] - 12)} ${f1(shR[0] + 3)} ${f1(shR[1])} ${f1(sV[0])} ${f1(sV[1])}C${f1(at(62, 4)[0])} ${f1(at(62, 4)[1])} ${f1(at(62, -4)[0])} ${f1(at(62, -4)[1])} ${f1(sU[0])} ${f1(sU[1])}Z" fill="${top}" stroke="none"/>`;
  // 头
  const fx = look * 7.5, fy = P.up ? -3 : P.down ? 4 : 0;
  let H = '';
  if (P.back && look) H += `<ellipse cx="${f1(look * 5)}" cy="0" rx="15" ry="19" fill="${SKIN}"/>`; else if (!P.back) H += `<ellipse cx="0" cy="0" rx="15.5" ry="19.5" fill="${SKIN}"/>`;
  if (P.back && !look) ; else if (P.prof || P.back) { const d = Math.sign(look); H += `<path d="M${d * 13 + (P.back ? look * 5 : 0)} -3l${d * 5} 6l${-d * 5} 2z" fill="${SKIN}" stroke="none"/><path d="M${d * 6 + (P.back ? look * 5 : 0)} ${-2 + fy}q${d * 3} 2 ${d * 6} 0M${d * 7 + (P.back ? look * 5 : 0)} ${9 + fy * .4}q${d * 3} 1.5 ${d * 5} -1" stroke="#6b3b35" stroke-width="1.7"/>`; }
  else H += `<path d="M${f1(fx - 8.5)} ${f1(-1 + fy)}q2.8 ${P.down ? 2.4 : -2.4} 5.4 0M${f1(fx + 3)} ${f1(-1 + fy)}q2.8 ${P.down ? 2.4 : -2.4} 5.4 0M${f1(fx - 3.6)} ${f1(9 + fy * .5)}q3.6 3.4 7.2 0" stroke="#6b3b35" stroke-width="1.7"/>`;
  const sd = look >= 0 ? 1 : -1;
  H += P.back && !look ? `<path d="M0 -22C-20 -22 -21 0 -19 30C-10 44 10 44 19 30C21 0 20 -22 0 -22Z" fill="${HAIR}" stroke="none"/>` : P.back ? `<path d="M${sd * 6} -21C${-sd * 24} -27 ${-sd * 28} 10 ${-sd * 17} 24C${-sd * 8} 26 ${-sd * 3} 20 ${-sd * 2} 8C${-sd * 1} -2 ${sd * 5} -9 ${sd * 15} -11C${sd * 14} -17 ${sd * 11} -20 ${sd * 6} -21Z" fill="${HAIR}" stroke="none"/>` : `<path d="M${-sd * 17} 9C${-sd * 23} -24 ${sd * 15} -31 ${sd * 16} -6C${sd * 9} -9 ${sd * 2} -14 ${-sd * 3} -15C${-sd * 8} -9 ${-sd * 13} -2 ${-sd * 17} 9Z" fill="${HAIR}" stroke="none"/>`;
  if (P.hat) H += `<path d="M-32 -11C-20 -20 20 -20 32 -11C18 -4 -18 -4 -32 -11Z" fill="#e9cf9f" stroke="none"/><path d="M-16 -14C-15 -36 15 -36 16 -14C6 -10 -6 -10 -16 -14Z" fill="#f2dcb2" stroke="none"/><path d="M-16 -16C-6 -12 6 -12 16 -16" stroke="#a8604c" stroke-width="3"/>`;
  if (P.umb) o = `<path d="M${f1(haR[0])} ${f1(haR[1] + 10)}L${f1(hx + 12)} ${f1(hy - 46)}" stroke="#4b3a44" stroke-width="3"/><path d="M${f1(hx - 62)} ${f1(hy - 4)}C${f1(hx - 54)} ${f1(hy - 66)} ${f1(hx + 74)} ${f1(hy - 72)} ${f1(hx + 84)} ${f1(hy - 10)}C${f1(hx + 60)} ${f1(hy - 20)} ${f1(hx + 40)} ${f1(hy - 20)} ${f1(hx + 12)} ${f1(hy - 12)}C${f1(hx - 12)} ${f1(hy - 20)} ${f1(hx - 40)} ${f1(hy - 16)} ${f1(hx - 62)} ${f1(hy - 4)}Z" fill="#fff" opacity=".82" stroke="none"/>` + o;
  if (P.back) o += `<g transform="translate(${f1(hx)} ${f1(hy)}) rotate(${P.h || 0})">${H}</g>` ; else o += `<g transform="translate(${f1(hx)} ${f1(hy)}) rotate(${P.h || 0})">${H}</g>`;
  // 近侧手臂
  o += L(shR, elR, 11, SKIN) + L(elR, haR, 9, SKIN) + `<circle cx="${f1(haR[0])}" cy="${f1(haR[1])}" r="5.4" fill="${SKIN}" stroke="none"/>` + (P.cup ? `<circle cx="${f1(haL[0])}" cy="${f1(haL[1])}" r="4.8" fill="${SKIN}" stroke="none"/>` : '');
  if (P.cup) { const m = [(haL[0] + haR[0]) / 2, (haL[1] + haR[1]) / 2]; o += `<path d="M${f1(m[0] - 9)} ${f1(m[1] - 13)}h18l-2.5 19h-13z" fill="#fff" stroke="none"/>`; }
  if (P.dish) o += `<ellipse cx="${f1((haL[0] + haR[0]) / 2 + 4)}" cy="${f1((haL[1] + haR[1]) / 2 - 5)}" rx="34" ry="9" fill="#fff" stroke="none"/><ellipse cx="${f1((haL[0] + haR[0]) / 2 + 4)}" cy="${f1((haL[1] + haR[1]) / 2 - 9)}" rx="23" ry="8" fill="#d98b4a" stroke="none"/><path d="M${f1((haL[0] + haR[0]) / 2 - 8)} ${f1((haL[1] + haR[1]) / 2 - 13)}q8 -6 22 0" stroke="#7fa85a" stroke-width="4"/>`;
  if (P.chop) o += `<path d="M${f1(haR[0])} ${f1(haR[1])}l-25 15M${f1(haR[0] + 2)} ${f1(haR[1] + 3)}l-25 17" stroke="#7a4a32" stroke-width="2.4"/>`;
  if (sil) o = o.replace(/(fill|stroke)="#[0-9a-f]+"/gi, '$1="#1f1326"');
  return `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})" fill="none" stroke-linecap="round" stroke-linejoin="round">${o}</g>`;
}

/* ---------- 画地点 ---------- */
const BG = {
  any: `<rect width="300" height="400" fill="#f1dccb"/><path d="M0 0h300v250H0z" fill="#f7e8db"/><circle cx="232" cy="84" r="92" fill="#fff6ea"/><path d="M0 292h300v108H0z" fill="#e2c3ad"/>`,
  sea: `<rect width="300" height="400" fill="#ffd3a3"/><rect width="300" height="120" fill="#f7a98a"/><rect y="90" width="300" height="70" fill="#ffc294"/><circle cx="82" cy="186" r="27" fill="#fff3d6"/><rect y="204" width="300" height="74" fill="#6fa3ad"/><path d="M0 222h120M150 234h150M30 250h170" stroke="#a9ccd0" stroke-width="3"/><path d="M0 274c60-14 110 8 170 0s90-8 130-2v128H0z" fill="#f4dcb8"/><path d="M0 274c60-14 110 8 170 0s90-8 130-2v9c-50-6-80 0-130 5S60 268 0 284z" fill="#fff"/>`,
  park: `<rect width="300" height="400" fill="#dfe9c4"/><g fill="#b9cf94"><circle cx="40" cy="70" r="80"/><circle cx="250" cy="50" r="92"/><circle cx="150" cy="30" r="66"/></g><g fill="#93b377"><circle cx="-4" cy="150" r="58"/><circle cx="302" cy="160" r="52"/></g><g fill="#fff8d8" opacity=".8"><circle cx="120" cy="86" r="11"/><circle cx="170" cy="120" r="7"/><circle cx="88" cy="140" r="8"/><circle cx="206" cy="92" r="9"/></g><rect y="262" width="300" height="138" fill="#a9c284"/><path d="M118 262h64l70 138H48z" fill="#efe0bf"/>`,
  street: `<rect width="300" height="400" fill="#f3e6d8"/><path d="M0 40h86v250H0z" fill="#c98f6f"/><path d="M214 10h86v280h-86z" fill="#9f6c5e"/><path d="M86 110h34v160H86zM180 96h34v174h-34z" fill="#dcb597"/><g fill="#ffe9bd"><path d="M12 70h20v34H12zM48 70h20v34H48zM12 134h20v34H12zM48 134h20v34H48zM230 50h20v34h-20zM264 50h20v34h-20zM230 116h20v34h-20zM264 116h20v34h-20z"/></g><path d="M0 284h300v116H0z" fill="#8d8581"/><path d="M0 400l120-130h60l120 130z" fill="#9d9590"/><g fill="#f5efe6"><path d="M20 356h46l-12 18H4zM96 356h42l-4 18H86zM166 356h42l10 18h-48zM236 356h46l16 18h-50z"/></g>`,
  cafe: `<rect width="300" height="400" fill="#7a5140"/><rect x="18" y="30" width="150" height="220" rx="4" fill="#ffeccb"/><path d="M93 30v220M18 140h150" stroke="#8f614c" stroke-width="6"/><path d="M168 60l132 120v220H60z" fill="#ffe2b0" opacity=".16"/><g fill="#5f3c30"><path d="M206 70h80v8h-80zM206 130h80v8h-80z"/></g><g fill="#d9a77c"><path d="M214 48h12v22h-12zM234 42h14v28h-14zM258 50h12v20h-12zM216 108h16v22h-16zM246 104h12v26h-12z"/></g><rect y="330" width="300" height="70" fill="#553428"/>`,
  flower: `<rect width="300" height="400" fill="#cfe3f0"/><path d="M0 0h300v64H0z" fill="#b9d6ea"/><g fill="#f4b7c4"><circle cx="18" cy="52" r="52"/><circle cx="92" cy="26" r="48"/><circle cx="168" cy="40" r="50"/><circle cx="246" cy="22" r="56"/><circle cx="292" cy="92" r="40"/></g><g fill="#fbdfe5"><circle cx="40" cy="80" r="26"/><circle cx="112" cy="60" r="24"/><circle cx="196" cy="74" r="28"/><circle cx="270" cy="62" r="24"/><circle cx="66" cy="20" r="20"/><circle cx="220" cy="18" r="18"/></g><g fill="#e98fa3"><circle cx="22" cy="100" r="9"/><circle cx="84" cy="88" r="7"/><circle cx="150" cy="86" r="8"/><circle cx="232" cy="100" r="8"/><circle cx="284" cy="120" r="9"/><circle cx="128" cy="24" r="7"/><circle cx="184" cy="14" r="7"/></g><path d="M0 268h300v132H0z" fill="#b6cf96"/><path d="M0 268c70-16 130 10 190 0s80-6 110 0v22H0z" fill="#9dbc7d"/><g fill="#fbdfe5"><circle cx="40" cy="330" r="4"/><circle cx="96" cy="372" r="5"/><circle cx="214" cy="346" r="4"/><circle cx="262" cy="384" r="5"/><circle cx="246" cy="306" r="3"/></g>`,
  sight: `<rect width="300" height="400" fill="#bcd8ec"/><path d="M0 130h300v120H0z" fill="#dbe9f1"/><g fill="#fff" opacity=".9"><ellipse cx="52" cy="62" rx="40" ry="13"/><ellipse cx="250" cy="40" rx="44" ry="13"/></g><path d="M60 120h180v160H60z" fill="#e2c9a5"/><path d="M34 88h44v192H34zM222 88h44v192h-44z" fill="#d4b78f"/><path d="M28 92l28-62l28 62zM216 92l28-62l28 62z" fill="#8c6a63"/><path d="M112 76h76v204h-76z" fill="#d9be97"/><path d="M104 80l46-66l46 66z" fill="#7d5d59"/><path d="M134 280v-50q16-22 32 0v50z" fill="#7a5a4c"/><g fill="#8a6b5a"><path d="M48 120q8-12 16 0v24H48zM236 120q8-12 16 0v24h-16zM142 108q8-12 16 0v26h-16zM84 160q7-10 14 0v22H84zM202 160q7-10 14 0v22h-14z"/></g><path d="M0 280h300v120H0z" fill="#d9ccb8"/><path d="M0 400L118 280h64l118 120z" fill="#e8ddcb"/>`,
  rail: `<rect width="300" height="400" fill="#c9dce8"/><path d="M0 0h300v90H0z" fill="#dfeaf0"/><g fill="#aebfcb"><path d="M0 128h34v62H0zM38 104h26v86H38zM70 140h40v50H70zM190 118h24v72h-24zM220 92h30v98h-30zM256 132h44v58h-44z"/></g><path d="M96 168q54-44 108 0" stroke="#93a7b6" stroke-width="5" fill="none"/><path d="M96 168h108M114 168v-10M132 168v-17M150 168v-20M168 168v-17M186 168v-10" stroke="#93a7b6" stroke-width="3"/><rect y="188" width="300" height="104" fill="#8fb0c2"/><path d="M14 212h70M120 226h90M40 250h110M200 262h70" stroke="#b9d0dc" stroke-width="3"/><path d="M0 292h300v108H0z" fill="#cbbfb0"/>`,
  food: `<rect width="300" height="400" fill="#5e3a2e"/><path d="M0 0h300v150H0z" fill="#6f4636"/><g fill="#ffd28a"><circle cx="48" cy="58" r="17"/><circle cx="118" cy="40" r="13"/><circle cx="196" cy="62" r="18"/><circle cx="262" cy="36" r="14"/></g><g fill="#ffb45e" opacity=".5"><circle cx="48" cy="58" r="34"/><circle cx="196" cy="62" r="36"/><circle cx="262" cy="36" r="28"/></g><path d="M0 170h300v230H0z" fill="#4b2d25"/><path d="M18 150h60v76H18zM222 150h60v76h-60z" fill="#7d503c"/>`,
  reeds: `<rect width="300" height="400" fill="#f8cf96"/><rect width="300" height="130" fill="#f2b27e"/><circle cx="92" cy="170" r="40" fill="#fff3cf"/><path d="M0 250h300v150H0z" fill="#c99a5b"/><g stroke="#b07f42" stroke-width="3" fill="none">${Array.from({ length: 26 }, (_, i) => `<path d="M${i * 12} 400q${i % 2 ? 8 : -8} -90 ${i % 3 * 6 - 6} ${-170 - i * 37 % 60}"/>`).join('')}</g><g fill="#f4dcae">${Array.from({ length: 26 }, (_, i) => `<ellipse cx="${i * 12 + i % 3 * 6 - 6}" cy="${226 - i * 37 % 60}" rx="5" ry="20" transform="rotate(${i % 2 ? 14 : -12} ${i * 12} ${226 - i * 37 % 60})"/>`).join('')}</g>`,
  snow: `<rect width="300" height="400" fill="#d5e3ee"/><g fill="#a9bfce"><path d="M20 250L62 90l42 160zM196 250l40-150 42 150z"/></g><g fill="#f6fafd"><path d="M34 196l28-106 28 106q-28-14-56 0zM210 196l26-96 27 96q-26-14-53 0z"/></g><path d="M0 250q80-26 160-4t140-4v158H0z" fill="#f6fafd"/><g fill="#fff">${Array.from({ length: 34 }, (_, i) => `<circle cx="${i * 71 % 300}" cy="${i * 53 % 330}" r="${2 + i % 4}"/>`).join('')}</g>`,
  metro: `<rect width="300" height="400" fill="#cfd6db"/><path d="M0 0h300v70H0z" fill="#9aa5ae"/><path d="M0 92h300v168H0z" fill="#e8ecef"/><g opacity=".85"><path d="M0 104h300v16H0z" fill="#4f86b8"/><path d="M0 134h300v60H0z" fill="#56636e"/><path d="M0 150h300M0 168h300M0 184h300" stroke="#9fb2c0" stroke-width="5"/><path d="M0 214h300v10H0z" fill="#4f86b8"/></g><path d="M0 268h300v132H0z" fill="#b6b0a8"/><path d="M0 290h300v16H0z" fill="#f2c23c"/>`,
  books: `<rect width="300" height="400" fill="#d9b98f"/><path d="M0 0h96v400H0zM204 0h96v400h-96z" fill="#7a5340"/>${[...Array(6)].map((_, k) => [...Array(7)].map((_, i) => `<path d="M${i * 13 + 4} ${k * 66 + 12 + i * (k < 3 ? 3 : -2)}h9v${46 - i * 3}h-9z" fill="${['#c8553a', '#e0b04c', '#5f8f8a', '#eadfcb', '#8c6ba0'][(i + k * 2) % 5]}"/><path d="M${287 - i * 13} ${k * 66 + 12 + i * (k < 3 ? 3 : -2)}h9v${46 - i * 3}h-9z" fill="${['#5f8f8a', '#eadfcb', '#c8553a', '#8c6ba0', '#e0b04c'][(i + k) % 5]}"/>`).join('')).join('')}<path d="M96 290h108l96 110H0z" fill="#b98d63"/>`,
  gallery: `<rect width="300" height="400" fill="#f7f5f1"/><path d="M0 318h300v82H0z" fill="#d6cfc5"/><path d="M0 312h300v7H0z" fill="#e6e0d6"/><path d="M92 142h62v82H92z" fill="#fff" stroke="#8b7a66" stroke-width="5"/><path d="M100 206l18-28 12 16 10-12 8 24z" fill="#7fa6c9"/><path d="M226 156h44v56h-44z" fill="#fff" stroke="#8b7a66" stroke-width="5"/><circle cx="248" cy="184" r="13" fill="#d98b4a"/>`,
  spiral: `<rect width="300" height="400" fill="#e9ddce"/><g fill="none" stroke-linecap="round"><path d="M150 236C118 236 104 268 122 300C148 340 220 330 236 270C254 196 196 136 128 148C40 164 4 262 52 344" stroke="#b89a7c" stroke-width="44"/><path d="M150 236C118 236 104 268 122 300C148 340 220 330 236 270C254 196 196 136 128 148C40 164 4 262 52 344" stroke="#8d6f55" stroke-width="5" transform="translate(0 -18)"/></g><path d="M300 0v110C240 40 130 20 0 92V0z" fill="#c9b299"/>`,
  dusk: `<rect width="300" height="400" fill="#f6a15c"/><rect width="300" height="110" fill="#c8606a"/><rect y="86" width="300" height="80" fill="#e9805f"/><rect y="216" width="300" height="60" fill="#ffc77a"/><circle cx="196" cy="214" r="36" fill="#fff0c4"/><rect y="250" width="300" height="78" fill="#7c4a5e"/><path d="M150 262h92M136 280h120M156 300h80" stroke="#ffc98a" stroke-width="4" opacity=".8"/><rect y="326" width="300" height="74" fill="#3c2338"/>`,
  home: `<rect width="300" height="400" fill="#efe2d4"/><rect x="150" y="24" width="130" height="230" fill="#fffaf0"/><path d="M215 24v230M150 130h130" stroke="#e0cfbd" stroke-width="5"/><path d="M132 14c14 80 12 170-6 256h34c12-90 10-170-4-256zM296 14c-14 80-12 170 6 256h-34c-12-90-10-170 4-256z" fill="#fff" opacity=".85"/><path d="M150 60L20 330h200l60-76z" fill="#fff6dd" opacity=".5"/><rect y="318" width="300" height="82" fill="#cfae8f"/>`,
  night: `<rect width="300" height="400" fill="#1e1a33"/><path d="M0 120h300v170H0z" fill="#2b2344"/><g><circle cx="40" cy="110" r="22" fill="#ffb45e" opacity=".75"/><circle cx="92" cy="70" r="15" fill="#ff7d6b" opacity=".7"/><circle cx="140" cy="128" r="19" fill="#ffd98a" opacity=".6"/><circle cx="214" cy="84" r="24" fill="#ff9d5c" opacity=".7"/><circle cx="266" cy="140" r="17" fill="#7fb4ff" opacity=".65"/><circle cx="182" cy="52" r="11" fill="#9fc4ff" opacity=".6"/><circle cx="20" cy="180" r="13" fill="#9fc4ff" opacity=".5"/><circle cx="250" cy="200" r="13" fill="#ffd98a" opacity=".55"/></g><path d="M0 290h300v110H0z" fill="#17142a"/><path d="M0 306h300" stroke="#ffb45e" stroke-width="2" opacity=".35"/>`
};
// 前景道具
const PROP = {
  wall: `<path d="M0 0h62v400H0z" fill="#b87f63"/><path d="M0 60h62M0 130h62M0 200h62M0 270h62M0 340h62" stroke="#a46c53" stroke-width="3"/>`,
  tree: `<path d="M20 0h46c-8 120-6 260 8 400H6C22 260 24 120 20 0z" fill="#8a6247"/><path d="M36 20c-4 110-3 240 4 360" stroke="#74503a" stroke-width="5" fill="none"/>`,
  steps: `<path d="M0 316h300v84H0z" fill="#cdbba9"/><path d="M0 344h300v56H0z" fill="#b9a694"/><path d="M0 372h300v28H0z" fill="#a7937f"/>`,
  table: `<path d="M0 352h300v48H0z" fill="#8f5d41"/><path d="M0 346h300v9H0z" fill="#b57e5b"/><ellipse cx="74" cy="346" rx="22" ry="5" fill="#fff"/><path d="M60 322h28l-4 22H64z" fill="#fff"/>`,
  sofa: `<path d="M26 292q0-20 20-20h210q20 0 20 20v76H26z" fill="#b98f7a"/><path d="M12 322q0-14 14-14t14 14v58H12zM260 322q0-14 14-14t14 14v58h-28z" fill="#a67c68"/>`,
  leaves: `<g fill="#6f9457" opacity=".92"><ellipse cx="18" cy="330" rx="74" ry="40" transform="rotate(-28 18 330)"/><ellipse cx="288" cy="372" rx="84" ry="42" transform="rotate(24 288 372)"/><ellipse cx="296" cy="36" rx="66" ry="34" transform="rotate(-32 296 36)"/></g><g fill="#8fb173" opacity=".85"><ellipse cx="60" cy="392" rx="70" ry="26" transform="rotate(-14 60 392)"/></g>`,
  palm: `<path d="M248 400C250 300 262 190 286 96" stroke="#7d5a45" stroke-width="15" fill="none"/><g stroke="#4f7d55" stroke-width="13" fill="none" stroke-linecap="round"><path d="M284 92C250 60 206 62 176 96M284 92C262 44 222 22 186 26M284 92C286 50 276 18 256 -8M284 92C262 90 236 112 226 146M284 92c14-34 24-60 30-90"/></g><g stroke="#76a877" stroke-width="5" fill="none" stroke-linecap="round"><path d="M280 88C250 62 212 66 184 92M280 86C260 48 224 28 194 30"/></g>`,
  petals: `<g fill="#f6b9c6" opacity=".93"><circle cx="2" cy="300" r="44"/><circle cx="44" cy="356" r="46"/><circle cx="-4" cy="388" r="50"/><circle cx="292" cy="26" r="46"/><circle cx="250" cy="0" r="34"/></g><g fill="#fde4ea" opacity=".95"><circle cx="18" cy="330" r="20"/><circle cx="62" cy="380" r="22"/><circle cx="280" cy="40" r="19"/></g><g fill="#e58aa0"><circle cx="18" cy="330" r="6"/><circle cx="62" cy="380" r="7"/><circle cx="280" cy="40" r="6"/></g>`,
  arch: `<path fill-rule="evenodd" d="M0 0h300v400H0zM52 400V150C52 20 248 20 248 150V400z" fill="#4a3538"/><path d="M52 400V150C52 20 248 20 248 150V400" stroke="#6d5152" stroke-width="7" fill="none"/>`,
  water: `<path d="M0 330h300v70H0z" fill="#86a7bb"/><path d="M0 328h300v6H0z" fill="#e9dcc8"/><path d="M36 356h92M170 348h80M100 378h130" stroke="#c2d6e0" stroke-width="3"/>`,
  rail: `<path d="M0 214L300 262v10L0 226z" fill="#8a5d43"/><path d="M0 222L300 268M0 262L300 296M0 318L300 342" stroke="#5f6b75" stroke-width="5" fill="none"/><path d="M24 220v176M104 234v166M184 246v154M262 260v140" stroke="#5f6b75" stroke-width="6"/>`,
  railf: `<path d="M0 262h300v11H0z" fill="#8a5d43"/><path d="M0 304h300M0 360h300" stroke="#5f6b75" stroke-width="5"/><path d="M26 270v130M90 270v130M154 270v130M218 270v130M282 270v130" stroke="#5f6b75" stroke-width="6"/>`,
  tray: `<path d="M0 300h300v100H0z" fill="#9c6a48"/><path d="M0 296h300v8H0z" fill="#c08c64"/><ellipse cx="76" cy="346" rx="62" ry="24" fill="#fff"/><ellipse cx="76" cy="341" rx="46" ry="16" fill="#d9783f"/><path d="M48 338q12-10 26 0t30-2" stroke="#8fb85e" stroke-width="6" fill="none"/><ellipse cx="206" cy="356" rx="58" ry="24" fill="#fff"/><ellipse cx="206" cy="351" rx="43" ry="16" fill="#7fa553"/><g fill="#e25b45"><circle cx="190" cy="348" r="7"/><circle cx="214" cy="344" r="7"/><circle cx="226" cy="355" r="6"/></g><path d="M262 296h26l-4 34h-18z" fill="#ffd9a0"/><path d="M130 312h24v22h-24z" fill="#fff"/>`,
  glass: `<path d="M0 0h300v400H0z" fill="#dff0f6" opacity=".14"/><path d="M0 0h300v400H0z" fill="none" stroke="#3b2a2e" stroke-width="22"/><path d="M36 380L150 20h46L82 380zM214 380L290 130v84L244 380z" fill="#fff" opacity=".2"/><g fill="#ffcf8c" opacity=".55"><circle cx="58" cy="96" r="13"/><circle cx="92" cy="140" r="8"/><circle cx="50" cy="172" r="9"/></g>`,
  mirror: `<path fill-rule="evenodd" d="M0 0h300v400H0zM88 40h190v330H88z" fill="#d9c5b2"/><path d="M88 40h190v330H88z" fill="none" stroke="#a87c52" stroke-width="10"/><path d="M104 340L190 60h26L130 340z" fill="#fff" opacity=".18"/>`,
  blinds: `<g fill="#3a2026" opacity=".42">${Array.from({ length: 11 }, (_, i) => `<path d="M0 ${i * 40 - 10}L300 ${i * 40 - 52}v17L0 ${i * 40 + 7}z"/>`).join('')}</g>`,
  fall: `<g fill="#e08a3c"><path d="M40 60q16-16 26 2q-18 12-26-2zM236 44q18-12 24 6q-18 8-24-6zM72 148q18-10 22 8q-18 6-22-8zM248 150q16-14 24 4q-18 10-24-4zM140 26q16-12 22 6q-16 8-22-6z"/></g><g fill="#c8553a"><path d="M24 210q16-14 24 4q-16 8-24-4zM270 226q14-14 22 4q-14 8-22-4zM196 84q14-12 20 6q-14 6-20-6zM96 92q14-10 18 6q-12 6-18-6z"/></g>`,
  stairs: `<g stroke="#9a8f93" stroke-width="5"><path d="M0 400L300 400" /></g><g fill="#b9b0b4"><path d="M62 330h176v70H62z"/></g><path d="M58 346h184M50 368h200M40 390h220" stroke="#8d8488" stroke-width="5"/><path d="M-6 400L92 210h14L40 400zM306 400L208 210h-14l66 190z" fill="#4d444b"/>`,
  wet: `<path d="M0 334h300v66H0z" fill="#2c2850"/><g opacity=".75"><path d="M28 340h26v54H28zM82 340h18v44H82z" fill="#ffb45e"/><path d="M198 340h30v56h-30z" fill="#ff9d5c"/><path d="M252 340h20v46h-20zM134 340h14v50h-14z" fill="#7fb4ff"/></g><path d="M0 356h300M0 378h300" stroke="#17142a" stroke-width="3" opacity=".6"/>`,
  spark: `<g stroke="#ffe3a0" stroke-width="3" stroke-linecap="round"><path d="M150 232v-34M150 232l26-22M150 232l34 4M150 232l20 28M150 232l-22 26M150 232l-34 2M150 232l-24-24"/></g><circle cx="150" cy="232" r="10" fill="#fff"/><circle cx="150" cy="232" r="60" fill="#ffcf7a" opacity=".3"/>`,
  wallr: `<path d="M238 0h62v400h-62z" fill="#b87f63"/><path d="M238 60h62M238 130h62M238 200h62M238 270h62M238 340h62" stroke="#a46c53" stroke-width="3"/>`,
  lamp: `<path d="M246 90h7v310h-7z" fill="#0f0d1c"/><circle cx="249" cy="84" r="17" fill="#ffe3a0"/><circle cx="249" cy="84" r="62" fill="#ffcf7a" opacity=".22"/>`,
  cushion: `<path d="M20 330h260v70H20z" fill="#e7d6c5"/><path d="M40 300q0-16 18-16h54q18 0 18 16v34H40z" fill="#d79f8d"/>`
};

/* ---------- 拍摄单 ---------- */
// [标题, 姿势, 景别, 机位, 倍数, 几步远, 光, 她, 你, 为什么, 画法]
const S = (title, pose, shot, cam, lens, steps, light, her, you, why, d = {}) => ({ title, pose, shot, cam, lens, steps, light, her, you, why, d });
export const PLACES = {
  any: { name: '随手拍', hidden: 1, wear: 'dress', shots: [
    S('往前走', 'walk', 'full', 'waist', '1x', 6, 'side', '慢慢往前走，看旁边，不看镜头', '蹲下，手机和她的腰一样高', ''),
    S('回头', 'backlook', 'full', 'waist', '1x', 5, 'side', '往前走两步，再回头笑', '她回头的那一下再拍', ''),
    S('侧身站', 'hip', 'full', 'waist', '1x', 4, 'side', '身体侧过去，重心放后腿，前脚尖点地', '蹲下拍，腿更长', ''),
    S('转一圈', 'twirl', 'full', 'waist', '1x', 6, 'side', '原地转一圈，笑出来', '多拍几张', ''),
    S('撩头发', 'hair', 'half', 'eye', '1x', 2, 'side', '一只手从耳后慢慢拨头发', '手机和她眼睛一样高', ''),
    S('看远处', 'farlook', 'half', 'chest', '1x', 2, 'side', '身体侧过去，看远处，下巴抬一点', '她看的那边多留空', ''),
    S('回头笑', 'backlook', 'half', 'eye', '1x', 2, 'side', '背对我，慢慢回头笑', '等她笑出来再拍', ''),
    S('搭腰', 'hip', 'half', 'chest', '1x', 2, 'side', '一只手搭腰上，肩膀往后放松', '手臂离开身体，显瘦', ''),
    S('看亮处', 'windowlook', 'close', 'eye', '1x', 1, 'side', '脸转向亮的一边，看远处', '别挡住光', ''),
    S('轻碰脸', 'chin', 'close', 'eye', '1x', 1, 'side', '手轻轻碰脸，不要用力托', '手机和她眼睛一样高', ''),
    S('抬头', 'lookup', 'close', 'chest', '1x', 1, 'side', '抬头迎着光，闭眼，再慢慢睁开', '光在她前面或侧面', '')] },
  sea: { name: '海边', wear: 'dress', out: 1, shots: [
    S('沿着水边走', 'walk', 'full', 'waist', '2x', 8, 'back', '沿着水边慢慢走，不看镜头，一只手轻轻提裙摆', '蹲下，手机和她的腰一样高，脚贴近画面底边', '走起来裙子和头发自己会动，比站着摆自然', { long: 1 }),
    S('回头那一下', 'backlook', 'full', 'waist', '2x', 6, 'back', '背对你往前走，听到你喊，回头笑', '喊她名字，在她回头的瞬间拍', '回头时的表情是真的，摆不出来', { long: 1 }),
    S('侧身看海', 'farlook', 'half', 'chest', '2x', 4, 'side', '身体侧过去，看海平线，下巴抬一点点', '把她放在画面一边，她看的方向多留空', '看出去的方向有空间，照片才有故事', { x: 108 }),
    S('坐在沙滩上', 'sit', 'full', 'knee', '2x', 5, 'side', '侧着坐，腿斜着往前伸，手撑在身后', '你也蹲低，手机和她的胸口一样高', '站着往下拍，人会又矮又扁'),
    S('撩一下头发', 'hair', 'close', 'eye', '3x', 4, 'back', '手从耳后慢慢拨头发，眼睛看远处', '站远一点用长焦，手机比她眼睛略高', '离远用长焦，脸不变形，背景也更虚'),
    S('转一圈', 'twirl', 'full', 'waist', '2x', 8, 'back', '原地转一圈，裙摆打开，笑出来', '用“录像抓拍”，让软件挑最好的一下', '裙摆全打开只有一瞬间，靠手按很难抓到')] },
  park: { name: '公园', wear: 'white', out: 1, shots: [
    S('走在小路上', 'walk', 'full', 'waist', '2x', 8, 'back', '沿着小路朝你走来，看旁边的树，不看镜头', '蹲下，让小路的两条边往她身上汇过去', '路的线条会把眼睛引到她身上'),
    S('靠着树', 'lean', 'full', 'waist', '2x', 5, 'side', '背轻轻靠树，一条腿弯起来，肩膀放松', '从侧面 45 度拍，别正对着她', '有东西靠，人就不僵，腿的线条也有变化', { prop: 'tree', x: 112 }),
    S('隔着树叶拍', 'hip', 'half', 'chest', '3x', 5, 'back', '一只手搭在腰上，低头笑，再抬头', '让几片叶子挡在镜头前面，对焦点她的脸', '前面有虚掉的叶子，画面马上有层次', { prop: 'leaves', front: 1 }),
    S('坐在草地上', 'sit', 'full', 'knee', '2x', 5, 'back', '侧坐，腿往一边收，手放在膝盖上', '你坐下或蹲到最低，平着拍', '和她一样高，像朋友在看她，亲近'),
    S('抬头迎着光', 'lookup', 'close', 'chest', '3x', 4, 'back', '闭上眼，脸抬起来迎着光，深呼吸', '让太阳在她头发后面，别直射镜头', '光从后面来，头发会有一圈金边'),
    S('牵着你走', 'hand', 'half', 'eye', '1x', 1, 'side', '牵着你的手往前走，回头看你', '伸出一只手让她牵，另一只手拍', '第一视角，看的人像是在跟她一起走')] },
  street: { name: '街上', wear: 'black', out: 1, shots: [
    S('过马路', 'walk', 'full', 'knee', '2x', 10, 'side', '大步往前走，看向路的一边，别看手机', '站在安全的人行道上，蹲低，等车和人都少时拍', '低机位加走路，显腿长，有气场', { pants: 1, wear: 'black' }),
    S('靠在墙边', 'lean', 'full', 'waist', '2x', 6, 'side', '肩膀靠墙，一条腿弯起来踩墙，手插兜', '找一面颜色干净的墙，从侧面拍', '背景越简单，人越突出', { prop: 'wall', x: 106 }),
    S('坐在台阶上', 'sit', 'full', 'knee', '2x', 5, 'side', '坐在第二、三级台阶，腿往斜前方伸长', '站在台阶下面，蹲低往上一点拍', '腿往镜头方向伸，会显得特别长', { prop: 'steps', wear: 'red' }),
    S('回头看你', 'backlook', 'half', 'eye', '3x', 6, 'back', '往前走，听到你喊再回头', '用 3x 拍，把后面的街景压近、虚掉', '长焦能把杂乱的街道变成干净的色块', { wear: 'red' }),
    S('手叉腰站着', 'hip', 'full', 'knee', '1x', 4, 'side', '身体侧一点，重心放后腿，手搭腰上', '蹲到膝盖高度，镜头微微往上', '手臂离开身体，腰线才出得来', { wear: 'red' }),
    S('看橱窗', 'windowlook', 'close', 'eye', '2x', 3, 'front', '侧脸看橱窗，头发别到耳后', '拍她的侧脸，让橱窗的光照在脸上', '侧脸最能拍出鼻子和下巴的线条', { wear: 'blue' })] },
  cafe: { name: '咖啡馆', wear: 'green', shots: [
    S('窗边托腮', 'chin', 'half', 'eye', '2x', 3, 'window', '手肘放桌上，手轻轻碰脸，不要用力托', '坐她对面，手机和她眼睛一样高', '窗户的光又大又软，是最便宜的影棚灯', { prop: 'table', front: 1 }),
    S('双手捧杯', 'cup', 'half', 'eye', '2x', 3, 'window', '双手捧着杯子，低头看，再抬眼看你', '把桌上的纸巾、手机先收走', '手里有东西，就不知道“手放哪”了', { prop: 'table', front: 1 }),
    S('侧脸看窗外', 'windowlook', 'close', 'eye', '3x', 3, 'window', '脸转向窗户，看外面走过的人', '坐到她侧面，让脸一半亮、一半暗', '一亮一暗，脸立刻立体', { flip: 1 }),
    S('从上往下拍', 'cup', 'close', 'high', '1x', 1, 'window', '坐着抬头看你，笑一下', '站起来，手机举高，往下拍', '从上往下显脸小，眼睛更大', { prop: 'table', front: 1 }),
    S('正在看东西', 'sitside', 'full', 'chest', '2x', 5, 'window', '翻书或看菜单，当我不存在', '退远一点，把窗和椅子都拍进来', '环境拍进去，才看得出是一段时光', { wear: 'white' }),
    S('站在门口', 'lean', 'full', 'waist', '2x', 6, 'front', '靠着门框，一只脚点地，看街上', '站到外面，拍她和店门', '门框就是天然的相框', { prop: 'wall', x: 106 })] },
  home: { name: '家里', wear: 'white', shots: [
    S('站在窗边', 'windowlook', 'half', 'chest', '2x', 4, 'window', '离窗户半米，脸转向窗外，手扶窗帘', '把屋里的灯全关掉，只用窗户的光', '灯和窗光混在一起，脸会发黄', { x: 118 }),
    S('窗光特写', 'hair', 'close', 'eye', '3x', 3, 'window', '脸转向窗户 45 度，手拨头发，看镜头', '站在窗户旁边，别挡住光', '45 度的窗光，和影棚主灯一个道理', { wear: 'pink' }),
    S('坐在沙发上', 'sitside', 'full', 'chest', '2x', 5, 'window', '侧着坐，腿收到一边，手搭靠背', '先把背景里的杂物拿走，再拍', '家里拍不好看，多半是背景乱', { prop: 'sofa', wear: 'pink' }),
    S('坐在地上', 'sit', 'full', 'knee', '2x', 4, 'window', '坐在地毯上，背靠沙发，腿斜着伸', '你也坐到地上，平着拍', '机位跟着人降低，才有慵懒的感觉', { prop: 'cushion' }),
    S('捧着热水杯', 'cup', 'half', 'eye', '2x', 3, 'window', '双手捧杯，低头吹一吹，笑', '从杯子的高度平着拍', '做一件真的事，表情就不假', {}),
    S('伸个懒腰', 'stretch', 'full', 'waist', '2x', 5, 'back', '对着窗户伸懒腰，头往后仰一点', '站在她后侧面，让光从窗外照进来', '逆光会勾出身体的轮廓', { wear: 'dress' })] },
  night: { name: '晚上', wear: 'red', out: 1, night: 1, shots: [
    S('站在灯下', 'hip', 'half', 'chest', '1x', 3, 'front', '脸转向最亮的灯，手搭在腰上', '先找亮的橱窗或路灯，让光照到她脸上', '晚上先找光，再找景，脸亮了才有照片', { prop: 'lamp' }),
    S('灯光虚成圆点', 'hair', 'close', 'eye', '2x', 3, 'front', '离身后的灯越远越好，拨一下头发', '让彩灯在她身后十米以外', '灯离得远，就会虚成一个个光斑', {}),
    S('走在夜路上', 'walk', 'full', 'waist', '1x', 6, 'side', '慢慢走，走到路灯下面停半拍', '双手拿稳，肘贴身体，等她停再按', '晚上光少，一动就糊，要等那一停', { long: 1 }),
    S('夜里回头', 'backlook', 'half', 'eye', '2x', 4, 'front', '背对你走，回头时脸朝向亮的那边', '自己站在灯和她之间的侧面', '回头的脸正好被灯照亮', {}),
    S('坐在台阶上', 'sit', 'full', 'knee', '1x', 4, 'side', '坐在有灯的台阶，腿斜着伸，看旁边', '手机靠在东西上拍，最稳', '稳住手机，夜景会清楚很多', { prop: 'steps' }),
    S('看着灯笑', 'lookup', 'close', 'chest', '2x', 2, 'front', '抬头看灯，慢慢笑出来', '关掉闪光灯，点一下她的脸对焦', '闪光灯会把脸打平、把气氛打没', {})] }
};
for (const k in PLACES) PLACES[k].shots.forEach((q, i) => { q.id = k + i; });
for (const k in NEWPLACE) PLACES[k] = { shots: [], ...NEWPLACE[k] };
Object.assign(PLACES.cafe, { name: '餐厅咖啡' }); PLACES.park.name = '公园草地';
for (const k in MORE) PLACES[k].shots = [...MORE[k].map((a, i) => ({ ...S(...a), id: 'n' + k + i })), ...PLACES[k].shots];
ANYMORE.forEach(a => PLACES.any.shots.push({ ...S(...a), id: 'any' + PLACES.any.shots.length }));
for (const k in PLACES) for (const q of PLACES[k].shots) q.st = q.d.st || (q.shot === 'close' ? 'center' : q.d.x < 130 && !POSE[q.pose].sit ? 'thirdR' : q.d.x > 170 ? 'thirdL' : 'center');
/** 首页的顺序 */
export const HOME = ['flower', 'sight', 'rail', 'sea', 'park', 'street', 'cafe', 'home', 'night'];
export const CAM = { knee: '膝盖高', waist: '腰高', chest: '胸口高', eye: '眼睛高', high: '举过头' }, FRAME = { full: '全身', half: '半身', close: '特写' };
export const LIGHT = { back: '光在她背后', side: '光从侧面来', front: '光照着她的脸', window: '靠窗，光从侧面来' };

/** 成片的样子：蓝色格子就是她该在的位置。mini 是下面那一排小图 */
export function sample(place, i, mini) {
  const pl = PLACES[place], q = pl.shots[i], d = q.d, P = POSE[q.pose], sit = P.sit, fr = q.shot, wear = d.wear || pl.wear, st = q.st, wide = st.startsWith('wide'), tab = st.startsWith('table'), land = d.land, W = land ? 400 : 300, H = land ? 300 : 400;
  let z, x = d.x ?? (fr === 'full' && sit ? 122 : 150), y;
  if (fr === 'full') { if (sit) { z = P.low ? 1.46 : 1.3; y = P.low ? 304 : 302; } else { z = wide ? .84 : 1.03; y = 384 - 126 * z; } }
  else if (tab) { z = 1.66; y = { table: 86, tableL: 62, tableR: 62, tableT: 46 }[st] + 124 * z; }
  else if (fr === 'half') { z = wide ? 1.5 : d.st ? 1.72 : 1.9; y = (wide ? 176 : d.st ? 112 : 108) + 124 * z; if (land) { z = 1.34; x = st === 'thirdL' ? 262 : st === 'thirdR' ? 138 : 200; y = 62 + 124 * z; } }
  else { z = 2.95; y = 505; }
  const pr = d.prop ? PROP[d.prop] : '', who = person(q.pose, { x, y, s: z, wear, long: d.long, pants: d.pants, flip: d.flip, sil: d.sil }), bg = BG[d.bg || place];
  const blur = mini ? 0 : fr === 'close' ? 7 : d.swap ? 0 : fr === 'half' ? 2.4 : .6, id = `b${place}${i}`, glow = q.light === 'back' && !pl.night && !d.sil ? '<circle cx="212" cy="70" r="120" fill="url(#sun)"/>' : q.light === 'window' ? '<path d="M0 0h150L60 400H0z" fill="#fff3cf" opacity=".22"/>' : '';
  const c = fr !== 'close' && CELL[st], cell = c ? `<rect x="${f1(c[0] * W / 3)}" y="${f1(c[2] * H / 3)}" width="${f1((c[1] - c[0] + 1) * W / 3)}" height="${f1((c[3] - c[2] + 1) * H / 3)}" fill="#3f86ff" opacity=".34"/>` : '', grid = `<path d="M${f1(W / 3)} 0v${H}M${f1(W * 2 / 3)} 0v${H}M0 ${f1(H / 3)}h${W}M0 ${f1(H * 2 / 3)}h${W}" stroke="#fff" stroke-width="1.5" opacity=".55"/>`;
  const back = land ? `<g transform="scale(1.3334) translate(0 -70)">${bg}${glow}</g>` : bg + glow, soft = d.swap && !mini ? ` filter="url(#${id}s)"` : '', shade = d.shadow ? `<g opacity=".2" transform="translate(${W * .42} 0) skewX(-5)">${person(q.pose, { x, y, s: z, wear, sil: 1 })}</g>` : '', pic = `${blur ? `<g filter="url(#${id})"><g transform="translate(${-W * .06} ${-H * .06}) scale(1.12)">${back}</g></g>` : back}${d.front ? '' : pr}${shade}${cell}<g${soft}>${who}</g>${d.front ? pr : ''}${grid}`;
  return `<svg viewBox="0 0 300 400" role="img" aria-label="${q.title}的样子"><defs><radialGradient id="sun"><stop offset="0" stop-color="#fff6da" stop-opacity=".95"/><stop offset="1" stop-color="#ffdf9e" stop-opacity="0"/></radialGradient>${mini ? '' : `<filter id="${id}" x="0" y="0" width="1" height="1"><feGaussianBlur edgeMode="duplicate" stdDeviation="${blur}"/></filter><filter id="${id}s"><feGaussianBlur stdDeviation="3.2"/></filter>`}</defs>${land ? `<rect width="300" height="400" fill="#2a1426"/><svg x="6" y="92" width="288" height="216" viewBox="0 0 400 300">${pic}</svg><rect x="2" y="88" width="296" height="224" rx="12" fill="none" stroke="#fff" stroke-width="5"/><path d="M128 350h44M162 340l11 10l-11 10M138 340l-11 10l11 10" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : pic}</svg>`;
}

/** 机位图：你站哪、多高、光在哪 */
export function setup(place, i) {
  const q = PLACES[place].shots[i], sit = POSE[q.pose].sit, xx = q.steps > 10 ? 10 : q.steps, H = { knee: 92, waist: 70, chest: 54, eye: 40, high: 16 }[q.cam], hx = 236, gap = Math.min(150, 46 + xx * 12), px = hx - gap, low = q.cam === 'knee' || q.cam === 'waist', gy = 120, tgt = sit ? 78 : q.shot === 'close' ? 42 : q.shot === 'half' ? 56 : 70;
  const sun = { back: [282, 20], side: [(px + hx) / 2, 16], front: [px + 24, 14], window: [(px + hx) / 2 + 20, 16] }[q.light], win = q.light === 'window', ink = '#3a0f1f';
  const body = low ? `<path d="M${px - 14} ${H + 2}l-10 22l16 10l-8 ${gy - H - 36 > 0 ? gy - H - 36 : 2}" stroke-width="11"/><circle cx="${px - 16}" cy="${H - 14}" r="9.5" stroke="none" fill="#7d93b5"/>` : `<path d="M${px - 20} 58v32l-4 30M${px - 20} 90l7 30" stroke-width="11"/><circle cx="${px - 20}" cy="42" r="9.5" stroke="none" fill="#7d93b5"/><path d="M${px - 20} 62L${px - 4} ${H + 2}" stroke-width="7"/>`;
  return `<svg viewBox="0 0 300 143" role="img" aria-label="机位：${CAM[q.cam]}，${q.steps} 步远"><path d="M8 ${gy + 5}h284" stroke="#d9c3bb" stroke-width="3"/><path d="M${px + 4} ${H}L${hx - 6} ${tgt - 30}L${hx - 6} ${Math.min(gy, tgt + (q.shot === 'full' ? 48 : q.shot === 'half' ? 26 : 12))}Z" fill="#ff8363" opacity=".2"/>
${win ? `<path d="M${sun[0] - 15} 4h30v30h-30zM${sun[0]} 4v30M${sun[0] - 15} 19h30" fill="#fff3cf" stroke="#c98f2e" stroke-width="2.5"/>` : `<circle cx="${sun[0]}" cy="${sun[1]}" r="9" fill="#f5a623"/>`}<path d="M${sun[0]} ${sun[1] + (win ? 20 : 13)}L${hx + (q.light === 'back' ? 9 : -9)} ${q.light === 'back' ? 44 : 40}" stroke="#f5a623" stroke-width="2.5" stroke-dasharray="4 5"/>
<g fill="none" stroke="#7d93b5" stroke-linecap="round" stroke-linejoin="round">${body}</g><rect x="${px - 3}" y="${H - 9}" width="7" height="18" rx="2" fill="${ink}"/>
${person(q.pose, { x: hx, y: sit ? 106 : 76, s: sit ? .42 : .39, wear: q.d.wear || PLACES[place].wear, long: q.d.long, pants: q.d.pants, flip: q.d.flip })}
<path d="M${px + 2} ${H + 11}V${gy + 2}" stroke="${ink}" stroke-width="1.5" stroke-dasharray="3 4"/><g font-size="12" font-weight="600" fill="${ink}" font-family="system-ui,-apple-system,'PingFang SC','Noto Sans SC',sans-serif"><text x="${px + 8}" y="${Math.min(gy - 6, H + 32)}">${CAM[q.cam]}</text><text x="${(px + hx) / 2}" y="138" text-anchor="middle">${q.steps} 步 · ${q.lens}</text></g></svg>`;
}

/** 地点小图 */
export const thumb = k => `<svg viewBox="0 100 300 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${BG[k]}${person(PLACES[k].shots[0].pose, { x: 150, y: POSE[PLACES[k].shots[0].pose].sit ? 250 : 210, s: .62, wear: PLACES[k].wear, long: PLACES[k].shots[0].d.long, pants: PLACES[k].shots[0].d.pants })}</svg>`;

/** 按钟点给一句光线建议 */
export function lightNow(place, h = new Date().getHours()) {
  const p = PLACES[place]; if (p.night) return h >= 18 || h < 5 ? '晚上先找亮的橱窗、路灯，让光照在她脸上。' : '天还亮着，等天黑、灯亮了再拍这一组。';
  if (!p.out) return h >= 7 && h < 18 ? '现在有窗光，把屋里的灯关掉，坐到窗边。' : '现在没有窗光，找一盏大的、暖色的灯，放在她侧前方。';
  if (h >= 10 && h < 15) return '现在太阳在头顶，脸上会有黑影。先去树荫或屋檐下拍，下午四点以后光最好。';
  if (h >= 15 && h < 19) return '现在的光正好，低、暖、软。让太阳在她背后或侧面。';
  if (h >= 5 && h < 10) return '早上的光很软，让太阳在她侧面或背后。';
  return '天黑了，换“晚上”这一组更合适。';
}
