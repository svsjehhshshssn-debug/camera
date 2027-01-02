// 翻译：先查词库并拼句子（不用联网、马上出），拼不出来再上网查，查到后存进账本给所有手机共用。
import { DICT, PEOPLE, PLACES, VERBS, UNITS } from './words.js';

const rows = s => s.split(';').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf('='); return [x.slice(0, i).split('|'), x.slice(i + 1).split('|').filter(Boolean)]; });
const Z = {}, E = {}, CATZ = new Map(), CATE = new Map();
const load = (kind, s) => { const z = Z[kind] = Z[kind] || new Map(), e = E[kind] = E[kind] || new Map();
  for (const [zs, es] of rows(s)) { zs.forEach(w => z.has(w) || z.set(w, es[0] ?? '')); es.forEach(w => e.has(w.toLowerCase()) || e.set(w.toLowerCase(), zs[0])); } };
for (const [cat, s] of Object.entries(DICT)) { load('n', s); for (const [zs, es] of rows(s)) { zs.forEach(w => CATZ.has(w) || CATZ.set(w, cat)); es.forEach(w => CATE.has(w.toLowerCase()) || CATE.set(w.toLowerCase(), cat)); } }
load('p', PEOPLE); load('l', PLACES); load('v', VERBS); load('u', UNITS);
const maxZ = 7, cap = s => s.replace(/^[a-z]/, c => c.toUpperCase());
const CN = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 半: 0.5 };
export const langOf = s => /[\u3400-\u9fff]/.test(s) ? 'zh' : 'en';
const alt = m => [...m.keys()].sort((a, b) => b.length - a.length).map(x => x.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')).join('|');
const ZP = alt(Z.p), ZL = alt(Z.l), ZU = alt(Z.u), ZV = alt(Z.v), EP = alt(E.p), EL = alt(E.l), EU = alt(E.u), EV = alt(E.v);

// ---------- 中文 → English ----------
function zhNoun(s) {                                   // 名词：整词优先，否则从左到右取最长的词拼起来
  if (Z.n.has(s)) return Z.n.get(s);
  const out = []; let i = 0;
  while (i < s.length) {
    const asc = /^[A-Za-z0-9][A-Za-z0-9 .&'’+-]*/.exec(s.slice(i)); if (asc) { out.push(asc[0].trim()); i += asc[0].length; continue; }
    let n = Math.min(maxZ, s.length - i); while (n && !Z.n.has(s.substr(i, n))) n--;
    if (!n) return null; out.push(Z.n.get(s.substr(i, n))); i += n;
  }
  // 前面的名词当修饰语，用单数更像英文：chicken + soup
  return out.map((w, k) => k < out.length - 1 ? one(w) : w).join(' ');
}
const one = w => /ies$/.test(w) && !/(cookies|movies|veggies)$/.test(w) ? w.slice(0, -3) + 'y' : /(toes|xes|ches|shes)$/.test(w) ? w.slice(0, -2) : /[^s]s$/.test(w) && !/(groceries|glasses|clothes|gas|noodles|tennis|pants|jeans|diapers)$/.test(w) ? w.slice(0, -1) : w;
function zhQty(s) {
  let m = new RegExp(`^(\\d+(?:\\.\\d+)?|[一二两三四五六七八九十半])(${ZU})(.+)$`).exec(s), tail = false;
  if (!m) { const t = new RegExp(`^(.+?)(\\d+(?:\\.\\d+)?|[一二两三四五六七八九十半])(${ZU})$`).exec(s); if (t && Z.n.has(t[1])) { m = [0, t[2], t[3], t[1]]; tail = true; } }
  if (!m) return null; const noun = zhNoun(m[3]); if (!noun) return null;
  const n = CN[m[1]] ?? +m[1]; let u = Z.u.get(m[2]); const q = n === 0.5 ? 'half' : String(n);
  if (!u) return n <= 1 ? `${q} ${one(noun)}` : `${q} ${/s$|fish$|shrimp$|pork|beef|rice|milk|bread|corn/.test(noun) ? noun : noun + 's'}`;
  if (n <= 1) u = u.replace(/^boxes/, 'box').replace(/^(\w+?)s of$/, '$1 of');
  return `${q} ${u}${/ of$/.test(u) || u === 'dozen' ? '' : ' of'} ${noun}`;
}
function zh(s, deep = 0) {
  s = s.replace(/[\s。.!！~]+$/g, '').replace(/^(今天|昨天|刚才|刚|又)/, '').replace(/(花了|花费|用了|一共|总共)$/, '').trim(); if (!s || deep > 5) return null;
  const go = x => zh(x, deep + 1); let m, a, b;
  if (Z.n.has(s)) return Z.n.get(s);
  if ((m = zhQty(s))) return m;
  if ((m = /^(.+?)(?:和|跟|与|、|还有|加上|&|\+)(.+)$/.exec(s)) && (a = go(m[1])) && (b = go(m[2]))) return `${a} and ${b}`;
  if ((m = new RegExp(`^(?:给|帮|替|为)(${ZP})(.+)$`).exec(s)) && (a = go(m[2]))) return `${a} for ${Z.p.get(m[1])}`;
  if ((m = new RegExp(`^(${ZP})的?(.+)$`).exec(s)) && (a = zhNoun(m[2]))) return `${Z.p.get(m[1]).replace(/^(the |my )?friends$/, '$1friend').replace(/s$/, 's’').replace(/([^’])$/, '$1’s')} ${a}`;
  if ((m = new RegExp(`^(?:和|跟|与|陪|带)(${ZP})(?:一起)?(.+)$`).exec(s)) && (a = go(m[2]))) return `${a} with ${Z.p.get(m[1])}`;
  if ((m = new RegExp(`^(?:在|去|到)?(${ZL})(?:里)?(.+)$`).exec(s)) && (a = go(m[2]))) { const p = Z.l.get(m[1]); return p === 'online' ? `${a} online` : p === 'home' ? `${a} at home` : `${a} at ${p}`; }
  if ((m = /^新(?:的)?(.+)$/.exec(s)) && (a = zhNoun(m[1]))) return `new ${a}`;
  if ((m = new RegExp(`^(${ZV})(?:了|点|些|一点|一些)?(.+)$`).exec(s)) && (a = zhQty(m[2]) || go(m[2]))) return `${Z.v.get(m[1] + (/了/.test(s.slice(m[1].length, m[1].length + 1)) ? '了' : '')) || Z.v.get(m[1])} ${/ bill$/.test(a) ? 'the ' : ''}${a}`;
  return zhNoun(s);
}

// ---------- English → 中文 ----------
const sing = w => w === 'kids' ? 'kid' : /ies$/.test(w) ? w.slice(0, -3) + 'y' : /(oes|xes|ches|shes|sses)$/.test(w) ? w.slice(0, -2) : /[^s]s$/.test(w) ? w.slice(0, -1) : w;
function look(w) { const m = E.n; if (m.has(w)) return m.get(w); const p = w.split(' '), l = p.pop(); for (const v of [sing(l), l + 's', l + 'es']) { const k = [...p, v].join(' '); if (m.has(k)) return m.get(k); } return null; }
function enNoun(s) {
  const hit = look(s); if (hit) return hit;
  const w = s.split(/\s+/), out = []; let i = 0;
  while (i < w.length) { let n = Math.min(4, w.length - i), z = null; while (n && !(z = look(w.slice(i, i + n).join(' ')))) n--; if (!n) return null; out.push(z); i += n; }
  return out.join('');
}
function en(s, deep = 0) {
  s = s.toLowerCase().replace(/’/g, "'").replace(/[\s.!,]+$/g, '').replace(/^(today|yesterday|some|a few|an?|the|more)\s+/, '').trim(); if (!s || deep > 5) return null;
  const go = x => en(x, deep + 1); let m, a, b, z;
  if ((z = look(s))) return z;
  if ((m = new RegExp(`^(.+?)\\s+for\\s+(?:my |our |the )?(${EP})$`).exec(s)) && (a = go(m[1]))) return `给${E.p.get(m[2])}${/^(买|交|付|修|寄)/.test(a) ? '' : '买'}${a}`;
  if ((m = new RegExp(`^(.+?)\\s+with\\s+(?:my |our |the )?(${EP})$`).exec(s)) && (a = go(m[1]))) return `和${E.p.get(m[2])}${eatIt(a)}`;
  if ((m = new RegExp(`^(.+?)\\s+(?:at|from|in)\\s+(${EL})$`).exec(s)) && (a = go(m[1]))) return `在${E.l.get(m[2])}${eatIt(a)}`;
  if ((m = /^(.+?)\s+online$/.exec(s)) && (a = go(m[1]))) return `网上${a}`;
  if ((m = /^(.+?)\s+(?:and|&|\+)\s+(.+)$/.exec(s)) && (a = go(m[1])) && (b = go(m[2]))) return `${a}和${b}`;
  if ((m = new RegExp(`^(${EV})\\s+(.+)$`).exec(s)) && (a = go(m[2]))) return E.v.get(m[1]) + (/^买/.test(E.v.get(m[1])) ? a.replace(/^买/, '') : a);
  if ((m = /^new\s+(.+)$/.exec(s)) && (a = enNoun(m[1]))) return '新' + a;
  if ((m = new RegExp(`^(\\d+(?:\\.\\d+)?|half|one|two|three|four|five|six|a)\\s*(${EU})(?:\\s+of)?\\s+(.+)$`).exec(s)) && (a = enNoun(m[3]))) return `${num(m[1])}${E.u.get(m[2])}${a}`;
  if ((m = /^(\d+|one|two|three|four|five|six)\s+(.+)$/.exec(s)) && (a = enNoun(m[2]))) return `${a}×${num(m[1])}`;
  if ((m = new RegExp(`^(?:my |our |the )?(${EP})(?:'s|s')\\s+(.+)$`).exec(s)) && (a = enNoun(m[2]))) return `${E.p.get(m[1])}的${a}`;
  if ((m = new RegExp(`^(${EP})\\s+(.+)$`).exec(s)) && (a = enNoun(m[2]))) return E.p.get(m[1]) + a;
  return enNoun(s);
}
const eatIt = a => /^(早餐|午餐|晚餐|夜宵|下午茶|火锅|烧烤|烤肉|快餐|汉堡|披萨|寿司|自助餐|饭)$/.test(a) ? '吃' + a : a;
const num = w => ({ half: '半', a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 })[w] ?? w;

export function local(text, from, to) { if (from === to) return text; const t = text.trim(); return from === 'zh' ? (x => x && cap(x))(zh(t)) : en(t); }

// ---------- 分类 ----------
export function classify(text, income) {
  if (income) return 'income'; const l = langOf(text), s = text.toLowerCase(); let best = null, len = 0, pos = -1;
  const map = l === 'zh' ? CATZ : CATE;
  const sure = l !== 'zh' || zh(s) != null;            // 整句都认得时，单字（肉、水、药）才算数，免得“下水道”算成喝的水
  for (const [w, c] of map) { const p = l === 'zh' ? s.lastIndexOf(w.toLowerCase()) : wordAt(s, w); if (p >= 0 && (sure || w.length > 1 || s.endsWith(w)) && (w.length > len || (w.length === len && p > pos))) { best = c; len = w.length; pos = p; } }
  return best;
}
const wordAt = (s, w) => { const i = s.lastIndexOf(w); return i >= 0 && !/[a-z]/.test(s[i - 1] || '') && !/[a-z]/.test((s[i + w.length] || '').replace('s', '')) ? i : -1; };
export const isIncome = text => classify(text) === 'income';

// ---------- 上网翻译（只发项目名称，不发金额） ----------
export async function online(text, from, to) {
  const code = { zh: 'zh-CN', en: 'en' }, c = new AbortController(), t = setTimeout(() => c.abort(), 9000);
  try {
    const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 200))}&langpair=${code[from]}|${code[to]}`, { signal: c.signal }), j = await r.json();
    const v = (j.responseData?.translatedText || '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/[。.]$/, '').trim();
    if (!v || +j.responseStatus !== 200 || /MYMEMORY WARNING|INVALID|QUERY LENGTH/i.test(v) || j.quotaFinished) return null;
    if (to === 'zh' ? langOf(v) !== 'zh' && !/^[\w\s.-]+$/.test(text) : langOf(v) === 'zh') return null;
    return to === 'en' ? cap(v) : v;
  } catch { return null; } finally { clearTimeout(t); }
}

// ---------- 兜底：没网或网上查不到时，用离线大词典逐词粗翻（CC-CEDICT，CC BY-SA 4.0） ----------
let RZ = null, RE = null, loading = null;
export function loadRough(txt) {
  if (RZ) return; RZ = new Map(); RE = new Map();
  for (const l of txt.split('\n')) { const i = l.indexOf('\t'), w = l.slice(0, i); l.slice(i + 1).split('|').forEach((g, k) => { if (!k) RZ.set(w, g); const key = g.toLowerCase(), o = RE.get(key); if (!o || k < o[1]) RE.set(key, [w, k]); }); }
}
export const roughReady = url => RZ ? Promise.resolve(true) : loading ||= fetch(url).then(r => r.ok ? r.text() : Promise.reject()).then(t => (loadRough(t), true)).catch(() => (loading = null, false));
export function rough(text, from) {
  if (!RZ) return null; const out = []; let hit = 0, miss = 0;
  if (from === 'zh') {
    const s = text.replace(/[\s，。、！？!?,.]+/g, ''); let i = 0;
    while (i < s.length) {
      const asc = /^[A-Za-z0-9.&'-]+/.exec(s.slice(i)); if (asc) { out.push(asc[0]); i += asc[0].length; continue; }
      if (/[的了着过把被给是在个也都就很吧呢啊吗嘛]/.test(s[i]) && !Z.n.has(s.substr(i, 2)) && !RZ.has(s.substr(i, 2))) { i++; continue; }
      let n = Math.min(maxZ, s.length - i), g = null;
      for (; n; n--) { const w = s.substr(i, n); if ((g = Z.n.get(w) || Z.p.get(w) || Z.v.get(w) || RZ.get(w))) break; }
      if (g) { out.push(g); hit++; i += n; } else { out.push(s[i++]); miss++; }
    }
    return hit && hit >= miss * 2 ? cap(out.join(' ')) : null;
  }
  const w = text.toLowerCase().replace(/[^a-z0-9' -]+/g, ' ').trim().split(/\s+/);
  for (let i = 0; i < w.length;) {
    if (/^(the|an?|of|to|for|my|our|some|his|her|by|on|in|at|with|is|was)$/.test(w[i]) && w.length > 1) { i++; continue; }
    let n = Math.min(3, w.length - i), g = null;
    for (; n; n--) { const p = w.slice(i, i + n).join(' '), q = p.replace(/(\w+)$/, sing); if ((g = look(p) || E.p.get(p) || E.v.get(p) || RE.get(p)?.[0] || RE.get(q)?.[0] || RE.get(p.replace(/(ing|ed)$/, ''))?.[0])) break; }
    if (g) { out.push(g); hit++; i += n; } else { out.push(w[i++]); miss++; }
  }
  return hit && hit >= miss ? out.map((x, k) => /^[a-z0-9]/i.test(x) && k ? ' ' + x : x).join('') : null;
}
