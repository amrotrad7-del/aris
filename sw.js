/* آريس — عامل الخدمة: بيخلي التطبيق يشتغل بدون إنترنت */
const CACHE = 'aris-v12';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './favicon-64.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS).catch(() => c.add('./index.html')))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // ملف النسخة: شبكة فقط، ممنوع ينخدم من الكاش أبداً (حتى يعرف التحديث)
  if (new URL(req.url).pathname.endsWith('/version.json')) {
    e.respondWith(fetch(req, {cache:'no-store'}));
    return;
  }

  // لا نتدخّل بطلبات غير نفس الأصل (مثل نداء واجهة Anthropic)
  if (new URL(req.url).origin !== self.location.origin) return;

  // الصفحة نفسها: الشبكة أولاً ليوصلك أي تحديث، والكاش احتياط
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // باقي الملفات: الكاش أولاً
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() => hit))
  );
});
