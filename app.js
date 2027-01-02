// 出片相机：界面、自动拍摄流程、相册
import { lang, setLang, T, selfie } from './lang.js';
import { loadAI, rescue } from './ai.js';
import { Lab, clone, faceGoal } from './photo.js';
import { PLACES, HOME, CAM, FRAME, LIGHT, ghost, sample, setup, thumb, lightNow } from './plan.js';
import { critique, clutter, focal } from './critic.js';
import { compose, mood, Tracker } from './scene.js';
import { findSpot } from './spot.js';
import { Preview } from './live.js';
import { stage, paintLook, rankLooks, LOOKS, FAV, CATS } from './looks.js';
import { cfg, saveCfg, RATIO, sheet, tilt, startTilt, Clip, turned, cropper, maker } from './tools.js';
import { eraser, rate, picker, cards } from './extra.js';
import { ios, screen, open as openIOS, photo as shotIOS, play, save as saveIOS, setLive, focus, buzz, expose } from './ios.js';
import { readBody, pickShot, judge, relax, cutSide, styleOf, settle, join, together, STYLE, CELL, SHOTS } from './coach.js';
import { grouping, groupBody, groupAspect, arrange, ARR } from './crew.js';
import { choose, spotName, blend, MOVE, level, move, grp } from './director.js';
import { readLight, readPose, tip as advise, mood as feeling, SAY } from './eye.js';
const ADVICE = { fwd: '往前走两步，让她在画面里更大', back: '往后退两步，别切到头、手和脚', left: '镜头往左一点，把她放进来', right: '镜头往右一点，把她放进来', up: '镜头抬高一点，头顶多留些空', down: '镜头压低一点，把脚拍全', low: '手机放低到她胸口，再退后一点，腿会更长', dark: '她脸有点暗，让她转向亮的一边', bright: '光太硬，换到阴凉的地方' };

const $ = id => document.getElementById(id), sleep = ms => new Promise(r => setTimeout(r, ms));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('cp_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('cp_' + k, JSON.stringify(v)); } catch { } } };
const TEXT = {
  none: '让她走进画面', fwd: '往前走两步', back: '往后退两步', left: '镜头往左移', right: '镜头往右移', up: '镜头往上抬', down: '镜头往下压',
  low: '手机放低到她胸口，再退后一点', dark: '脸太暗，让她转向亮处', bright: '光太硬，换到阴凉处',
  messy: '背景太乱，你往旁边挪两步', line: '手机举高一点，别让横线穿过她的头', turn: '让她身体侧过去一点', top: '光从头顶来，带她到树荫或屋檐下', split: '脸一半太黑，往亮的那边转一点', arm: '让她的手离开身体一点，显瘦', leg: '让她重心放后腿，前脚往前点', goL: '让她往左走', goR: '让她往右走', spotok: '站这里正好', bg: '先看背景，选最出片的位置', ...ARR
};
// “我也要进来”和合照要说的话
const MOVEG = { g_dn_knee: '蹲到最低，手机放到膝盖的高度', g_dn_waist: '蹲低，手机放到腰的高度', g_dn_chest: '手机放低到胸口的高度', g_dn_eye: '手机放低到眼睛的高度', g_up_waist: '手机抬高到腰的高度', g_up_chest: '手机抬高到胸口的高度', g_up_eye: '手机抬高到眼睛的高度' };
const JOIN = { g321: '看镜头，三，二，一', g321b: '准备，三，二，一', gset: '把手机立稳，别再碰它', ggo: '好了，走过去站好，我等你', gmore: '再来一张，换个动作', gdone: '拍好了，过来看看吧', gmiss: '还没看到你，再站近一点', gnone: '没等到你，再点一次试试' };
// move:true = 动起来抓拍
const POSES = {
  full: [['f1', '身体侧过去一点，脸转回来看镜头'], ['f2', '重心放在后面那条腿，前腿往前伸'], ['f3', '慢慢往前走，不用看镜头', 1], ['f4', '转过身去，再回头笑一下', 1], ['f5', '原地转个圈，让裙子飘起来', 1], ['f6', '靠着墙，一条腿弯起来']],
  half: [['h1', '一只手轻轻撩一下头发'], ['h2', '双手插兜，肩膀放松'], ['h3', '看向远处，想一件开心的事'], ['h4', '低头整理一下袖子'], ['h5', '身体往前倾一点点，笑一笑']],
  close: [['c1', '下巴微微收一点，看着镜头'], ['c4', '看着镜头，慢慢笑出来'], ['c3', '一只手轻轻托着脸'], ['c2', '先闭上眼睛，再慢慢睁开', 1]]
};
// 推荐滤镜：先看喜欢的风格，再看场景
const rankOf = p => { const who = cfg.who === 'land' && !p.body && !p.f ? ['slide', 'pro', 'airy'] : [], r = [...FAV[cfg.fav]?.[1] || [], ...who, ...rankLooks(p)]; return r.filter((k, i) => r.indexOf(k) === i).slice(0, 3); };
const DEF = { look: 'auto', beauty: .45, white: 0, slim: .3, eye: .25, nose: 0, chin: 0, shine: .12, bag: .25, lip: 0, legs: .4, blur: .5, amt: .8, face: .5 };
const TABS = [['pro', '一键精修'], ['cut', '构图'], ['look', '滤镜'], ['beauty', '美颜'], ['tool', '工具']];
const FACE = [['face', '人脸亮度'], ['beauty', '磨皮'], ['white', '美白'], ['slim', '瘦脸'], ['eye', '大眼'], ['nose', '瘦鼻'], ['chin', '下巴'], ['shine', '亮眼'], ['bag', '黑眼圈'], ['lip', '唇色'], ['legs', '长腿'], ['blur', '背景虚化']], GEO = ['slim', 'eye', 'nose', 'chin', 'legs'];
// 画面比例：手机横过来拿，比例也跟着横过来
const AR = () => { const a = RATIO[cfg.ratio] || 3 / 4, b = vid.videoWidth > vid.videoHeight ? 1 / a : a; return S?.gar && S.body?.crew && cfg.ratio === '3:4' ? S.gar : b; }, baseAR = () => vid.videoWidth > vid.videoHeight ? 4 / 3 : 3 / 4;

// 同一份程序跑在三个地方：Claude 网页、自己的网址（可加到主屏幕）、安卓 App（window.Android 由安装包提供）
const native = window.Android || null, inClaude = !native && !!window.claude?.use, iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const LONG = () => ios ? cur?.saved ? '已经在手机相册里了' : '点“保存照片”，存到手机相册' : native ? '保存后在手机相册的“出片相机”里' : '也可以长按照片，存到手机相册';

/* ---------- AI 载入 ---------- */
let lab, ai, aiErr, see = null, where = null;
// Claude 网页里直接开摄像头要登录，用系统相机不用。所以在手机上打开时，系统相机当主按钮
const easy = inClaude && navigator.maxTouchPoints > 0, LIVE = '打开相机 · AI 构图';
let live = !!ios || (!easy || store.get('live', false)) && !!navigator.mediaDevices?.getUserMedia; // 能直接开摄像头：自己的网址、安卓 App
$('once').hidden = !easy || live;
let goT = ''; const label = t => { goT = t === '打开相机' ? LIVE : t; $('go').querySelector('span').textContent = goT; };
const bar = p => { $('go').querySelector('i').style.width = p * 100 + '%'; };
const ready = loadAI(p => { bar(p); if (running) return; if (goT !== LIVE && !/正在打开/.test(goT)) label('打开相机'); }, f => { see = f; })
  .then(a => { ai = a; a.matteReady.then(v => { a.hq = v; }); a.whereReady.then(w => { where = w; }); lab = new Lab(a); bar(0); label(sessionOK() ? '点这里开始拍' : '打开相机'); })
  .catch(e => { aiErr = e; console.error(e); label('重新载入'); warn(native ? 'AI 没有启动成功，可能是系统组件太旧。到应用商店更新 Chrome 和“Android System WebView”，再打开试试。' : 'AI 没有载入成功，可能是网络断了或浏览器太旧。点“重新载入”再试一次。'); });
function sessionOK() { if (!inClaude) return false; try { const t = +sessionStorage.getItem('cp_ask'); return t && Date.now() - t < 6e4; } catch { return false; } }
function warn(t) { $('warn').textContent = t; $('warn').hidden = !t; }
const show = v => { for (const s of ['home', 'plan', 'cam', 'view']) $(s).hidden = s !== v; };

/* ---------- 语音 ---------- */
const au = new Audio(); au.preload = 'auto'; let sound = store.get('sound', true), saying = 0;
const clips = {}; const clip = async id => clips[id] ||= fetch(new URL(`voice/${lang === 'en' && id !== 'click' ? 'en/' : ''}${id}.mp3`, import.meta.url)).then(r => r.blob()).then(b => URL.createObjectURL(b));
['click', 'aim', 'locked', 'hold', 'ok1', 'ok2', 'ok3', ...PLACES.any.shots.map((q, i) => 'any' + i), ...Object.keys(TEXT), ...Object.keys(SAY), ...Object.keys(MOVE), ...Object.keys(JOIN), ...Object.keys(MOVEG), 'start2', ...Object.keys(SHOTS), ...Object.values(POSES).flat().map(p => p[0])].filter((x, i, a) => a.indexOf(x) === i).forEach(id => clip(id).catch(() => { }));
async function say(...ids) { // 一次只说一件事，新的会打断旧的
  const me = ++saying; if (!sound) return;
  for (const id of ids) {
    try { const u = await clip(id); if (me !== saying) return; au.src = u; await au.play(); await new Promise(r => { au.onended = au.onerror = r; setTimeout(r, 9000); }); } catch { return; }
    if (me !== saying) return;
  }
}
const talking = () => !au.paused && !au.ended;
const sndUI = () => { $('snd').setAttribute('aria-pressed', sound); $('snd').querySelector('.on').style.display = sound ? '' : 'none'; $('snd').querySelector('.off').style.display = sound ? 'none' : ''; }; sndUI();
$('snd').onclick = () => { sound = !sound; store.set('sound', sound); if (!sound) { saying++; au.pause(); } sndUI(); };

/* ---------- 相机 ---------- */
const vid = ios ? screen($('vid')) : $('vid'), ov = $('ov'), cx = ov.getContext('2d'), small = document.createElement('canvas');
let stream, facing = 'environment', mirror = false, auto = true, running = false, S;
const newSession = () => ({ phase: 'look', kind: null, calm: 0, shot: null, style: 'auto', free: null, n: 0, pose: null, since: 0, still: 0, prev: null, cue: '', cueAt: 0, said: '', saidAt: 0, soft: {}, frame: null, hold: 0, wait: performance.now() + 1200, busy: false, poseN: {}, told: {} });

const MOVES = ['walk', 'twirl', 'backlook', 'hand', 'stretch', 'toss', 'pull', 'cart', 'wave', 'lift'], SEAT = ['sit', 'sitside', 'cup', 'chin', 'chop', 'plate', 'squat'];
const placeOf = (st, q) => STYLE[st === 'table' && q && q.d.prop !== 'tray' ? 'tableT' : st]; // 桌上没菜的，就只说人放哪
const vidOf = (k, i) => PLACES[k].shots[i].id, LENS = q => parseFloat(q.lens) || 1, swapLR = s => mirror ? s.replace(/[LR]$/, c => c === 'L' ? 'R' : 'L') : s;
const KEEPS = () => ios || (hdOK && 'ImageCapture' in window) ? .6 : .74; // 有真正的大照片，就可以多裁一点，按格子裁到位
const FILM = { flower: 'bloomy', sight: 'castle', rail: 'river', sea: 'clear', park: 'clear', cafe: 'bistro', duo: 'clear', town: 'castle', rain: 'river', trip: 'clear', crowd: 'clear' }; // 每种地点配好的色调
async function openCam(shotPlan) {
  if (aiErr) return location.reload(); const spec = shotPlan?.spec || null, btn = spec ? (live ? $('shotB') : $('liveB')).querySelector('span') : null; if (btn) { btn.textContent = '正在打开相机…'; try { sessionStorage.setItem('cp_plan', JSON.stringify([Date.now(), plan.k, plan.i])); } catch { } }
  warn(''); au.src = await clip(spec ? spec.id : 'aim').catch(() => ''); au.play().catch(() => { });
  label('正在打开相机…');
  try { sessionStorage.setItem('cp_ask', Date.now()); } catch { }
  try { await startStream(); } catch (e) {
    if (e.name === 'NotFoundError') try { sessionStorage.removeItem('cp_ask'); } catch { }
    label('打开相机'); au.pause(); console.warn(e.name, e.message); if (easy) { live = false; store.set('live', false); $('once').hidden = false; planUI(); }
    warn(e.name === 'NotFoundError' ? '没有找到摄像头。可以点下面选照片，一样能自动修成大片。' : ios ? '相机没有打开。到 iPhone 的 设置 → 出片相机，把“相机”打开，再回来点一次。' : native ? '没有相机权限。到手机的 设置 → 应用 → 出片相机 → 权限，把相机打开，再回来点一次。' : !inClaude ? (iOS && standalone ? '相机没有打开。请点允许后再试；如果还是不行，用 Safari 打开同一个网址。也可以点下面用手机自带相机拍。' : '相机没有打开。请在弹出的提示里点允许，再试一次；也可以点下面用手机自带相机拍，再交给它修。') : '相机没有打开。请用手机浏览器（iPhone 用 Safari，安卓用 Chrome）打开这个页面，并允许使用相机；在 Claude App 里面打开时，相机用不了。也可以先用手机自带相机拍，再交给它修。');
    if (spec) { live = false; store.set('live', false); planUI(); $('sunT').hidden = false; $('sunT').textContent = easy ? '相机没有打开。请用 Safari 打开这个网址，登录 Claude，再在弹出的提示里点“允许”。也可以点“不登录，直接拍”。' : '相机没有打开。在弹出的提示里点“允许”，或者先用手机自带相机拍。'; $('plan').scrollTop = 1e5; }
    return;
  }
  if (easy) { live = true; store.set('live', true); $('once').hidden = true; } try { sessionStorage.removeItem('cp_plan'); } catch { } planUI(); label('打开相机'); begin(spec); loop();
  native?.keepOn(true); try { S.lock = await navigator.wakeLock?.request('screen'); } catch { }
}
function begin(spec) { // 开始一轮取景；带着镜头单时，景别、姿势、倍数都按它来
  $('meB').hidden = cfg.who === 'land'; $('meB').classList.remove('on'); $('meB').querySelector('span').textContent = '我也要进来';
  show('cam'); S = newSession(); S.spec = spec; running = true; hidePose(); $('pop').hidden = $('far').hidden = $('cd').hidden = $('sheet').hidden = true; $('films').hidden = !cfg.strip; startTilt(false); zoomUI(); filmUI();
  if (spec) { S.kind = 'person'; S.shot = spec.shot; S.seat = SEAT.includes(spec.pose); S.pose = { id: spec.id, text: spec.her, move: MOVES.includes(spec.pose) }; showPose(plan.k, plan.i, spec.her, 5500); zoomTo(LENS(spec)); say(spec.id); }
  else if (cfg.who === 'land') { zoomTo(1); S.wait = performance.now() + 1600; say('aim'); }
  else { zoomTo(1); S.first = true; S.t0 = performance.now(); S.wait = S.t0 + 900; say('start2'); }
  layout(); phase('look');
}
async function startStream() {
  stopStream(); if (ios) { stream = await openIOS(facing === 'user', cfg.clip); mirror = stream.getVideoTracks()[0].getSettings().facingMode === 'user'; $('stage').classList.toggle('mir', mirror); return; }
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera');
  const still = 'ImageCapture' in window, size = iOS && still ? { width: { ideal: 1920 }, height: { ideal: 1440 }, frameRate: { ideal: 30 } } : { width: { ideal: 2560 }, height: { ideal: 1920 }, frameRate: { ideal: 30 } };
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, ...size } }); }
  catch (e) { if (e.name !== 'OverconstrainedError') throw e; stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true }); }
  vid.srcObject = stream; await vid.play(); { let m; try { m = stream.getVideoTracks()[0].getSettings().facingMode; } catch { } mirror = m ? m === 'user' : facing === 'user'; } $('stage').classList.toggle('mir', mirror); // 前置像照镜子，拍出来也照镜子的样子存
  for (let i = 0; i < 40 && !vid.videoWidth; i++) await sleep(50);
  if (iOS && !still && Math.max(vid.videoWidth, vid.videoHeight) < 2200) try { await stream.getVideoTracks()[0].applyConstraints({ width: { ideal: 4032 }, height: { ideal: 3024 }, frameRate: { ideal: 30 } }); await sleep(250); } catch (e) { console.warn('size', e.message); }
}
function stopStream() { stream?.getTracks().forEach(t => t.stop()); stream = null; vid.srcObject = null; }
function closeCam() { running = false; where?.pause(); counting = 0; cfg.torch = false; saying++; au.pause(); stopStream(); S?.lock?.release?.(); native?.keepOn(false); }

let box = { w: 1, h: 1 }, pv = null;
function layout() { // 画面完整显示，不裁掉边缘
  const st = $('stage'), W = st.clientWidth, H = st.clientHeight, vw = vid.videoWidth || 3, vh = vid.videoHeight || 4, k = Math.min(W / vw, H / vh);
  box = { w: vw * k, h: vh * k, l: (W - vw * k) / 2, t: (H - vh * k) / 2 }; const dpr = Math.min(2, devicePixelRatio || 1);
  for (const e of [vid, ov, $('pre')]) Object.assign(e.style, { width: box.w + 'px', height: box.h + 'px', left: box.l + 'px', top: box.t + 'px' });
  for (const e of [ov, $('pre')]) { const w = Math.round(box.w * dpr), h = Math.round(box.h * dpr); if (e.width !== w || e.height !== h) { e.width = w; e.height = h; } }
  if (pv == null) { try { pv = new Preview($('pre')); } catch (e) { console.warn('preview', e.message); pv = false; } $('pre').hidden = !pv; }
}
new ResizeObserver(() => running && layout()).observe($('stage')); vid.onresize = () => running && layout();

function lightAt(c, b, W) { // 脸有多亮、全场有多亮
  const x = c.getContext('2d', { willReadFrequently: true }), d = x.getImageData(0, 0, c.width, c.height).data, k = c.width / W; let a = 0, n = 0; const F = [];
  for (let i = 0; i < d.length; i += 28) { a += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; n++; }
  const X = b.eye.x * k, Y = (b.eye.y + b.d * .5) * k, R = Math.max(2, b.d * .8 * k);
  for (let y = Math.max(0, Y - R | 0); y < Math.min(c.height, Y + R); y++) for (let q = Math.max(0, X - R | 0); q < Math.min(c.width, X + R); q++) { const i = (y * c.width + q) * 4; F.push(d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11); } F.sort((p, q) => p - q); // 取偏亮的那部分，口罩、刘海、墨镜不算
  return { scene: a / n / 255, face: F.length ? F[F.length * .7 | 0] / 255 : null };
}

const ORDER = ['full', 'half', 'close'];
function nextPose() {
  const L = POSES[S.shot], k = S.poseN[S.shot] = (S.poseN[S.shot] ?? -1) + 1, p = L[k % L.length];
  S.pose = { id: p[0], text: p[1], move: !!p[2] }; $('say').innerHTML = '<b>让她：</b>'; $('say').append(p[1]); $('say').hidden = false; return p[0];
}
const DIR = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }, ease = t => t * t * (3 - 2 * t);
let cueT = ''; const setCue = (t, ok) => { const e = $('cue'); if (cueT !== t) { cueT = t; e.textContent = t; } e.classList.toggle('ok', !!ok); };
const aiLabel = () => { $('aiB').querySelector('span').textContent = S?.phase === 'guide' || S?.phase === 'lock' ? '换一种' : 'AI 构图'; };
function phase(p) { S.phase = p; if (p === 'look' || p === 'scan') { S.rs = S.gt = 0; S.exp = null; } S.at = performance.now(); aiLabel(); if (p === 'look') { S.spot = null; S.looked = 0; S.subj = false; S.cands = null; S.T = null; S.view = null; S.calm = 0; } }

