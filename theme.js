/* الوضع الليلي والنهاري.
   ثلاثة أحوال: تلقائي (لا شيء محفوظ، يتبع الجهاز)، نهاري مثبّت، ليلي مثبّت.
   الضغطة الأولى على الزر تبدّل ما تراه، والثانية تبدّل العكس، والثالثة ترجع للتلقائي. */
(function () {
  'use strict';
  var KEY = 'bac-color-mode';
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var embedded = false;
  try { embedded = window.self !== window.top; } catch (e) { embedded = true; }

  function stored() {
    try { var v = localStorage.getItem(KEY); return (v === 'light' || v === 'dark') ? v : null; }
    catch (e) { return null; }
  }
  function sysMode() { return (mq && mq.matches) ? 'dark' : 'light'; }
  function eff() { return stored() || sysMode(); }
  function save(m) {
    try {
      if (m === 'light' || m === 'dark') { localStorage.setItem(KEY, m); }
      else { localStorage.removeItem(KEY); }
    } catch (e) {}
  }

  var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function label(m, auto) {
    var cur = (m === 'dark') ? 'الوضع الليلي' : 'الوضع النهاري';
    return cur + (auto ? ' تلقائي حسب الجهاز' : ' مثبّت') + ' — اضغط للتبديل';
  }

  function paint() {
    var m = eff(), s = stored();
    root.setAttribute('data-mode', m);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      if (!meta.hasAttribute('data-light')) { meta.setAttribute('data-light', meta.getAttribute('content') || '#eef1f7'); }
      var dark = meta.getAttribute('data-dark') || '#0f1218';
      meta.setAttribute('content', (m === 'dark') ? dark : meta.getAttribute('data-light'));
    }
    var b = document.getElementById('modebtn');
    if (b) {
      b.setAttribute('data-auto', s ? '0' : '1');
      b.setAttribute('data-stop', s ? ((m === 'dark') ? '2' : '0') : '1');
      b.setAttribute('aria-pressed', (m === 'dark') ? 'true' : 'false');
      b.setAttribute('aria-label', label(m, !s));
      b.setAttribute('title', label(m, !s));
    }
    if (!embedded) {
      var fr = document.querySelectorAll('iframe');
      for (var i = 0; i < fr.length; i++) {
        try { fr[i].contentWindow.postMessage({ bacMode: m }, '*'); } catch (e) {}
      }
    }
  }

  function next() {
    var s = stored();
    if (!s) { save((eff() === 'dark') ? 'light' : 'dark'); }
    else if (s === 'dark') { save('light'); }
    else { save(null); }
    paint();
  }

  function mount() {
    if (embedded || document.getElementById('modebtn')) { return; }
    var host = document.querySelector('header .pills');
    if (!host) {
      var hd = document.querySelector('header');
      if (hd) {
        var last = hd.lastElementChild;
        if (last && last.classList && last.classList.contains('pill')) {
          var w = document.createElement('span');
          w.className = 'pills';
          hd.replaceChild(w, last);
          w.appendChild(last);
          host = w;
        } else { host = hd; }
      }
    }
    if (!host) { host = document.querySelector('.band'); }
    if (!host) { host = document.querySelector('.qhead'); }
    if (!host) { return; }
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'modebtn';
    b.className = 'modebtn theme-sw';
    b.innerHTML = '<span class="theme-sw-track" aria-hidden="true"><span class="theme-sw-i s0"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.1"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6"/></svg></span><span class="theme-sw-i s1"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="7.2"/><path d="M12 4.8a7.2 7.2 0 0 1 0 14.4z" fill="currentColor" stroke="none"/></svg></span><span class="theme-sw-i s2"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8Z"/></svg></span><span class="theme-sw-knob"></span></span>';
    b.addEventListener('click', function () {
      var was = b.getAttribute('data-stop');
      next();
      var now = b.getAttribute('data-stop');
      var knob = b.querySelector('.theme-sw-knob');
      if (knob && !RM && was !== now) {
        knob.classList.remove('travelling');
        void knob.offsetWidth;
        knob.classList.add('travelling');
        clearTimeout(b._swStop);
        b._swStop = setTimeout(function () { knob.classList.remove('travelling'); }, 540);
      }
    });
    host.appendChild(b);
    paint();
  }

  function boot() {
    mount();
    if (window.MutationObserver && document.body) {
      var mo = new MutationObserver(function () {
        if (!embedded && !document.getElementById('modebtn')) { mount(); }
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (mq) {
    if (mq.addEventListener) { mq.addEventListener('change', paint); }
    else if (mq.addListener) { mq.addListener(paint); }
  }
  window.addEventListener('storage', function (e) { if (e.key === KEY) { paint(); } });
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (d && (d.bacMode === 'dark' || d.bacMode === 'light')) { root.setAttribute('data-mode', d.bacMode); }
  });
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); }
  else { boot(); }
})();
