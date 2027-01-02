import { Ledger, Store, keysFrom, newCode, readCode, showCode, newId, hex, RELAYS } from './sync.js';
import { local, online, rough, roughReady, langOf, classify, isIncome } from './translate.js';
import { parse } from './parse.js';
import qrcode from './vendor/qrcode.js';

const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const SYM = { CNY: '¥', PHP: '₱', USD: '$' }, IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
const APP = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, WX = /MicroMessenger/i.test(navigator.userAgent);

const T = {
  zh: { title: '家庭账本', slip: '家庭账本', list: '明细', stat: '统计', out: '支出', inc: '收入', bal: '本月结余', balM: '当月结余', balS: '结余', allBal: '累计结余', months: '每月对比', month: '月份', outBy: '支出按分类', inBy: '收入按来源', outWho: '支出：谁记的', inWho: '收入：谁记的', noInc: '没有收入记录', pick: '选日期', pickT: '看哪段时间', q: { d0: '今天', d1: '昨天', wk: '本周', w7: '最近7天', w30: '最近30天', m0: '本月', m1: '上月', yr: '今年', all: '全部' }, from: '从', to: '到', see: '查看', backM: '回到本月', balR: '结余', cnt: n => `共 ${n} 笔`, emptyR: '这段时间没有记账', more: '显示更早的', needD: '请选好两个日期', phIn: '工资5000 奖金500', todayOut: '今天支出', today: '今天', yest: '昨天', save: '记上', ph: '买肉10 买酒10', miss: '还差金额', noName: '还差名称', empty: '这个月还没有记账', emptyTip: '在下面写“买肉10 买酒10”，点“记上”，几笔一起记也行。', invite: '邀请家人的手机',
    ok: '已同步', busy: '正在同步', off: '没连上网，先存在手机里', edit: '修改这一笔', item: '项目', amount: '金额', cur: '币种', date: '日期', cat: '分类', kind: '类型', trans: '英文手机上显示', transTip: '翻译得不对就在这里改，以后同样的项目都按你改的显示。', del: '删除', done: '保存', gone: '已删除', undo: '撤销', noStat: '没有支出记录', me: '这部手机', other: '另一部手机',
    set: '设置', name: '我的名字（对方会看到是谁记的）', nameEg: '比如：爸爸', lang: '这部手机的语言', defCur: '平时用的币种', inviteTip: '让对方用手机相机扫这个二维码，或者把链接发过去。打开后选自己的语言，就能一起记。', share: '发送链接', copy: '复制链接', copied: '链接已复制', codeLab: '账本代码', codeTip: '有这个代码就能看到和修改账本，只发给家人。换手机时输入它，账就全回来了。',
    inst: '放到手机桌面', ios: ['用 Safari 打开这个页面', '点底部或右上角的“分享”按钮', '往下找到“添加到主屏幕”，点“添加”'], and: ['用浏览器打开这个页面', '点浏览器菜单（三个点）', '选“添加到主屏幕”或“安装应用”'], instBtn: '现在安装', csv: '导出表格（Excel 能打开）', leave: '从这部手机退出账本', leaveQ: '退出后，这部手机上的账会清掉，家人手机上的不受影响。再进来要用账本代码：', leaveY: '确定退出', back: '取消',
    about: '账目先加密再同步，中转服务器看不到内容。词库里没有的项目名称会发给免费翻译服务 MyMemory 查一次，金额不会发出去。离线词典来自 CC-CEDICT（CC BY-SA 4.0）。',
    hi: '全家一起记账', hiP: '几部手机记在同一本账上，各看各的语言。', start: '新建账本', join: '加入家人的账本', joinP: '输入家人发来的账本代码或链接', joinB: '加入', bad: '代码不对，请再核对一遍', joined: '已加入家人的账本', next: '开始记账', swap: '换成链接里的账本？', swapP: '这部手机现在用的是另一本账。换过去后，原来那本要用下面的代码才能再打开：', swapY: '换过去', search: '找项目、分类或人名', noFind: '没有找到', got: (w, n, x) => `${w}${/[A-Za-z0-9]$/.test(w) ? ' ' : ''}记了 ${n} 笔：${x}`, wx: '微信里用不稳。点右上角“…”，选“在浏览器打开”。', rough: '粗略翻译', prevM: '上个月', nextM: '下个月', del1: '关闭', find: '搜索', total: '合计',
    cats: { food: '食品烟酒', eat: '餐饮', home: '日用家居', bill: '水电房租', go: '交通出行', kid: '孩子', med: '医药', wear: '衣服美容', net: '手机网络', fun: '娱乐', gift: '人情家用', work: '工作', income: '收入', other: '其他' } },
  en: { title: 'Family Ledger', slip: 'Family ledger', list: 'Entries', stat: 'Summary', out: 'Spent', inc: 'Income', bal: 'Balance this month', balM: 'Balance', balS: 'Balance', allBal: 'Balance to date', months: 'Month by month', month: 'Month', outBy: 'Spending by category', inBy: 'Income by source', outWho: 'Spending by person', inWho: 'Income by person', noInc: 'No income recorded', pick: 'Dates', pickT: 'Choose dates', q: { d0: 'Today', d1: 'Yesterday', wk: 'This week', w7: 'Last 7 days', w30: 'Last 30 days', m0: 'This month', m1: 'Last month', yr: 'This year', all: 'Everything' }, from: 'From', to: 'To', see: 'Show', backM: 'This month', balR: 'balance', cnt: n => `${n} ${n === 1 ? 'entry' : 'entries'}`, emptyR: 'Nothing recorded in these dates', more: 'Show earlier', needD: 'Pick both dates', phIn: 'salary 5000, bonus 500', todayOut: 'Spent today', today: 'Today', yest: 'Yesterday', save: 'Add', ph: 'meat 10, beer 12', miss: 'needs an amount', noName: 'needs a name', empty: 'Nothing recorded this month', emptyTip: 'Type “meat 10, beer 12” below and tap Add. Several items at once is fine.', invite: 'Invite another phone',
    ok: 'Synced', busy: 'Syncing', off: 'Offline, saved on this phone', edit: 'Edit entry', item: 'Item', amount: 'Amount', cur: 'Currency', date: 'Date', cat: 'Category', kind: 'Type', trans: 'Shown on Chinese phones as', transTip: 'If the translation is wrong, fix it here. The same item will use your wording from now on.', del: 'Delete', done: 'Save', gone: 'Deleted', undo: 'Undo', noStat: 'No spending recorded', me: 'This phone', other: 'Another phone',
    set: 'Settings', name: 'My name (others see who added what)', nameEg: 'e.g. Mom', lang: 'Language on this phone', defCur: 'Usual currency', inviteTip: 'Have them scan this code with their phone camera, or send the link. They open it, pick a language, and you share one ledger.', share: 'Send link', copy: 'Copy link', copied: 'Link copied', codeLab: 'Ledger code', codeTip: 'Anyone with this code can see and edit the ledger, so send it only to family. Enter it on a new phone to get everything back.',
    inst: 'Put it on your home screen', ios: ['Open this page in Safari', 'Tap the Share button', 'Scroll to “Add to Home Screen” and tap Add'], and: ['Open this page in your browser', 'Tap the browser menu (three dots)', 'Choose “Add to Home screen” or “Install app”'], instBtn: 'Install now', csv: 'Export spreadsheet (opens in Excel)', leave: 'Leave the ledger on this phone', leaveQ: 'This clears the ledger from this phone. Other phones keep theirs. To come back you need the ledger code:', leaveY: 'Leave', back: 'Cancel',
    about: 'Entries are encrypted before syncing, so the relay servers cannot read them. Item names missing from the built-in word list are sent once to MyMemory, a free translation service. Amounts are never sent. Offline dictionary: CC-CEDICT (CC BY-SA 4.0).',
    hi: 'One ledger for the family', hiP: 'Every phone adds to the same ledger and reads it in its own language.', start: 'Start a new ledger', join: 'Join a family ledger', joinP: 'Enter the ledger code or link you were sent', joinB: 'Join', bad: 'That code is not right. Please check it again', joined: 'Joined the family ledger', next: 'Open the ledger', swap: 'Switch to the ledger in this link?', swapP: 'This phone is using a different ledger. To open the current one again later you will need its code:', swapY: 'Switch', search: 'Find an item, category or person', noFind: 'Nothing found', got: (w, n, x) => `${w} added ${n === 1 ? '' : n + ' items: '}${x}`, wx: 'This may not work well inside WeChat. Tap “…” at the top right and open it in your browser.', rough: 'Rough translation', prevM: 'Previous month', nextM: 'Next month', del1: 'Close', find: 'Search', total: 'Total',
    cats: { food: 'Food & drink', eat: 'Eating out', home: 'Household', bill: 'Bills & rent', go: 'Transport', kid: 'Kids', med: 'Health', wear: 'Clothes & beauty', net: 'Phone & internet', fun: 'Fun', gift: 'Gifts & family', work: 'Work', income: 'Income', other: 'Other' } }
};
const ICON = { food: 'M4 10h16l-1.6 9H5.600zM8 10l3-6M16 10l-3-6', eat: 'M3.500 11h17a8.500 8 0 0 1-17 0zM8 20h8M9 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', bill: 'M13 3L5 14h6l-1 7 8-11h-6z', go: 'M5 5h14v12H5zM5 11h14M8 17v3M16 17v3', kid: 'M9 3h6M10 3v3l-2 3v11h8V9l-2-3V3M8 13h4M8 16h4', med: 'M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z', wear: 'M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3c-1 3-7 3-8 0z', net: 'M7 3h10v18H7zM11 18h2', fun: 'M3 8h18v3a2 2 0 0 0 0 4v2H3v-2a2 2 0 0 0 0-4zM14 8v9', gift: 'M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9c-6 0-5-6-2-5 1.500.5 2 3 2 5zm0 0c6 0 5-6 2-5-1.500.5-2 3-2 5z', work: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', income: 'M12 3v12M7 10l5 5 5-5M4 20h16', other: 'M6 12h.01M12 12h.01M18 12h.01' };
const svg = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k] || ICON.other}"/></svg>`;