/* 看一眼画面：认出是人还是景，算出取景框，挑好色调 */
function scan(tap) {
  if (!S || S.busy || S.phase === 'shot') return; const W = vid.videoWidth, H = vid.videoHeight; if (!W) return;
  if (cfg.who === 'man' && !S.spec && !S.subj && !tap && !S.body) return setCue(mirror ? '把脸放进画面' : '让她走进画面');
  grabSmall(); if (tap) S.subj = true; S.kind = S.spec ? 'person' : S.subj || cfg.who === 'land' ? 'scene' : S.body || cfg.who === 'man' ? 'person' : 'scene'; S.rank = rankOf({ st: mood(small), body: S.kind === 'person' }); { const f = spec1()?.d?.sil ? 'shade' : FILM[S.spec ? plan?.k : cfg.fav === 'auto' && S.kind === 'person' ? spotName(S.scene) : '']; if (f) S.rank = [f, ...S.rank.filter(k => k !== f)].slice(0, 3); } S.auto = S.rank[0]; filmUI(); S.T = null; S.cue = ''; S.hold = 0; S.soft = {};
  if (S.kind === 'scene' && S.az) { S.az = false; zoomTo(1); S.kind = null; return phase('look'); }
  if (S.kind === 'scene') { S.first = false; hidePose(); S.cands = compose(small, W, H, { tap, aspect: cfg.ratio === '3:4' && W < H ? null : AR() }).list; S.ci = 0; S.track = new Tracker(W, H); S.track.reset(vid); S.pos = { x: 0, y: 0 }; }
  else if (S.spec) { S.why = ''; }
  else { const b = S.body, first = S.first; S.first = false; S.opts = ORDER.filter(s => s === 'full' ? b.hasFeet : s === 'half' ? b.hasHips : true); if (S.shot && !S.opts.includes(S.shot)) S.shot = null; S.shot ||= pickShot(b); const go = pickSpot(!S.n || S.n % 3 === 0); if (go) { S.free = null; S.intro = 0; for (const k of ['guide', 'say', 'poseT', 'poseB']) $(k).hidden = true; if (!first) say('bg'); } else pose1(); }
  const rs = S.rs; phase('scan'); if (S.kind === 'person') S.rs = S.spec ? swapLR(S.spec.st) : styleFor(S.free, rs);
}
// AI 选站位：看完背景，定她站哪里、取景怎么摆。全身会请她走过去；半身只选取景
function pickSpot(move) {
  const b = S.body, W = vid.videoWidth, H = vid.videoHeight; S.spot = null; S.why = ''; if (!b || S.style !== 'auto' || S.shot === 'close' || mirror || b.tbl || b.two) return false;
  let r = null; try { r = findSpot(small, b, S.shot, W, H, { aspect: AR(), move: move && S.shot === 'full' && b.hasFeet && !b.seated, used: S.used ||= {} }); } catch (e) { console.warn('spot', e); } if (!r) return false; S.rs = r.style; S.why = r.why; S.best = r;
  if (r.dx) { S.spot = { x: b.cx / W + r.dx, y: b.footY / H, steps: r.steps, t: 0 }; S.track = new Tracker(W, H); S.track.reset(vid); } return !!r.dx;
}
function toSpot(b, W, H, now) { // 圈贴在地上，不跟着手机跑；她走进圈里才往下进行
  const q = S.spot, r = S.track.step(vid); q.t ||= now; q.px = q.x + r.x; q.py = q.y + r.y; S.T = null; S.hold = 0; const d = b ? q.px - b.cx / W : null;
  if (r.lost || now - q.t > 11000) { S.spot = null; grabSmall(); if (b) pickSpot(false); S.gt = 0; arrive(false); return; } // 走不过去就算了，按现在的位置取景
  if (d == null) { S.cue = ''; return setCue('让她走到圈里'); }
  q.ok = Math.abs(d) < Math.max(.045, b.d * .9 / W) ? (q.ok || 0) + 1 : 0; if (q.ok > 2) { S.spot = null; S.gt = 0; navigator.vibrate?.(25); arrive(true); return; }
  const real = 1.6 / Math.max(1, b.footY - b.headTop) * W, n = Math.max(1, Math.round(Math.abs(d) * real / .6)); S.cue = d > 0 ? 'goR' : 'goL'; setCue(`让她往${d > 0 ? '右' : '左'}走 ${n} 步`); const e = $('far'), t = `<b>AI 选站位</b>\n${S.why}`; if (e.raw !== t) e.innerHTML = e.raw = t; e.hidden = false;
}
function arrive(ok) { S.cue = ''; S.said = ''; if (S.spec) return; if (S.free) usePose(S.free); else pose1(); saying++; say(...(ok ? ['spotok'] : []), ...(S.free ? [pid(S.free)] : [])); }
// 随手拍也教姿势：新姿势先放大示范并念出来，几秒后缩到左上角；那句话一直留在最上面
function showPose(place, i, text, hold = 4200) {
  const who = place === 'group' ? mirror ? '你们：' : '让大家：' : mirror ? '你来：' : place === 'duo' ? '让她们：' : '让她：', g = $('guide'); g.innerHTML = sample(place, i); g.hidden = false; g.classList.remove('big'); g.classList.add('intro');
  for (const k of ['say', 'poseT']) { $(k).innerHTML = `<b>${who}</b>`; $(k).append(text); } $('poseT').hidden = false; $('say').hidden = !S.spec; $('poseB').hidden = true;
  S.wait = performance.now() + hold; S.intro = performance.now() + 3400; S.hold = 0;
}
function hidePose() { S.free = S.pose = null; for (const k of ['guide', 'say', 'poseT', 'poseB']) $(k).hidden = true; }
// 她现在坐着、蹲着、还是坐在桌边：教的姿势要对得上
const seatOf = b => !b ? 0 : b.tbl ? 3 : b.squat ? 2 : b.seated ? 1 : 0;
const spec1 = () => S.spec || S.free, known = q => q && (S.spec || q.k !== 'any'); // 拍法库里的正式拍法，才照它的机位来
// 取景放哪几格：宽景、桌边、两个人听拍法的；别的先看背景，背景没主意再听拍法的
const styleFor = (q, rs) => S.body?.crew ? 'group' : !q || S.style !== 'auto' ? 0 : q.k === 'cafe' && /^table/.test(q.st) ? swapLR(q.st) : S.body?.tbl ? q.st?.startsWith('table') ? q.st : 'table' : /^(wide|both)/.test(q.st || '') ? swapLR(q.st) : S.why && rs ? rs : q.k !== 'any' && q.shot !== 'close' && !/^table/.test(q.st) ? swapLR(q.st) : 0;
function pose1(next) { // 自己挑拍法：看这是哪里、光从哪来、她站着还是坐着、刚才拍过什么
  const u = S.usedQ ||= {}, L = S.light || {}, h = new Date().getHours(), sc = S.scene, eat = sc && (sc.place.cafe || 0) > .5 && (sc.tags.food || 0) > .3 && !S.body?.hasFeet, seat0 = eat ? 3 : seatOf(S.body), c = { ...(sc || {}), seat: S.shot === 'close' && seat0 !== 3 ? 0 : seat0, two: S.two, crew: S.crew || (S.two ? 2 : 0), kid: kidIn(), mirror, used: u, back: (L.scene || 0) > .3 && L.face != null && L.scene - L.face > .07, night: (L.scene ?? .5) < .17 || ((h >= 19 || h < 5) && (L.scene ?? .5) < .3) };
  const o = S.opts?.length ? S.opts : [S.shot || 'half'], q = [S.shot || 'half', ...o].map(shot => choose({ ...c, shot })).find(Boolean) || choose(c); if (!q) return;
  u[q.id] = (u[q.id] || 0) + 1; S.shot = q.shot; S.planAt = performance.now(); usePose(q); S.bigOK = false; S.skip = {}; S.bigT = {}; if (S.phase === 'guide' || S.phase === 'lock') { S.rs = styleFor(q, S.rs); S.gt = 0; }
  const k = S.crew > 2 ? 'group' : S.two ? 'duo' : spotName(S.scene), hi = k && S.toldAt !== k; if (hi) S.toldAt = k; say(...(hi ? ['w_' + k] : []), pid(q));
}
// 两个人里有没有小孩：脸小很多，或者矮很多
const kidIn = () => { const G = S.G; if (G?.length === 2) { const [a, b] = G[0].d > G[1].d ? G : [G[1], G[0]]; return b.d < a.d * .84 || (S.body?.hasFeet && b.Y - a.Y > a.d * 5); } const o = S.mate, b = S.body; return !!(o && b && o.footY - o.headTop < (b.footY - b.headTop) * .78); };
/* 数人头：连着几次看到一样多才算，免得有人转个头就变来变去 */
function crewSeen(r, W, H, ref) {
  const G = grouping(r, W, H, ref), n = G.length, first = !S.headAt; S.headAt = performance.now(); S.cn = n === S.cl ? S.cn + 1 : 0; S.cl = n; const was = S.crew || 0, mode = k => k > 2 ? 3 : k;
  if (n >= was || S.cn > 2) { S.G = G; S.gRef = ref; } // 少一个人先不急，可能只是转了头
  if (n === was || (S.cn < (n > was ? 1 : 3) && !first)) return; S.crew = n; if (mode(n) === mode(was)) return; const two = S.two; S.two = n > 1; if (n < 2) S.mate = null; if (n === 2 && two && S.mate) return;
  S.gar = 0; S.rs = S.gt = 0; S.bigOK = false; S.T = null; S.exp = null; if (!S.spec && !S.me) { S.why = ''; S.spot = null; if (S.phase === 'guide' || S.phase === 'lock') { S.opts = null; pose1(); } }
}
/** 一群人（或者挨得很近、只认出一个身体的两个人）当成一个整体；人在动，就跟着主要那个人一起挪 */
function crewBody(b, W, H) {
  const G = S.G; if (!(G?.length > 1) || performance.now() - S.headAt > 4000) return null; if (G.length === 2 && S.mate) return null;
  let dx = 0, dy = 0; if (b && S.gRef) { dx = b.eye.x - S.gRef.x; dy = b.eye.y - S.gRef.y; if (Math.hypot(dx, dy) > b.d * 5) dx = dy = 0; } const g = groupBody(G.map(h => ({ ...h, e: [h.e[0] + dx / W, h.e[1] + dy / H], m: [h.m[0] + dx / W, h.m[1] + dy / H], X: h.X + dx, Y: h.Y + dy })), W, H, b); g.torso = S.gTor = S.gTor && Math.abs(S.gTor / g.torso - 1) < .9 ? S.gTor + (g.torso - S.gTor) * .12 : g.torso;
  const shot = mirror && S.shot === 'full' ? 'half' : S.shot || 'half', a = groupAspect(g, shot, baseAR()); if (!S.gar) S.gar = a; else if (a !== S.gar) { if (++S.garN > 14) { S.gar = a; S.garN = 0; } } else S.garN = 0; return g;
}
const pid = q => q.k && q.k !== 'any' ? q.id : 'any' + q.i; // 这个姿势的语音
function usePose(q) { S.free = q; S.pose = { id: pid(q), text: q.her, move: q.k === 'group' ? ['ngroup2', 'ngroup8'].includes(q.id) : MOVES.includes(q.pose) }; showPose(q.k || 'any', q.i, q.her); if (S.phase === 'lock') phase('guide'); }
function another() { // 换一种构图
  if (S.kind === 'scene') { S.ci = (S.ci + 1) % S.cands.length; } else if (S.spec) return scan(); else { S.why = ''; S.spot = null; S.style = 'auto'; S.rs = 0; S.exp = null; const o = S.opts?.length ? S.opts : ORDER; S.shot = o[(o.indexOf(S.shot) + 1) % o.length]; phase('guide'); return pose1(true); } // 整套换一种：景别、姿势、格子一起换
  S.T = null; S.hold = 0; phase('guide');
}
function grabSmall() { const W = vid.videoWidth, H = vid.videoHeight, k = 448 / Math.max(W, H); small.width = Math.round(W * k); small.height = Math.round(H * k); small.getContext('2d', { willReadFrequently: true }).drawImage(vid, 0, 0, small.width, small.height); }

