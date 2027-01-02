// 同步层：每部手机都存一份完整的账，互相之间通过公共中转服务器交换“加密后的账本包”。
// 中转服务器只看得到乱码；账本代码就是钥匙，只在家人手机里。
import { schnorr } from './vendor/secp256k1.js';

export const RELAYS = ['wss://nos.lol', 'wss://relay.primal.net', 'wss://offchain.pub', 'wss://nostr.mom',
  'wss://purplerelay.com', 'wss://relay.snort.social', 'wss://relay.nostr.net', 'wss://nostr.bitcoiner.social', 'wss://yabu.me'];
const KIND = 30078, PART = 120, enc = new TextEncoder(), dec = new TextDecoder();

// ---------- 小工具 ----------
export const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = s => Uint8Array.from(s.match(/../g), x => parseInt(x, 16));
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', typeof s === 'string' ? enc.encode(s) : s));
const pipe = async (bytes, t) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(t)).arrayBuffer());

// ---------- 账本代码：15 位随机 + 1 位校验，输错一位马上能发现 ----------
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const check = s => ABC[[...s].reduce((n, c, i) => n + ABC.indexOf(c) * (2 * i + 1), 7) % 32];
export function newCode() {
  const s = [...crypto.getRandomValues(new Uint8Array(15))].map(x => ABC[x & 31]).join('');
  return s + check(s);
}
export const showCode = c => c.match(/.{4}/g).join('-');
export function readCode(input) {
  const m = /[#&?]j=([^&\s]+)/.exec(input);
  const s = (m ? m[1] : input).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
  return s.length === 16 && check(s.slice(0, 15)) === s[15] ? s : null;
}
export async function keysFrom(code) {
  const k = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('jiating-zhangben-v1'), iterations: 250000 }, k, 512));
  const sk = b.slice(0, 32); sk[0] &= 0x7f; sk[31] |= 1;           // 保证是合法私钥
  return { sk: hex(sk), aes: hex(b.slice(32)), pk: hex(schnorr.getPublicKey(sk)) };
}

// ---------- 手机里的存储 ----------
export class Store {
  static async open(name = 'jizhang') {
    const s = new Store();
    try {
      s.db = await new Promise((ok, no) => {
        const r = indexedDB.open(name, 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
      });
    } catch { s.db = null; }
    return s;
  }
  tx(mode, f) {
    if (!this.db) return Promise.resolve();
    return new Promise((ok, no) => { const t = this.db.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); });
  }
  get(k) { return this.tx('readonly', o => o.get(k)); }
  set(k, v) { return this.tx('readwrite', o => o.put(v, k)); }
  clear() { return this.tx('readwrite', o => o.clear()); }
  async prefix(p) {
    if (!this.db) return [];
    const range = IDBKeyRange.bound(p, p + '\uffff');
    return (await this.tx('readonly', o => o.getAll(range))) || [];
  }
}

// ---------- 账本 ----------
// 记录 r：{i:编号, u:修改时间, ...}。同一编号以最后修改的为准；手动改过的翻译优先于自动翻译。
const newer = (a, b) => !b || (a.m | 0) > (b.m | 0) || ((a.m | 0) === (b.m | 0) && (a.u > b.u || (a.u === b.u && JSON.stringify(a) > JSON.stringify(b))));
export const newId = () => Date.now().toString(36).padStart(9, '0') + hex(crypto.getRandomValues(new Uint8Array(4)));
const groupOf = id => id.startsWith('t|') ? 'tm' : new Date(parseInt(id.slice(0, 9), 36)).toISOString().slice(0, 7);

export class Ledger {
  constructor({ store, keys, dev, relays = RELAYS, onChange, onStatus }) {
    Object.assign(this, { store, keys, dev, urls: relays, onChange, onStatus });
    this.recs = new Map(); this.mine = new Map(); this.evs = new Map(); this.sent = new Map();
    this.relays = []; this.dirty = new Set(); this.safe = new Map(); this.full = {}; this.timer = 0;
  }
  async load() {
    this.key = await crypto.subtle.importKey('raw', unhex(this.keys.aes), 'AES-GCM', false, ['encrypt', 'decrypt']);
    this.safe = new Map((await this.store.get('safe')) || []); this.full = (await this.store.get('full')) || {};
    for (const ev of await this.store.prefix('e:')) await this.take(ev, null, true);
    for (const r of (await this.store.get('mine')) || []) { this.mine.set(r.i, r); if (newer(r, this.recs.get(r.i))) this.recs.set(r.i, r); this.dirty.add(groupOf(r.i)); }
  }
  start() {
    this.relays = this.urls.map(u => new Relay(u, this)); this.relays.forEach(r => r.open());
    this.beat = setInterval(() => { this.relays.forEach(r => { if (r.live && Date.now() - r.seen > 45000) r.probe(); r.heal(); }); this.status(); }, 15000);
    this.flushSoon();
  }
  stop() { clearInterval(this.beat); this.relays.forEach(r => r.close()); this.relays = []; }
  wake() { this.relays.forEach(r => r.wake()); this.status(); }