let store, cfg, led, t, month, tab = 'list', forced = null, query = '', stat = 'busy', statCur = null, range = null, cap = 300, flash = new Set(), installer = null;
const pad = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, today = () => iso(new Date());
const asDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const loc = () => cfg.lang === 'zh' ? 'zh-CN' : 'en-US', fmt = (s, o) => new Intl.DateTimeFormat(loc(), o).format(asDate(s));
const money = (c, cur) => (c < 0 ? '−' : '') + (SYM[cur] || cur + ' ') + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const dayName = s => { const y = new Date(); y.setDate(y.getDate() - 1); return s === today() ? t.today : s === iso(y) ? t.yest : ''; };
const entries = () => [...led.recs.values()].filter(r => r.x != null && !r.del);

// ---------- 翻译 ----------
const queue = new Map(); let busyT = false;
const key = (x, a, b) => `t|${a}|${b}|${x}`;
function show(text, to) {
  const from = langOf(text); if (from === to) return { t: text };
  const tm = led.recs.get(key(text, from, to)); if (tm?.m) return { t: tm.v };
  const l = local(text, from, to); if (l) return { t: l }; if (tm) return { t: tm.v };
  ask(text, from, to); const r = rough(text, from); return r ? { t: r, rough: 1 } : { t: text, rough: 1 };
}
function ask(text, from, to) { const k = key(text, from, to); if (!queue.has(k)) { queue.set(k, { text, from, to, n: 0, at: 0 }); setTimeout(work, 50); roughReady('rough.txt').then(ok => ok && draw()); } }
async function work() {
  if (busyT || !navigator.onLine) return; busyT = true;
  try {
    for (const [k, q] of queue) {
      if (q.done || Date.now() < q.at) continue;
      if (led.recs.has(k)) { q.done = 1; continue; }
      const v = await online(q.text, q.from, q.to);
      if (v) { q.done = 1; await led.put({ i: k, v }); } else q.at = Date.now() + Math.min(36e5, 3e4 * 2 ** q.n++);
    }
  } finally { busyT = false; }
}
const catOf = r => r.k || classify(r.x, r.n) || (() => { const f = langOf(r.x), tm = led.recs.get(key(r.x, f, f === 'zh' ? 'en' : 'zh')); return tm && classify(tm.v); })() || 'other';