// 远处的路人不算主角，要占到画面三成以上
const isMain = (b, H, W) => ((b.hasFeet ? b.footY : b.hasHips ? b.hipY + b.torso * .8 : b.shoulderY + b.d * 4) - b.headTop) / H > (Math.abs(b.cx / W - .5) < .28 ? .2 : .3);
let loopId = 0;
// 人在画面里很小时，整张图认不出来：放大她那一块再认
const pic = document.createElement('canvas');
function find(W, H, tick) {
  const mid = m => [(m[11].x + m[12].x + m[23].x + m[24].x) / 4, (m[11].y + m[12].y + m[23].y + m[24].y) / 4], sub = ([cx, cy]) => {
    const q = .6, x = Math.max(0, Math.min(1 - q, cx - q / 2)), y = Math.max(0, Math.min(1 - q, cy - q * .46)), k = 448 / (q * Math.max(W, H)); pic.width = Math.round(W * q * k); pic.height = Math.round(H * q * k); pic.getContext('2d', { willReadFrequently: true }).drawImage(vid, x * W, y * H, q * W, q * H, 0, 0, pic.width, pic.height);
    const r = see(pic); return r ? r.map(p => ({ x: x + p.x * q, y: y + p.y * q, z: p.z, visibility: p.visibility })) : null; };
  if (S.nr && tick % 30) { const r = sub(S.nr); if (r) { const t = Math.max(r[27].y, r[28].y) - r[0].y; S.nr = t > .54 ? null : mid(r); return r; } S.nr = null; }
  const r = see(small); if (r) { S.miss = 0; return r; }
  if (cfg.who === 'land' || S.subj || (S.miss = (S.miss || 0) + 1) < 2 || S.miss % 2) return null; const r2 = sub(S.body ? [S.body.cx / W, S.body.hipY / H] : [.5, S.miss % 4 ? .56 : .44]); if (r2) S.nr = mid(r2); return r2;
}
// 两个人（带孩子、情侣）：一起取景，谁都不切。每帧只跟一个人（省电、不卡），隔一会儿再看一眼旁边那个在哪
const XS = ['minX', 'maxX', 'coreL', 'coreR', 'legL', 'legR', 'cx'], YS = ['headTop', 'top', 'footY', 'shoulderY', 'hipY', 'kneeY', 'chinY', 'ankleY'];
const shift = (q, dx, dy) => { const o = { ...q, eye: { x: q.eye.x + dx, y: q.eye.y + dy }, upBox: q.upBox && { l: q.upBox.l + dx, r: q.upBox.r + dx, t: q.upBox.t + dy } }; for (const k of XS) o[k] += dx; for (const k of YS) o[k] += dy; return o; };
function pair(b, W, H, tick) {
  if (!ai || S.subj || (S.spec && !S.spec.d.two && !S.spec.d.crew)) return b; if (S.crew > 2 || (S.crew === 2 && (!S.mate || mirror))) { S.mate = null; const g = crewBody(b, W, H); if (g) return g; }
  if (tick % (S.two ? 14 : 24) === 7 && S.phase !== 'lock') {
    const L = ai.pose(small).map(l => readBody(l, W, H)), near = (a, q) => Math.hypot(a.eye.x - q.eye.x, a.eye.y - q.eye.y), me = L.sort((p, q) => near(p, b) - near(q, b))[0], o = me && near(me, b) < b.d * 2 ? L.slice(1).filter(q => together(me, q)).sort((p, q) => q.d - p.d)[0] : null;
    if (o) { S.mate = o; S.mref = me.eye; S.alone = 0; if (!S.two) { S.two = true; S.gt = 0; if (!S.spec) { S.rs = 0; S.why = ''; S.spot = null; if (S.phase === 'guide') pose1(); } } } else if (S.two && !(S.crew > 1) && (S.alone = (S.alone || 0) + 1) > 2) { S.two = false; S.mate = null; S.gt = 0; if (!S.spec) { S.rs = 0; if (S.phase === 'guide') pose1(); } }
  }
  return S.two && S.mate ? join(b, shift(S.mate, b.eye.x - S.mref.x, b.eye.y - S.mref.y)) : b;
}
async function loop() {
  const me = ++loopId; let tick = 0, light = {}; draw(me);
  while (running && me === loopId) {
    const t0 = performance.now(), W = vid.videoWidth, H = vid.videoHeight; if (!W || S.busy || document.hidden) { await sleep(80); continue; }
    tick++; let lm = null, b = null, pose = cfg.who === 'land' && !S.spec ? false : S.subj ? false : S.kind !== 'scene' || S.phase === 'look' || S.phase === 'lock' || S.seen ? true : tick % 4 === 0;
    if (pose && see) { grabSmall(); try { lm = find(W, H, tick); S.err = 0; } catch (e) { if (!(S.err = (S.err || 0) + 1) || S.err === 6) console.error(e); rescue(e); } b = lm ? readBody(lm, W, H) : null; S.lm = lm; if (b && S.seat && S.shot === 'full') b.hasFeet = b.feetIn; if (b || S.crew > 1) { S.main = b?.eye || null; b = b ? pair(b, W, H, tick) : crewBody(null, W, H); } if (b && !S.spec && !b.crew && !isMain(b, H, W)) b = lm = null; S.looked = (S.looked || 0) + 1; S.seen = b ? Math.min(6, (S.seen || 0) + 1) : Math.max(0, (S.seen || 0) - 1); if (b) S.body = b; else if (!S.seen) S.body = null; if (b && tick % 6 === 0) light = lightAt(small, b, W); }
    const now = performance.now(), dt = Math.min(360, now - (S.t || now)); S.t = now;
    if (where && !where.busy && !S.busy && !S.subj && cfg.who !== 'land' && pose && now - (S.headT || 0) > (where.slow ? 4000 : S.crew > 1 || S.me ? 600 : 1000)) { const me = S, ref = S.main; S.headT = now; where.heads(vid, W, H).then(r => { if (r && S === me && !S.busy) crewSeen(r, W, H, ref); }); } // 数一数有几张脸
    if (where && !where.busy && !S.busy && S.phase !== 'lock' && !S.spec && cfg.who !== 'land' && ((S.zoom || 1) < 1.6 || !S.looks) && now - (S.lookT || -1e5) > (where.slow ? (S.looks || 0) > 1 ? 15000 : 900 : (S.looks || 0) > 3 ? 5000 : 400)) { const me = S, wipe = b && (S.looks || 0) % 2 === 0; S.lookT = now; where.look(vid, W, H, wipe ? b : null).then(r => { if (!r || S !== me) return; me.scene = blend(me.scene, r, me.looks ? .48 : 1); me.looks = (me.looks || 0) + 1; me.lookT = performance.now(); if (me.looks > 1 && me.phase === 'guide' && me.kind === 'person' && me.free?.k === 'any' && !me.redo && !me.exp && !me.two && me.hold < .1 && spotName(me.scene)) { me.redo = true; pose1(); } }); } // 认出这是哪里，就换成这里最合适的拍法
    S.light = light;
    if (S.intro && now > S.intro && !talking()) { S.intro = 0; $('guide').classList.remove('intro'); $('say').hidden = true; } if (!S.intro && b?.crew && !$('guide').hidden) $('guide').hidden = true;
    if (ios && tick % 6 === 0 && S.phase !== 'lock') expose(spec1()?.d?.sil ? null : b && S.kind !== 'scene' ? light.face ?? .5 : S.seen ? .5 : null); // 脸黑就先让相机多进光
    S.ev = light.face && S.kind !== 'scene' && !spec1()?.d?.sil ? Math.max(.6, Math.min(1, Math.log(faceGoal(light.face)) / Math.log(Math.max(.08, Math.min(.9, light.face))))) : 1; // 取景里也把脸提亮，看到的就是拍到的
    if (tick % 6 === 0) { if (S.spot || S.me) ; else if (S.kind === 'person' && b && S.phase !== 'rest') coach(b, W, H, S.T?._h); else if (S.kind !== 'person') $('far').hidden = true; }
    if (b && !lm) S.still = .1;
    // 稳不稳
    if (lm && S.prev) { let mv = 0; for (const i of [0, 11, 12, 15, 16, 23, 24]) mv += Math.hypot(lm[i].x - S.prev[i].x, lm[i].y - S.prev[i].y); S.still = S.still * .6 + mv / (7 * Math.max(.04, b.d / H * 3)) * .4; } if (pose) S.prev = lm;
    if (S.me) { joinIn(b, W, H, now, dt); await sleep(Math.max(12, 85 - (performance.now() - t0))); continue; }
    if (S.phase === 'look' || S.phase === 'rest') {
      S.eye ||= new Tracker(W, H); const r = S.eye.step(vid), d = Math.hypot(r.x - (S.ex || 0), r.y - (S.ey || 0)); S.ex = r.x; S.ey = r.y; S.calm = d < .012 && !r.lost ? S.calm + dt : 0; if (r.lost) { S.eye.reset(vid); S.ex = S.ey = 0; S.gone = true; }
      if (S.phase === 'rest') { const far = Math.hypot(r.x, r.y) > .14 || S.gone; if (now > S.wait && (S.kind === 'person' || far)) { S.gone = false; phase('look'); } else setCue(S.kind === 'person' ? '拍好了，继续' : '拍好了。换个地方，再对准'); }
      else { setCue(!see && cfg.who !== 'land' ? 'AI 正在准备，马上好' : (S.spec || cfg.who === 'man') && !S.seen ? mirror ? '把脸放进画面' : '让她走进画面' : S.calm > 120 ? '拿稳，AI 正在看' : '对准想拍的画面'); if (S.spec || (cfg.who === 'man' && see) ? S.seen > 2 : S.seen ? S.seen > 2 && S.calm > 200 && (!S.t0 || ((S.looks || 0) > 1 && (S.headAt || !where)) || now - S.t0 > (where ? 4500 : 3000)) : S.calm > 650 && now > S.wait - 1200 && (cfg.who === 'land' || S.subj || (see ? S.looked > 5 : now - S.at > 20000))) scan(); }
    } else if (S.phase === 'scan') { if (now - S.at > 750) { phase('guide'); } setCue('AI 正在找最好看的角度'); }
    else if (S.phase === 'guide' || S.phase === 'lock') guide(b, light, W, H, now, dt);
    if (S.cue && S.phase === 'guide' && !talking() && (S.said !== S.cue || now - S.saidAt > 4200)) { S.said = S.cue; S.saidAt = now; say(b?.crew && /^(dn|up)_(?!high)/.test(S.cue) ? 'g_' + S.cue : S.cue); }
    $('ring').style.strokeDashoffset = 232.5 * (1 - S.hold); await sleep(Math.max(12, (S.kind === 'scene' ? 55 : 85) - (performance.now() - t0)));
  }
}
// 摄影师会一直报的四件事：放哪几格、离多远、手机多高、用几倍
const HIGH = { knee: '膝盖', waist: '腰', chest: '胸口', eye: '眼睛', high: '头顶' };
const focalPx = (W, H) => Math.max(W, H) * (mirror ? .72 : .75) * (zoomCap() ? S.zoom || 1 : 1), far1 = (b, W, H) => focalPx(W, H) * (b.hasFeet && b.standing ? 1.55 / (b.footY - b.headTop) : b.hasHips ? .5 / Math.max(1, b.torso) : .068 / Math.max(1, b.d)); // 身高、躯干、两眼距离各有一个大概数
const LOWOK = ['nflower1', 'nsight3', 'ncrowd0', 'ntown7']; // 只有这几种要蹲很低；普通全身放胸口高，太低脸会变形
const camOf = b => known(spec1()) ? !S.spec && S.shot === 'full' && !b.seated && !b.squat && ['knee', 'waist'].includes(S.free.cam) && !LOWOK.includes(S.free.id) ? 'chest' : spec1().cam : b.tbl || b.seated || S.shot === 'close' ? 'eye' : 'chest';
function coach(b, W, H, fh) {
  const e = $('far'); if (!b || S.kind !== 'person' || S.busy) { e.hidden = true; return; } const cap = zoomCap(), z = cap ? S.zoom || 1 : 1, F = focalPx(W, H);
  const d = far1(b, W, H), lens = S.spec ? LENS(S.spec) : 1; let want = fh ? d * fh / H : d; const n = v => v < 1 ? Math.max(.3, Math.round(v * 10) / 10) : Math.round(v * 2) / 2, nm = !S.spec && known(S.free) ? `${PLACES[S.free.k].name} · ${S.free.title}` : '', sh = `${SHOTS[S.shot] || ''}${S.rs && S.shot !== 'close' ? ' · ' + placeOf(S.rs, spec1()) : ''}`, L = [nm ? `<b>${nm}</b>\n${sh}` : `<b>${sh}</b>${S.why ? '\n' + S.why : ''}`]; if (b.crew > 2) L[0] += `\n${b.crew} 个人`;
  const close = !mirror && cap && !S.spec && !b.tbl && S.shot !== 'full' && d < (S.shot === 'half' ? 1.5 : 1.05); if (close) want = S.shot === 'half' ? 2 : 1.5; // 离太近脸会变形：退远一点，软件自动放大
  const who = b.crew ? '大家' : '她', near = Math.abs(want / d - 1) < .16 && !['back', 'fwd'].includes(S.cue), done = []; if (near) done.push(`离${who}约 ${n(d)} 米 ✓`); else if (close) L.push(`离${who} ${n(d)} 米 → 退到 ${n(want)} 米，脸不变形`); else if (n(d) !== n(want) && !(S.cue === 'back' && want < d) && !(S.cue === 'fwd' && want > d)) L.push(`离${who} ${n(d)} 米 → 走到 ${n(want)} 米`);
  if (!mirror) { const t = HIGH[camOf(b)], ok = camOf(b) === 'high' ? ['头顶'] : t === '眼睛' ? ['眼睛', '胸口'] : t === '腰' ? ['腰', '膝盖'] : t === '胸口' && S.shot === 'full' ? ['胸口', '腰'] : [t]; if (tilt.on && W < H) { const q = ['膝盖', '腰', '胸口', '眼睛', '头顶'][level(b, H, F, tilt.up)]; if (ok.includes(q)) done.push(`手机高度 ✓`); else L.push(`手机现在${q}高，放到${t}高`); } else L.push(t === '头顶' ? '手机举过头，往下拍' : `手机放到${b.crew ? '' : '她'}${t}的高度`); }
  if (S.spec?.d.land && W < H) L.push('把手机横过来拿'); else if (cap && lens > 1 && !S.az && Math.abs(z - lens) > .35 && z < lens) L.push(`放大到 ${lens} 倍`); else if (cap && Math.abs(z - 1) > .05) done.push(`${+z.toFixed(1)} 倍 ✓`);
  if (done.length) L.push(`<i>${done.join(' · ')}</i>`);
  const h = L.join('\n'); if (e.raw !== h) e.innerHTML = e.raw = h; e.hidden = !!S.intro || (mirror && !!b.crew);
  { const st = $('stage'), k = st.clientHeight / H, y0 = b.headTop * k, y1 = (b.chinLow || b.chinY) * k, r = b.crew ? st.clientWidth : (b.chinY - b.headTop) * .42 * st.clientWidth / W, cx = (mirror ? W - b.eye.x : b.eye.x) * st.clientWidth / W, m = e.classList.contains('low') ? 26 : 0, hit = y1 > 64 - m && y0 < 64 + e.offsetHeight + m && cx + r > st.clientWidth * .44 - m; e.classList.toggle('low', hit); } // 说明框不挡她的脸：会挡就挪到下面
}
function guide(b, light, W, H, now, dt) {
  if (S.spot && S.kind === 'person') return toSpot(b, W, H, now);
  let t, cue = null, soft = null, steady = true, tol, ok = true;
  if (S.kind === 'scene') {
    const r = S.track.step(vid), f = S.cands[S.ci], d = Math.hypot(r.x - S.pos.x, r.y - S.pos.y); steady = d < .012; S.pos = r; if (r.lost || Math.hypot(r.x, r.y) > .9) { S.cue = ''; return phase('look'); } if (S.seen > 1 && !S.subj && cfg.who !== 'land') return scan(); // 画面里有人：马上改成拍人，教姿势
    t = { x: f.x + r.x, y: f.y + r.y, w: f.w, h: f.h, name: f.name }; tol = .035;
  } else {
    if (!b) { S.cue = 'none'; S.T = null; setCue(TEXT.none); S.hold = Math.max(0, S.hold - dt / 400); if (!S.seen && !S.spec && now - S.at > 2500) { if (S.az) { S.az = false; zoomTo(1); } phase('look'); } return; }
    if (!S.spec && !S.free && S.phase === 'guide') pose1();
    if (!mirror && cfg.coach && S.phase === 'guide' && !S.bigOK && spec1()) { // 先让拍的人走到位、蹲到位，再对格子
      const far = far1(b, W, H), k = move({ b, q: spec1(), now: tilt.on && W < H && !spec1().d?.land ? level(b, H, focalPx(W, H), tilt.up) : null, want: camOf(b), far, least: !S.spec && zoomCap() && !b.tbl && !b.two && S.shot !== 'full' ? S.shot === 'half' ? 1.5 : 1.05 : 0, skip: S.skip ||= {} });
      if (k) { const g = grp(k), T = S.bigT ||= {}; T[g] ||= now; S.bigN = 0; if (now - T[g] > 7500) S.skip[g] = 1; S.hold = 0; S.T = null; S.cue = k; return setCue(b.crew && MOVEG['g_' + k] || MOVE[k]); }
      if ((S.bigN = (S.bigN || 0) + 1) > 2) { S.bigOK = true; S.gt = 0; S.planAt = now; if (Object.keys(S.bigT || {}).length) navigator.vibrate?.(20); } S.cue = ''; }
    if (!S.spec && !S.exp && S.phase === 'guide' && S.cue && now - (S.planAt || now) > 16000) { // 这种一直对不上，就别为难人，自动换一种
      if (S.shot === 'full' && b.hasHips) { S.opts = ['half', 'close']; S.shot = 'half'; } S.style = 'auto'; S.why = ''; S.T = null; pose1(); return; }
    const j = judge(b, S.shot || 'half', AR(), W, H, light, S.rs ||= settle(b, S.shot || 'half', S.style)), f = j.ideal; ok = j.ok; t = { x: f.x / W, y: f.y / H, w: f.w / W, h: f.h / H, _h: b.crew ? Math.max(f.h, f.w / W * H) : f.h, name: SHOTS[S.shot] + (S.shot === 'close' ? '' : ' · ' + placeOf(S.rs, S.spec)) }; soft = spec1()?.d?.sil && ['dark', 'bright'].includes(j.soft) ? null : j.soft; if (soft === 'low' && (tilt.on || (known(spec1()) && ['knee', 'waist', 'high'].includes(spec1().cam)))) soft = null; if (spec1()?.d?.swap || spec1()?.d?.prop === 'petals') S.soft.messyOff = true;
    if (cfg.coach && !mirror && !b.two && S.lm && S.phase === 'guide' && (S.tt = (S.tt || 0) + 1) % 5 === 2) { let k = null; try { const pose = (S.spec || S.free)?.pose; k = advise({ L: readLight(vid, b, S.lm, W, H), P: readPose(b, S.lm, W, H), b, light, shot: S.shot || 'half', pose, spec: S.spec }); } catch (e) { console.warn('eye', e.message); } S.tipN = k && k === S.tipK ? S.tipN + 1 : 0; S.tipK = k; } // 连着看到三次才说
    const tp = S.tipK && S.tipN >= 2 && !(S.told[S.tipK] < S.n && S.n - S.told[S.tipK] < 4) ? S.tipK : null; if (!soft && (tp === 'top' || tp === 'split')) soft = tp;
    if (b.crew && S.gN !== S.headAt) { S.gN = S.headAt; const q = spec1()?.d || {}, k = arrange(b, W, H, { line: q.line || q.st === 'wide', look: !q.free && !['back', 'walk'].includes(spec1()?.pose), shot: S.shot, self: mirror }); S.gtN = k && k === S.gtK ? S.gtN + 1 : 0; S.gtK = k; } if (b.crew && soft === 'dark') soft = 'gDark'; if (b.crew && !soft && S.gtK && S.gtN > 0) soft = S.gtK; // 合照：先把大家站好
    if (!soft && !b.crew && !S.soft.messyOff) { if ((S.tk = (S.tk || 0) + 1) % 9 === 1) { const k = small.width / W; S.mess = clutter(small, { d: b.d * k, eye: { x: b.eye.x * k, y: b.eye.y * k } }); } if (S.mess > .19 && !['flower', 'sight', 'rail', 'sea', 'park', 'town', 'trip'].includes(spotName(S.scene))) soft = 'messy'; } // 花、建筑、海本来就有细节，不算乱
    if (!mirror && !b.tbl && !b.crew && !S.soft.lineOff && S.shot !== 'close' && (S.tl = (S.tl || 0) + 1) % 14 === 5) { let hz = null; try { hz = findSpot(small, b, S.shot, W, H, { aspect: AR(), move: false })?.dbg.hz; } catch { } const k = hz == null ? -1 : (hz * H - b.headTop) / (b.chinY - b.headTop); S.line = k > .08 && k < 1.15 ? (S.line || 0) + 1 : 0; } if (!soft && S.line > 1) soft = 'line'; // 水面线、天际线穿过头，最伤照片 // 摄影师的顺序：先光、再背景、再机位、再姿势
    if (!soft && !mirror && b.square > .82 && S.shot !== 'close' && ['hip', 'lean', 'farlook'].includes((S.spec || S.free)?.pose)) soft = 'turn'; if (!soft && tp && now > S.wait) soft = tp; if (!j.ok && ['fwd', 'back', 'down'].includes(j.cue) && (j.cue !== 'down' || !b.hasFeet)) cue = j.cue;
    const big = b.crew ? Math.max(t.h, t.w) : t.h; if (b.crew && S.Tp && Math.abs(S.Tp.h - t.h) < .25) for (const k of ['x', 'y', 'w', 'h']) t[k] = S.Tp[k] + (t[k] - S.Tp[k]) * .4; S.Tp = b.crew ? t : null; // 人多时框容易抖，慢慢跟
    if (b.crew && !mirror && !cue) { const G = b.G, L = G[0], R = G[G.length - 1], l = L.e[0] - L.w * .95 < 0, r = R.e[0] + R.w * .95 > 1; if (l && r) cue = 'back'; else if (l || r) { if ((l ? 1 - R.e[0] - R.w : L.e[0] - L.w) > .12) cue = l ? 'left' : 'right'; else cue = 'back'; } } const wideOK = b.crew && cue === 'back' && (S.soft.back && now - S.soft.back > 6000) && zoomCap()?.min < .8 && (S.zoom || 1) > .8; if (wideOK) { S.az = true; zoomTo(Math.max(zoomCap().min, .6)); cue = null; }
    if (cue === 'back' && autoZoom(Math.max(.5, Math.min(.88, .95 / big)), now)) cue = null; if (cue === 'back' && !S.spec && (S.shot !== 'full' || b.hasFeet)) { const a = S.soft.back ||= now; if (now - a > (b.crew ? 9000 : 4500)) cue = null; }
    if (cue === 'fwd' ? autoZoom((b.crew ? .8 : .86) / big, now) : !cue && S.shot !== 'full' && big < (b.crew ? .66 : .8) && S.phase === 'guide' && autoZoom((b.crew ? .8 : .9) / big, now)) cue = null; if (cue === 'fwd' && !S.spec) { const a = S.soft.fwd ||= now; if (now - a > 4500) cue = null; } steady = S.pose?.move ? true : S.still < .18; S.crop = j.crop && relax(j.crop, W, H, KEEPS(), b, true); tol = b.crew ? .1 : t.h < .9 ? .085 : .055;
  }
  S.gt ||= now; const lax = 1 + Math.min(1.4, Math.max(0, now - S.gt - 5000) / 5000); tol = Math.min(.12, tol * lax); if (lax > 1.5) steady = steady || S.still < .4; // 手总会抖：等久了就放宽，差一点由裁切补上
  if (S.spec?.d.land && W < H && lax < 2) { S.T = null; S.hold = 0; S.cue = 'land'; return setCue('把手机横过来拿'); }
  S.T = t; const dx = t.x + t.w / 2 - .5, dy = t.y + t.h / 2 - .5, mir = mirror ? -1 : 1, lim = S.phase === 'lock' ? Math.min(.16, tol * 1.9) : tol; S.dx = dx; S.dy = dy;
  if (!cue && (Math.abs(dx) > lim || Math.abs(dy) > lim)) cue = Math.abs(dx) * W > Math.abs(dy) * H ? (dx * mir < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
  if (!cue && b && S.kind !== 'scene' && !mirror) { if (S.shot === 'full' && b.footY > H * .992) cue = 'down'; else if (b.headTop < H * .012) cue = 'up'; if (cue && lax >= 2.3 && S.shot !== 'full') cue = null; }
  if (!cue && b && S.kind !== 'scene') { const c = cutSide(b, mirror ? 'close' : S.shot, W); if (c && !(Math.sign(dx) === -c && Math.abs(dx) > .03)) cue = c * mir < 0 ? 'left' : 'right'; } // 半个身子出画，绝不拍 // 再放宽也不能切脚、切头顶
  if (soft && S.exp && !S.soft[soft]) soft = null; if (soft && soft in TEXT && !S.soft[soft] && Object.keys(S.soft).filter(k => k in TEXT && k !== 'back' && k !== 'fwd').length > (b?.crew ? 2 : 1)) soft = null; // 一张照片最多提醒两件事，不唠叨
  if (S.sk && now - S.skT < 2600) soft = S.sk; else if (soft && !(S.soft[soft] && now - S.soft[soft] >= 5000)) { S.sk = soft; S.skT = now; } else S.sk = null; // 一条提醒至少说完再换下一条
  if (!cue && soft) { const a = S.soft[soft] ||= now; if (soft === S.tipK) S.told[soft] = S.n; if (now - a < 5000) cue = soft; } // 同一条柔性提醒最多提 5 秒
  if (cue !== S.cue) { S.cand = cue === S.candKey ? S.cand : now; S.candKey = cue; if (now - S.cand > (cue ? 260 : 60)) S.cue = cue; } else S.candKey = null;
  // 对准以后先教她一个小动作：自然的表情就在动作刚做完的那一秒
  const act = cfg.coach && auto && S.kind === 'person' && !S.pose?.move; if (act && !cue && S.phase === 'guide' && !S.exp && now > S.wait && !talking() && S.hold > .2) { const q = S.spec || S.free || {}; S.exp = feeling(S.n, { shot: S.shot, pose: q.pose, two: b?.two || S.spec?.d.two, crew: b?.crew, kid: b?.two && kidIn(), sil: spec1()?.d?.sil }) || '-'; S.expAt = now; if (S.exp !== '-') say(S.exp); }
  const asking = S.exp && S.exp !== '-' && S.phase === 'guide' && (now - S.expAt < (sound ? 500 : 2400) || (talking() && now - S.expAt < 6000));
  const good = !cue && now > S.wait && !asking && !(S.phase === 'guide' && (S.spec || S.free) && talking()); S.hold = asking || (act && !S.exp && S.phase === 'guide' && S.hold > .2) ? Math.min(S.hold, .3) : Math.max(0, Math.min(1, S.hold + (good && steady ? dt / (lax > 1.6 ? 420 : 650) : -dt / 350)));
  if (S.phase === 'guide') { setCue(cue ? (DIR[cue] ? S.kind === 'scene' ? '把圆点移进圆圈' : b?.crew ? mirror ? '都站进蓝色框里' : '把大家放进蓝色框里' : S.shot === 'close' ? mirror ? '把脸放进蓝色圆圈' : '把她的脸放进蓝色圆圈' : mirror ? '站进蓝色格子' : '把她放进蓝色格子' : TEXT[cue]) : now < S.wait ? '对准了，等她摆好' : asking ? (b?.crew > 2 ? mirror ? '你们：' : '让大家：' : mirror ? b?.two ? '你们：' : '你来：' : b?.two ? '让她们：' : '让她：') + SAY[S.exp] : '对准了，拿稳', !cue); if (!cue && S.hold > .55 && good && (!act || S.exp)) { phase('lock'); if (ios) buzz('light'); if (cfg.clip && auto && !ios) { S.rec?.drop(); S.rec = new Clip(stream); } navigator.vibrate?.(25); if (b?.crew && S.pose?.id !== 'ngroup2') say(go321()); else if (!S.exp || S.exp === '-') say('locked'); } }
  else { const many = b?.crew && S.pose?.id !== 'ngroup2'; if (many && cue && S.hold < .5 && now - S.at < 2600) S.hold = .5; setCue(cue ? '偏了一点，慢慢移回来' : many ? JOIN[go321()] : '构图完成', !cue); if (cue && S.hold < .2) { S.rec?.drop(); S.rec = null; return phase('guide'); } if (S.hold >= 1 && auto && now - S.at > (many ? sound ? 2300 : 1600 : 620)) { S.hold = 0; shoot(); } }
}
/* 我也要进来：手机立稳 → 你走过去 → 看到人多了、站稳了 → 喊三二一，连着拍三张 */
function joinStart() { if (!S || S.busy) return; if (S.me) return joinStop(); S.me = { step: 'set', at: performance.now(), n0: S.crew > 1 ? S.crew : S.body ? 1 : 0, left: 3, calm: 0 }; S.spot = null; S.T = null; S.cue = ''; S.hold = 0; S.spec = null; S.subj = false; S.kind = 'person'; S.phase = 'guide'; S.eye = null; hidePose(); $('far').hidden = true; if (S.az || (S.zoom || 1) > 1.05) { S.az = false; zoomTo(1); } $('meB').classList.add('on'); $('meB').querySelector('span').textContent = '不拍了'; say('gset'); }
function joinStop(k) { S.me = null; $('meB').classList.remove('on'); $('meB').querySelector('span').textContent = '我也要进来'; $('cd').hidden = true; if (k) { say(k); setCue(JOIN[k]); } S.free = null; S.hold = 0; S.wait = performance.now() + 2500; if (!S.busy) phase(k === 'gdone' ? 'rest' : 'look'); }
function joinIn(b, W, H, now, dt) {
  const q = S.me, n = S.crew > 1 ? S.crew : b ? 1 : 0, go = (step, k) => { q.step = step; q.at = now; q.calm = 0; if (k) say(k); }; S.cue = ''; S.T = null; S.eye ||= new Tracker(W, H); const r = S.eye.step(vid), d = Math.hypot(r.x - (S.ex || 0), r.y - (S.ey || 0)); S.ex = r.x; S.ey = r.y; if (r.lost) { S.eye.reset(vid); S.ex = S.ey = 0; } const still = d < .006 && !r.lost;
  if (q.step === 'set') { setCue(JOIN.gset); q.calm = still ? q.calm + dt : 0; if (q.calm > 1300 && now - q.at > 2600 && !talking()) go('go', 'ggo'); return; }
  if (q.step === 'go') { // 等人多出来，而且站稳
    setCue(n > q.n0 ? '看到你了，站好别动' : JOIN.ggo); const x = b ? b.eye.x / W : 0, mv = Math.abs(x - (q.x ?? x)); q.x = x; q.calm = n > q.n0 && mv < .03 ? q.calm + dt : Math.max(0, q.calm - dt * .6); q.seen = n > q.n0 ? q.seen || now : 0; if (q.calm > 1800 || (q.seen && now - q.seen > 6500)) return go('fix'); if (now - q.at > 14000 && !q.said) { q.said = 1; say('gmiss'); } if (now - q.at > 40000) { if (n && n >= q.n0 && q.n0) return go('fix'); return joinStop('gnone'); } return; }
  if (q.step === 'fix') { // 站得不好，最多提醒两次
    const k = b?.crew && !talking() ? arrange(b, W, H, { shot: 'half' }) : null; if (k && k !== 'gLook' && !(q.done ||= {})[k] && Object.keys(q.done).length < 2) { q.done[k] = 1; setCue(ARR[k]); say(k); q.at = now + 2600; return; } if (now < q.at || talking()) return; return go('shoot', 'g321'); }
  if (q.step === 'shoot') { const t = Math.ceil((2500 - (now - q.at)) / 800), e = $('cd'); setCue(JOIN.g321, true); e.hidden = !(t > 0 && t < 4); if (t > 0) e.textContent = t; if (now - q.at < 2400) return; e.hidden = true; S.hold = 0; q.step = 'wait'; S.shot = b ? pickShot(b) : 'half'; if (mirror && S.shot === 'full') S.shot = 'half'; S.rs = 'group'; shoot().then(() => { if (S.me !== q) return; S.phase = 'guide'; if (--q.left > 0) { q.step = 'again'; q.at = performance.now(); say('gmore'); } else joinStop('gdone'); }); return; }
  if (q.step === 'again') { setCue(JOIN.gmore); if (now - q.at > 3600 && !talking()) go('shoot', 'g321'); }
}
const go321 = () => { const q = spec1(); return q && (q.d?.free || ['back', 'hold', 'farlook', 'walk'].includes(q.pose) || q.id === 'nduo7') && q.id !== 'ngroup5' ? 'g321b' : 'g321'; }; // 不用看镜头的拍法，就只数数
/* 每一帧：画预览 + 引导 */
const FULL = { x: 0, y: 0, w: 1, h: 1 };
function draw(me) {
  if (!running || me !== loopId) return; requestAnimationFrame(() => draw(me)); if (!vid.videoWidth || document.hidden) return; const V = S.view ||= { ...FULL }; let g = FULL;
  if (S.phase === 'lock' && S.T) { const t = S.kind === 'person' && S.crop ? { x: S.crop.x / vid.videoWidth, y: S.crop.y / vid.videoHeight, w: S.crop.w / vid.videoWidth, h: S.crop.h / vid.videoHeight } : S.T, h = Math.min(1, Math.max(t.w, t.h)); g = { x: Math.max(0, Math.min(1 - h, t.x + t.w / 2 - h / 2)), y: Math.max(0, Math.min(1 - h, t.y + t.h / 2 - h / 2)), w: h, h }; }
  for (const k in V) V[k] += (g[k] - V[k]) * (S.phase === 'lock' ? .16 : .3);
  if (S.busy && S.phase === 'shot' && S.still) return paint(FULL); // 正在修图：取景画面停住，把力气和内存留给修图
  if (pv) { try { if (pv.draw(vid, { ...LOOKS[S.look || S.auto || 'pro'], ev: S.ev || 1 }, V, prefs().beauty) === false) throw new Error('lost'); } catch (e) { console.warn(e.message); pv = false; $('pre').hidden = true; } }
  paint(pv ? V : FULL);
}
function paint(V) {
  const w = ov.width, h = ov.height, u = w / 360, now = performance.now(), P = (x, y) => [(x - V.x) / V.w * w, (y - V.y) / V.h * h]; cx.clearRect(0, 0, w, h); if (S.busy) return;
  if (cfg.level && tilt.on && Math.abs(tilt.roll) < 40) { const ok = Math.abs(tilt.roll) < 1.2, r = -tilt.roll * Math.PI / 180 * (mirror ? -1 : 1), L = 58 * u; cx.save(); cx.translate(w / 2, h / 2); cx.lineWidth = 2 * u; cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.beginPath(); for (const q of [-1, 1]) { cx.moveTo(q * (L + 8 * u), 0); cx.lineTo(q * (L + 26 * u), 0); } cx.stroke(); cx.rotate(ok ? 0 : r); cx.lineWidth = 3 * u; cx.strokeStyle = ok ? '#7fe39a' : '#ffd66b'; cx.beginPath(); cx.moveTo(-L, 0); cx.lineTo(-34 * u, 0); cx.moveTo(34 * u, 0); cx.lineTo(L, 0); cx.stroke(); cx.restore(); } // 水平仪：绿色就是平了
  cx.lineWidth = u; cx.strokeStyle = 'rgba(255,255,255,.2)'; cx.beginPath(); if (cfg.grid) for (const t of [1 / 3, 2 / 3]) { cx.moveTo(w * t, 0); cx.lineTo(w * t, h); cx.moveTo(0, h * t); cx.lineTo(w, h * t); } cx.stroke();
  if (S.phase === 'scan') { const t = Math.min(1, (now - S.at) / 700), y = h * ease(t), g = cx.createLinearGradient(0, y - 110 * u, 0, y); g.addColorStop(0, 'rgba(255,131,99,0)'); g.addColorStop(1, 'rgba(255,131,99,.42)'); cx.fillStyle = g; cx.fillRect(0, y - 110 * u, w, 110 * u); cx.fillStyle = '#ffdccf'; cx.fillRect(0, y - u, w, 2 * u); return; }
  if (S.spot?.px != null && S.phase === 'guide') { // 地上的圈和箭头
    const [X, Y] = P(S.spot.px, S.spot.py), b = S.body, f = b ? P(b.cx / vid.videoWidth, b.footY / vid.videoHeight) : null, rx = 40 * u, ry = 13 * u, k = .5 + .5 * Math.sin(now / 260), xx = Math.min(w - rx * .7, Math.max(rx * .7, X)), yy = Math.min(h - ry * 1.5, Y); cx.fillStyle = 'rgba(255,131,99,.28)'; cx.strokeStyle = '#ff8363'; cx.lineWidth = 4 * u; cx.beginPath(); cx.ellipse(xx, yy, rx, ry, 0, 0, 7); cx.fill(); cx.stroke(); cx.strokeStyle = `rgba(255,255,255,${.85 - .6 * k})`; cx.lineWidth = 2.5 * u; cx.beginPath(); cx.ellipse(xx, yy, rx * (1 + .35 * k), ry * (1 + .35 * k), 0, 0, 7); cx.stroke();
    cx.globalAlpha = .5; cx.strokeStyle = '#fff'; cx.lineWidth = 3 * u; cx.lineCap = 'round'; if (b) { const H1 = (b.footY - b.headTop) / vid.videoHeight / V.h * h, r = H1 * .07, t = yy - H1; cx.setLineDash([5 * u, 7 * u]); cx.beginPath(); cx.arc(xx, t + r, r, 0, 7); cx.moveTo(xx - H1 * .1, yy - ry); cx.lineTo(xx - H1 * .07, t + H1 * .5); cx.lineTo(xx - H1 * .12, t + H1 * .2); cx.quadraticCurveTo(xx, t + H1 * .14, xx + H1 * .12, t + H1 * .2); cx.lineTo(xx + H1 * .07, t + H1 * .5); cx.lineTo(xx + H1 * .1, yy - ry); cx.stroke(); cx.setLineDash([]); } cx.globalAlpha = 1;
    if (f && Math.abs(xx - f[0]) > rx * 1.2) { const s = Math.sign(xx - f[0]), a = f[0] + s * 20 * u, z = xx - s * (rx + 10 * u), y = yy, j = (now / 30 % 14) * u; cx.strokeStyle = '#fff'; cx.lineWidth = 5 * u; cx.beginPath(); if ((z - a) * s > 8 * u) { cx.moveTo(a, y); cx.lineTo(z, y); } cx.moveTo(z - s * 11 * u, y - 9 * u); cx.lineTo(z + s * (j / 6), y); cx.lineTo(z - s * 11 * u, y + 9 * u); cx.stroke(); } return;
  }
  if (S.phase === 'guide' && S.cue in MOVE && S.body) return moveArt(w, h, u, now, P);
  if (!S.T || (S.phase !== 'guide' && S.phase !== 'lock')) return; const t = S.T, D = S.D ||= { ...t }; for (const k of ['x', 'y', 'w', 'h']) { if (Math.abs(t[k] - D[k]) > .5) D[k] = t[k]; D[k] += (t[k] - D[k]) * .28; }
  if (S.kind === 'person' && S.T._h) return cells(w, h, u, now, D, P);
  const lock = S.phase === 'lock', ok = !S.cue, [X, Y] = P(D.x, D.y), [X2, Y2] = P(D.x + D.w, D.y + D.h), hot = '#ff8363', col = ok ? hot : '#fff', c0 = [w / 2, h / 2], c1 = lock ? c0 : P(D.x + D.w / 2, D.y + D.h / 2), R = 27 * u, pad = 30 * u, cl = [Math.min(w - pad, Math.max(pad, c1[0])), Math.min(h - pad, Math.max(pad, c1[1]))], dist = Math.hypot(cl[0] - c0[0], cl[1] - c0[1]);
  if (!lock) { // 推荐的取景框
    cx.fillStyle = 'rgba(13,6,14,.3)'; cx.beginPath(); cx.rect(0, 0, w, h); cx.rect(X, Y, X2 - X, Y2 - Y); cx.fill('evenodd'); cx.strokeStyle = col; cx.lineWidth = 3.5 * u; cx.lineCap = cx.lineJoin = 'round'; const g = 24 * u, e = 2 * u, x0 = Math.max(e, X), y0 = Math.max(e, Y), x1 = Math.min(w - e, X2), y1 = Math.min(h - e, Y2); cx.beginPath(); for (const [a, b, p, q] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { cx.moveTo(a + g * p, b); cx.lineTo(a, b); cx.lineTo(a, b + g * q); } cx.stroke();
    if (!['fwd', 'back'].includes(S.cue) && dist > R * 1.1) { const a = Math.atan2(cl[1] - c0[1], cl[0] - c0[0]), s = R + 7 * u, n = dist - 15 * u; cx.strokeStyle = 'rgba(255,255,255,.85)'; cx.lineWidth = 2.5 * u; cx.setLineDash([2 * u, 8 * u]); cx.lineDashOffset = -now / 28 * u; cx.beginPath(); cx.moveTo(c0[0] + Math.cos(a) * s, c0[1] + Math.sin(a) * s); cx.lineTo(c0[0] + Math.cos(a) * n, c0[1] + Math.sin(a) * n); cx.stroke(); cx.setLineDash([]); }
  }
  cx.lineWidth = 4 * u; cx.strokeStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.arc(...c0, R, 0, 7); cx.stroke(); cx.lineWidth = 3 * u; cx.strokeStyle = ok ? hot : '#fff'; cx.beginPath(); cx.arc(...c0, R, 0, 7); cx.stroke();
  if (S.hold > .02) { cx.lineWidth = 6 * u; cx.strokeStyle = hot; cx.beginPath(); cx.arc(...c0, R + 6 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * S.hold); cx.stroke(); }
  if (!['fwd', 'back'].includes(S.cue) || lock) { const r = (ok ? 13 : 11 + Math.sin(now / 170) * 1.5) * u; cx.fillStyle = hot; cx.beginPath(); cx.arc(cl[0], cl[1], r, 0, 7); cx.fill(); cx.lineWidth = 2.5 * u; cx.strokeStyle = '#fff'; cx.stroke(); }
  if (!lock && S.T.name && $('far').hidden) { cx.font = `600 ${13 * u}px system-ui,-apple-system,"PingFang SC",sans-serif`; const nm = T(S.T.name), q = cx.measureText(nm).width + 16 * u, lx = $('guide').hidden ? Math.max(6 * u, Math.min(w - q - 6 * u, X + 8 * u)) : w - q - 8 * u, ly = Math.max(6 * u, Math.min(h - 30 * u, Y + 8 * u)); cx.save(); if (mirror) { cx.translate(w, 0); cx.scale(-1, 1); } cx.fillStyle = 'rgba(23,11,24,.72)'; cx.beginPath(); (cx.roundRect ? cx.roundRect : cx.rect).call(cx, mirror ? w - lx - q : lx, ly, q, 23 * u, 11 * u); cx.fill(); cx.fillStyle = '#fff'; cx.textBaseline = 'middle'; cx.fillText(nm, (mirror ? w - lx - q : lx) + 8 * u, ly + 12 * u); cx.restore(); }
}
// 大动作的箭头：绕着她走、手机放多高、往后退
function moveArt(w, h, u, now, P) {
  const k = S.cue, b = S.body, W = vid.videoWidth, H = vid.videoHeight, t = (now / 900) % 1, pulse = .5 + .5 * Math.sin(now / 220), ar = (x, y, a, r) => { cx.beginPath(); cx.moveTo(x - Math.cos(a - .55) * r, y - Math.sin(a - .55) * r); cx.lineTo(x, y); cx.lineTo(x - Math.cos(a + .55) * r, y - Math.sin(a + .55) * r); cx.stroke(); }, ink = f => { for (const [c, l] of [['rgba(0,0,0,.4)', 11], ['#fff', 6.5]]) { cx.strokeStyle = c; cx.lineWidth = l * u; f(); } };
  cx.fillStyle = 'rgba(13,6,14,.34)'; cx.fillRect(0, 0, w, h); cx.lineCap = cx.lineJoin = 'round'; const phone = (x, y, s = 1) => { cx.fillStyle = '#3f86ff'; cx.strokeStyle = '#fff'; cx.lineWidth = 3 * u; cx.beginPath(); (cx.roundRect ? cx.roundRect : cx.rect).call(cx, x - 11 * u * s, y - 18 * u * s, 22 * u * s, 36 * u * s, 5 * u); cx.fill(); cx.stroke(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x - 4 * u * s, y - 10 * u * s, 3 * u * s, 0, 7); cx.fill(); };
  if (k.startsWith('orb')) { const s = k === 'orbR' ? 1 : -1, c = P(b.cx / W, Math.min(.9, b.footY / H)), X = Math.max(w * .3, Math.min(w * .7, c[0])), Y = Math.min(h * .84, Math.max(h * .55, c[1])), rx = w * .33, ry = h * .1, a0 = Math.PI / 2, a1 = a0 - s * Math.PI * .46, a = a0 + (a1 - a0) * t; ink(() => { cx.beginPath(); cx.ellipse(X, Y, rx, ry, 0, a0, a1, s > 0); cx.stroke(); const ex = X + Math.cos(a1) * rx, ey = Y + Math.sin(a1) * ry; ar(ex, ey, -Math.PI / 2 + s * .12, 20 * u); }); phone(X + Math.cos(a) * rx, Y + Math.sin(a) * ry - 22 * u, .9); return; }
  if (k === 'stepb') { ink(() => { for (const q of [0, 1, 2]) { cx.globalAlpha = .35 + .65 * Math.max(0, 1 - Math.abs((t * 3) - q)); ar(w / 2, h * (.72 + q * .065), Math.PI / 2, 24 * u); } }); cx.globalAlpha = 1; return; }
  const [d, g] = k.split('_'), y0 = { knee: b.hasKnees ? b.kneeY : b.hipY + b.torso * .9, waist: b.hipY - b.torso * .2, chest: b.shoulderY + b.torso * .28, eye: b.eye.y, high: b.headTop - b.d * 2.4 }[g], Y = Math.max(40 * u, Math.min(h - 40 * u, P(0, y0 / H)[1])), x = w - 44 * u, from = Math.max(34 * u, Math.min(h - 34 * u, Y + (d === 'dn' ? -1 : 1) * h * .26)), y = from + (Y - from) * ease(Math.min(1, t * 1.25));
  cx.strokeStyle = '#ffd66b'; cx.lineWidth = 3.5 * u; cx.setLineDash([11 * u, 8 * u]); cx.beginPath(); cx.moveTo(12 * u, Y); cx.lineTo(w - 12 * u, Y); cx.stroke(); cx.setLineDash([]); tag(T('手机放这么高'), 14 * u, Y - 30 * u, u, w); ink(() => { cx.globalAlpha = .45 + .4 * pulse; cx.beginPath(); cx.moveTo(x, from); cx.lineTo(x, Y); cx.stroke(); ar(x, Y, d === 'dn' ? Math.PI / 2 : -Math.PI / 2, 18 * u); cx.globalAlpha = 1; }); phone(x, y);
}
// 半透明的姿势：把该摆的样子叠在画面上，她照着套进去就行
const GH = new Map(); function ghostPic(k, i) {
  const id = k + i; let g = GH.get(id); if (g) return g; g = { ...ghost(k, i), pic: null }; GH.set(id, g); if (GH.size > 6) { const o = GH.keys().next().value; const q = GH.get(o); if (q.pic) q.pic.width = 0; GH.delete(o); }
  const im = new Image(); im.onload = () => { const Z = 2.2, mk = () => { const c = document.createElement('canvas'); c.width = g.W * Z; c.height = g.H * Z; return c; }, c = mk(), x = c.getContext('2d'); if (g.tab) { x.rect(0, 0, c.width, (g.hip + 8 * g.s) * Z); x.clip(); } x.drawImage(im, 0, 0, c.width, c.height); const o = mk(), y = o.getContext('2d'); for (let a = 0; a < 16; a++) y.drawImage(c, Math.cos(a * Math.PI / 8) * 5, Math.sin(a * Math.PI / 8) * 5); y.globalCompositeOperation = 'source-in'; y.fillStyle = '#fff'; y.fillRect(0, 0, o.width, o.height); y.globalCompositeOperation = 'destination-out'; y.drawImage(c, 0, 0); y.globalCompositeOperation = 'source-over'; if (!g.close) { y.globalAlpha = .5; y.drawImage(c, 0, 0); } c.width = 0; g.pic = o; }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(g.svg); return g;
}
const ghostOn = () => cfg.ghost && S.kind === 'person' && S.phase === 'guide' && !S.me && (S.spec ? plan : S.free) && !(S.body?.crew > 2);
function ghostDraw(fx, fy, ok) { // fx、fy：把相机画面里的位置换算到取景框上
  const q = S.spec ? [plan.k, plan.i] : [S.free.k || 'any', S.free.i], b = S.body, g = b && ghostPic(...q); if (!g?.pic) return false; const top = fy(b.headTop), full = S.shot === 'full', all = 257 * g.s, sit = b.seated || b.squat; let k, Y;
  if (full) { const foot = fy(b.footY); k = (foot - top) / (g.n > 1 ? g.foot - g.head : g.sit ? sit ? g.foot - g.head : all : sit ? all * .72 : all); Y = foot - g.foot * k; } else { k = S.shot === 'half' && !g.tab && b.hasHips ? (fy(b.hipY) - top) / (g.hip - g.head) : S.shot === 'close' ? (fy(b.chinY) - top) / (g.chin - g.head) : (fy(b.shoulderY) - top) / (g.sh - g.head); Y = top - g.head * k; } if (!(k > 0)) return false;
  const X = fx(full ? b.cx : b.eye.x), t = S.gh?.id === g ? S.gh : S.gh = { id: g, k, X, Y }; for (const [n, v] of [['k', k], ['X', X], ['Y', Y]]) t[n] += (v - t[n]) * .14; cx.save(); cx.translate(t.X, t.Y); cx.scale(mirror ? -t.k : t.k, t.k); cx.translate(-(full ? g.cx : g.ex), 0); cx.globalAlpha = ok ? .45 : .92; cx.drawImage(g.pic, 0, 0, g.W, g.H); cx.restore(); return true;
}
// 蓝色格子：把她放进去就对了。对准变绿，外框走满一圈就拍
function tag(t, x, y, u, w, bg = 'rgba(23,11,24,.72)', mid) { // 前置镜头画面是反的，字要翻回来
  cx.font = `600 ${13 * u}px system-ui,-apple-system,"PingFang SC",sans-serif`; const q = cx.measureText(t).width + 16 * u; x = Math.max(6 * u, Math.min(w - q - 6 * u, mid ? x - q / 2 : x)); cx.save(); if (mirror) { cx.translate(w, 0); cx.scale(-1, 1); x = w - x - q; }
  cx.fillStyle = bg; cx.beginPath(); (cx.roundRect ? cx.roundRect : cx.rect).call(cx, x, y, q, 23 * u, 11 * u); cx.fill(); cx.fillStyle = '#fff'; cx.textBaseline = 'middle'; cx.fillText(t, x + 8 * u, y + 12 * u); cx.restore();
}
function cells(w, h, u, now, D, P) {
  const lock = S.phase === 'lock', ok = !S.cue, move = DIR[S.cue], k = Math.max(KEEPS(), Math.min(1, D.h)) / D.h, k2 = Math.min(k, 1 / Math.max(.01, D.w)), fw = D.w * k2, fh = D.h * k2, c = P(.5, .5), [x0, y0] = P(.5 - fw / 2, .5 - fh / 2), [x1, y1] = P(.5 + fw / 2, .5 + fh / 2), W = x1 - x0, H = y1 - y0, col = ok ? '#43d17c' : '#3f86ff', rgb = ok ? '67,209,124' : '63,134,255', b = S.body, st = S.rs || 'center';
  if (!lock) { cx.fillStyle = 'rgba(13,6,14,.28)'; cx.beginPath(); cx.rect(0, 0, w, h); cx.rect(x0, y0, W, H); cx.fill('evenodd'); cx.strokeStyle = 'rgba(255,255,255,.5)'; cx.lineWidth = 1.5 * u; cx.beginPath(); for (const t of [1 / 3, 2 / 3]) { cx.moveTo(x0 + W * t, y0); cx.lineTo(x0 + W * t, y1); cx.moveTo(x0, y0 + H * t); cx.lineTo(x1, y0 + H * t); } cx.stroke(); }
  let gh = false; if (!lock && b && D.h < 1.45 && ghostOn()) { cx.save(); cx.beginPath(); cx.rect(x0, y0, W, H); cx.clip(); gh = ghostDraw(v => x0 + (v / vid.videoWidth - D.x) / D.w * W, v => y0 + (v / vid.videoHeight - D.y) / D.h * H, ok); cx.restore(); }
  let bx, by, bw, bh; const pulse = (.24 + (ok ? .04 : .07 * Math.sin(now / 260))) * (gh ? .5 : 1), ring = (p, path) => { if (S.hold > .02) { cx.lineWidth = 6 * u; cx.strokeStyle = '#ff8363'; cx.setLineDash([p * S.hold, p * 2]); cx.beginPath(); path(); cx.stroke(); cx.setLineDash([]); } };
  cx.lineJoin = cx.lineCap = 'round';
  if (S.shot === 'close' && !b?.crew) { // 特写：脸放进椭圆
    const V = vid.videoWidth, Z = vid.videoHeight, top = b ? (b.headTop / Z - D.y) / D.h : .14, bot = b ? (b.chinY / Z - D.y) / D.h : .6, ex = c[0] + (b ? ((b.eye.x / V - D.x) / D.w - .5) * W : 0), ry = Math.max(20 * u, (bot - top) * H * .55), ey = y0 + (top + bot) / 2 * H, rx = ry * .76, path = () => cx.ellipse(ex, ey, rx, ry, 0, -Math.PI / 2, Math.PI * 1.5);
    cx.fillStyle = `rgba(${rgb},${lock ? .06 : pulse * .7})`; cx.strokeStyle = col; cx.lineWidth = 3.5 * u; cx.beginPath(); path(); cx.fill(); cx.stroke(); ring(Math.PI * (rx + ry), path); bx = ex - rx; by = ey - ry; bw = rx * 2; bh = ry * 2;
  } else {
    const g = b?.crew ? [0, 2, 0, 2] : CELL[st] || CELL.center, i = 2 * u; bx = x0 + g[0] * W / 3 + i; by = y0 + g[2] * H / 3 + i; bw = (g[1] - g[0] + 1) * W / 3 - 2 * i; bh = (g[3] - g[2] + 1) * H / 3 - 2 * i; const rr = () => (cx.roundRect ? cx.roundRect : cx.rect).call(cx, bx, by, bw, bh, 9 * u);
    cx.fillStyle = `rgba(${rgb},${lock ? .07 : pulse})`; cx.strokeStyle = col; cx.lineWidth = 3 * u; cx.beginPath(); rr(); cx.fill(); cx.stroke(); ring(2 * (bw + bh), rr);
  }
  if (lock) return;
  const line = (y, t) => { cx.strokeStyle = ok ? col : '#ffd66b'; cx.lineWidth = 3 * u; cx.setLineDash([10 * u, 7 * u]); cx.beginPath(); cx.moveTo(x0 + 8 * u, y); cx.lineTo(x1 - 8 * u, y); cx.stroke(); cx.setLineDash([]); tag(T(t), x0 + 10 * u, y - 27 * u, u, w); };
  if (S.shot === 'full' && !['fwd', 'back'].includes(S.cue)) line(Math.min(h - 4 * u, y0 + H * (b?.seated ? .94 : .965)), b?.crew ? '大家的脚贴这条线' : mirror ? '脚贴这条线' : '她的脚贴这条线'); else if (S.shot === 'half' && /^(center|third|both)/.test(st) && !b?.crew && !['fwd', 'back'].includes(S.cue)) line(y0 + H / 3, mirror ? '额头对这条线' : '她的额头对这条线'); else if (S.shot === 'half' && st.startsWith('table') && (!S.spec || S.spec.d.prop === 'tray')) tag(T('菜放在这一排'), x0 + W / 2, y0 + H * 5 / 6 - 12 * u, u, w, 'rgba(23,11,24,.6)', 1);
  if (move && b) { // 她现在在哪，要往格子里去：箭头从她指向格子
    const tx = bx + bw / 2, ty = by + bh / 2, [dx, dy] = [(D.x + D.w / 2 - .5) / (fw || 1) * W, (D.y + D.h / 2 - .5) / (fh || 1) * H], sx = Math.max(18 * u, Math.min(w - 18 * u, tx + dx)), sy = Math.max(18 * u, Math.min(h - 18 * u, ty + dy)), L = Math.hypot(tx - sx, ty - sy);
    if (L > 20 * u) { const a = Math.atan2(ty - sy, tx - sx), q = 5 * u * Math.sin(now / 170), ex = tx - Math.cos(a) * q, ey = ty - Math.sin(a) * q; for (const [cl, lw] of [['rgba(0,0,0,.35)', 9], ['#fff', 5.5]]) { cx.strokeStyle = cl; cx.lineWidth = lw * u; cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(ex, ey); cx.moveTo(ex - Math.cos(a - .6) * 17 * u, ey - Math.sin(a - .6) * 17 * u); cx.lineTo(ex, ey); cx.lineTo(ex - Math.cos(a + .6) * 17 * u, ey - Math.sin(a + .6) * 17 * u); cx.stroke(); } cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(sx, sy, 7 * u, 0, 7); cx.fill(); }
  }
}
/* 色调条：取景时直接换 */
function filmUI() {
  const rec = S.rank || [], e = $('films'), on = S.look || S.auto || 'pro'; e.innerHTML = ''; const add = (k, star) => { const b = document.createElement('button'); b.textContent = (star ? '✦ ' : '') + LOOKS[k].name; b.dataset.k = k; b.setAttribute('aria-pressed', on === k && (!!star || !rec.includes(on))); b.onclick = () => { S.look = k; for (const q of e.querySelectorAll('button')) q.setAttribute('aria-pressed', q === b); }; e.append(b); };
  for (const k of rec) add(k, 1); for (const [n, ks] of CATS) { const t = document.createElement('i'); t.textContent = n; e.append(t); for (const k of ks) add(k); } const p = e.querySelector('[aria-pressed=true]'); e.scrollLeft = 0; if (p && !rec.includes(on)) p.scrollIntoView({ inline: 'center', block: 'nearest' });
}
/* 变焦：手机支持就用真的，不支持就不显示 */
const zoomCap = () => { try { const z = stream?.getVideoTracks()[0]?.getCapabilities?.().zoom; return z?.max > 1.4 && facing !== 'user' ? z : null; } catch { return null; } };
async function zoomTo(n) { const z = zoomCap(); if (z && S.G && S.crew > 1) { const k = n / (S.zoom || 1), f = (v, c) => c + (v - c) * k, W = vid.videoWidth, H = vid.videoHeight; S.G = S.G.map(h => ({ ...h, x: f(h.x, .5), y: f(h.y, .5), w: h.w * k, h: h.h * k, d: h.d * k, e: [f(h.e[0], .5), f(h.e[1], .5)], m: [f(h.m[0], .5), f(h.m[1], .5)], X: f(h.X, W / 2), Y: f(h.Y, H / 2) })); S.gRef = null; S.headT = 0; } S.zoom = n; for (const b of $('zooms').children) b.setAttribute('aria-pressed', Math.abs(+b.dataset.z - n) < .26); if (!z) return; try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ zoom: Math.max(z.min, Math.min(z.max, Math.max(1, z.min) * n)) }] }); } catch { } }
function zoomUI() { const z = zoomCap(); $('zooms').innerHTML = ''; $('zooms').hidden = !z; if (z) for (const n of (ios ? [.5, 1, 2, 3, 5] : [.5, 1, 2, 3]).filter(n => n <= z.max && (n >= 1 || z.min <= n))) { const b = document.createElement('button'); b.textContent = n + 'x'; b.dataset.z = n; b.onclick = () => { zoomTo(n); if (S.kind === 'scene') phase('look'); }; $('zooms').append(b); } }
function autoZoom(k, now = performance.now()) { // 人小了就放大，人大了先缩回来，实在不行才叫他走
  const z = zoomCap(), at = S.zoom || 1, lens = S.spec ? LENS(S.spec) : 1; if (!z || (S.spec && now - S.at < 2500)) return false; const lo = S.spec ? Math.min(at, lens < 1 ? lens : Math.max(1, lens * .6)) : Math.min(1, at), n = Math.max(lo, Math.min(Math.max(3, lens * 1.4), z.max, at * Math.min(1.5, k)));
  if (Math.abs(n / at - 1) < .1) return false; if (now - (S.zAt || 0) > 900) { S.zAt = now; S.az = true; zoomTo(+n.toFixed(1)); } return true;
}

