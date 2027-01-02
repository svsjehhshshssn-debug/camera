// 第一次打开后把软件存进手机，以后秒开，没网也能记。文件一变版本号就变，下次打开自动更新
const V = 'zhangben-d587157501', FILES = ["app.js", "icon-180.png", "icon-192.png", "icon-512.png", "index.html", "manifest.webmanifest", "num.woff2", "parse.js", "rough.txt", "sync.js", "translate.js", "vendor/qrcode.js", "vendor/secp256k1.js", "words.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(['./', ...FILES].map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('zhangben-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
