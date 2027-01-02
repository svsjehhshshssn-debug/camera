// 把一句话拆成一笔笔账：“买肉：10元，买酒10元”“meat 10, wine 12.5”“奶粉2罐 360 打车25块”
const CUR = { '¥': 'CNY', '￥': 'CNY', 元: 'CNY', 块钱: 'CNY', 块: 'CNY', 圆: 'CNY', rmb: 'CNY', cny: 'CNY', 人民币: 'CNY', yuan: 'CNY', '₱': 'PHP', php: 'PHP', 比索: 'PHP', 披索: 'PHP', peso: 'PHP', pesos: 'PHP', $: 'USD', usd: 'USD', 美元: 'USD', 美金: 'USD', 刀: 'USD', dollar: 'USD', dollars: 'USD' };
const C = '人民币|块钱|元|块|圆|比索|披索|美元|美金|刀(?![具叉片])|rmb|cny|yuan|php|pesos?|usd|dollars?|[¥￥₱$]';
const UNIT = /^(公斤|千克|毫升|斤|克|两|升|瓶|盒|箱|袋|包|罐|听|桶|杯|碗|片|条|双|套|份|打(?![车的折包扫印工麻])|个|只|件|本|张|支|根|把|颗|头|朵|台|辆|棵|串|卷|盘|次|顿|人|天|月|年|岁|号|点|级|寸|路|楼)|^\s*(kg\b|kgs\b|g\b|ml\b|l\b|pcs?\b|x\b|bottles?\b|boxe?s?\b|bags?\b|packs?\b|cans?\b|cups?\b|kilos?\b|pairs?\b|pieces?\b|days?\b|months?\b|yrs?\b|years?\b|inch)/i;
const D = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function cnNum(s) {                                   // 十五 → 15，三百二 → 320，两千 → 2000
  let all = 0, sec = 0, n = 0, last = 1;
  for (const c of s) { if (c in D) n = D[c]; else if (c === '万') { all = (all + sec + n) * 1e4; sec = n = 0; last = 1e4; } else { const u = { 十: 10, 百: 100, 千: 1000 }[c]; sec += (n || 1) * u; n = 0; last = u; } }
  return all + sec + (n && last > 10 && !/零/.test(s) ? n * last / 10 : n);
}
export function parse(text, defCur) {
  let s = text.replace(/[０-９．]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
  s = s.replace(/([一二两三四五六七八九十百]+)([块元])([一二三四五六七八九])(?=毛|$|[\s,，。;；])/g, (m, a, b, c) => `${cnNum(a)}${b}${D[c]}`);
  s = s.replace(/([零〇一二两三四五六七八九十百千万]+)(?=\s*(块|元|圆|比索|美元))/g, (m, a, b, i) => /[十百千万]/.test(a) || a.length === 1 ? cnNum(a) : m);
  s = s.replace(/(\d+)\s*[块元]\s*(\d)(?!\d)\s*毛?(?![^\s,，。;；]*[元块])/g, '$1.$2元').replace(/(\d+(?:\.\d+)?)\s*(万|千|k\b|w\b)/gi, (m, a, u) => String(Math.round(a * (/万|w/i.test(u) ? 1e4 : 1e3) * 100) / 100));
  const out = []; for (const seg of s.split(/[,，;；。\n]+/)) out.push(...one(seg.trim(), defCur));
  return out.filter(x => x.text || x.cents != null);
}
function one(seg, defCur) {
  if (!seg) return [];
  const re = new RegExp(`(${C})?\\s*(\\d+(?:\\.\\d+)?)\\s*(${C})?`, 'gi'), hits = []; let m;
  while ((m = re.exec(seg))) {
    const before = seg.slice(0, m.index), after = seg.slice(re.lastIndex - (/\s*$/.exec(m[0])[0].length)), mark = m[1] || m[3];
    if (!mark && (UNIT.test(after) || /[-/#.]$/.test(before) || /^[-/.]\d/.test(after) || /^\s*\d/.test(after) || /^(号|st|nd|rd|th)\b/i.test(after))) continue;
    if (!mark && !/\s$/.test(before) && /^[A-Za-z]/.test(after)) continue;                         // 7up、3M 这类牌子
    hits.push({ i: m.index, j: re.lastIndex, v: +m[2], cur: mark ? CUR[mark.toLowerCase()] : null });
  }
  if (!hits.length) return [{ text: clean(seg), cents: null, cur: defCur }];
  const res = [], lead = !clean(seg.slice(0, hits[0].i)) && clean(seg.slice(hits[0].j));             // “10元买肉 20元买酒”
  hits.forEach((h, k) => {
    const t = lead ? seg.slice(h.j, hits[k + 1]?.i) : seg.slice(k ? hits[k - 1].j : 0, h.i) + (k === hits.length - 1 ? seg.slice(h.j) : '');
    res.push({ text: clean(t), cents: Math.round(h.v * 100), cur: h.cur || defCur });
  });
  if (!lead) for (let k = res.length - 1; k > 0; k--) if (!res[k].text) { if (res[k - 1].text) res[k - 1].text += ' ' + hits[k - 1].v; res[k - 1].cents = res[k].cents; res[k - 1].cur = res[k].cur; res.splice(k, 1); }
  return res;
}
const clean = t => t.replace(/^[\s:：=\-–—、+&]+|[\s:：=\-–—、]+$/g, '').replace(/\s*(?:花了|用了|一共|总共|共|cost|costs|for|was|is)$/i, '').replace(/^(?:和|还有|and)\s*(?=\S)/i, '').replace(/[\s:：=]+$/, '').replace(/\s+/g, ' ');