const KEEP = .74, flip = c => { if (!mirror) return c; const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const x = o.getContext('2d'); x.translate(o.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); c.width = 0; return o; };
const grabFrame = () => { const W = vid.videoWidth, H = vid.videoHeight, k = Math.min(1, 2560 / Math.max(W, H)); return flip(clone(vid, W * k, H * k)); };
let hdOK = true, hdBad = 0, hdN = 0;
async function grabHD(quick) { // 真正按一次快门，拿全像素照片；不支持才用取景画面
  if (ios) try { const p = await Promise.race([shotIOS({ max: SRC(), live: cfg.clip, quick }), sleep(12000).then(() => null)]); if (!p) throw new Error('timeout'); const im = await load(p.blob), k = Math.min(1, SRC() / Math.max(im.naturalWidth, im.naturalHeight)), c = flip(clone(im, im.naturalWidth * k, im.naturalHeight * k)); S.px = p.w * p.h; c.nid = p.id; c.live = p.live; return c; } catch (e) { console.warn('ios photo', e.message); return null; }
  if (!hdOK || !('ImageCapture' in window)) return null;
  try {
    const tr = stream.getVideoTracks()[0], ic = S.ic?.track === tr ? S.ic : S.ic = new ImageCapture(tr), cap = S.cap ||= await Promise.race([ic.getPhotoCapabilities(), sleep(900).then(() => null)]);
    let w = cap?.imageWidth?.max || 0, h = cap?.imageHeight?.max || 0; const live = vid.videoWidth * vid.videoHeight;
    if (iOS) { w = Math.min(4032, w || 4032); h = Math.min(4032, h || 3024); } else if (w * h < live * 1.3) { hdOK = false; return null; } // iPhone 不写尺寸会给最小的，一定要写
    const blob = await Promise.race([ic.takePhoto({ imageWidth: w, imageHeight: h }), sleep(hdN ? 3500 : 6000).then(() => null)]); if (!blob) throw new Error('timeout');
    const im = await load(blob), a = im.naturalWidth, b = im.naturalHeight; if (!a || a * b < live * .8 || (a > b) !== (vid.videoWidth > vid.videoHeight)) throw new Error('photo ' + a + 'x' + b);
    const k = Math.min(1, SRC() / Math.max(a, b)), c = clone(im, a * k, b * k); hdN++; hdBad = 0; S.px = a * b; return flip(c);
  } catch (e) { console.warn('hd', e.message); if (++hdBad > 1) hdOK = false; return null; }
}
async function shoot() {
  if (S.busy || aiErr) return; const ses = S, person = S.kind === 'person' || (S.kind !== 'scene' && S.body), move = person && S.pose?.move, shot = S.shot || 'auto'; let rect = null;
  if (!person && S.T) { const t = S.T, l = Math.max(0, t.x), p = Math.max(0, t.y); rect = { x: l, y: p, w: Math.min(1, t.x + t.w) - l, h: Math.min(1, t.y + t.h) - p }; } else if (!person) rect = { ...FULL }; if (rect && mirror) rect.x = 1 - rect.x - rect.w;
  $('far').hidden = true; if (cfg.clip && !S.rec && !ios) S.rec = new Clip(stream); if (cfg.torch && mirror) { $('stage').classList.add('white'); await sleep(260); }
  S.phase = 'shot'; S.busy = true; S.still = false; const crew = person && ((S.body?.crew || 0) > 1 || S.crew > 1 || S.two); if (!crew) where?.pause(); if (cache) { const o = cache; cache = null; chain.then(() => drop(o.p)); } if (person) ai?.warm(); cx.clearRect(0, 0, ov.width, ov.height); const fl = $('flash'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on'); say('click');
  if (person && ses.rs) { ses.used ||= {}; ses.used[ses.rs] = (ses.used[ses.rs] || 0) + 1; }
  ses.px = 0; if (ios) buzz('shot'); const hdP = grabHD(move), frames = []; for (let i = 0; i < (move ? 6 : crew ? 5 : person ? 4 : 3); i++) { frames.push(grabFrame()); await sleep(move ? 190 : crew ? 140 : 70); }
  const hds = [await hdP].filter(Boolean), look = S.look || S.auto; $('stage').classList.remove('white'); const rec = ses.rec, movP = rec ? sleep(Math.max(0, 1700 - (performance.now() - rec.t0))).then(() => rec.stop()) : null; ses.rec = null; $('say').hidden = true;
  let heads = null, best = null, fix = null; if (crew && ai) { // 合照：找出每张脸，挑大家都睁眼的；有大照片就多拍一两张
    const set = hds.length ? hds : frames; heads = await ai.heads(set[0]).catch(() => null); if (grouping(heads || [], set[0].width, set[0].height).length < 2) heads = null; if (heads) { heads = grouping(heads, set[0].width, set[0].height); best = lab.pickCrew(set, heads); for (let i = 0; i < 2 && hds.length && best.shut; i++) { const h = await grabHD(true); if (!h) break; hds.push(h); best = lab.pickCrew(hds, heads); } } where?.pause();
  }
  if (!best && hds[0] && person && (move || (ai && lab.score(hds[0]).eyes < .45))) { const h2 = await grabHD(true); if (h2) hds.push(h2); } // 闭眼或在动，就再补一张
  if (!ai) { setCue('拍到了，AI 马上准备好'); await ready; if (!ai) { setCue('AI 没有载入，检查网络再打开'); ses.busy = false; return; } } setCue('正在修图…'); ses.size = hds.length ? ses.px : vid.videoWidth * vid.videoHeight;
  const pick = () => { if (best) { const c = best.c, A = c.width / c.height; fix = lab.openEyes(c, [...hds, ...frames].filter(f => f !== c && f.width && Math.abs(f.width / f.height / A - 1) < .03), heads, best.F); ses.still = true; for (const f of [...frames, ...hds]) if (f !== c) f.width = 0; return c; } const a = lab.pickBest(frames); let c = a.c; if (hds.length) { const h = lab.pickBest(hds); if (!person || h.eyes > .4 || a.eyes < .5) c = h.c; } ses.still = true; for (const f of [...frames, ...hds]) if (f !== c) f.width = 0; return c; }, clean = () => { for (const f of [...frames, ...hds]) f.width = 0; }, flipd = mirror;
  // 照片比取景画面宽或窄时，把框换算过去
  if (rect && hds.length) { const v = vid.videoWidth / vid.videoHeight, p = hds[0].width / hds[0].height, fx = Math.min(1, v / p), fy = Math.min(1, p / v); rect = { x: .5 + (rect.x - .5) * fx, y: .5 + (rect.y - .5) * fy, w: rect.w * fx, h: rect.h * fy }; }
  if (ses.spec) {
    running = false; say('ok' + (1 + Math.floor(Math.random() * 3))); await sleep(60);
    try { const src = pick(), it = await develop(src, { shot, style: ses.rs || ses.spec.st, lv: true, swap: ses.spec.d.swap, sil: ses.spec.d.sil, keep: ses.seat && shot === 'full' && !ses.body?.seated ? .95 : KEEPS(), look, px: ses.size, aspect: AR(), heads, mov: movP, flip: flipd, cam: true }); openView(it); if (fix?.shut) tip(`有 ${fix.shut} 个人闭眼了，再来一张`); else if (!heads) review(src); }
    catch (e) { console.error(e); if (rescue(e)) return; unpend(); ses.busy = false; running = true; setCue('这张没修好，再拍一张'); ses.wait = performance.now() + 2500; ses.hold = 0; phase('look'); loop(); return; }
    clean(); ses.busy = false; return;
  }
    ses.n++; say('ok' + (1 + ses.n % 3)); await sleep(60); let note = '';
  try {
    const src = pick(), it = await develop(src, { shot: person ? shot : 'auto', style: person ? ses.rs : null, lv: person, keep: person ? KEEPS() : KEEP, rect, look, swap: person && ses.free?.d?.swap, sil: person && ses.free?.d?.sil, px: ses.size, aspect: AR(), heads, mov: movP, flip: flipd, cam: true }); if (fix) note = fix.shut ? `有 ${fix.shut} 个人闭眼了，再来一张` : fix.fixed ? `有 ${fix.fixed} 个人刚好闭眼，已经换成他睁眼的样子` : '大家都拍得很好！换个站法再来'; else if (person) { const r = critique(src, lab, ses.free, null); note = r.fix ? (r.ok ? '不错。再好一点：' : '') + r.fix.replace('，或者先点一下她的脸再拍', '') : '这张很好！换个姿势再来'; } clean();
    if (running) { $('pop').src = it.url; $('pop').hidden = false; clearTimeout(ses.pt); ses.pt = setTimeout(() => { $('pop').hidden = true; }, 2600); if (note && !ses.me) { $('say').innerHTML = '<b>点评：</b>'; $('say').append(mirror ? selfie(note) : note); $('say').hidden = false; } }
    if (person) { ses.poseN[ses.shot] = (ses.poseN[ses.shot] ?? 0) + 1; ses.style = 'auto'; if (ses.opts?.length > 1) ses.shot = ses.opts[(ses.opts.indexOf(ses.shot) + 1) % ses.opts.length]; } // 下一个姿势、每三张换一种景别
  } catch (e) { console.error(e); if (rescue(e)) return; unpend(); setCue('这张没修好，再拍一张'); }
  ai?.cool(); if (running && cache && cur !== cache.it) { const o = cache; cache = null; drop(o.p); } // 还在拍：大图先不留，点开看的时候再算
  if (person && (ses.zoom || 1) > 1.05 && running) { ses.az = false; zoomTo(1); } // 拍完回到 1 倍，重新看全场，再决定下一张
  ses.exp = null; ses.gtK = null; ses.headT = 0; ses.wait = performance.now() + (person ? 3800 : 1500); ses.hold = 0; ses.soft = {}; ses.prev = null; ses.eye = null; ses.ex = ses.ey = 0; ses.T = ses.D = null; ses.view = null; ses.busy = false; ses.phase = 'rest'; ses.at = performance.now(); aiLabel(); if (ses.want && running) { ses.want = false; $('thumb').click(); }
}

/* ---------- 相册 ---------- */
let items = [], cur = null, cache = null; const toBlob = (c, q = .93) => new Promise(r => c.toBlob(r, 'image/jpeg', q));
const db = new Promise(r => { try { const q = indexedDB.open('chupian', 1); q.onupgradeneeded = () => q.result.createObjectStore('s', { keyPath: 'id' }); q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch { r(null); } });
const dbDo = async (m, f) => { const d = await db; if (!d) return; try { return await new Promise((r, j) => { const q = f(d.transaction('s', m).objectStore('s')); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); }); } catch { } };
const keep = it => dbDo('readwrite', s => s.put({ id: it.id, src: it.src, out: it.out, set: it.set, ...(it.src0 ? { src0: it.src0 } : {}), ...(it.made ? { made: true } : {}), ...(it.sc ? { sc: it.sc, scOf: it.scOf, fp: it.fp } : {}), aspect: it.aspect || 0, op: it.op || 0, mov: it.mov || null, shot: it.shot, keep: it.keep || 0, heads: it.heads || null, rect: it.rect || null, style: it.style || null, lv: !!it.lv, px: it.px || 0, saved: !!it.saved, ...(it.nid ? { nid: it.nid, live: !!it.live, flip: !!it.flip, movFlip: !!it.flip, part: it.part || null } : {}) }));
const prefs = () => ({ ...DEF, ...store.get('prefs3', {}) });
const drop = p => { for (const k of ['t0', 'A', 'B', 'C', 'D', 'alpha', 'guard']) if (p?.[k]) p[k].width = 0; };
const PEND = 'pending', pend = (blob, ex) => dbDo('readwrite', s => s.put({ id: PEND, blob, ex: { shot: ex.shot, style: ex.style, lv: ex.lv, keep: ex.keep, rect: ex.rect, look: ex.look, swap: ex.swap, sil: ex.sil, px: ex.px, aspect: ex.aspect, nid: ex.nid, live: ex.live, flip: ex.flip, heads: ex.heads || null }, n: ex.n || 0 })), unpend = () => dbDo('readwrite', s => s.delete(PEND));
let BIG = store.get('big3', 2800); try { if (sessionStorage.getItem('cp_dev') === '1') { BIG = 2000; store.set('big3', BIG); sessionStorage.removeItem('cp_dev'); } } catch { } if (BIG === 2000 && cfg.size === 'hd') { cfg.size = 'std'; BIG = 2800; store.set('big3', BIG); saveCfg(); } const OUT = () => cfg.size === 'hd' ? ios ? 4032 : 3600 : BIG, SRC = () => cfg.size === 'hd' ? ios ? 4600 : 4032 : 3600; addEventListener('pagehide', () => mark(0)); const mark = v => { try { v ? sessionStorage.setItem('cp_dev', '1') : sessionStorage.removeItem('cp_dev'); } catch { } }; // 上次修图时手机内存不够，这次做小一点
const lookOf = (set, p) => LOOKS[set.look] ? set.look : rankOf(p)[0];
function paint1(p, set, key, H) { const q = stage(lab, p, set, H); q.once = !Array.isArray(key); try { return Array.isArray(key) ? key.map(k => paintLook(q, k, set)) : paintLook(q, key, set); } finally { q.free(); } }
async function develop(src, extra = {}) {
  const raw = extra.raw || await toBlob(src, .94), heads = extra.heads !== undefined ? extra.heads : !extra.lv && !extra.rect && ai.heads ? grouping(await ai.heads(src).catch(() => []), src.width, src.height) : null; if (extra.cam) await pend(raw, { ...extra, px: extra.px || src.width * src.height, nid: src.nid, live: src.live });
  await Promise.race([ai.matteReady, sleep(25000)]);
  mark(1); const set = prefs(), p = await lab.prepare(src, { max: OUT(), lim: SRC(), shot: extra.shot || 'auto', slim: set.slim, eye: set.eye, nose: set.nose, chin: set.chin, aspect: extra.aspect || 3 / 4, legs: set.legs, crop: extra.crop !== false, keep: extra.keep || 0, rect: extra.rect, style: extra.style || 'auto', live: !!extra.lv, heads: heads?.length > 1 ? heads : null });
  if (extra.swap) set.swap = 1; if (extra.sil) set.sil = 1;
  if (LOOKS[extra.look]) set.look = extra.look; const c = paint1(p, set, lookOf(set, p), OUT()), it = {  id: Date.now() + Math.random(), src: raw, out: await toBlob(c, .95), set, shot: extra.shot || 'auto', keep: extra.keep || 0, rect: extra.rect || null, style: extra.style || null, lv: !!extra.lv, px: extra.px || src.width * src.height, autoKey: rankOf(p)[0], rank: rankOf(p) };
  it.url = URL.createObjectURL(it.out); it.op = c.width * c.height; c.width = 0; items.push(it); if (items.length > 60) { const o = items.shift(); URL.revokeObjectURL(o.url); dbDo('readwrite', s => s.delete(o.id)); }
  if (heads?.length > 1) it.heads = heads.map(({ s, x, y, w, h, e, m, turn }) => ({ s, x, y, w, h, e, m, turn })); it.aspect = extra.aspect || 0; if (src.nid) { it.nid = src.nid; it.live = !!src.live; it.flip = it.movFlip = !!extra.flip; it.part = p.part; } mark(0); keep(it).then(() => extra.cam || extra.again ? unpend() : 0); cache = { it, p }; badge(); if (ios && extra.cam && cfg.auto) autoSave(it); extra.mov?.then(m => { if (m && items.includes(it)) { it.mov = m; keep(it); if (cur === it && !$('view').hidden) viewUI(); } }); return it;
}
// 六种成片的小样，点哪张就换成哪张
let wantSmall = 0;
function samples(it, want) {
  if (!it || it.set.cut === 'raw') return; const ks = want.filter(k => !it.small?.[k]); if (!ks.length) return; const me = ++wantSmall; setTimeout(() => { if (me !== wantSmall || cur !== it) return; chain = chain.then(async () => {
    if (cur !== it || me !== wantSmall || it.set.cut === 'raw') return; try { await ready; const own0 = cache?.it === it, P0 = own0 ? cache.p : await redo(it, 1200), cs = paint1(P0, it.set, ks, 300), o = { ...it.small }; ks.forEach((k, i) => { o[k] = cs[i].toDataURL('image/jpeg', .85); cs[i].width = 0; }); it.small = o; it.rank ||= rankOf(P0); if (!own0) drop(P0); } catch (e) { console.error(e); it.small = { ...it.small, ...Object.fromEntries(ks.map(k => [k, 'none'])) }; } if (cur === it) for (const b of $('styles').children) { const u = it.small[b.dataset.k], q = b.querySelector('i'); if (u && q && !q.style.backgroundImage) q.style.backgroundImage = `url(${u})`; } }); }, 160);
}
const redo = async (it, q) => {
  const c = it.set.cut || 'auto', [s1, st] = c.split(':'), own = SHOTS[s1], hand = c[0] === '#', rect = c[0] === '@' || hand ? (([x, y, w, h]) => ({ x, y, w, h }))(c.slice(1).split(',').map(Number)) : c === 'auto' ? it.rect : null; let im = await load(it.src); if (it.set.rot || it.set.ang) im = turned(im, it.set.rot || 0, it.set.ang || 0);
  return lab.prepare(im, { max: q || OUT(), lim: q ? q * 1.3 : SRC(), shot: own ? s1 : it.shot, style: own ? st || 'auto' : it.style || 'auto', aspect: it.aspect || 3 / 4, slim: it.set.slim, eye: it.set.eye ?? it.set.slim, nose: it.set.nose || 0, chin: it.set.chin || 0, legs: it.set.legs, keep: own ? 0 : it.keep || 0, live: !!it.lv, heads: it.heads && (it.set.rot || it.set.ang) ? grouping(await ai.heads(im).catch(() => []), im.width, im.height) : it.heads || null, crop: c !== 'whole', rect, manual: hand, straighten: !hand && !it.set.ang });
};
function cuts(it) { // 这张照片能怎么裁
  if (!it || it.cuts) return; it.cuts = []; chain = chain.then(async () => { try { await ready; const im = await load(it.src), k = Math.min(1, 2400 / Math.max(im.naturalWidth, im.naturalHeight)), c = clone(im, im.naturalWidth * k, im.naturalHeight * k), w = clone(c, c.width * 190 / c.height, 190).toDataURL('image/jpeg', .85); let fs = it.rect ? [] : lab.frames(im, it.aspect || 3 / 4).map(f => ({ ...f, n: f.s === 'close' ? '特写' : SHOTS[f.s] + ' · ' + (STYLE[f.st] || STYLE.center) })); if (it.rect || (!fs.length && !lab.hasPeople)) fs = compose(c, c.width, c.height).list.sort((a, b) => a.tier - b.tier).map(f => { const x = Math.max(0, f.x), y = Math.max(0, f.y), q = { x, y, w: Math.min(1, f.x + f.w) - x, h: Math.min(1, f.y + f.h) - y }; return { k: '@' + [q.x, q.y, q.w, q.h].map(v => v.toFixed(4)), n: f.name, url: (() => { const d = clone(c, 150, 190), g = d.getContext('2d'), z = Math.max(150 / (q.w * c.width), 190 / (q.h * c.height)); g.drawImage(c, q.x * c.width, q.y * c.height, q.w * c.width, q.h * c.height, (150 - q.w * c.width * z) / 2, (190 - q.h * c.height * z) / 2, q.w * c.width * z, q.h * c.height * z); return d.toDataURL('image/jpeg', .85); })() }; }); it.cuts = [...fs, { k: 'whole', n: '不裁切', url: w }, { k: 'raw', n: '原图底片', url: w }]; c.width = 0; } catch (e) { console.error(e); } if (cur === it && tab === 'cut') viewUI(); });
}
function badge() { const s = $('thumb').querySelector('span'), l = items[items.length - 1]; s.hidden = !l; s.textContent = items.length; $('thumb').style.backgroundImage = l ? `url(${l.url})` : ''; }
dbDo('readonly', s => s.getAll()).then(a => { const w = a?.find(x => x.id === PEND); if (w) finish(w); a = a?.filter(x => x.id !== PEND); if (!a?.length) return; items = [...a.map(x => ({ ...x, url: URL.createObjectURL(x.out) })), ...items]; badge(); const n = $('note'); n.textContent = '照片只在这台手机上处理，不会上传。'; const b = document.createElement('button'); b.textContent = `看之前拍的 ${a.length} 张`; b.style.cssText = 'display:block;text-decoration:underline;padding:0'; b.onclick = () => openView(items[items.length - 1]); n.after(b); });
async function finish(w) { // 上次修到一半网页被系统关掉：原图还在，接着修完
  if (w.n > 1) { const it = { id: Date.now() + Math.random(), src: w.blob, out: w.blob, set: { ...prefs(), cut: 'raw' }, shot: 'auto', keep: 0, rect: null, style: null, px: w.ex.px || 0, url: URL.createObjectURL(w.blob), ...(w.ex.nid ? { nid: w.ex.nid, live: !!w.ex.live } : {}) }; items.push(it); badge(); keep(it).then(unpend); return warn('刚才那张没修成，原图留在相册里了'); } // 两次都修不完：至少把原图留下
  if (w.n && BIG > 2000) { BIG = 2000; store.set('big3', BIG); if (cfg.size === 'hd') { cfg.size = 'std'; saveCfg(); } } await dbDo('readwrite', s => s.put({ ...w, n: w.n + 1 })); warn('刚才那张没修完，照片还在，正在接着修…'); await ready; if (!ai) return;
  try { const im = await load(w.blob), c = clone(im, im.naturalWidth, im.naturalHeight); if (w.ex.nid) { c.nid = w.ex.nid; c.live = w.ex.live; } const it = await develop(c, { ...w.ex, raw: w.blob, again: true }); c.width = 0; if ($('home').hidden) return warn(''); warn(''); from = 'home'; openView(it); } catch (e) { console.error(e); if (rescue(e)) return; unpend(); warn(''); }
}
const load = b => new Promise((r, j) => { const i = new Image(), u = URL.createObjectURL(b); i.onload = () => { r(i); setTimeout(() => URL.revokeObjectURL(u), 3000); }; i.onerror = () => j(new Error('打不开')); i.src = u; });

let tab = 'pro', part = 'face', cat = '推荐', from = 'home';
const pxNote = it => it?.px ? it.op ? `（拍到 ${Math.round(it.px / 1e4)} 万，成片 ${Math.round(it.op / 1e4)} 万像素）` : `（${Math.round(it.px / 1e4)} 万像素）` : '';
function openView(it) { $('tip').textContent = ''; from = plan && S?.spec ? 'plan' : $('cam').hidden ? from : 'cam'; show('view'); cur = it; $('tip').textContent = LONG() + pxNote(it); viewUI(); $('strip').querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center' }); }
function viewUI() {
  if (!cur) return; $('movB').hidden = !cur.mov && !(ios && cur.live); movOff(); $('img').src = cur.url; $('cnt').textContent = `${items.indexOf(cur) + 1} / ${items.length}`; const pl = from === 'plan' && plan; $('more').textContent = pl ? '再拍一次' : from === 'cam' || from === 'vid' || stream ? '继续拍' : easy ? '选地点拍' : '打开相机'; $('save').textContent = pl ? '下一个镜头' : inClaude && !saver ? '长按照片保存' : '保存照片';
  const at = $('styles').scrollLeft, on = LOOKS[cur.set.look] ? cur.set.look : cur.autoKey, pill = (k, name, url, press, act) => { const b = document.createElement('button'), i = document.createElement('i'), t = document.createElement('span'); if (url) i.style.backgroundImage = `url(${url})`; t.textContent = name; b.append(i, t); b.dataset.k = k; b.setAttribute('aria-pressed', press); b.onclick = act; $('styles').append(b); return i; }; $('styles').innerHTML = '';
  scUI(); $('sl').hidden = tab === 'cut' || tab === 'pro' || tab === 'tool' || cur.set.cut === 'raw'; $('cats').hidden = tab !== 'look'; $('styles').classList.toggle('txt', tab === 'beauty'); $('four').hidden = tab !== 'pro' || !cur.pros?.length; const rec = cur.rank || [];
  if (tab === 'pro') prosUI();
  else if (tab === 'tool') toolUI();
  else if (tab === 'cut') { const c = cur.set.cut || 'auto'; pill('auto', '自动', cur.small?.[on], c === 'auto', () => edit({ cut: 'auto' })); pill('#', '自己裁', null, c[0] === '#', myCut).innerHTML = '<svg class="i" viewBox="0 0 24 24"><path d="M7 3v14h14M3 7h14v14"/></svg>'; for (const f of cur.cuts || []) pill(f.k, f.n, f.url, c === f.k, () => edit({ cut: f.k })); cuts(cur); samples(cur, [on]); }
  else if (tab === 'look') {
    const C = [['推荐', rec], ...CATS], n = C.some(c => c[0] === cat) ? cat : '推荐', ks = C.find(c => c[0] === n)[1]; $('cats').innerHTML = ''; for (const [m] of C) { const b = document.createElement('button'); b.textContent = m; b.setAttribute('aria-pressed', m === n); b.onclick = () => { cat = m; $('styles').scrollLeft = 0; viewUI(); }; $('cats').append(b); }
    for (const k of ks) pill(k, LOOKS[k].name, cur.small?.[k], on === k && cur.set.cut !== 'raw', () => edit(cur.set.cut === 'raw' ? { look: k, cut: 'auto' } : { look: k })); samples(cur, ks);
  } else for (const [k, n] of FACE) { const b = document.createElement('button'), v = Math.round((cur.set[k] ?? DEF[k]) * 100); b.dataset.k = k; b.setAttribute('aria-pressed', part === k); b.append(n); const t = document.createElement('small'); t.textContent = v; b.append(t); b.onclick = () => { part = k; viewUI(); }; $('styles').append(b); }
  $('styles').scrollLeft = at;
  $('tabs').innerHTML = ''; for (const [k, n] of TABS) { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', tab === k); b.onclick = () => { $('styles').scrollLeft = 0; tab = k; viewUI(); }; $('tabs').append(b); }
  const sk = tab === 'look' ? 'amt' : part; $('slN').textContent = tab === 'look' ? '滤镜强度' : FACE.find(f => f[0] === part)[1]; allUI(); if (!$('sl').hidden) slide((cur.set[sk] ?? DEF[sk]) * 100); $('strip').innerHTML = '';
  for (const it of items) { const b = document.createElement('button'); b.style.backgroundImage = `url(${it.url})`; b.setAttribute('aria-pressed', it === cur); b.setAttribute('aria-label', '第 ' + (items.indexOf(it) + 1) + ' 张'); b.onclick = () => { cur = it; $('adv').hidden = true; viewUI(); }; $('strip').append(b); }
  $('strip').hidden = items.length < 2;
}
const pickCut = (it, ...w) => w.find(k => (it.cuts || []).some(c => c.k === k)) || 'auto';
function recipes(it, p) {
  if (!p.body && !p.f) { const c = (it.cuts || []).filter(c => c.k[0] === '@').map(c => c.k), w = p.st.warm > 1.2; return [['原味通透', 'auto', 'slide', {}], ['电影风景', c[0] || 'auto', w ? 'sunset' : 'blockb', {}], ['胶片风景', c[1] || 'auto', 'sun200', {}], ['黑白经典', c[2] || 'auto', 'silver', {}]]; }
  const night = p.st.bgMean < .26, warm = p.st.warm > 1.32; return [
    ['杂志大片', 'auto', 'pro', { face: .5, bag: .35, shine: .2, blur: .6 }],
    [night ? '夜色氛围' : warm ? '落日氛围' : '电影氛围', pickCut(it, 'full:wide', 'half:third', 'full:third'), night ? 'hknight' : warm ? 'golden' : 'blockb', { face: .48, bag: .35, shine: .18, blur: .7 }],
    ['CCD 写真', pickCut(it, 'half:center', 'close:center', 'full:center'), night ? 'ccdn' : 'ccd', { face: .54, white: .1, bag: .35, shine: .25, blur: .15 }],
    ['清透日系', pickCut(it, 'full:third', 'half:third', 'close:center'), p.st.nature > .25 ? 'matcha' : 'airy', { face: .55, white: .1, bag: .35, shine: .18, lip: .1, blur: .45 }]];
}
const same = (it, r) => it.set.look === r.look && (it.set.cut || 'auto') === r.cut;
function prosUI() {
  const it = cur, put = (name, url, on, act) => { const b = document.createElement('button'), i = document.createElement('i'), t = document.createElement('span'); if (url) i.style.backgroundImage = `url(${url})`; else i.className = 'wait'; t.textContent = name; b.append(i, t); b.setAttribute('aria-pressed', on); if (act) b.onclick = act; $('styles').append(b); };
  for (const r of it.pros || []) put(r.n, r.url, same(it, r), () => edit({ look: r.look, cut: r.cut, ...r.set }, true)); for (let i = (it.pros || []).length; i < 4; i++) put('正在出…', null, false);
  if (it.prosBusy || it.pros?.length === 4) return; it.prosBusy = true; it.pros ||= []; cuts(it);
  chain = chain.then(async () => { try { await ready; const own0 = cache?.it === it, P0 = own0 ? cache.p : await redo(it, 1200), L = recipes(it, P0); const base = prefs(), mine = Object.fromEntries(FACE.map(([k]) => [k, base[k]])); for (const [n, cut, look, own] of L.slice(it.pros.length)) { const set = { ...mine, ...own }; if (cur !== it || $('view').hidden) break; await sleep(20); const S1 = { ...it.set, ...set, look, cut, rot: 0, ang: 0 }, p = cut === (it.set.cut || 'auto') ? P0 : await redo({ ...it, set: S1 }, 1200), c = paint1(p, S1, look, 380); if (p !== P0) drop(p); it.pros.push({ n, cut, look, set, url: c.toDataURL('image/jpeg', .86) }); c.width = 0; if (cur === it && tab === 'pro') viewUI(); } if (!own0) drop(P0); } catch (e) { console.error(e); } finally { it.prosBusy = false; } });
}
async function fourAll() { // 四种都留下，各存一张
  const it = cur, b = $('four'), t = b.textContent; if (!it?.pros?.length || b.disabled) return; b.disabled = true; const L = it.pros.filter(r => !same(it, r)); await (chain = chain.then(async () => { let n = 0; for (const r of L) { b.textContent = `正在出片 ${++n} / ${L.length}`; await sleep(30); try { const q = { ...it, id: Date.now() + Math.random(), set: { ...it.set, ...r.set, look: r.look, cut: r.cut, rot: 0, ang: 0 }, saved: false, small: null, mov: null, pros: it.pros, prosBusy: false }, Q = await redo(q), c = paint1(Q, q.set, r.look, OUT()); drop(Q); q.out = await toBlob(c, .95); q.op = c.width * c.height; c.width = 0; q.url = URL.createObjectURL(q.out); items.splice(items.indexOf(it) + n, 0, q); keep(q); } catch (e) { console.error(e); } } }));
  b.textContent = t; b.disabled = false; badge(); viewUI(); tip(`多了 ${L.length} 张，点“全部保存”一起存`);
}
$('four').onclick = fourAll;
async function myCut() { const it = cur; if (!it) return; const im = await load(it.src), c = it.set.cut || '', r = c[0] === '#' ? c.slice(1).split(',').map(Number) : null; cropper(im, { rot: it.set.rot, ang: it.set.ang, ar: it.aspect || 3 / 4, rect: r && { x: r[0], y: r[1], w: r[2], h: r[3] } }, o => { if (cur === it) edit({ cut: '#' + [o.rect.x, o.rect.y, o.rect.w, o.rect.h].map(v => v.toFixed(4)), rot: o.rot, ang: o.ang }); }); }
const slide = v => { $('rng').value = v; $('rng').style.setProperty('--p', v + '%'); $('val').textContent = Math.round(v); };
$('rng').oninput = e => slide(+e.target.value); $('rng').onchange = e => edit({ [tab === 'look' ? 'amt' : part]: +e.target.value / 100 });
let chain = Promise.resolve();
function edit(d, once) { const it = cur; if (!it) return; if ('cut' in d && d.cut[0] !== '#') d = { ...d, rot: 0, ang: 0 }; const geo = GEO.some(k => k in d && d[k] !== (it.set[k] ?? (k === 'eye' ? it.set.slim : DEF[k]))) || ('rot' in d && ((d.rot || 0) !== (it.set.rot || 0) || (d.ang || 0) !== (it.set.ang || 0))) || ('cut' in d && d.cut !== (it.set.cut || 'auto')); it.set = { ...it.set, ...d }; it.saved = false; tip(LONG()); const p = { ...prefs(), ...d }; delete p.look; delete p.cut; delete p.rot; delete p.ang; if (!once) store.set('prefs3', p); viewUI(); $('busy').hidden = false;
  return chain = chain.then(async () => {
    try { await ready; await sleep(30); if (it.set.cut === 'raw') { it.out = it.src; cache = null; const o = it.url; it.url = URL.createObjectURL(it.out); setTimeout(() => URL.revokeObjectURL(o), 1500); keep(it); badge(); if (cur === it) viewUI(); $('busy').hidden = true; return; } if (geo || cache?.it !== it) { const o = cache; cache = null; drop(o?.p); cache = { it, p: await redo(it) }; } if (it.nid) it.part = cache.p.part; it.rank = rankOf(cache.p); it.autoKey = it.rank[0]; if (!('look' in d) || geo) it.small = null; const c = paint1(cache.p, it.set, lookOf(it.set, cache.p), OUT()); it.out = await toBlob(c, .95); it.op = c.width * c.height; c.width = 0; const o = it.url; it.url = URL.createObjectURL(it.out); setTimeout(() => URL.revokeObjectURL(o), 1500); keep(it); badge(); if (cur === it) viewUI(); } catch (e) { console.error(e); tip('这一步没成功，再点一次试试'); } $('busy').hidden = true;
  });
}
let orig; const cmpOn = async e => { e.preventDefault(); if (!cur) return; orig = URL.createObjectURL(cur.src); $('img').src = orig; }, cmpOff = () => { if (orig && cur) { $('img').src = cur.url; URL.revokeObjectURL(orig); orig = null; } };
$('cmp').addEventListener('pointerdown', cmpOn); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) $('cmp').addEventListener(e, cmpOff); $('cmp').oncontextmenu = e => e.preventDefault();
let movU = null; function movOff() { if (movU) { $('mov').pause(); $('mov').removeAttribute('src'); URL.revokeObjectURL(movU); movU = null; } $('mov').hidden = true; $('movB').textContent = ios ? '实况' : '动态'; }
$('movB').onclick = () => { if (ios && cur?.live) return play(cur.nid); if (movU) return movOff(); if (!cur?.mov) return; movU = URL.createObjectURL(cur.mov); const v = $('mov'); v.style.transform = cur.movFlip ? 'scaleX(-1)' : ''; v.src = movU; const on = () => { if (movU) v.hidden = false; }; v.onplaying = on; setTimeout(on, 4000); v.play().catch(() => { }); $('movB').textContent = '看照片'; };
/* 工具：擦路人、挑照片、做卡片、拼图 */
const ICO = { era: '<path d="M8 19h11M5 14.5 13.5 6a2.4 2.4 0 0 1 3.4 0l1.6 1.6a2.4 2.4 0 0 1 0 3.4L11 18.5H8.5L5 15.5a.8.8 0 0 1 0-1zM10 9.5l5 5"/>', pick: '<path d="m12 4 2.3 4.9 5.2.7-3.8 3.7.9 5.3L12 16.1l-4.6 2.5.9-5.3-3.8-3.7 5.2-.7z"/>', card: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 14h16M8 16.5h4"/>', col: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 4v16M12 12h8"/>' };
function toolUI() { for (const [k, n, f, off] of [['era', '擦路人', doErase], ['pick', '挑照片', doPick, items.filter(i => !i.made).length < 2], ['card', '做卡片', doCard], ['col', '拼图', doCollage, items.length < 2]]) { if (off) continue; const b = document.createElement('button'); b.className = 'tool'; b.innerHTML = `<i><svg class="i" viewBox="0 0 24 24">${ICO[k]}</svg></i><span></span>`; b.querySelector('span').textContent = n; b.onclick = f; $('styles').append(b); } }
const addMade = async (b, px, msg) => { const it = { id: Date.now() + Math.random(), src: b, out: b, set: { ...prefs(), cut: 'raw' }, shot: 'auto', keep: 0, rect: null, style: null, px, autoKey: 'pro', rank: [], made: true }; it.url = URL.createObjectURL(b); items.push(it); keep(it); badge(); cur = it; viewUI(); tip(msg); }, calm = () => { if (stream) closeCam(); }; // 擦图要用不少内存，先把相机关掉
async function doErase() { const it = cur; if (!it || !ai) return tip('AI 正在准备，马上好'); await chain; calm(); if (cache) { drop(cache.p); cache = null; } eraser(it, { load, ai: () => ai, orig: it.src, done: async (b, hs, back) => { if (back) { it.src = b; delete it.src0; } else { it.src0 ||= it.src; it.src = b; } it.live = false; if (it.nid) delete it.nid; it.mov = null; it.small = null; it.cuts = null; it.pros = null; it.prosBusy = false; if (hs) it.heads = hs.length > 1 ? hs.map(({ s, x, y, w, h, e, m, turn }) => ({ s, x, y, w, h, e, m, turn })) : null; cache = null; if (cur !== it) return keep(it); await edit({}, true); tip(back ? '已经恢复原图' : '路人擦掉了。想恢复，再点“擦路人”'); } }); }
async function doPick() { if (!ai) return tip('AI 正在准备，马上好'); await chain; calm(); picker(items, { load, ai: () => ai, lab, keep, save: L => saveItems(L), drop: async L => { for (const it of L) { const i = items.indexOf(it); if (i < 0) continue; await dbDo('readwrite', s => s.delete(it.id)); URL.revokeObjectURL(it.url); items.splice(i, 1); } badge(); }, open: t => { if (!items.includes(cur)) cur = items[items.length - 1]; if (!cur) return leave(); viewUI(); if (t) tip(t); } }); }
async function doCard() { const it = cur; if (!it) return; await chain; cards(it, { load, ai: () => ai || {}, store, done: (b, px) => addMade(b, px, '做好了，点“保存照片”存到手机') }); }
/* 给正在看的照片打分 */
let scT = 0; function scUI() { const b = $('scB'), it = cur; clearTimeout(scT); if (it.made || !cfg.score) { b.hidden = true; return; } const ok = it.sc && it.scOf === it.out.size; b.hidden = !ok; if (ok) { b.innerHTML = '<b></b><span>分</span>'; b.firstChild.textContent = it.sc.n; b.classList.toggle('bad', !!it.sc.junk); return; } scT = setTimeout(() => { chain = chain.then(async () => { if (cur !== it || !ai || $('view').hidden || it.scOf === it.out.size) return; try { await rate(it, { load, ai: () => ai, lab }); keep(it); } catch (e) { console.warn('rate', e.message); } if (cur === it) scUI(); }); }, 900); }
$('scB').onclick = () => { const q = cur?.sc, box = $('adv'); if (!q) return; if (!box.hidden) { box.hidden = true; return; } box.innerHTML = ''; const d = document.createElement('div'); d.className = 'r'; for (const [L, c] of [[q.good, ''], [q.bad, 'no']]) for (const t of L) { const e = document.createElement('span'); e.textContent = (c ? '' : '✓ ') + t; e.className = c; d.append(e); } const h = document.createElement('b'); h.textContent = q.junk ? '这张建议重拍。' : q.n >= 90 ? '很出片！' : q.n >= 80 ? '拍得不错。' : '还可以更好。'; if (!q.good.length && !q.bad.length) { const e = document.createElement('span'); e.textContent = '✓ 没有大毛病'; d.append(e); } box.append(d, h); box.hidden = false; };
const doCollage = () => maker(items, load, async c => { const b = await toBlob(c, .94), it = { id: Date.now() + Math.random(), src: b, out: b, set: { ...prefs(), cut: 'raw' }, shot: 'auto', keep: 0, rect: null, style: null, px: c.width * c.height, autoKey: 'pro', rank: [], made: true }; it.url = URL.createObjectURL(b); c.width = 0; items.push(it); keep(it); badge(); cur = it; viewUI(); tip('拼好了，点“保存照片”存到手机'); });
const tip = t => { $('tip').textContent = t; };
let saver; if (inClaude) window.claude.use('downloads').catch(() => null).then(d => { saver = d; });
const fileName = it => { const d = new Date(Math.floor(it.id)), z = n => String(n).padStart(2, '0'); return `chupian_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}_${items.indexOf(it) + 1}.jpg`; };
const b64 = b => new Promise((r, j) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.onerror = j; f.readAsDataURL(b); });
const more = it => [...(cfg.raw && it.src !== it.out ? [[it.src, fileName(it).replace('.jpg', lang === 'en' ? '_original.jpg' : '_底片.jpg')]] : []), ...(it.mov ? [[it.mov, fileName(it).replace('.jpg', /mp4/.test(it.mov.type) ? '.mp4' : '.webm')]] : [])];
// 苹果 App：直接进手机相册；实况照片把前后几秒的画面一起存，底片存相机拍到的最大原图
async function toAlbum(it) {
  const raw = it.set.cut === 'raw', name = fileName(it), r = await saveIOS({ name, data: await b64(it.out), id: it.nid || '', live: !!it.live && !it.set.rot && !it.set.ang, part: raw ? [0, 0, 1, 1] : it.part || [0, 0, 1, 1], flip: !!it.flip, raw: !!cfg.raw && !raw && !!it.nid });
  if (r.ok && cfg.raw && !raw && it.src !== it.out && !r.raw) await saveIOS({ name: 'src_' + name, data: await b64(it.src), id: '', live: false, part: [0, 0, 1, 1], flip: false, raw: false }); return r;
}
const NOALBUM = '没有相册权限。到 iPhone 的 设置 → 出片相机，把“照片”打开'; let autoQ = Promise.resolve();
const autoSave = it => { autoQ = autoQ.then(async () => { if (it.saved || !items.includes(it)) return; const out = it.out, r = await toAlbum(it); if (r.ok) { if (it.out === out) { it.saved = true; keep(it); if (cur === it && !$('view').hidden) { tip(LONG() + pxNote(it)); allUI(); } } } else if (r.why === 'denied' && !autoSave.told) { autoSave.told = true; cfg.auto = false; if (!$('view').hidden) tip(NOALBUM); else if (S) { $('say').textContent = NOALBUM; $('say').hidden = false; } } }).catch(e => console.warn('auto', e.message)); };
async function saveItems(list) {
  const ok = n => { list.forEach(it => { it.saved = true; keep(it); }); tip(n); allUI(); };
  try {
    if (ios) { await autoQ; list = list.filter(it => !it.saved); if (!list.length) return tip('已经在手机相册里了'); tip('正在存到相册…'); for (const it of list) { const r = await toAlbum(it); if (!r.ok) return tip(r.why === 'denied' ? NOALBUM : '没有存成功，再试一次'); } buzz('ok'); return ok(list.length > 1 ? `${list.length} 张都已存到相册` : '已存到相册'); }
    if (native) { for (const it of list) { if (!native.save(fileName(it), await b64(it.out))) return tip('没有存成功。如果弹出了存储权限，点允许后再保存一次'); for (const [b, n] of more(it)) if (/jpg$/.test(n)) native.save(n, await b64(b)); } return ok(list.length > 1 ? `${list.length} 张都已存到相册` : '已存到相册'); }
    if (inClaude) { if (!saver) return tip('长按上面的照片，选“存储到照片”或“下载图片”'); await saver.save({ filename: fileName(list[0]), data: list[0].out }); return ok('已保存。想放进相册，也可以长按照片再存一次'); }
    const files = list.flatMap(it => [[it.out, fileName(it)], ...more(it)]).map(([b, n]) => new File([b], n, { type: b.type || 'image/jpeg' }));
    if (iOS && navigator.canShare?.({ files })) { await navigator.share({ files }); return ok('选“存储图像”就会进相册'); }
    for (const f of files) { const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 20000); await sleep(350); } ok('已保存，在相册或“下载”文件夹里');
  } catch (e) { if (e.name !== 'AbortError') tip(native || ios ? '没有存成功，再试一次' : '长按上面的照片，选“存储到照片”或“下载图片”'); }
}
$('save').onclick = () => { if (from === 'plan' && plan) return nextShot(); if (cur) saveItems([cur]); };
const unsaved = () => items.filter(it => !it.saved); const allUI = () => { const n = unsaved().length; $('all').hidden = inClaude || !n || (items.length < 2 && from !== 'plan'); $('all').textContent = n > 1 ? `全部保存（${n}）` : '保存'; };
$('all').onclick = () => saveItems(unsaved());
$('guide').onclick = () => { $('guide').classList.remove('intro'); $('guide').classList.toggle('big'); };
$('poseB').onclick = () => { if (!S?.busy) { S.first = false; pose1(true); } };
let sure = 0; $('del').onclick = () => { if (!cur) return; if (Date.now() - sure > 2500) { sure = Date.now(); return tip('再点一次删除这张'); } sure = 0; const i = items.indexOf(cur); dbDo('readwrite', s => s.delete(cur.id)); URL.revokeObjectURL(cur.url); items.splice(i, 1); badge(); tip('已删除'); cur = items[Math.min(i, items.length - 1)]; cur ? viewUI() : leave(); };
function leave() { if (from === 'plan' && plan) return openPlan(plan.k, plan.i); if (stream) { show('cam'); S.wait = performance.now() + 1500; S.busy = false; S.hold = 0; running = true; layout(); phase('look'); loop(); } else show('home'); }
$('back').onclick = leave; $('more').onclick = () => { if (from === 'plan' && plan) again(); else if (stream) leave(); else if (from === 'vid') { show('home'); $('vid2').click(); } else if (easy) show('home'); else { show('home'); openCam(); } };

$('adv').onclick = () => { $('adv').hidden = true; };
function review(c, mm) { // 像摄影师一样看一眼：四项打勾，只说最该改的一处
  const spec = plan ? PLACES[plan.k].shots[plan.i] : null, r = critique(c, lab, spec, mm), box = $('adv'); box.innerHTML = '';
  if (r.rows.length) { const d = document.createElement('div'); d.className = 'r'; for (const q of r.rows) { const e = document.createElement('span'); e.textContent = (q.ok ? '✓ ' : '改 ') + q.t; if (!q.ok) e.className = 'no'; d.append(e); } box.append(d); }
  const h = document.createElement('b'); h.textContent = r.fix ? (r.ok ? '可以了。再好一点：' : '再来一张：') : '这张很好，过！'; box.append(h, r.fix || (spec ? '去拍下一个镜头。' : '')); box.hidden = false; if (plan) { plan.pass = r.ok; if (r.ok) markDone(); } return r;
}
/* ---------- 摄影师带你拍 ---------- */
let plan = null; const doneMap = store.get('done', {}), markDone = () => { doneMap[vidOf(plan.k, plan.i)] = Date.now(); store.set('done', doneMap); };
const isDone = (k, i) => Date.now() - (doneMap[vidOf(k, i)] || 0) < 12 * 36e5; // 半天内拍过的打勾
$('places').innerHTML = HOME.map(k => `<button data-k="${k}">${thumb(k)}<span>${PLACES[k].name}<small>${PLACES[k].shots.length}</small></span></button>`).join('');
$('ownP').onclick = () => { const o = $('places').hidden; $('places').hidden = !o; $('ownP').setAttribute('aria-expanded', o); $('ownP').textContent = o ? '收起来' : '想自己选拍法'; if (o) $('places').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
$('places').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; let i = PLACES[k].shots.findIndex((_, j) => !isDone(k, j)); openPlan(k, i < 0 ? 0 : i); };
function openPlan(k, i) {
  if (stream) closeCam(); if (S) S.spec = null; plan = { k, i }; const p = PLACES[k], q = p.shots[i]; show('plan'); $('plan').scrollTop = 0; $('pname').textContent = p.name; $('pt').textContent = q.title; $('smp').innerHTML = sample(k, i) + '<span>点开给她看</span>'; $('set').innerHTML = setup(k, i);
  $('pl').innerHTML = [['拍', FRAME[q.shot]], ['手机', CAM[q.cam]], ['镜头', q.lens.replace('x', ' 倍')], ['距离', q.steps + ' 步'], ...(q.shot === 'close' ? [] : [['位置', placeOf(q.st, q)]]), ['光', LIGHT[q.light]]].map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join('');
  $('why').textContent = q.why; $('her').textContent = q.her; $('you').textContent = q.you; $('sunT').textContent = i === 0 ? lightNow(k) : ''; $('sunT').hidden = i !== 0;
  if ($('dots').dataset.k !== k) { $('dots').dataset.k = k; $('dots').innerHTML = p.shots.map((q, j) => `<button data-i="${j}" aria-label="第 ${j + 1} 个镜头">${sample(k, j, 1)}<b></b><span>${q.title}</span></button>`).join(''); }
  [...$('dots').children].forEach((e, j) => { e.setAttribute('aria-current', j === i); e.classList.toggle('ok', isDone(k, j)); if (j === i) requestAnimationFrame(() => { $('dots').scrollLeft = e.offsetLeft - ($('dots').clientWidth - e.offsetWidth) / 2; }); });
}
function planUI() { const e = $('shotB'), alt = !live && easy; e.querySelector('span').textContent = live ? '开始拍' : alt ? '不登录，直接拍' : '拍这一张'; e.className = 'b big ' + (alt ? 'sec' : 'pri'); $('shoot').classList.toggle('alt', alt); $('ownB').hidden = !live; $('liveB').hidden = !alt; $('liveB').querySelector('span').textContent = '开始拍 · 实时引导'; } planUI();
$('liveB').onclick = () => openCam({ spec: PLACES[plan.k].shots[plan.i] });
$('shotB').addEventListener('click', e => { if (!live) return; e.preventDefault(); openCam({ spec: PLACES[plan.k].shots[plan.i] }); });
const again = () => { const spec = PLACES[plan.k].shots[plan.i]; if (stream && S?.spec) { begin(spec); loop(); } else openPlan(plan.k, plan.i); };
const nextShot = () => openPlan(plan.k, (plan.i + 1) % PLACES[plan.k].shots.length);
$('dots').onclick = e => { const b = e.target.closest('button'); if (b) openPlan(plan.k, +b.dataset.i); };
$('planN').onclick = nextShot; $('planX').onclick = () => { plan = null; show('home'); };
$('smp').onclick = () => { const q = PLACES[plan.k].shots[plan.i]; $('big').innerHTML = sample(plan.k, plan.i) + '<p></p>'; $('big').querySelector('p').textContent = q.her; $('big').hidden = false; say(vidOf(plan.k, plan.i)); }; $('big').onclick = () => { $('big').hidden = true; };
async function importFiles(fs, el = $('pickL'), shotBySys) {
  fs = [...fs]; if (!fs.length) return; warn(''); const old = el.querySelector('span').textContent; $('adv').hidden = true; let last, bad = 0;
  for (let i = 0; i < fs.length; i++) { el.querySelector('span').textContent = ai ? `正在修图 ${i + 1} / ${fs.length}` : '正在准备 AI，稍等…'; await ready; if (!ai) break; el.querySelector('span').textContent = ai.hq === undefined ? '第一次要多等一会儿…' : fs.length > 1 ? `正在出片 ${i + 1} / ${fs.length}` : '正在出片…'; await sleep(40); try { const im = await load(fs[i]), k = Math.min(1, SRC() / Math.max(im.naturalWidth, im.naturalHeight)), c = clone(im, im.naturalWidth * k, im.naturalHeight * k); last = await develop(c, { keep: .62 }); if (shotBySys) review(c, await focal(fs[i])); c.width = 0; } catch (e) { console.error(e); if (rescue(e)) return; bad++; } }
  el.querySelector('span').textContent = old; if (bad) warn(`有 ${bad} 张打不开，换成 JPG 格式再试。`); if (last) { from = shotBySys && plan ? 'plan' : 'home'; openView(last); }
}
/* ---------- 自动拍：录一段，自动挑最好的几张 ---------- */
const until = (el, ev, ms) => new Promise(r => { const t = setTimeout(() => r(false), ms); el.addEventListener(ev, () => { clearTimeout(t); r(true); }, { once: true }); });
async function autoPick(file) {
  const el = plan ? $('recB') : $('vidL'), sp = el.querySelector('span'), br = el.querySelector('i'), old = sp.textContent, step = (t, p) => { sp.textContent = t; br.style.width = p * 100 + '%'; }; warn(''); step(ai ? '正在看视频…' : '正在准备 AI，稍等…', 0); await ready; if (!ai) return;
  const v = document.createElement('video'), u = URL.createObjectURL(file); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.append(v); v.src = u; v.load();
  try {
    if (!v.videoWidth) await until(v, 'loadeddata', 15000); try { await v.play(); v.pause(); } catch { } if (!v.videoWidth) throw new Error('video');
    let D = v.duration; if (!isFinite(D)) { v.currentTime = 1e6; await until(v, 'seeked', 4000); D = v.duration; if (!isFinite(D)) D = v.currentTime; }
    const at = async t => { const w = until(v, 'seeked', 3000); v.currentTime = Math.min(Math.max(.02, t), Math.max(.03, D - .04)); await w; await sleep(12); }, grab = L => { const k = Math.min(1, L / Math.max(v.videoWidth, v.videoHeight)); return clone(v, v.videoWidth * k, v.videoHeight * k); };
    const n = Math.round(Math.min(36, Math.max(8, D / .35))), all = []; let light = {};
    for (let i = 0; i < n; i++) { const t = D * (i + .5) / n; await at(t); const c = grab(1280), r = lab.score(c); all.push({ t, sc: r.sc, eyes: r.eyes }); c.width = 0; step('正在挑最好看的…', .1 + .5 * i / n); }
    // 挑分高的，而且彼此错开，不要几张一模一样
    const gap = Math.max(.7, D / 9), good = []; for (const f of [...all].sort((a, b) => b.sc - a.sc)) { if (f.sc < 0 || (good.length && f.sc < good[0].sc - 2.6)) break; if (good.every(g => Math.abs(g.t - f.t) >= gap)) good.push(f); if (good.length >= 4) break; }
    if (!good.length) { warn('这段视频里没认出人。让她离近一点、正对镜头，再录一段。'); if (plan) { $('sunT').hidden = false; $('sunT').textContent = $('warn').textContent; } return; }
    const firstNew = items.length; step(ai.hq === undefined ? '第一次要多等一会儿…' : '正在出片…', .62);
    for (let i = 0; i < good.length; i++) { const fr = []; for (const d of [-.09, 0, .09]) { await at(good[i].t + d); fr.push(grab(2560)); } const b = lab.pickBest(fr); step(`正在出片 ${i + 1} / ${good.length}`, .62 + .38 * i / good.length); await sleep(30); const keep1 = clone(b.c, b.c.width, b.c.height); fr.forEach(f => { f.width = 0; }); await develop(keep1, { keep: .62 }); if (!i) review(keep1); keep1.width = 0; }
    from = plan ? 'plan' : 'vid'; const tipHTML = $('adv').hidden; openView(items[firstNew] || items[items.length - 1]); if (!tipHTML) $('adv').hidden = false; tip(`从 ${Math.round(D)} 秒里挑了 ${good.length} 张，左右点小图看`);
  } catch (e) { console.error(e); if (rescue(e)) return; warn('这段视频打不开。用手机自带相机录，10 秒左右，再试一次。'); }
  finally { v.removeAttribute('src'); v.load(); v.remove(); URL.revokeObjectURL(u); step(old, 0); }
}
$('vid2').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) autoPick(f); };
$('pick').onchange = e => { plan = null; importFiles([...e.target.files]); e.target.value = ''; };
$('sys').onchange = e => { importFiles([...e.target.files], $('shotB'), true); e.target.value = ''; };

