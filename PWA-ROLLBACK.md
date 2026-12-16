# الرجوع عن عامل الخدمة (PWA)

عامل الخدمة المسجَّل بيفضل شغّالًا على أجهزة الطلاب حتى لو شيلنا سطر التسجيل من الصفحات.
الرجوع الصح: استبدال ملف `sw.js` نفسه (نفس المسار) بنسخة بتلغي التسجيل وتمسح كاشات المشروع،
ثم نشر الصفحات من غير سطر التسجيل.

```js
/* sw.js — نسخة رجوع: تلغي التسجيل وتمسح كاشات المشروع فقط */
var PREFIX = 'gh-faresdief-vocab-self-test::';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) {
      return k.indexOf(PREFIX) === 0 ? caches.delete(k) : null;
    }));
  }).then(function () { return self.registration.unregister(); }));
});
```

بعد النشر: أي جهاز بيفتح الموقع مرة وهو متصل بيجيب النسخة الجديدة ويلغي التسجيل،
والكاشات القديمة بتتمسح. الأجهزة اللي مش بتفتح الموقع تفضل عليها النسخة القديمة لحد أول زيارة.
