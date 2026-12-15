/* منصة الصف الثاني الثانوي — المحرّك المشترك لكل صفحات المسارات.
   الصفحة بتحط window.TRACK قبل الملف ده، والمحرّك بيرسم صفحة المسار.
   المواد الأساسية معرّفة هنا مرة واحدة وكل المسارات بتستخدمها. */
(function () {
  "use strict";

  var KEY = 'bac-profile-v1';
  var BUILD = 'BAC-ENGINE-BUILD-2026-12-16-03';

  /* المواد الأساسية في كل المسارات — مصدر واحد. */
  var CORE = [
    { id: 'ar',   name: 'اللغة العربية' },
    { id: 'fl1',  name: 'اللغة الأجنبية الأولى', ready: true, href: 'english.html' },
    { id: 'hist', name: 'التاريخ المصري' }
  ];

  var T = window.TRACK;
  if (!T) { return; }

  var root = document.getElementById('root');
  var foot = document.getElementById('foot');

  function load() {
    try {
      var p = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (p && typeof p === 'object') { return p; }
    } catch (e) {}
    return {};
  }
  function save(p) {
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {}
  }
  function arNum(n) {
    var d = '٠١٢٣٤٥٦٧٨٩';
    return String(n).replace(/[0-9]/g, function (c) { return d.charAt(+c); });
  }
  function chosen() {
    var p = load();
    if (p.track === T.id && T.pair.indexOf(p.subj) >= 0) { return p.subj; }
    return null;
  }
  function pickSubj(name) {
    var p = load();
    p.year = p.year || 'g11';
    p.track = T.id;
    p.subj = name;
    p.at = Date.now();
    save(p);
    render();
  }
  /* أحسن نتيجة في الشامل، من نفس تخزين صفحة المفردات. */
  function engBest() {
    try {
      var p = JSON.parse(localStorage.getItem('vocab-progress-v1') || '{}');
      var e = p && p.exams && p.exams['all'];
      if (e && e.plays && e.total) { return { best: e.best, total: e.total, plays: e.plays }; }
    } catch (err) {}
    return null;
  }

  function englishRow() {
    return '<a class="row" href="english.html">'
      + '<span><span class="ttl">اللغة الأجنبية الأولى</span>'
      + '<span class="sm latin">Key Vocabulary · 169 words</span></span>'
      + '<span class="chip ok">متاح</span></a>';
  }

  function subjectRow(name) {
    return '<div class="row"><span><span class="ttl">' + name + '</span></span>'
      + '<span class="chip soon">لسه مش جاهز</span></div>';
  }

  function render() {
    var subj = chosen();
    var best = engBest();

    var h = '';
    h += '<header><div class="brand"><b>' + T.name + '</b><span>الصف الثاني الثانوي</span></div>'
      + '<a class="pill" href="index.html?pick=1" style="text-decoration:none;display:inline-flex;align-items:center">تغيير المسار</a></header>';

    /* الإنجليزية: مادة أساسية في كل المسارات، وعلى بعد لمسة واحدة من هنا */
    h += '<div class="card hero">';
    h += '<div class="top"><span class="chip ok">متاح</span><span class="latin" style="font-size:.875rem;color:#cfdae8">Key Vocabulary</span></div>';
    h += '<h1>اللغة الأجنبية الأولى</h1>';
    h += '<p class="lead" style="margin:0">امتحان على كل ليسون، وامتحان شامل على المنهج كله · ١٦٩ كلمة.</p>';
    h += '<div class="meta">' + (best
      ? 'أحسن نتيجة في الشامل: ' + arNum(best.best) + ' من ' + arNum(best.total) + ' · محاولة ' + arNum(best.plays)
      : 'لسه مابدأتش الشامل') + '</div>';
    h += '<a class="cta" href="english.html">افتح امتحانات المفردات</a>';
    h += '</div>';

    /* اختيار المادة الاختيارية من مادتين */
    h += '<div class="seclbl"><span>مادتك الاختيارية <span class="tag">· بتاخد واحدة منهم بس</span></span></div>';
    h += '<div class="list">';
    for (var i = 0; i < T.pair.length; i++) {
      var nm = T.pair[i];
      var on = (subj === nm);
      h += '<button class="opt' + (on ? ' sel' : '') + '" type="button" data-subj="' + nm + '" aria-pressed="' + (on ? 'true' : 'false') + '">'
        + '<span class="meta"><span class="ttl">' + nm + '</span></span>'
        + (on ? '<span class="chip pick">مختارة</span>' : '')
        + '</button>';
    }
    h += '</div>';

    /* المواد الأربعة */
    h += '<div class="seclbl"><span>موادك <span class="tag">· ٣ أساسية + اختياريتك</span></span></div>';
    h += '<div class="list">';
    for (var k = 0; k < CORE.length; k++) {
      h += CORE[k].ready ? englishRow() : subjectRow(CORE[k].name);
    }
    if (subj) {
      h += subjectRow(subj);
    } else {
      h += '<div class="row empty"><span><span class="ttl">مادتك الاختيارية</span>'
        + '<span class="sm">اختار من فوق وهتظهر هنا</span></span></div>';
    }
    h += '</div>';

    root.innerHTML = h;

    var btns = root.querySelectorAll('[data-subj]');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', function (e) {
        pickSubj(e.currentTarget.getAttribute('data-subj'));
      });
    }

    foot.innerHTML = '<p>الأسئلة بتتضاف مادة مادة من كتب الوزارة. المادة اللي عليها «لسه مش جاهز» لسه ملهاش أسئلة، ومفيش فيها درجات ولا تقدم.</p>';

    document.title = T.name + ' · منصة الصف الثاني الثانوي';
    document.documentElement.setAttribute('data-theme', T.id);
  }

  render();

  /* للمراجعة والاختبار */
  window.__ENGINE = {
    build: BUILD,
    track: T,
    core: CORE,
    get subj() { return chosen(); },
    get profile() { return load(); }
  };
})();