/* ---------- 按钮 ---------- */
$('go').onclick = () => { plan = null; openCam(); }; $('camX').onclick = () => { closeCam(); S?.spec && plan ? openPlan(plan.k, plan.i) : show('home'); };
let counting = 0; async function countdown(n) { const me = ++counting, e = $('cd'); e.hidden = false; for (let i = n; i > 0; i--) { e.textContent = i; say('click'); S.hold = 0; S.wait = performance.now() + 1500; await sleep(1000); if (me !== counting || !running) { e.hidden = true; return false; } } e.hidden = true; counting = 0; return true; }
$('meB').onclick = joinStart;
$('shut').onclick = async () => { if (!S || S.busy) return; if (counting) { counting = 0; $('cd').hidden = true; return; } if (cfg.timer && !await countdown(cfg.timer)) return; if (!S.busy && running) { S.hold = 0; shoot(); } };
/* 摄影师和设置 */
const torchOK = () => { try { return !!stream?.getVideoTracks()[0]?.getCapabilities?.().torch; } catch { return false; } };
const ROWS = () => [
  { k: 'who', name: '拍什么', note: '自动：有人就拍人，没人就拍风景', opts: [['auto', '自动'], ['man', '只拍人'], ['land', '只拍风景']] },
  { k: 'strip', name: '显示滤镜条', note: '关着时软件自己调色，拍完也能改' },
  { k: 'ratio', name: '照片比例', opts: Object.keys(RATIO).map(k => [k, k]) },
  { k: 'timer', name: '倒计时', opts: [[0, '关'], [3, '3 秒'], [5, '5 秒'], [10, '10 秒']] },
  { k: 'fav', name: '喜欢的滤镜风格', note: 'AI 推荐滤镜时，先推这一类', opts: Object.entries(FAV).map(([k, v]) => [k, v[0]]) },
  { k: 'torch', name: '补光灯', note: mirror ? '自拍时，屏幕会亮一下给脸补光' : torchOK() ? '拍的时候一直亮着' : '这台手机的后置灯不支持，自拍可以用' },
  { k: 'level', name: '水平仪', note: '中间的线变绿，手机就端平了。也会报手机放多高' },
  { k: 'grid', name: '九宫格线' },
  { k: 'touch', name: '点屏幕就拍', note: '关着的时候，点哪里就围着哪里构图' },
  ios ? { k: 'clip', name: '实况照片', note: '存到相册后，长按照片会动' } : { k: 'clip', name: '动态短片', note: '每张照片再带一段几秒的小视频' },
  ...(ios ? [{ k: 'auto', name: '拍完自动存到相册', note: '不用再一张一张点保存' }] : []),
  { k: 'raw', name: '保存时带上底片', note: ios ? '相机拍到的最大原图也存一张，手机支持就是 4800 万像素' : '修好的和原来的各存一张' },
  { k: 'size', name: '成片大小', note: ios ? '高清约 1200 万像素，修图慢一点；手机内存不够会自动用标准' : '高清约 970 万像素，修图慢一点；手机内存不够会自动用标准', opts: [['std', '标准'], ['hd', '高清']] },
  { k: 'ghost', name: '姿势轮廓', note: '把该摆的姿势半透明叠在画面上，照着套进去' },
  { k: 'score', name: '照片打分', note: '拍完给每张照片打分，点分数看原因' },
  { k: 'coach', name: '摄影师提醒', note: '拍之前提醒光线、姿势和表情' },
  { k: 'direct', name: '打开软件直接进相机', note: '不用先点首页的按钮' },
  { k: 'sound', name: '语音提示' },
  { k: 'lang', name: '语言 Language', opts: [['zh', '中文'], ['en', 'English']] }
].map(r => ({ ...r, get: () => r.k === 'sound' ? sound : r.k === 'lang' ? lang : cfg[r.k] }));
async function onSet(k, v) {
  if (k === 'lang') { if (v !== lang) setLang(v); return v; }
  if (k === 'sound') { $('snd').click(); return sound; }
  if (k === 'torch' && !mirror) { if (!torchOK()) return false; try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: v }] }); } catch { return false; } }
  if (k === 'level' && v && !await startTilt(true)) { setCue('没有允许“动作与方向”，水平仪用不了'); return false; }
  if (k === 'clip' && v && !ios && !Clip.ok) return false;
  cfg[k] = v; saveCfg(); if (ios && k === 'clip') setLive(v); if (!S) return v; if (k === 'strip') $('films').hidden = !v; if (k === 'who' && !S.busy && running) { S.look = null; $('sheet').hidden = true; begin(null); loop(); return v; } if (k === 'ratio') { S.rs = S.gt = 0; S.T = null; if (S.kind === 'scene' && !S.busy) phase('look'); } if (k === 'fav') { S.look = null; S.rank = rankOf({ st: mood(small), body: S.kind === 'person' }); S.auto = S.rank[0]; filmUI(); } return v;
}
$('lang').textContent = lang === 'en' ? '中文' : 'English'; $('lang').onclick = () => setLang(lang === 'en' ? 'zh' : 'en');
$('setB').onclick = () => sheet($('sheet'), ROWS(), onSet);
$('auto').onclick = () => { auto = !auto; $('auto').setAttribute('aria-checked', auto); };
$('flip').onclick = async () => { facing = facing === 'user' ? 'environment' : 'user'; hdOK = true; try { await startStream(); begin(S?.spec || null); } catch { facing = facing === 'user' ? 'environment' : 'user'; startStream().catch(() => { closeCam(); show('home'); }); } };
$('thumb').onclick = $('pop').onclick = () => { if (items.length && S?.busy) { S.want = true; return; } if (items.length) { running = false; saying++; au.pause(); $('pop').hidden = true; openView(items[items.length - 1]); } };
$('aiB').onclick = () => { if (!S || S.busy) return; S.phase === 'guide' || S.phase === 'lock' ? another() : S.phase !== 'scan' && scan(); };
$('ov').onclick = e => { if (!$('sheet').hidden) { $('sheet').hidden = true; return; } if (!S || S.busy || S.phase === 'scan') return; if (cfg.touch) return $('shut').click(); if (S.spec) return; const r = ov.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; const B = S.seen > 2 && S.body, X = (mirror ? 1 - x : x) * vid.videoWidth, Y = y * vid.videoHeight; if (B && X > B.minX - B.d * 2 && X < B.maxX + B.d * 2 && Y > B.headTop - B.d * 2) { S.subj = false; return scan(); } S.subj = true; if (ios) focus(mirror ? 1 - x : x, y); scan([mirror ? 1 - x : x, y]); }; // 点一下想拍的东西，就围着它构图
// 切到别的 App 再回来，相机可能已经被系统收走，重新打开
let hid = 0; document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hid = performance.now(); return; } const t = stream?.getVideoTracks()[0];
  if (t && (t.readyState === 'ended' || t.muted || (hid && performance.now() - hid > 1500))) startStream().then(() => { if (S) { if (S.spec) zoomTo(LENS(S.spec)); S.busy = false; S.wait = performance.now() + 1500; } layout(); }).catch(() => { closeCam(); show('home'); });
});
// 安卓返回键：照片 → 相机 → 首页 → 退出
window.__back = () => { if (!$('plan').hidden) { if (!$('big').hidden) $('big').hidden = true; else { plan = null; show('home'); } return true; } for (const k of ['era', 'pck', 'card']) if (!$(k).hidden) { $(k + 'X').click(); return true; } for (const k of ['crop', 'col', 'sheet']) if (!$(k).hidden) { $(k).hidden = true; return true; } if (!$('view').hidden) { leave(); return true; } if (!$('cam').hidden) { $('camX').click(); return true; } return false; };
if (iOS && !inClaude && !standalone && !ios) { $('add').hidden = false; }
try { const t = JSON.parse(sessionStorage.getItem('cp_plan') || 'null'); sessionStorage.removeItem('cp_plan'); if (easy && t && Date.now() - t[0] < 6e5 && PLACES[t[1]]?.shots[t[2]]) openPlan(t[1], t[2]); } catch { } // 登录完回来，接着拍刚才那个镜头
window.__cam = () => { if (S?.busy || !$('cam').hidden) return; for (const k of ['crop', 'col']) $(k).hidden = true; if (stream) { from = 'cam'; plan = null; return leave(); } plan = null; show('home'); openCam(); }; // 安卓下拉开关、图标长按菜单
if (live && !inClaude && (location.hash === '#cam' || (cfg.direct && !location.hash))) { history.replaceState(null, '', location.pathname); ready.then ? setTimeout(() => window.__cam(), 60) : 0; }
window.__shutter = () => { if (!$('cam').hidden && $('sheet').hidden) $('shut').click(); }; // 苹果 App：音量键、相机按钮当快门
window.__cp = { get where() { return where; }, get S() { return S; }, get items() { return items; }, ready };