  // 某个账本包已经确认存到了至少一台中转服务器
  confirm(d, at) { if ((this.safe.get(d) | 0) >= at) return; this.safe.set(d, at); clearTimeout(this.st); this.st = setTimeout(() => this.store.set('safe', [...this.safe]), 400); }
  // 写入一条（新增、修改、删除都走这里）
  async put(...list) {
    for (const r of list) {
      const old = this.recs.get(r.i); r.u = Math.max(Date.now(), old ? old.u + 1 : 0);
      if (!newer(r, old)) continue;
      this.recs.set(r.i, r); this.mine.set(r.i, r); this.dirty.add(groupOf(r.i));
    }
    await this.store.set('mine', [...this.mine.values()]);
    this.onChange([], true); this.status(); this.flushSoon();
  }
  flushSoon(ms = 250) { clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), ms); }
  async flush() {
    if (this.flushing) { this.again = true; return; }
    this.flushing = true;
    try {
      const groups = [...this.dirty]; this.dirty.clear();
      for (const g of groups) {
        const list = [...this.mine.values()].filter(r => groupOf(r.i) === g).sort((a, b) => a.i < b.i ? -1 : 1);
        for (let p = 0; p * PART < list.length; p++) await this.pack(`${this.dev}|${g}|${p}`, list.slice(p * PART, (p + 1) * PART));
      }
    } finally { this.flushing = false; }
    if (this.again) { this.again = false; return this.flush(); }
    this.status();
  }
  async pack(name, list) {
    const body = JSON.stringify({ n: name, r: list }), d = hex((await sha(this.keys.aes + name)).slice(0, 12)), old = this.evs.get(d);
    if (old && this.sent.get(d) === body) return;
    const at = Math.max(Math.floor(Date.now() / 1000), old ? old.created_at + 1 : 0);
    let raw = enc.encode(body), z = 0;
    if (self.CompressionStream) { raw = await pipe(raw, new CompressionStream('gzip')); z = 1; }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(d + at) }, this.key, raw));
    const all = new Uint8Array(13 + ct.length); all[0] = z; all.set(iv, 1); all.set(ct, 13);
    const ev = { pubkey: this.keys.pk, created_at: at, kind: KIND, tags: [['d', d]], content: b64(all) };
    const id = await sha(JSON.stringify([0, ev.pubkey, at, KIND, ev.tags, ev.content]));
    ev.id = hex(id); ev.sig = hex(await schnorr.signAsync(id, unhex(this.keys.sk)));
    this.sent.set(d, body); this.evs.set(d, ev); await this.store.set('e:' + d, ev);
    this.relays.forEach(r => r.heal());
  }
  async unpack(ev) {
    const d = ev.tags.find(t => t[0] === 'd')[1], all = unb64(ev.content);
    let raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(1, 13), additionalData: enc.encode(d + ev.created_at) }, this.key, all.subarray(13)));
    if (all[0]) raw = await pipe(raw, new DecompressionStream('gzip'));
    return dec.decode(raw);
  }
  // 收到一个账本包（来自别的手机，或本机存的）
  async take(ev, relay, quiet) {
    const d = ev?.tags?.find(t => t[0] === 'd')?.[1]; if (!d || ev.pubkey !== this.keys.pk || ev.kind !== KIND) return;
    const old = this.evs.get(d);
    if (relay && (relay.has.get(d) | 0) < ev.created_at) { relay.has.set(d, ev.created_at); this.confirm(d, ev.created_at); }
    if (old && (old.created_at > ev.created_at || (old.created_at === ev.created_at && old.id <= ev.id))) return;
    let body, text; try { text = await this.unpack(ev); body = JSON.parse(text); } catch { return; }   // 不是用这把钥匙加密的，忽略
    const cur = this.evs.get(d); if (cur && cur !== old && cur.created_at >= ev.created_at) return;
    this.evs.set(d, ev); this.sent.set(d, text); if (!quiet) this.store.set('e:' + d, ev);
    const fresh = [], [dev, g] = body.n.split('|');
    for (const r of body.r) {
      const o = this.recs.get(r.i); if (newer(r, o)) { this.recs.set(r.i, r); if (!quiet && !o) fresh.push(r); }
      if (dev === this.dev && newer(r, this.mine.get(r.i))) this.mine.set(r.i, r);
    }
    if (dev === this.dev && !quiet) { this.dirty.add(g); this.flushSoon(); }         // 同一部手机开了两个窗口时，把各自的合到一起
    if (!quiet) { clearTimeout(this.ct); this.fresh = [...(this.fresh || []), ...fresh]; this.ct = setTimeout(() => { const f = this.fresh; this.fresh = []; this.onChange(f, false); }, 60); }
  }
  status() {
    const open = this.relays.filter(r => r.live), need = [...this.evs].some(([d, e]) => (this.safe.get(d) | 0) < e.created_at);
    const s = !open.length ? 'off' : (need || this.dirty.size || this.flushing) ? 'busy' : open.some(r => r.caught) ? 'ok' : 'busy';
    this.onStatus(s, open.length);
  }
}

