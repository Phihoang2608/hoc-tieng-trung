// Đổi V mỗi lần cập nhật app để máy tải bản mới
const V = 'gautruc-4';
const CORE = ['./', 'index.html', 'style.css?v=4', 'js/data.js?v=4', 'js/b16.js?v=4', 'js/py.js?v=4', 'js/app.js?v=4', 'lib/hanzi-writer.min.js', 'lib/pinyin-pro.js', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== 'gautruc-chars').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Nét chữ: lưu lâu dài
  if (u.pathname.includes('/chars/') || u.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.open('gautruc-chars').then(c => c.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  if (u.origin !== location.origin) return;
  // Trang và mã: mạng trước, mất mạng thì dùng bản đã lưu
  e.respondWith(fetch(e.request).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(e.request, cp)); return res; }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