// ---------- 画面 ----------
const sums = list => { const o = {}; for (const r of list) o[r.c] = (o[r.c] || 0) + r.a; return o; };
const order = o => Object.keys(o).sort((a, b) => (b === cfg.cur) - (a === cfg.cur) || o[b] - o[a]);
const minus = (a, b) => { const o = { ...a }; for (const k in b) o[k] = (o[k] || 0) - b[k]; return o; };
const all = o => order(o).map(c => money(o[c], c)).join(' + ');
function texts() {
  document.documentElement.lang = cfg.lang === 'zh' ? 'zh-CN' : 'en'; document.title = t.title; $('slip').textContent = t.slip;
  document.querySelectorAll('#lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === cfg.lang));
  $('t0').textContent = t.list; $('t1').textContent = t.stat; $('pkt').textContent = t.pick; $('mxt').textContent = t.backM; $('go').textContent = t.save; $('q').placeholder = t.ph; $('q').setAttribute('aria-label', t.item + ' / ' + t.amount); $('find').placeholder = t.search;
  const [a, b] = $('kind').children; a.textContent = t.out; b.textContent = t.inc;
  for (const [id, s] of [['pm', t.prevM], ['nm', t.nextM], ['cog', t.set], ['mx', t.backM], ['fb', t.find], ['date', t.date], ['cur', t.cur]]) $(id).setAttribute('aria-label', s);
}
function draw() {
  if (!led) return; const now = today(), es = entries(), m = es.filter(r => range ? r.d >= range.a && r.d <= range.b : r.d.startsWith(month)), out = sums(m.filter(r => !r.n)), inc = sums(m.filter(r => r.n));
  $('mt').textContent = range ? '' : fmt(month + '-01', { year: 'numeric', month: cfg.lang === 'zh' ? 'long' : 'short' }); $('pm').hidden = $('nm').hidden = !!range; $('mt').hidden = !!range; $('mx').hidden = !range; $('pk').classList.toggle('on', !!range); $('nm').disabled = month >= now.slice(0, 7);
  const bal = minus(inc, out), bs = order(bal); $('lab').textContent = range ? longR() + ' ' + t.balR : month === now.slice(0, 7) ? t.bal : t.balM; $('big').textContent = money(bal[bs[0]] || 0, bs[0] || cfg.cur); $('also').textContent = bs.slice(1).map(c => money(bal[c], c)).join('  ');
  $('io').innerHTML = `<div><span>${t.inc}</span><b class="num i1">${esc(all(inc) || money(0, cfg.cur))}</b></div><div><span>${t.out}</span><b class="num o1">${esc(all(out) || money(0, cfg.cur))}</b></div>`;
  const td = sums(es.filter(r => r.d === now && !r.n));
  $('facts').innerHTML = (range ? `<span>${t.cnt(m.length)}</span>` : `<span>${t.todayOut} <b class="num">${esc(all(td) || money(0, cfg.cur))}</b></span>`) + `<span class="stat ${stat}">${t[stat]}</span>`;
  $('t0').setAttribute('aria-selected', tab === 'list'); $('t1').setAttribute('aria-selected', tab === 'stat');
  $('view').innerHTML = tab === 'stat' ? drawStat(m, es) : drawList(query && !range ? es : m); drawAdd();
}
function row(r) {
  const s = show(r.x, cfg.lang), k = catOf(r), time = r.d === iso(new Date(r.t)) ? new Date(r.t).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
  return `<button class="row${r.n ? ' inr' : ''}${flash.has(r.i) ? ' new' : ''}" data-id="${esc(r.i)}"><span><i class="cat">${svg(k)}</i></span><span class="ti"><b${s.rough ? ` class="wait" title="${t.rough}"` : ''}>${esc(s.t)}</b><small>${esc([t.cats[k], r.b, time].filter(Boolean).join(' · '))}</small></span><span class="am num${r.n ? ' in' : ''}">${r.n ? '+' : ''}${esc(money(r.a, r.c))}</span></button>`;
}
function drawList(list) {
  if (query) { const q = query.toLowerCase(); list = list.filter(r => [r.x, show(r.x, 'zh').t, show(r.x, 'en').t, r.b, T.zh.cats[catOf(r)], T.en.cats[catOf(r)]].join('\n').toLowerCase().includes(q)).slice(0, 300); }
  if (!list.length) return query ? `<div class="none"><b>${t.noFind}</b></div>` : range ? `<div class="none"><b>${t.emptyR}</b><button class="b" data-do="pick" style="display:inline-flex">${t.pick}</button></div>` : `<div class="none"><b>${t.empty}</b>${t.emptyTip}<br><button class="b" data-do="invite" style="display:inline-flex">${t.invite}</button></div>`;
  list.sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : b.t - a.t || (a.i < b.i ? 1 : -1)); let h = '', d = null;
  const days = new Map(); list.forEach(r => days.has(r.d) ? days.get(r.d).push(r) : days.set(r.d, [r]));
  let shown = 0; for (const [day, rs] of days) {
    if (shown >= cap) { h += `<div class="none" style="padding:20px 0"><button class="b" data-do="more" style="display:inline-flex">${t.more}</button></div>`; break; } shown += rs.length;
    { d = day; const n = dayName(d), f = fmt(d, { ...(d.slice(0, 4) !== today().slice(0, 4) ? { year: 'numeric' } : {}), month: cfg.lang === 'zh' ? 'long' : 'short', day: 'numeric' }), w = fmt(d, { weekday: 'short' }); h += `<div class="day"><span>${n || f}<small>${n ? f + ' ' : ''}${w}</small></span></div>`; }
    for (const k of [1, 0]) { const g = rs.filter(r => (r.n | 0) === k); if (g.length) h += `<div class="part p${k}"><span>${k ? t.inc : t.out}</span><span class="num">${k ? '+' : ''}${esc(all(sums(g)).replace(/ \+ /g, k ? ' +' : ' + '))}</span></div>` + g.map(row).join(''); }
  }
  return h;
}
function drawStat(m, es) {
  const cs = order(sums(es)); if (!cs.length) return `<div class="none"><b>${t.empty}</b>${t.emptyTip}</div>`;
  const here = order(sums(m)); if (!cs.includes(statCur)) statCur = here[0] || cs[0];
  const of = (l, n) => l.filter(r => r.c === statCur && (r.n | 0) === n), sum = l => l.reduce((n, r) => n + r.a, 0), mon = f => money(f, statCur), person = () => '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 20c1-5 15-5 16 0"/></svg>';
  const bars = (l, f, ic, nm, n) => { const o = {}; l.forEach(r => { const k = f(r); o[k] = (o[k] || 0) + r.a; }); const g = Object.entries(o).sort((a, b) => b[1] - a[1]), all = sum(l); return g.map(([k, v]) => `<div class="st s${n}"><span class="cat">${ic(k)}</span><span>${esc(nm(k))}<small>${Math.round(v / all * 100)}%</small></span><span class="num">${esc(mon(v))}</span><i style="width:${(v / g[0][1] * 100).toFixed(1)}%"></i></div>`).join(''); };
  const out = of(m, 0), inc = of(m, 1), who = k => k || t.other, mine = es.filter(r => r.c === statCur), ms = [...new Set([month, ...mine.map(r => r.d.slice(0, 7))])].sort().reverse(), signed = v => `<span class="num ${v < 0 ? 'neg' : 'in'}">${esc(mon(v))}</span>`;
  const line = x => { const l = mine.filter(r => r.d.startsWith(x)), a = sum(of(l, 1)), b = sum(of(l, 0)); return `<tr${!range && x === month ? ' class="on"' : ''}><th>${fmt(x + '-01', { year: '2-digit', month: cfg.lang === 'zh' ? 'numeric' : 'short' })}</th><td class="num">${esc(mon(a))}</td><td class="num">${esc(mon(b))}</td><td>${signed(a - b)}</td></tr>`; };
  const persons = l => new Set(l.map(r => r.b || '')).size > 1;
  return (cs.length > 1 ? `<div class="sw" style="margin-top:6px">${cs.map(c => `<button data-c="${c}" aria-pressed="${c === statCur}">${SYM[c]} ${c}</button>`).join('')}</div>` : '')
    + `<div class="tot"><div><span>${t.inc}</span><b class="num in">${esc(mon(sum(inc)))}</b></div><div><span>${t.out}</span><b class="num neg">${esc(mon(sum(out)))}</b></div><div><span>${t.balS}</span><b class="num">${esc(mon(sum(inc) - sum(out)))}</b></div></div>`
    + `<h2 class="h1">${t.inBy}</h2>${inc.length ? bars(inc, r => show(r.x, cfg.lang).t, () => svg('income'), k => k, 1) : `<p class="hint">${t.noInc}</p>`}${persons(inc) ? `<h2 class="h1">${t.inWho}</h2>` + bars(inc, r => r.b || '', person, who, 1) : ''}`
    + `<h2 class="h0">${t.outBy}</h2>${out.length ? bars(out, catOf, svg, k => t.cats[k], 0) : `<p class="hint">${t.noStat}</p>`}${persons(out) ? `<h2 class="h0">${t.outWho}</h2>` + bars(out, r => r.b || '', person, who, 0) : ''}`
    + `<h2>${t.months}</h2><table><thead><tr><th>${t.month}</th><td>${t.inc}</td><td>${t.out}</td><td>${t.balS}</td></tr></thead><tbody>${ms.slice(0, 12).map(line).join('')}</tbody><tfoot><tr><th colspan="3">${t.allBal}</th><td>${signed(sum(of(mine, 1)) - sum(of(mine, 0)))}</td></tr></tfoot></table>`;
}
function items() { return parse($('q').value, $('cur').value).map(x => ({ ...x, n: forced ?? (isIncome(x.text) ? 1 : 0) })); }
function drawAdd() {
  const d = $('date').value || today(), list = items(), o = cfg.lang === 'zh' ? 'en' : 'zh';
  $('dl').textContent = dayName(d) || fmt(d, { month: cfg.lang === 'zh' ? 'long' : 'short', day: 'numeric' }); $('dc').classList.toggle('on', d !== today()); $('cl').textContent = SYM[$('cur').value];
  const inc = forced ?? (list.length && list.every(x => x.n) ? 1 : 0); [...$('kind').children].forEach((b, i) => b.setAttribute('aria-pressed', i === inc)); $('add').classList.toggle('isin', !!inc); $('q').placeholder = inc ? t.phIn : t.ph;
  $('prev').innerHTML = list.map(x => { const f = langOf(x.text), w = x.text && (led.recs.get(key(x.text, f, f === 'zh' ? 'en' : 'zh'))?.v || local(x.text, f, f === 'zh' ? 'en' : 'zh')); return `<p><span>${esc(x.text) || `<span class="miss">${t.noName}</span>`}${w && w.toLowerCase() !== x.text.toLowerCase() ? `<em>${esc(w)}</em>` : ''}</span>${x.cents == null ? `<span class="miss">${t.miss}</span>` : `<span class="num${x.n ? ' in' : ''}">${x.n ? '+' : ''}${esc(money(x.cents, x.cur))}</span>`}</p>`; }).join('');
  $('go').disabled = !list.length || list.some(x => !x.text || x.cents == null);
}
let tt; function toast(s, act, fn) { const b = $('toast').lastElementChild; $('toast').firstElementChild.textContent = s; b.hidden = !act; b.textContent = act || ''; b.onclick = () => { $('toast').classList.remove('on'); fn(); }; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), act ? 6000 : 3800); }