// ---------- 一个中转服务器的连接 ----------
class Relay {
  constructor(url, led) { Object.assign(this, { url, led, has: new Map(), wait: new Map(), tries: 0, live: false, caught: false, mute: 0 }); }
  open() {
    if (this.dead || this.ws) return; clearTimeout(this.t);
    let ws; try { ws = this.ws = new WebSocket(this.url); } catch { return this.retry(); }
    const late = setTimeout(() => { if (ws.readyState === 0) ws.close(); }, 12000);
    ws.onopen = () => { clearTimeout(late); this.live = true; this.tries = 0; this.caught = false; this.seen = Date.now(); this.ask(); this.led.status(); };
    ws.onmessage = m => this.msg(m.data);
    ws.onclose = () => { clearTimeout(late); if (this.ws === ws) { this.ws = null; this.live = false; this.wait.clear(); this.led.status(); this.retry(); } };
    ws.onerror = () => { };
  }
  // 每天第一次打开把整本账对一遍，当天再打开只看最近一周有变化的，省流量
  ask() {
    const today = new Date().toDateString(), all = this.led.full[this.url] !== today;
    this.since = all ? 0 : Math.floor(Date.now() / 1000) - 7 * 86400; this.has.clear();
    this.ws.send(JSON.stringify(['REQ', 'jz', { kinds: [KIND], authors: [this.led.keys.pk], ...(all ? {} : { since: this.since }) }]));
  }
  // 手机锁屏再打开，连接常常是“假活着”，问一声，6 秒没回就重连
  probe() {
    const t = Date.now(), ws = this.ws;
    try { ws.send(JSON.stringify(['REQ', 'ping', { ids: ['0'.repeat(64)], limit: 1 }])); } catch { }
    setTimeout(() => { if (this.ws === ws && this.seen < t) { const f = ws.onclose; ws.onclose = null; try { ws.close(); } catch { } this.tries = 0; f(); } }, 6000);
  }
  retry() { if (this.dead) return; clearTimeout(this.t); this.t = setTimeout(() => this.open(), Math.min(60000, 1500 * 2 ** this.tries++)); }
  wake() {
    if (this.dead) return;
    if (!this.ws) { this.tries = 0; return this.open(); }
    if (this.live) { this.probe(); this.heal(); }
  }
  close() { this.dead = true; clearTimeout(this.t); try { this.ws?.close(); } catch { } this.ws = null; this.live = false; }
  async msg(data) {
    let m; try { m = JSON.parse(data); } catch { return; } this.seen = Date.now();
    if (m[1] === 'ping') { if (m[0] === 'EOSE') this.ws?.send('["CLOSE","ping"]'); return; }
    if (m[0] === 'EVENT') { this.q = (this.q || Promise.resolve()).then(() => this.led.take(m[2], this)).catch(() => { }); }
    else if (m[0] === 'EOSE') { await this.q; this.caught = true; if (!this.since) { this.led.full[this.url] = new Date().toDateString(); this.led.store.set('full', this.led.full); } this.heal(); this.led.status(); }
    else if (m[0] === 'OK') {
      const w = this.wait.get(m[1]); this.wait.delete(m[1]); if (!w) return; const why = m[3] || '';
      if (m[2] || /^duplicate|newer|replaced/i.test(why)) { this.has.set(w.d, Math.max(this.has.get(w.d) | 0, w.at)); this.led.confirm(w.d, w.at); }
      else this.mute = Date.now() + (/^rate/i.test(why) ? 20000 : 6e5);                // 这台不收，就靠其他几台
      this.led.status(); this.heal();
    }
  }
  // 对账：这台中转服务器缺哪包、旧哪包，就补给它（哪怕是别的手机记的）
  heal() {
    if (!this.live || !this.caught || Date.now() < this.mute) return;
    for (const [id, w] of this.wait) if (Date.now() - w.t > 15000) this.wait.delete(id);
    for (const [d, ev] of this.led.evs) {
      if (this.wait.size >= 3) break;
      if (ev.created_at < this.since || (this.has.get(d) | 0) >= ev.created_at || this.wait.has(ev.id)) continue;
      this.wait.set(ev.id, { d, at: ev.created_at, t: Date.now() });
      try { this.ws.send(JSON.stringify(['EVENT', ev])); } catch { }
    }
  }
}
