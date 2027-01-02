// 摄影师的脑子：看清这是哪里、光怎么样、她站着还是坐着，自己从拍法库里挑最合适的一种，再一步一步指挥
import { PLACES } from './plan.js';
// 每种拍法要画面里真的有什么才用。空数组 = 到了这种地方就能拍。没写进来的要道具或要别人帮忙，只留给自己选的人
const CAN = {
  flower: { nflower0: ['blossom'], nflower1: ['blossom'], nflower4: ['blossom', 'garden', 'flowerfield'], nflower5: ['flowerfield'], nflower6: ['blossom', 'garden'], nflower7: ['blossom'] },
  sight: { nsight0: [], nsight3: [], nsight4: ['castle', 'palace', 'church', 'arch'], nsight5: ['arch'], nsight6: ['stairs'], nsight7: ['castle', 'palace', 'tower', 'church'], nsight9: ['museum'], nsight2: ['castle', 'palace', 'tower'] },
  rail: { nrail0: ['railing'], nrail1: ['railing', 'skyline', 'bridge'], nrail2: ['railing'], nrail3: ['skyline', 'bridge'], nrail4: ['railing'], nrail5: [], nrail6: ['sunset'] },
  sea: { nsea1: ['sunset'], nsea2: [], nsea3: [], nsea4: ['beach', 'sunset'], nsea6: ['beach'], sea0: ['beach', 'sunset'], sea1: [], sea2: [], sea3: ['beach'], sea4: [], sea5: ['beach'] },
  park: { npark0: ['lawn', 'reeds'], npark2: ['autumn'], npark3: ['bench'], npark4: ['reeds'], park0: ['forest', 'autumn'], park1: ['forest'], park3: ['lawn'], park4: [] },
  street: { nstreet0: [], nstreet1: ['stairs', 'wall'], nstreet2: [], nstreet3: [], nstreet4: ['escalator'], nstreet5: ['street'], nstreet8: ['metro'], nstreet9: ['books'], nstreet12: ['shopwin'], nstreet13: ['wall'], street1: ['wall'], street2: ['stairs'], street3: [], street4: [], street5: ['shopwin'] },
  cafe: { ncafe0: ['food'], ncafe1: ['food'], ncafe2: ['food'], ncafe4: ['food'], ncafe3: [], ncafe7: ['cafe'], cafe0: [], cafe1: [], cafe2: [], cafe4: [] },
  home: { home0: ['window'], home1: ['window', 'living', 'bedroom'], home2: ['living'], home3: ['living', 'bedroom'], home4: [], home5: ['window'], nhome2: ['bedroom'], nhome4: ['kitchen'] },
  night: { nnight0: ['neon'], nnight1: [], night0: [], night1: [], night2: [], night3: [], night4: [], night5: [] },
  town: { ntown0: ['oldtown', 'temple'], ntown1: ['door', 'temple'], ntown3: ['redwall'], ntown5: ['lantern'], ntown6: ['door', 'temple', 'oldtown'], ntown7: ['oldtown', 'temple'] },
  rain: { nrain0: ['rain'], nrain5: ['snow'], nrain7: ['snow'] },
  trip: { ntrip0: ['pool'], ntrip3: ['train', 'car'], ntrip4: ['hotel'], ntrip5: ['boat'], ntrip6: ['mount'] },
  play: { nplay0: ['carousel'], nplay1: ['ferris'], nplay4: ['market'], nplay5: ['arcade'] },
  crowd: { ncrowd0: ['crowd'], ncrowd2: ['crowd'], ncrowd4: ['crowd'] },
  duo: { nduo0: [], nduo2: [], nduo4: [], nduo6: [], nduo7: [] }
};
// 合照：看几个人、坐着还是站着、有没有台阶来挑。self 是前置自拍用的
const KIDS = ['nduo1', 'nduo2', 'nduo3', 'nduo5', 'nduo8']; // 这几种是抱着、牵着小孩拍的，两个大人不用
const TEAM = { ngroup3: ['stairs'], ngroup4: ['living', 'door', 'oldtown'] }, NOAUTO = ['ngroup7'];
const SEATP = { sit: 1, sitside: 1, squat: 2, cup: 3, chin: 3, chop: 3, plate: 3 };
/** 这种拍法要她站着 0、坐着 1、蹲着 2，还是坐在桌边 3 */
const need = (k, q) => k === 'any' ? q.d.sit || 0 : q.shot === 'close' && k !== 'cafe' ? -1 : SEATP[q.pose] ?? (k === 'cafe' && q.shot !== 'full' ? 3 : 0);
/**
 * c: { place, tags 认出来的场景（可能没有）, shot 想拍的景别, seat, two, back 逆光, night, mirror, used:{id:次数} }
 * 返回最合适的拍法 { ...q, k, i }，以及为什么
 */
