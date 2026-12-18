/* منصة غرب القاهرة — المحرّك المشترك لكل صفحات المسارات.
   الصفحة بتحط window.TRACK قبل الملف ده، والمحرّك بيرسم صفحة المسار كلها:
   المواد الأربعة، وفتح أي مادة جوه نفس الصفحة ونفس اللينك.
   المواد الأساسية معرّفة هنا مرة واحدة وكل المسارات بتستخدمها. */
(function () {
  "use strict";

  var KEY = 'bac-profile-v1';
  var BUILD = 'BAC-ENGINE-BUILD-2026-12-16-16';

  /* المواد الأساسية في كل المسارات — مصدر واحد. */
  var CORE = [
    { id: 'ar',   name: 'اللغة العربية', ready: true, href: 'arabic.html' },
    { id: 'fl1',  name: 'اللغة الأجنبية الأولى', ready: true, href: 'english.html',
      /* المادة دي ليها أكتر من تدريب: اختبار المفردات القديم، وتدريبات كتاب الوزارة */
      targets: [
        { key: 'vocab',  label: 'اختبار المفردات', href: 'english.html' },
        { key: 'drills', label: 'تدريبات المنهج',  href: 'english-drills.html' }
      ] },
    { id: 'hist', name: 'التاريخ المصري', ready: true, href: 'history.html' }
  ];

  /* المواد الاختيارية اللي بقى ليها تدريبات جاهزة — المفتاح هو id المادة الاختيارية. */
  var PAIR_READY = {
    chem:   { ready: true, href: 'chemistry.html' },
    prog:   { ready: true, href: 'prog.html' },
    phys:   { ready: true, href: 'physics.html' },
    math:   { ready: true, href: 'math.html' },
    acc:    { ready: true, href: 'accounting.html' },
    bizadm: { ready: true, href: 'business.html' },
    psy:    { ready: true, href: 'psych.html' },
    /* اللغة الأجنبية الثانية: مش صفحة واحدة، الطالب بيختار لغته الأول */
    fl2:    { ready: true, lang: true }
  };

  /* المواد اللي ليها نسخة إنجليزية جاهزة من كتاب الوزارة (نفس قائمة index.html). */
  var EN_READY = { chem: 1, prog: 1, phys: 1, math: 1, acc: 1, bizadm: 1 };

  /* اللغات المتاحة للغة الأجنبية الثانية، وكل واحدة ليها تدريباتها لوحدها. */
  var LANGS = [
    { id: 'fr', name: 'الفرنسية', href: 'french.html',  note: '' },
    { id: 'it', name: 'الإيطالية',  href: 'italian.html', note: 'الجزء الأول فقط' },
    { id: 'es', name: 'الإسبانية',  href: 'spanish.html', note: 'الجزء الأول فقط' },
    { id: 'zh', name: 'الصينية',    href: 'chinese.html', note: '' }
  ];
  var LANG_GAP = 'اللغة الألمانية غير متاحة: كتابها في المصدر بلا طبقة نص، فلا توجد أسئلة منها. تظهر هنا اللغات المبنية فعلًا فقط.';

  var T = window.TRACK;
  if (!T) { return; }

  var root = document.getElementById('root');
  var foot = document.getElementById('foot');
  var choosing = false;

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
  function pairById(id) {
    for (var i = 0; i < T.pair.length; i++) {
      if (T.pair[i].id === id) {
        var m = PAIR_READY[id] || {};
        return { id: T.pair[i].id, name: T.pair[i].name, ready: !!m.ready, href: m.href || '', lang: !!m.lang };
      }
    }
    return null;
  }
  /* الترم: محفوظ في نفس البروفايل اللي index.html بيكتبه (part: p1 / p2).
     لو مش متسجل، بنعتبره الجزء الأول — والمفتاح ظاهر في الهيدر عشان يغيّره في أي وقت. */
  function term() {
    var p = load();
    return p.part === 'p2' ? 'p2' : 'p1';
  }
  function termName() { return term() === 'p2' ? 'الفصل الدراسي الثاني' : 'الفصل الدراسي الأول'; }
  function flipTerm() {
    var p = load();
    p.part = (term() === 'p2') ? 'p1' : 'p2';
    p.at = Date.now();
    save(p);
    render();
  }

  /* لغة الأسئلة: ar أو en. الواجهة عربي في الحالتين، المحتوى بس هو اللي بيتغيّر. */
  function med() {
    var p = load();
    return p.med === 'en' ? 'en' : 'ar';
  }
  function chosenId() {
    var p = load();
    if (p.track === T.id && pairById(p.subj)) { return p.subj; }
    return null;
  }
  function allSubjects() {
    var out = CORE.slice();
    for (var i = 0; i < T.pair.length; i++) { out.push(pairById(T.pair[i].id)); }
    return out;
  }
  function subjectById(id) {
    var all = allSubjects();
    for (var i = 0; i < all.length; i++) { if (all[i].id === id) { return all[i]; } }
    return null;
  }
  function choose(id) {
    var p = load();
    p.year = p.year || 'g11';
    p.track = T.id;
    p.subj = id;
    p.at = Date.now();
    save(p);
    choosing = false;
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

  function langById(id) {
    for (var i = 0; i < LANGS.length; i++) { if (LANGS[i].id === id) { return LANGS[i]; } }
    return null;
  }
  function chosenLang() {
    var p = load();
    return langById(p.lang);
  }
  function setLang(id) {
    var p = load();
    p.lang = id;
    p.at = Date.now();
    save(p);
  }

  function route() {
    var h = (location.hash || '').replace('#', '');
    if (h === '' || h === 'subjects') { return null; }
    var parts = h.split('/');
    return { id: parts[0], sub: parts[1] || '' };
  }

  /* سطر الإعداد في آخر الصفحة، هادي في الركن. */
  var CREDIT = '<span class="credit">إعداد: فارس محمود</span>';
  var ABOUT = '<p class="mini"><a href="about.html">عن المنصة وكيف تعمل</a></p>';

  function header(right, sub) {
    return '<header><div class="brand"><b>' + right + '</b><span>' + sub + '</span></div>'
      + '<span class="pills">'
      + '<button class="pill term" type="button" id="chgterm" aria-label="تغيير الفصل الدراسي">' + termName() + '</button>'
      + '<a class="pill" href="index.html?pick=1">تغيير المسار</a></span></header>';
  }

  /* أيقونة مربّعة ملوّنة لكل مادة (DIRECTION B) */
  var ICON = {
    ar:    { g: '\u0639', c: '#0f7a4f' },
    fl1:   { g: 'E',       c: '#4a5bd0' },
    hist:  { g: '\u062a', c: '#9a5f0a' },
    fl2:   { g: 'L',       c: '#6b4ea8' },
    chem:  { g: '\u0643', c: '#0f7a4f' },
    prog:  { g: '\u0628', c: '#4a5bd0' },
    phys:  { g: '\u0641', c: '#0f7a4f' },
    math:  { g: '\u0631', c: '#4a5bd0' },
    acc:   { g: '\u0645', c: '#9a5f0a' },
    bizadm:{ g: '\u0625', c: '#9a5f0a' },
    psy:   { g: '\u0646', c: '#6b4ea8' }
  };

  function subjectRow(s) {
    var chip = s.ready ? '<span class="chip ok">متاح</span>' : '<span class="chip soon">غير جاهز بعد</span>';
    var sub = '<span class="sm">الأسئلة قيد الإضافة</span>';
    if (s.id === 'fl1') {
      var b = engBest();
      sub = '<span class="sm">اختبار المفردات · ' + arNum(169) + ' كلمة</span>'
        + '<span class="sm">تدريبات على المنهج · وحدةً بعد أخرى · ' + termName() + '</span>'
        + '<span class="sm">' + (b ? 'أفضل نتيجة في الشامل: ' + arNum(b.best) + ' من ' + arNum(b.total) : 'لم تبدأ الاختبار الشامل') + '</span>';
    } else if (s.id === 'ar') {
      sub = '<span class="sm">تدريبات المفردات · وحدةً بعد أخرى · ' + termName() + '</span>';
    } else if (s.id === 'fl2') {
      var lg = chosenLang();
      sub = '<span class="sm">' + (lg
        ? 'تدريبات على المنهج · ' + lg.name + ' · وحدةً بعد أخرى · ' + termName()
        : 'تدريبات على المنهج · اختر لغتك (الفرنسية · الإيطالية · الإسبانية · الصينية)') + '</span>';
    } else if (s.id === 'hist' || s.id === 'chem' || s.id === 'prog' || s.id === 'phys' || s.id === 'math'
      || s.id === 'acc' || s.id === 'bizadm' || s.id === 'psy') {
      var enOn = (med() === 'en' && EN_READY[s.id]);
      sub = '<span class="sm">تدريبات على المنهج · وحدةً بعد أخرى · ' + termName() + (enOn ? ' · إنجليزي' : '') + '</span>';
    }
    var ic = ICON[s.id] || { g: '\u2022', c: '#4a5bd0' };
    var lbl = (s.id === 'fl1' || s.id === 'fl2') ? ' dir="ltr"' : '';
    return '<a class="row" href="#' + s.id + '">'
      + '<span class="sicon" style="--c:' + ic.c + '" aria-hidden="true"' + lbl + '>' + ic.g + '</span>'
      + '<span class="txt"><span class="ttl">' + s.name + '</span>' + sub + '</span>'
      + '<span class="end">' + chip + '</span>'
      + '</a>';
  }

  function renderSubjects() {
    var cid = chosenId();
    var h = header(T.name, 'الصف الثاني الثانوي');

    /* اختيار المادة الاختيارية: بيظهر لو لسه ماختارش، أو لو طلب يغيّر */
    if (!cid || choosing) {
      h += '<div class="seclbl"><span>مادتك الاختيارية <span class="tag">· تدرس واحدة منهما فقط</span></span></div>';
      h += '<div class="seg">';
      for (var i = 0; i < T.pair.length; i++) {
        var p = T.pair[i];
        var on = (cid === p.id);
        var pm = PAIR_READY[p.id] || {};
        h += '<button class="opt' + (on ? ' sel' : '') + '" type="button" data-subj="' + p.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">'
          + '<span class="meta"><span class="ttl">' + p.name + '</span>'
          + '<span class="sm">' + (pm.ready ? 'تدريبات جاهزة · وحدةً بعد أخرى' : 'الأسئلة قيد الإضافة') + '</span></span>'
          + (on ? '<span class="chip pick">مختارة</span>' : '')
          + '</button>';
      }
      h += '</div>';
    }

    /* المواد */
    h += '<div class="seclbl"><span>موادك <span class="tag">· ٣ أساسية + مادتك الاختيارية</span></span>'
      + (cid && !choosing ? '<button class="pill sm" type="button" id="chgsubj">تغيير</button>' : '')
      + '</div>';
    h += '<div class="list">';
    for (var k = 0; k < CORE.length; k++) { h += subjectRow(CORE[k]); }
    if (cid) {
      h += subjectRow(pairById(cid));
    } else {
      h += '<div class="row empty"><span><span class="ttl">مادتك الاختيارية</span>'
        + '<span class="sm">اختر من الأعلى لتظهر هنا</span></span></div>';
    }
    h += '</div>';

    root.innerHTML = h;

    var btns = root.querySelectorAll('[data-subj]');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', function (e) { choose(e.currentTarget.getAttribute('data-subj')); });
    }
    var chg = document.getElementById('chgsubj');
    if (chg) { chg.addEventListener('click', function () { choosing = true; render(); }); }

    foot.innerHTML = '<p>تُضاف الأسئلة مادةً مادة من كتب الوزارة. المادة التي عليها «غير جاهز بعد» لا أسئلة لها، ولا درجات ولا تقدم فيها.</p>' + ABOUT + CREDIT;
    document.title = T.name + ' · منصة غرب القاهرة';
  }

  function targetsOf(s) {
    if (s && s.targets && s.targets.length) { return s.targets; }
    return (s && s.href) ? [{ key: '', label: '', href: s.href }] : [];
  }

  function renderLangPick(s) {
    var lg = chosenLang();
    var h = '<header><div class="brand"><b>' + s.name + '</b><span>' + T.name + '</span></div>'
      + '<a class="pill" href="#subjects">رجوع</a></header>';
    h += '<div class="card"><h1>اختر لغتك الثانية</h1>'
      + '<p class="lead">لكل لغة تدريباتها على كتاب الوزارة. اختر التي تدرسها وستفتح في الصفحة نفسها، ويمكنك تغييرها في أي وقت.</p></div>';
    h += '<div class="list">';
    for (var i = 0; i < LANGS.length; i++) {
      var l = LANGS[i], on = !!(lg && lg.id === l.id);
      h += '<button class="opt' + (on ? ' sel' : '') + '" type="button" data-lang="' + l.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">'
        + '<span class="meta"><span class="ttl">' + l.name + '</span>'
        + '<span class="sm">' + (l.note ? l.note : 'الكتاب كامل') + '</span></span>'
        + (on ? '<span class="chip pick">مختارة</span>' : '')
        + '</button>';
    }
    h += '<div class="row empty"><span><span class="ttl">الألماني</span>'
      + '<span class="sm">' + LANG_GAP + '</span></span></div>';
    h += '</div>';
    root.innerHTML = h;
    var btns = root.querySelectorAll('[data-lang]');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', function (e) {
        var id = e.currentTarget.getAttribute('data-lang');
        setLang(id);
        location.hash = '#' + s.id + '/' + id;
      });
    }
    foot.innerHTML = '<p>الإيطالية والإسبانية: الجزء الأول فقط متاح، لأن الجزء الثاني غير موجود في مصدر الوزارة. الألمانية غير متاحة إطلاقًا لأن كتابها بلا طبقة نص.</p>' + ABOUT + CREDIT;
    document.title = s.name + ' · ' + T.name;
  }

  function renderLangDrills(s, l) {
    var h = '<header><div class="brand"><b>' + s.name + ' · ' + l.name + '</b><span>' + T.name + '</span></div>'
      + '<a class="pill" href="#subjects">رجوع</a></header>';
    h += '<div class="tabs"><a class="on" href="#' + s.id + '/' + l.id + '">' + l.name + '</a>'
      + '<a href="#' + s.id + '/pick">تغيير اللغة</a></div>';
    h += '<iframe class="frame" src="' + l.href + '" title="' + s.name + ' · ' + l.name + '"></iframe>';
    root.innerHTML = h;
    foot.innerHTML = '<p>' + LANG_GAP + '</p>' + ABOUT + CREDIT;
    document.title = s.name + ' · ' + l.name + ' · ' + T.name;
  }

  function renderSubject(r) {
    var s = subjectById(r.id);
    if (!s) { location.hash = 'subjects'; return; }

    /* اللغة الأجنبية الثانية: اختيار اللغة الأول، وبعدها التدريبات */
    if (s.lang) {
      var picked = langById(r.sub);
      if (picked) { setLang(picked.id); return renderLangDrills(s, picked); }
      if (r.sub === 'pick' || !chosenLang()) { return renderLangPick(s); }
      return renderLangDrills(s, chosenLang());
    }

    var tg = targetsOf(s);
    var cur = tg[0] || null;
    for (var i = 0; i < tg.length; i++) { if (tg[i].key === r.sub) { cur = tg[i]; } }

    var h = '<header><div class="brand"><b>' + s.name + '</b><span>' + T.name + '</span></div>'
      + '<a class="pill" href="#subjects">رجوع</a></header>';

    /* أكتر من تدريب للمادة: تبديل بينهم في نفس الصفحة ونفس اللينك */
    if (tg.length > 1) {
      h += '<div class="tabs">';
      for (var t = 0; t < tg.length; t++) {
        var on = (tg[t].key === cur.key);
        h += '<a class="' + (on ? 'on' : '') + '" href="#' + s.id + '/' + tg[t].key + '"'
          + ' aria-current="' + (on ? 'page' : 'false') + '">' + tg[t].label + '</a>';
      }
      h += '</div>';
    }

    if (s.ready && cur) {
      /* لو المادة ليها نسخة إنجليزية والمختار لغات، بنقول للصفحة تفتح النسخة الإنجليزية. */
      var src = cur.href;
      if (EN_READY[s.id] && med() === 'en') { src += '?med=en'; }
      h += '<iframe class="frame" src="' + src + '" title="' + s.name + '"></iframe>';
    } else {
      h += '<div class="card"><h1>هذه المادة غير جاهزة بعد</h1>'
        + '<p class="lead">لا أسئلة ولا درجات ولا تقدم لهذه المادة حتى الآن. تظهر هنا، في الصفحة نفسها، بمجرد إعداد الأسئلة من كتاب الوزارة.</p>'
        + '<a class="cta" href="#subjects">رجوع للمواد</a></div>';
    }
    root.innerHTML = h;
    foot.innerHTML = ABOUT + CREDIT;
    document.title = s.name + ' · ' + T.name;
  }

  function render() {
    document.documentElement.setAttribute('data-theme', T.id);
    var r = route();
    if (r) { renderSubject(r); } else { renderSubjects(); }
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    while (t && t !== document.body) {
      if (t.id === 'chgterm') { e.preventDefault(); return flipTerm(); }
      t = t.parentNode;
    }
  });

  window.addEventListener('hashchange', render);
  render();

  /* للمراجعة والاختبار */
  window.__ENGINE = {
    build: BUILD,
    track: T,
    core: CORE,
    get subj() { return chosenId(); },
    get lang() { var l = chosenLang(); return l ? l.id : null; },
    langs: LANGS,
    enReady: EN_READY,
    get med() { return med(); },
    get profile() { return load(); },
    get view() { return route() ? 'subject' : 'subjects'; }
  };
})();
