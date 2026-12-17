/* عامل الخدمة: بيخلي أحدث نسخة توصل للزائر على طول، والكاش شغّال للوضع من غير نت.
   الصفحات وملفات الأسئلة والأكواد بتتجاب من الشبكة الأول، بطلب بيتأكد من السيرفر
   إن الملف اتغيّر ولا لأ، والكاش هو البديل لو مفيش نت.
   الخطوط والأيقونات بس هي اللي بتتجاب من الكاش الأول لأنها ما بتتغيّرش أبدًا. */
var PREFIX = 'gh-faresdief-vocab-self-test::';
var V = PREFIX + 'shell-v12';
var SHELL = [
  "index.html",
  "about.html",
  "arabic.html",
  "english-drills.html",
  "english.html",
  "french.html",
  "spanish.html",
  "chinese.html",
  "italian.html",
  "math.html",
  "chemistry.html",
  "physics.html",
  "history.html",
  "psych.html",
  "prog.html",
  "accounting.html",
  "business.html",
  "engine.css",
  "theme.css",
  "drills.css",
  "fonts.css",
  "engine.js",
  "theme.js",
  "drills.js",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "apple-touch-icon.png",
  "favicon-32.png",
  "cairo-arabic-400.woff2",
  "cairo-latin-400.woff2",
  "cairo-latin-ext-400.woff2",
  "acc-en-u1.js",
  "acc-u1.js",
  "ar-u1.js",
  "bizadm-en-u1.js",
  "bizadm-u1.js",
  "chem-en-u1.js",
  "chem-u1.js",
  "eng-u1.js",
  "es-u1.js",
  "fr-u1.js",
  "hist-u1.js",
  "it-u1.js",
  "math-en-u1.js",
  "math-u1.js",
  "phys-en-u1.js",
  "phys-u1.js",
  "prog-en-u1.js",
  "prog-u1.js",
  "psy-u1.js",
  "zh-u1.js"
];

/* ملفات ما بتتغيّرش: صور وأيقونات وخطوط. دي بتتجاب من الكاش على طول. */
var IMMUTABLE = /\.(?:woff2?|png|jpe?g|gif|svg|ico|webp)$/i;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  /* بنمسح كاشات المشروع ده بس: التخزين مش معزول لكل مشروع على نفس الدومين،
     فمسح أي كاش تاني ممكن يضرب مشروعًا آخر على faresdief.github.io. */
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) {
      if (k === V) { return null; }
      if (k.indexOf(PREFIX) !== 0) { return null; }
      return caches.delete(k);
    }));
  }).then(function () { return self.clients.claim(); }));
});

function cachePut(req, res) {
  if (!res || !res.ok || res.type === 'opaque') { return res; }
  var copy = res.clone();
  caches.open(V).then(function (c) { c.put(req, copy); });
  return res;
}

function isPage(req) {
  return req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') >= 0;
}

/* الكاش الأول: الخطوط والأيقونات، لأنها ما بتتغيّرش. */
function cacheFirst(req) {
  return caches.match(req, { ignoreSearch: true }).then(function (hit) {
    if (hit) { return hit; }
    return fetch(req).then(function (res) { return cachePut(req, res); });
  });
}

/* الشبكة الأول: كل حاجة بتتغيّر. الطلب بيتخطّى كاش المتصفح وبيتأكد من السيرفر،
   فلو الملف اتغيّر بيرجع النسخة الجديدة من أول تحميل. ولو مفيش نت بنرجع الكاش. */
function networkFirst(req) {
  var ask = new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' });
  return fetch(ask).then(function (res) {
    if (res && res.ok) { return cachePut(req, res); }
    return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || res; });
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) { return hit; }
      if (isPage(req)) { return caches.match('index.html', { ignoreSearch: true }); }
      return Response.error();
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') { return; }
  var url = new URL(req.url);
  if (url.origin !== location.origin) { return; }
  if (IMMUTABLE.test(url.pathname)) { e.respondWith(cacheFirst(req)); return; }
  e.respondWith(networkFirst(req));
});