export function choose(c) {
  const L = [], P = { ...(c.place || {}) }; if (c.night) { P.night = Math.max(P.night || 0, .6); } const nose = ['backlook', 'farlook', 'windowlook', 'back', 'profile'];
  const add = (k, q, i, v) => { if (c.shot && q.shot !== c.shot) return; const n = need(k, q); if (n >= 0 && !c.two && n !== c.seat) return; if (c.mirror && (nose.includes(q.pose) || q.shot === 'full')) return;
    if (q.light === 'back' && c.back) v += .22; if (q.light === 'front' && c.night) v += .1; if (q.d.sil && !c.back) return; v -= (c.used?.[q.id] || 0) * 1.1 + Math.random() * .06; L.push({ v, q: { ...q, k, i } }); };
  if (c.crew > 1) PLACES.group.shots.forEach((q, i) => {
    const d = q.d, t = TEAM[q.id]; if (c.crew < d.n[0] || c.crew > d.n[1] || NOAUTO.includes(q.id) || (c.shot && q.shot !== c.shot)) return; if (c.mirror ? q.shot === 'full' : d.self) return; if (!!d.seat !== (c.seat === 1) && q.shot === 'full') return;
    const g = t ? Math.max(...t.map(x => c.tags?.[x] || 0)) : 0; if (q.id === 'ngroup3' && g < .16) return; L.push({ v: .9 + (d.self && c.mirror ? .5 : 0) + (c.crew >= 8 && d.n[0] >= 8 ? .6 : 0) + g * .6 + (c.kid && d.self && c.crew === 2 ? 0 : 0) - (c.used?.[q.id] || 0) * 1.1 + Math.random() * .25, q: { ...q, k: 'group', i } });
  });
  if (c.crew > 2) ; else if (c.two) PLACES.duo.shots.forEach((q, i) => { if (q.id in CAN.duo && (c.kid || !KIDS.includes(q.id)) && !(c.mirror && q.shot === 'full')) add('duo', q, i, 1); });
  else for (const k in CAN) if (k !== 'duo') PLACES[k].shots.forEach((q, i) => { const t = CAN[k][q.id]; if (!t) return; const p = P[k] || 0, g = t.length ? Math.max(...t.map(x => c.tags?.[x] || 0)) : 0; if (t.length ? g < .16 || p < .22 : p < .4) return; add(k, q, i, .45 + p * .5 + g * .6); });
  if (!c.two && !(c.crew > 2) || !L.length) PLACES.any.shots.forEach((q, i) => add('any', q, i, .3));
  return L.sort((a, b) => b.v - a.v)[0]?.q || null;
}
/** 最像哪里；没把握就不说 */
export function spotName(s) { if (!s) return null; const [k, p] = Object.entries(s.place).filter(([k]) => k).sort((a, b) => b[1] - a[1])[0]; return p > .42 ? k : null; }
/** 新看到的和之前的合在一起，免得晃一下就变 */
export const blend = (a, b, w = .5) => { if (!a) return b; const m = (x, y) => Object.fromEntries(Object.keys(y).map(k => [k, (x[k] || 0) * (1 - w) + y[k] * w])); return { place: m(a.place, b.place), tags: m(a.tags, b.tags) }; };

/* ---------- 大动作：绕到哪边、手机多高、退多远。一次只说一件，到位了自己往下走 ---------- */
export const MOVE = {
  orbL: '往左绕三步，拍她的侧面', orbR: '往右绕三步，拍她的侧面', stepb: '往后退两步，我来放大，脸才不变形',
  dn_knee: '蹲到最低，手机放到她膝盖的高度', dn_waist: '蹲低，手机放到她腰的高度', dn_chest: '手机放低到她胸口', dn_eye: '手机放低，和她眼睛一样高',
  up_waist: '手机抬高到她腰的高度', up_chest: '手机抬高到她胸口', up_eye: '手机抬高，和她眼睛一样高', up_high: '手机举过头顶，往下拍'
};
const ORD = ['knee', 'waist', 'chest', 'eye', 'high'];
/** 手机现在对着她身上哪个高度（要有陀螺仪）。F 焦距像素，up 手机仰俯角 */
export function level(b, H, F, up) { const y = H / 2 + F * Math.tan(up * Math.PI / 180); return y < b.headTop ? 4 : y < b.chinY ? 3 : y < b.shoulderY + b.torso * .75 ? 2 : y < b.hipY + b.torso * .3 ? 1 : 0; }
/** want: 该多高；now: 现在多高；q 拍法；far 离她几米；need 至少几米 */
export function move({ b, q, now, want, far, least, skip }) {
  const o = []; if (!b.two && !b.tbl && (b.seated || b.squat) && b.square > .74) o.push(b.look >= 0 ? 'orbR' : 'orbL');
  if (now != null && want) { const w = ORD.indexOf(want), ok = want === 'eye' ? now === 3 || now === 2 : want === 'waist' ? now <= 1 : want === 'high' ? now === 4 : now === w || (want === 'chest' && q.shot === 'full' && now === 1); if (!ok) o.push((now > w ? 'dn_' : 'up_') + want); }
  if (least && far < least * .8) o.push('stepb');
  return o.find(k => !skip[grp(k)]) || null;
}
/** 同一类大动作（高低算一类）最多催几秒 */
export const grp = k => /^(dn|up)_/.test(k) ? 'h' : k.slice(0, 3);