// ---------- 记账、修改 ----------
$('add').onsubmit = async e => {
  e.preventDefault(); const list = items(); if (!list.length || list.some(x => !x.text || x.cents == null)) return $('q').focus();
  const d = $('date').value || today(), now = Date.now();
  const rs = list.map((x, i) => ({ i: newId(), x: x.text, a: x.cents, c: x.cur, d, t: now - i, b: cfg.name || '', ...(x.n ? { n: 1 } : {}) }));
  $('q').value = ''; forced = null; if (range && (d < range.a || d > range.b)) range = null; month = d.slice(0, 7); tab = 'list'; query = ''; $('find').value = ''; $('find').hidden = true; flash = new Set(rs.map(r => r.i));
  rs.forEach(r => show(r.x, langOf(r.x) === 'zh' ? 'en' : 'zh'));           // 提前翻好，对方打开就是他的语言
  await led.put(...rs); scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => flash.clear(), 2600);
};
$('q').addEventListener('input', () => { if (!$('q').value && forced === 0) forced = null; });
$('q').oninput = $('date').onchange = $('cur').onchange = drawAdd;
$('kind').onclick = e => { const b = e.target.closest('button'); if (!b) return; forced = +b.dataset.k ? 1 : null; if (!+b.dataset.k && items().some(x => x.n)) forced = 0; drawAdd(); };   // 点“支出”只对正在写的这句强制，不影响下一句的自动识别
$('lang').onclick = e => { const b = e.target.closest('button'); if (b) setCfg({ lang: b.dataset.l }); };
$('pm').onclick = () => step(-1); $('nm').onclick = () => step(1);
function step(n) { const d = asDate(month); d.setMonth(d.getMonth() + n); month = iso(d).slice(0, 7); draw(); }
document.querySelector('.tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; draw(); } };
$('fb').onclick = () => { const f = $('find'); f.hidden = !f.hidden; if (f.hidden) { query = f.value = ''; } else { tab = 'list'; f.focus(); } draw(); };
$('find').oninput = () => { query = $('find').value.trim(); draw(); };
$('view').onclick = e => { const r = e.target.closest('[data-id]'), c = e.target.closest('[data-c]'); if (r) return edit(led.recs.get(r.dataset.id)); if (c) { statCur = c.dataset.c; draw(); } const a = e.target.closest('[data-do]')?.dataset.do; if (a === 'invite') settings(); if (a === 'pick') picker(); if (a === 'more') { cap += 300; draw(); } };
$('cog').onclick = () => settings(); $('pk').onclick = $('mt').onclick = () => picker(); $('mx').onclick = () => setRange(null, today().slice(0, 7));

const dlg = $('dlg'); dlg.onclick = e => { if (e.target === dlg || e.target.closest('[data-x]')) dlg.close(); };
const open = (title, html) => { $('dbody').innerHTML = `<div class="dh"><h2>${title}</h2><button class="ic" data-x aria-label="${t.del1}" style="height:44px"><svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${html}`; if (!dlg.open) dlg.showModal(); $('dbody').focus(); dlg.scrollTop = 0; };
const opts = (list, v) => list.map(([k, s]) => `<option value="${k}"${k === v ? ' selected' : ''}>${s}</option>`).join('');
function edit(r) {
  if (!r) return; const mine = show(r.x, cfg.lang).t, o = cfg.lang === 'zh' ? 'en' : 'zh', theirs = show(r.x, o).t;
  open(t.edit, `<form id="ef"><label class="f">${t.item}<input id="e1" value="${esc(mine)}"></label>
    <div class="two"><label class="f">${t.amount}<input id="e2" inputmode="decimal" value="${r.a / 100}"></label><label class="f">${t.cur}<select id="e3">${opts(Object.entries(SYM).map(([k, s]) => [k, s + ' ' + k]), r.c)}</select></label>
    <label class="f">${t.date}<input id="e4" type="date" value="${r.d}"></label><label class="f">${t.kind}<select id="e5">${opts([['0', t.out], ['1', t.inc]], String(r.n | 0))}</select></label></div>
    <label class="f">${t.cat}<select id="e6">${opts(Object.entries(t.cats), catOf(r))}</select></label>
    <label class="f">${t.trans}<input id="e7" value="${esc(theirs)}"></label><p class="hint">${t.transTip}</p><p class="err" id="ee"></p>
    <div class="act"><button type="button" class="b d" id="ed">${t.del}</button><button class="b p">${t.done}</button></div></form>`);
  $('ed').onclick = async () => { dlg.close(); await led.put({ ...r, del: 1 }); toast(t.gone, t.undo, () => { const { del, ...x } = r; led.put(x); }); };
  $('ef').onsubmit = async e => {
    e.preventDefault(); const a = Math.round(parseFloat($('e2').value.replace(/,/g, '')) * 100), x1 = $('e1').value.trim(), x2 = $('e7').value.trim(); if (!x1 || !(a >= 0) || !$('e4').value) { $('ee').textContent = !x1 ? t.noName : t.miss; return; }
    const n = { ...r, a, c: $('e3').value, d: $('e4').value }; if ($('e5').value === '1') n.n = 1; else delete n.n;
    if ($('e6').value !== catOf(r)) n.k = $('e6').value; if (n.n && !r.n) delete n.k; if (!n.n && n.k === 'income') delete n.k;
    const put = [n];
    if (x1 !== mine && langOf(x1) !== langOf(r.x) && langOf(r.x) !== cfg.lang && x2 === r.x) put.push({ i: key(r.x, langOf(r.x), cfg.lang), v: x1, m: 1 });   // 只改了自己这边看到的译文
    else { if (x1 !== mine) n.x = x1; if (x2 && x2 !== theirs) { if (langOf(n.x) === o && x1 === mine) n.x = x2; else put.push({ i: key(n.x, langOf(n.x), o), v: x2, m: 1 }); } }
    dlg.close(); await led.put(...put);
  };
}

// ---------- 选一段日期 ----------
const longR = () => { const { a, b } = range, o = { year: 'numeric', month: cfg.lang === 'zh' ? 'long' : 'short', day: 'numeric' }; return a === b ? fmt(a, o) : fmt(a, o) + (cfg.lang === 'zh' ? ' 至 ' : ' to ') + fmt(b, o); };
function setRange(r, m) { range = r; if (m) month = m; cap = 300; draw(); scrollTo({ top: 0 }); }
function picker() {
  const now = new Date(), day = n => { const d = new Date(now); d.setDate(d.getDate() + n); return iso(d); }, td = today(), ds = entries().map(r => r.d).sort(), last = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const end = new Date(+month.slice(0, 4), +month.slice(5), 0), cur = range || { a: month + '-01', b: iso(end) };
  const Q = { d0: [td, td], d1: [day(-1), day(-1)], wk: [day(-((now.getDay() + 6) % 7)), td], w7: [day(-6), td], w30: [day(-29), td], m0: td.slice(0, 7), m1: iso(last).slice(0, 7), yr: [td.slice(0, 4) + '-01-01', td], all: [ds[0] || td, ds.length && ds[ds.length - 1] > td ? ds[ds.length - 1] : td] };
  open(t.pickT, `<div class="qs">${Object.keys(Q).map(k => `<button class="b" data-q="${k}">${t.q[k]}</button>`).join('')}</div><form id="rf"><div class="two"><label class="f">${t.from}<input id="ra" type="date" value="${cur.a}"></label><label class="f">${t.to}<input id="rb" type="date" value="${cur.b}"></label></div><p class="err" id="re"></p><div class="act" style="margin-top:6px"><button class="b p">${t.see}</button></div></form>`);
  document.querySelector('.qs').onclick = e => { const v = Q[e.target.closest('[data-q]')?.dataset.q]; if (!v) return; dlg.close(); typeof v === 'string' ? setRange(null, v) : setRange({ a: v[0], b: v[1] }); };
  $('rf').onsubmit = e => { e.preventDefault(); let a = $('ra').value, b = $('rb').value; if (!a || !b) return $('re').textContent = t.needD; if (a > b) [a, b] = [b, a]; dlg.close(); setRange({ a, b }); };
}

// ---------- 设置、邀请 ----------
const link = () => `${location.origin}${location.pathname}#j=${cfg.code}`;
const qr = s => { const q = qrcode(0, 'M'); q.addData(s); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); };
function settings() {
  const steps = IOS ? t.ios : t.and;
  open(t.invite, `<p class="hint">${t.inviteTip}</p><div class="qr">${qr(link())}</div><div class="act" style="margin-top:8px">${navigator.share ? `<button class="b p" id="s1">${t.share}</button>` : ''}<button class="b${navigator.share ? '' : ' p'}" id="s2">${t.copy}</button></div>
    <p class="hint" style="margin-top:16px">${t.codeLab}</p><div class="code num">${showCode(cfg.code)}</div><p class="hint">${t.codeTip}</p>
    <div class="sec"><h2>${t.set}</h2><label class="f">${t.name}<input id="s3" maxlength="20" placeholder="${t.nameEg}" value="${esc(cfg.name)}"></label>
    <div class="two"><label class="f">${t.lang}<select id="s4">${opts([['zh', '中文'], ['en', 'English']], cfg.lang)}</select></label><label class="f">${t.defCur}<select id="s5">${opts(Object.entries(SYM).map(([k, s]) => [k, s + ' ' + k]), cfg.cur)}</select></label></div></div>
    ${APP ? '' : `<div class="sec"><h2>${t.inst}</h2>${installer ? `<button class="b p" id="s6" style="width:100%">${t.instBtn}</button>` : `<ol>${steps.map(s => `<li>${s}</li>`).join('')}</ol>`}</div>`}
    <div class="sec"><div class="act"><button class="b" id="s7">${t.csv}</button></div><div class="act" style="margin-top:10px"><button class="b d" id="s8" style="flex:1">${t.leave}</button></div><p class="hint" style="margin-top:16px">${t.about}</p></div>`);
  $('s1')?.addEventListener('click', () => navigator.share({ title: t.title, url: link() }).catch(() => { }));
  $('s2').onclick = async () => { try { await navigator.clipboard.writeText(link()); toast(t.copied); } catch { getSelection().selectAllChildren(document.querySelector('.code')); } };
  $('s3').onchange = e => setCfg({ name: e.target.value.trim() }); $('s4').onchange = e => { setCfg({ lang: e.target.value }); settings(); }; $('s5').onchange = e => { $('cur').value = e.target.value; setCfg({ cur: e.target.value }); };
  $('s6')?.addEventListener('click', async () => { await installer.prompt(); installer = null; dlg.close(); });
  $('s7').onclick = exportCsv;
  $('s8').onclick = () => { open(t.leave, `<p>${t.leaveQ}</p><div class="code num">${showCode(cfg.code)}</div><div class="act"><button class="b" data-x>${t.back}</button><button class="b p" id="ly">${t.leaveY}</button></div>`); $('ly').onclick = async () => { led.stop(); await store.clear(); history.replaceState(null, '', location.pathname); location.reload(); }; };
}
function exportCsv() {
  const q = s => `"${String(s).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`, rows = entries().sort((a, b) => a.d < b.d ? -1 : 1);
  const csv = '\ufeff日期 Date,中文,English,金额 Amount,币种 Currency,类型 Type,分类 Category,谁记的 By\r\n' + rows.map(r => [r.d, q(show(r.x, 'zh').t), q(show(r.x, 'en').t), r.a / 100, r.c, r.n ? '收入 Income' : '支出 Spent', q(T.zh.cats[catOf(r)] + ' ' + T.en.cats[catOf(r)]), q(r.b || '')].join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `ledger-${today()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
}

// ---------- 启动 ----------
async function setCfg(x) { Object.assign(cfg, x); t = T[cfg.lang]; await store.set('cfg', cfg); pin(); texts(); draw(); }
// 苹果的桌面图标有自己单独的存储，所以把账本代码留在网址 # 后面，从桌面打开也认得是哪本账（# 后面的内容不会发给网站）
const pin = () => history.replaceState(null, '', `#j=${cfg.code}&l=${cfg.lang}${cfg.name ? '&n=' + encodeURIComponent(cfg.name) : ''}`);
async function run() {
  t = T[cfg.lang]; month = today().slice(0, 7); $('cur').innerHTML = opts(Object.entries(SYM).map(([k, s]) => [k, s + ' ' + k]), cfg.cur); $('date').value = today(); $('date').max = '2099-12-31';
  await store.set('cfg', cfg); pin(); texts(); $('hello').hidden = true;
  const test = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('relays');
  led = new Ledger({ store, keys: cfg.keys, dev: cfg.dev, relays: test ? test.split(',') : RELAYS,
    onStatus: s => { if (s !== stat) { stat = s; const el = document.querySelector('.stat'); if (el) { el.className = 'stat ' + s; el.textContent = t[s]; } } },
    onChange: (fresh, own) => { const f = fresh.filter(r => r.x != null && !r.del && !own && Date.now() - r.t < 864e5 * 2).sort((a, b) => b.t - a.t); if (f.length && f.length < 30) { f.forEach(r => flash.add(r.i)); setTimeout(() => flash.clear(), 2600); const who = [...new Set(f.map(r => r.b || t.other))].join(cfg.lang === 'zh' ? '、' : ', '); toast(t.got(who, f.length, f.slice(0, 3).map(r => `${show(r.x, cfg.lang).t} ${money(r.a, r.c)}`).join(cfg.lang === 'zh' ? '，' : ', ') + (f.length > 3 ? '…' : ''))); } draw(); } });
  window.__led = test ? led : undefined; await led.load(); draw(); led.start(); navigator.storage?.persist?.().catch(() => { });
  let day = today(); const wake = () => { if (document.hidden) return; if (day !== today()) { if (month === day.slice(0, 7)) month = today().slice(0, 7); day = today(); $('date').value = day; } led.wake(); for (const q of queue.values()) q.at = 0; work(); draw(); };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('offline', () => led.status()); setInterval(() => { work(); if (day !== today()) wake(); }, 30000);
  setTimeout(() => roughReady('rough.txt'), 4000); if (WX) toast(t.wx);
}
async function begin(code, lang, name) { const keys = await keysFrom(code); cfg = { code, lang, name, cur: cfg?.cur || 'CNY', dev: hex(crypto.getRandomValues(new Uint8Array(4))), keys }; await run(); }
function hello(code) {
  const h = $('hello'), b = $('hbody'); h.hidden = false;
  const slip = s => `<div class="slip"><b>${s}</b></div>`;
  b.innerHTML = `${slip('账本')}<h1>选择语言<br>Choose a language</h1><p></p><button class="b p" data-l="zh">中文</button><button class="b p" data-l="en">English</button>`;
  b.onclick = e => { const l = e.target.closest('[data-l]')?.dataset.l; if (l) two(l); };
  const two = l => {
    const s = T[l]; document.documentElement.lang = l === 'zh' ? 'zh-CN' : 'en'; b.onclick = null;
    b.innerHTML = `<h1>${s.hi}</h1><p>${s.hiP}</p><label class="f">${s.name}<input id="hn" maxlength="20" placeholder="${s.nameEg}" autocomplete="off"></label><div style="height:10px"></div>` + (code ? `<button class="b p" id="h1">${s.next}</button>` : `<button class="b p" id="h1">${s.start}</button><button class="b" id="h2">${s.join}</button>`);
    const name = () => $('hn').value.trim(), once = (el, f) => el.onclick = async () => { el.disabled = true; await f(); };
    once($('h1'), () => begin(code || newCode(), l, name()).then(() => code ? toast(s.joined) : 0));
    if (!code) $('h2').onclick = () => { const n = name(); b.innerHTML = `<h1>${s.join}</h1><form id="hf"><label class="f">${s.joinP}<input id="hc" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX"></label><p class="err" id="he"></p><button class="b p">${s.joinB}</button><button type="button" class="b" id="hb">${s.back}</button></form>`; $('hc').focus(); $('hb').onclick = () => two(l);
      $('hf').onsubmit = async e => { e.preventDefault(); const c = readCode($('hc').value); if (!c) return $('he').textContent = s.bad; await begin(c, l, n); toast(s.joined); }; };
  };
}
async function boot() {
  store = await Store.open(); cfg = await store.get('cfg').catch(() => null);
  const h = new URLSearchParams(location.hash.slice(1)), code = h.get('j') && readCode(h.get('j')), l = T[h.get('l')] ? h.get('l') : null;
  if (cfg?.code) {
    await run();
    if (code && code !== cfg.code) { open(t.swap, `<p>${t.swapP}</p><div class="code num">${showCode(cfg.code)}</div><div class="act"><button class="b" data-x>${t.back}</button><button class="b p" id="sy">${t.swapY}</button></div>`); $('sy').onclick = async () => { const { lang, name, cur } = cfg; led.stop(); await store.clear(); await store.set('cfg', { code, lang, name, cur, dev: hex(crypto.getRandomValues(new Uint8Array(4))), keys: await keysFrom(code) }); location.reload(); }; }
  } else if (code && l && APP) await begin(code, l, h.get('n') || ''); else hello(code);
}
// 苹果手机弹出键盘时，把“记一笔”顶到键盘上面
const vv = window.visualViewport; if (vv) vv.onresize = vv.onscroll = () => { const k = innerHeight - vv.height - vv.offsetTop; $('add').style.transform = vv.scale < 1.05 && k > 80 ? `translateY(${-k}px)` : ''; };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; });
if (!IOS) { const m = document.createElement('link'); m.rel = 'manifest'; m.href = 'manifest.webmanifest'; document.head.append(m); }
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
boot();
