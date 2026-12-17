/* عامل الخدمة: بيخزّن هيكل التطبيق وصفحات المواد، فالتطبيق بيفتح من غير نت. */
var PREFIX = 'gh-faresdief-vocab-self-test::';
var V = PREFIX + 'shell-v10';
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

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') { return; }
  var url = new URL(req.url);
  if (url.origin !== location.origin) { return; }
  /* الصفحات: نجيب الجديد من الشبكة، ولو مفيش نت نرجع النسخة المخزّنة. */
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') >= 0) {
    e.respondWith(fetch(req).then(function (r) { return cachePut(req, r); }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (r) {
        return r || caches.match('index.html', { ignoreSearch: true });
      });
    }));
    return;
  }
  /* الملفات: نعرض المخزّن فورًا ونحدّثه في الخلفية. */
  /* الصفحات بتطلب الملفات بأسئلة نسخة (?v=...)، والمخزَّن بالمسار المجرد،
     فبنقبل المطابقة بتجاهل سؤال النسخة، وإلا الأوفلاين بيرجع صفحة فاضية. */
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    var net = fetch(req).then(function (r) { return cachePut(req, r); }).catch(function () { return hit; });
    return hit || net;
  }));
});
