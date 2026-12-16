/* محرّك التدريبات المشترك لكل المواد (عربي، تاريخ، وأي مادة جديدة).
   الصفحة بتحمّل ملف بيانات المادة اللي بيحط window.DRILL، وبعدها الملف ده.
   الترتيب: المادة → الجزء (زي الكتاب) → الوحدة → الدروس → تدريب شامل على الوحدة. */
(function () {
  "use strict";

  var BUILD = 'BAC-DRILLS-BUILD-2026-12-16-10';
  var KEY = 'bac-drill-v1';
  var PROF = 'bac-profile-v1';
  var PART = 30;

  var D = window.DRILL;
  if (!D || !D.items || !D.items.length) { return; }

  /* أجزاء الكتاب — مأخوذة من فهرس كتاب الوزارة لكل مادة (الجزء الأول / الجزء الثاني).
     from/to = ترتيب الوحدة أو الفصل في الكتاب، من الصفر.
     أي مادة مش موجودة هنا بتفضل على الوحدات على طول، من غير خطوة جزء. */
  var PARTS = {
    ar:     [{ n: 'الجزء الأول', from: 0, to: 2 }, { n: 'الجزء الثاني', from: 3, to: 5 }],
    hist:   [{ n: 'الجزء الأول', from: 0, to: 2 }, { n: 'الجزء الثاني', from: 3, to: 5 }],
    psy:    [{ n: 'الجزء الأول', from: 0, to: 2 }, { n: 'الجزء الثاني', from: 3, to: 5 }],
    chem:   [{ n: 'الجزء الأول', from: 0, to: 1 }, { n: 'الجزء الثاني', from: 2, to: 3 }],
    phys:   [{ n: 'الجزء الأول', from: 0, to: 1 }, { n: 'الجزء الثاني', from: 2, to: 6 }],
    math:   [{ n: 'الجزء الأول', from: 0, to: 3 }, { n: 'الجزء الثاني', from: 4, to: 7 }],
    acc:    [{ n: 'الجزء الأول', from: 0, to: 4 }, { n: 'الجزء الثاني', from: 5, to: 9 }],
    bizadm: [{ n: 'الجزء الأول', from: 0, to: 4 }, { n: 'الجزء الثاني', from: 5, to: 9 }],
    prog:   [{ n: 'الجزء الأول', from: 0, to: 3 }, { n: 'الجزء الثاني', from: 4, to: 6 }],
    eng:    [{ n: 'الجزء الأول', from: 0, to: 4 }, { n: 'الجزء الثاني', from: 5, to: 9 }],
    fr:     [{ n: 'الجزء الأول', from: 0, to: 2 }, { n: 'الجزء الثاني', from: 3, to: 5 }],
    zh:     [{ n: 'الجزء الأول', from: 0, to: 5 }, { n: 'الجزء الثاني', from: 6, to: 8 }]
  };

  /* محتوى إنجليزي جوه صفحة عربية: كل نص إنجليزي بيتحط في جزيرة LTR لوحده
     (dir=ltr + isolate) عشان العربي اللي جنبه ميعيدش ترتيبه بالعربي اللي جنبه. */
  var EN = D.lang === 'en';
  var RX_ISO = /[0-9A-Za-z\u0660-\u0669\u06F0-\u06F9°%^\/=+\-×·.,()]+(?:[ \t]+[0-9A-Za-z\u0660-\u0669\u06F0-\u06F9°%^\/=+\-×·.,()]+)*/g;
  function isoText(v) {
    if (EN) { return v; }
    return String(v).replace(RX_ISO, function (m) {
      if (!/[0-9A-Za-z\u0660-\u0669°%^\/=+\-]/.test(m)) { return m; }
      return '<span class="ci" dir="ltr">' + m + '</span>';
    });
  }
  function tx(v) {
    if (!EN) { return v; }
    return String(v)
      .replace(/ = /g, '\u00A0=\u00A0')
      .replace(/([A-Za-z]) \(/g, '$1\u00A0(');
  }
  var CDIR = EN ? 'ltr' : 'auto';
  var CCLS = EN ? ' class="ci"' : '';

  var root = document.getElementById('root');
  var view = 'units';
  var partIdx = -1;
  var unitIdx = 0;
  var dr = null;

  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (!o || typeof o !== 'object') { o = {}; }
      if (!o.subjects) { o.subjects = {}; }
      if (!o.subjects[D.id]) { o.subjects[D.id] = { answered: {} }; }
      if (!o.subjects[D.id].answered) { o.subjects[D.id].answered = {}; }
      return o;
    } catch (e) { return { subjects: {} }; }
  }
  function save(o) {
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }
  function answeredMap() {
    var o = load();
    return (o.subjects && o.subjects[D.id] && o.subjects[D.id].answered) || {};
  }
  function markAnswered(id, ok) {
    var o = load();
    if (!o.subjects) { o.subjects = {}; }
    if (!o.subjects[D.id]) { o.subjects[D.id] = { answered: {} }; }
    o.subjects[D.id].answered[id] = { ok: !!ok, ts: Date.now() };
    save(o);
  }
  function arNum(n) {
    var d = '٠١٢٣٤٥٦٧٨٩';
    return String(n).replace(/[0-9]/g, function (c) { return d.charAt(+c); });
  }

  /* الوحدات، وجوّه كل وحدة دروسها بترتيب ظهورها في الملف. */
  function buildUnits() {
    var order = [], map = {};
    for (var i = 0; i < D.items.length; i++) {
      var u = D.items[i].u;
      if (!map[u]) { map[u] = { name: u, items: [], lessons: [], lmap: {} }; order.push(u); }
      var un = map[u];
      un.items.push(D.items[i]);
      var l = D.items[i].l || '';
      if (!un.lmap[l]) { un.lmap[l] = { name: l, items: [] }; un.lessons.push(un.lmap[l]); }
      un.lmap[l].items.push(D.items[i]);
    }
    var out = [];
    for (var k = 0; k < order.length; k++) { out.push(map[order[k]]); }
    return out;
  }
  var UNITS = buildUnits();

  /* أجزاء المادة — بنستخدمها بس لو التقسيم بيغطي الوحدات كلها بالظبط. */
  function partDefs() {
    var key = String(D.id).replace(/-en$/, '');
    var p = PARTS[key];
    if (!p || !p.length) { return null; }
    var covered = 0;
    for (var i = 0; i < p.length; i++) {
      if (p[i].from > p[i].to || p[i].to >= UNITS.length) { return null; }
      covered += (p[i].to - p[i].from + 1);
    }
    if (covered !== UNITS.length) { return null; }
    return p;
  }
  var PARTS_DEF = partDefs();
  var HAS_PARTS = !!PARTS_DEF;

  /* الترم محفوظ في بروفايل الطالب نفسه اللي index.html بيكتبه، عشان اختياره يفضل معاه
     وهو بيتنقل بين المواد. مفتاحه part: p1 أو p2. */
  function prof() {
    try {
      var o = JSON.parse(localStorage.getItem(PROF) || 'null');
      return (o && typeof o === 'object') ? o : {};
    } catch (e) { return {}; }
  }
  function saveProf(o) {
    try { localStorage.setItem(PROF, JSON.stringify(o)); } catch (e) {}
  }
  function term() {
    var o = prof();
    if (o.part === 'p2') { return 'p2'; }
    if (o.part === 'p1') { return 'p1'; }
    return null;
  }
  function setTerm(t) {
    var o = prof();
    o.part = t;
    o.at = Date.now();
    saveProf(o);
  }
  function termPartIdx() {
    var t = term();
    return t === 'p2' ? 1 : (t === 'p1' ? 0 : -1);
  }
  if (HAS_PARTS) { partIdx = termPartIdx(); } else { partIdx = -1; }

  function unitsOfPart(pi) {
    if (!HAS_PARTS || pi < 0) { return UNITS; }
    var p = PARTS_DEF[pi], out = [];
    for (var i = p.from; i <= p.to; i++) { out.push(UNITS[i]); }
    return out;
  }
  function unitIndexIn(all, u) {
    for (var i = 0; i < UNITS.length; i++) { if (UNITS[i] === u) { return i; } }
    return 0;
  }

  function answeredIn(items) {
    var st = answeredMap(), n = 0;
    for (var i = 0; i < items.length; i++) { if (st[items[i].id]) { n++; } }
    return n;
  }
  function unansweredIn(items) {
    var st = answeredMap(), out = [];
    for (var i = 0; i < items.length; i++) { if (!st[items[i].id]) { out.push(items[i]); } }
    return out;
  }
  /* أقرب عدد أجزاء بتخلّي الجزء حوالي PART سؤال */
  function chunkCount(n) {
    var best = 1, bestGap = Math.abs(n - PART);
    for (var k = 2; k <= Math.ceil(n / PART) + 1; k++) {
      var gap = Math.abs(n / k - PART);
      if (gap < bestGap) { bestGap = gap; best = k; }
    }
    return best;
  }
  function chunkSize(n) { return Math.ceil(n / chunkCount(n)); }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function stripPartPrefix(name) {
    /* الصيني بيروح في اسم الوحدة «الجزء الأول · الوحدة ١ · …» وده بقى مكرر مع خطوة الجزء */
    return String(name).replace(/^الجزء\s+(الأول|الثاني|الاول|التانى|الثانى)\s*·\s*/, '');
  }
  function shortName(name, max) {
    var s = String(name);
    if (s.length <= max) { return s; }
    return s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
  }
  function lessonLabel(name) {
    /* «الوحدة 9: …» جوه وحدة اسمها نفس الاسم — بنشيل التكرار */
    return String(name).replace(/^الوحدة\s*[0-9٠-٩]+\s*[:：]\s*/, '');
  }

  function backRow(label, id) {
    return '<div class="qhead"><button class="back" type="button" id="' + id + '">' + label + '</button>'
      + '<span class="step"></span></div>';
  }

  /* ---------- الأجزاء ---------- */
  function renderParts() {
    view = 'parts';
    var h = '<div class="band"><span class="kick">مادة</span><h1>' + D.subject + '</h1>'
      + '<p>المنهج مقسوم جزئين زي الكتاب. اختار الجزء، وبعدها الوحدة، وبعدها الدرس.</p></div>'
      + (D.note ? '<div class="card"><p class="note">' + D.note + '</p></div>' : '');
    h += '<div class="list">';
    for (var i = 0; i < PARTS_DEF.length; i++) {
      var p = PARTS_DEF[i];
      var us = unitsOfPart(i);
      var all = [];
      for (var k = 0; k < us.length; k++) { all = all.concat(us[k].items); }
      var d = answeredIn(all), total = all.length, rest = total - d;
      var pct = total ? Math.round(d / total * 100) : 0;
      var names = [];
      for (var k2 = 0; k2 < us.length; k2++) { names.push(stripPartPrefix(us[k2].name)); }
      h += '<button class="unit" type="button" data-part="' + i + '">'
        + '<span class="top"><span class="ttl' + (EN ? ' ci' : '') + '" dir="' + CDIR + '">' + p.n + '</span>'
        + '<span class="cnt"><b>' + arNum(d) + '</b> من ' + arNum(total)
        + '<span class="pc' + (rest === 0 ? ' full' : '') + '">' + arNum(pct) + '٪</span></span></span>'
        + '<span class="bar"><i style="width:' + pct + '%"></i></span>'
        + '<span class="sub">' + arNum(us.length) + ' وحدة · '
        + (rest === 0 ? 'خلصت أسئلة الجزء' : 'فاضل ' + arNum(rest) + ' سؤال') + '</span>'
        + '<span class="sub2">' + names.join(' · ') + '</span>'
        + '</button>';
    }
    h += '</div>';
    root.innerHTML = h;
    var btns = root.querySelectorAll('[data-part]');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', function (e) {
        partIdx = parseInt(e.currentTarget.getAttribute('data-part'), 10);
        setTerm(partIdx === 1 ? 'p2' : 'p1');
        renderUnits();
      });
    }
  }

  /* ---------- الوحدات ---------- */
  /* سطر الترم: بيوري الطالب هو في أنهي ترم، وبيدي طريقة يغيّره من غير ما يخرج. */
  function termRow() {
    if (!HAS_PARTS || partIdx < 0) { return ''; }
    return '<div class="qhead"><button class="back" type="button" id="chgterm">تغيير الترم</button>'
      + '<span class="step">الترم ' + (partIdx === 0 ? 'الأول' : 'التاني')
      + ' · ' + PARTS_DEF[partIdx].n + '</span></div>';
  }

  function renderUnits() {
    view = 'units';
    if (HAS_PARTS && partIdx < 0) { return renderParts(); }
    var us = unitsOfPart(partIdx);
    var h = '';
    if (HAS_PARTS && partIdx >= 0) {
      h += '<div class="band"><span class="kick">' + D.subject + '</span>'
        + '<h1>' + PARTS_DEF[partIdx].n + '</h1>'
        + '<p>الوحدات اللي في الجزء ده. اختار وحدة تذاكر دروسها، وفي آخرها تدريب شامل عليها.</p></div>'
        + termRow();
    } else {
      h += '<div class="band"><span class="kick">مادة</span><h1>' + D.subject + '</h1>'
        + '<p>تدريبات على المنهج. اختار وحدة تذاكر دروسها، وفي آخرها تدريب شامل عليها.</p></div>';
    }
    if (D.note) { h += '<div class="card"><p class="note">' + D.note + '</p></div>'; }
    h += '<div class="list">';
    for (var i = 0; i < us.length; i++) {
      var u = us[i], d = answeredIn(u.items), total = u.items.length, rest = total - d;
      var pct = total ? Math.round(d / total * 100) : 0;
      var nLessons = u.lessons.length;
      var sub = (nLessons > 1 ? arNum(nLessons) + ' دروس · ' : '')
        + (rest === 0 ? 'خلصت أسئلة الوحدة' : 'فاضل ' + arNum(rest) + ' سؤال');
      h += '<button class="unit" type="button" data-unit="' + unitIndexIn(us, u) + '">'
        + '<span class="top"><span class="ttl' + (EN ? ' ci' : '') + '" dir="' + CDIR + '">'
        + (EN ? stripPartPrefix(u.name) : isoText(stripPartPrefix(u.name))) + '</span>'
        + '<span class="cnt"><b>' + arNum(d) + '</b> من ' + arNum(total)
        + '<span class="pc' + (rest === 0 ? ' full' : '') + '">' + arNum(pct) + '٪</span></span></span>'
        + '<span class="bar"><i style="width:' + pct + '%"></i></span>'
        + '<span class="sub">' + sub + '</span>'
        + '</button>';
    }
    h += '</div>';
    root.innerHTML = h;
    var tp = document.getElementById('toparts');
    if (tp) { tp.addEventListener('click', renderParts); }
    var ct = document.getElementById('chgterm');
    if (ct) {
      ct.addEventListener('click', function () {
        partIdx = partIdx === 0 ? 1 : 0;
        setTerm(partIdx === 1 ? 'p2' : 'p1');
        renderUnits();
      });
    }
    var btns = root.querySelectorAll('[data-unit]');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', function (e) { openUnit(parseInt(e.currentTarget.getAttribute('data-unit'), 10)); });
    }
  }

  /* ---------- وحدة واحدة: دروسها + التدريب الشامل ---------- */
  function openUnit(i) {
    unitIdx = i;
    var u = UNITS[i];
    /* وحدة بدرس واحد: مفيش قايمة دروس، بندخل على تدريبها على طول */
    if (u.lessons.length <= 1) { return startDrill(i, null); }
    renderUnit();
  }

  function renderUnit() {
    view = 'unit';
    var u = UNITS[unitIdx];
    var d = answeredIn(u.items), total = u.items.length, rest = total - d;
    var pct = total ? Math.round(d / total * 100) : 0;
    var h = '<div class="band"><span class="kick">' + D.subject
      + (HAS_PARTS && partIdx >= 0 ? ' · ' + PARTS_DEF[partIdx].n : '') + '</span>'
      + '<h1' + (EN ? ' class="ci" dir="ltr" style="text-align:left"' : '') + '>'
      + (EN ? stripPartPrefix(u.name) : isoText(stripPartPrefix(u.name))) + '</h1>'
      + '<p>' + arNum(u.lessons.length) + ' دروس · اتحل ' + arNum(d) + ' من ' + arNum(total) + ' سؤال</p></div>';
    h += backRow('الوحدات', 'tounits');
    h += '<div class="list">';
    for (var i = 0; i < u.lessons.length; i++) {
      var l = u.lessons[i];
      var ld = answeredIn(l.items), lt = l.items.length, lrest = lt - ld;
      var lpct = lt ? Math.round(ld / lt * 100) : 0;
      h += '<button class="unit les" type="button" data-lesson="' + i + '">'
        + '<span class="top"><span class="ttl' + (EN ? ' ci' : '') + '" dir="' + CDIR + '">'
        + (EN ? lessonLabel(l.name) : isoText(lessonLabel(l.name))) + '</span>'
        + '<span class="cnt"><b>' + arNum(ld) + '</b> من ' + arNum(lt) + '</span></span>'
        + '<span class="bar"><i style="width:' + lpct + '%"></i></span>'
        + '<span class="sub">' + (lrest === 0 ? 'خلصت أسئلة الدرس' : 'فاضل ' + arNum(lrest) + ' سؤال') + '</span>'
        + '</button>';
    }
    h += '<button class="unit allq" type="button" id="unitall">'
      + '<span class="top"><span class="ttl">تدريب شامل على الوحدة</span>'
      + '<span class="cnt"><b>' + arNum(d) + '</b> من ' + arNum(total)
      + '<span class="pc' + (rest === 0 ? ' full' : '') + '">' + arNum(pct) + '٪</span></span></span>'
      + '<span class="bar"><i style="width:' + pct + '%"></i></span>'
      + '<span class="sub">' + (rest === 0 ? 'خلصت أسئلة الوحدة كلها' : 'أسئلة الوحدة كلها مع بعض · فاضل ' + arNum(rest)) + '</span>'
      + '</button>';
    h += '</div>';
    root.innerHTML = h;
    document.getElementById('tounits').addEventListener('click', renderUnits);
    document.getElementById('unitall').addEventListener('click', function () { startDrill(unitIdx, null); });
    var btns = root.querySelectorAll('[data-lesson]');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', function (e) {
        startDrill(unitIdx, u.lessons[parseInt(e.currentTarget.getAttribute('data-lesson'), 10)]);
      });
    }
  }

  /* ---------- التدريب ---------- */
  function startDrill(ui, lesson) {
    var u = UNITS[ui];
    var items = lesson ? lesson.items : u.items;
    var rest = unansweredIn(items);
    if (!rest.length) { return view === 'unit' ? renderUnit() : renderUnits(); }
    var size = chunkSize(items.length);
    dr = { unit: ui, lesson: lesson, items: items, size: size, queue: rest.slice(0, size), qi: 0, hit: 0, missed: [] };
    view = 'drill';
    renderQ();
  }

  function scopeLabel() {
    if (!dr) { return ''; }
    return dr.lesson ? lessonLabel(dr.lesson.name) : 'شامل على الوحدة';
  }

  function renderQ() {
    var u = UNITS[dr.unit];
    var item = dr.queue[dr.qi];
    var ord = [];
    for (var z = 0; z < item.o.length; z++) { ord.push(z); }
    shuffle(ord);

    var chunks = chunkCount(dr.items.length);
    var cno = Math.floor(answeredIn(dr.items) / dr.size) + 1;
    var stepTxt = (chunks > 1 ? 'المجموعة ' + arNum(cno) + ' · ' : '')
      + 'سؤال ' + arNum(dr.qi + 1) + ' من ' + arNum(dr.queue.length);

    var h = '<div class="card">';
    h += '<div class="qhead"><button class="back" type="button" id="quit">رجوع</button>'
      + '<span class="step"><span class="uname"><bdi' + (EN ? ' class="ci" dir="ltr"' : '') + '>'
      + (EN ? scopeLabel() : shortName(scopeLabel(), 34)) + '</bdi> · </span>' + stepTxt + '</span></div>'
      + '<div class="bar qbar"><i style="width:' + Math.round((dr.qi + 1) / dr.queue.length * 100) + '%"></i></div>';
    if (D.kind === 'term') {
      h += '<div class="term">' + item.q + '</div>';
      h += '<div class="ask">إيه معنى الكلمة دي؟</div>';
    } else {
      h += '<div class="qtext' + (EN ? ' ci' : '') + '" dir="' + CDIR + '">' + (EN ? tx(item.q) : isoText(item.q)) + '</div>';
    }
    if (item.p) {
      h += '<div class="ref">مرجع: ' + (item.ps ? item.ps + '، ص ' : 'ص ')
        + '<bdi class="ci" dir="ltr">' + arNum(item.p) + '</bdi></div>';
    }
    h += '<div id="whywrap"></div>';
    h += '<div class="opts" id="opts">';
    for (var i = 0; i < ord.length; i++) {
      h += '<button class="opt' + (EN ? ' ci' : '') + '" dir="' + CDIR + '" type="button" data-i="' + ord[i] + '">' + (EN ? tx(item.o[ord[i]]) : isoText(item.o[ord[i]])) + '</button>';
    }
    h += '</div><div id="fb"></div></div>';
    root.innerHTML = h;
    document.getElementById('quit').addEventListener('click', function () {
      if (UNITS[dr.unit].lessons.length <= 1 || view !== 'drill') { return renderUnits(); }
      renderUnit();
    });
    var cardEl = root.querySelector('.card');
    if (cardEl && cardEl.scrollIntoView) {
      try { cardEl.scrollIntoView({ block: 'start' }); } catch (e) { window.scrollTo(0, 0); }
    }
    var opts = root.querySelectorAll('.opt');
    for (var k = 0; k < opts.length; k++) { opts[k].addEventListener('click', onPick); }
  }

  function onPick(e) {
    var item = dr.queue[dr.qi];
    var picked = parseInt(e.currentTarget.getAttribute('data-i'), 10);
    var ok = (picked === item.a);
    var opts = root.querySelectorAll('.opt');
    for (var i = 0; i < opts.length; i++) {
      var idx = parseInt(opts[i].getAttribute('data-i'), 10);
      opts[i].disabled = true;
      if (idx === item.a) { opts[i].className = 'opt right'; }
      else if (idx === picked) { opts[i].className = 'opt wrong'; }
    }
    markAnswered(item.id, ok);
    if (ok) { dr.hit++; } else { dr.missed.push({ t: item.q, c: item.c }); }

    var last = (dr.qi === dr.queue.length - 1);
    var fb = document.getElementById('fb');
    /* a long answer is already sitting in green above: don't print it again in red */
    var cLong = String(item.c || '').length > 40;
    var fbHtml = EN
      ? '<div class="fb fbrow ' + (ok ? 'ok' : 'no') + '"><span>' + (ok ? 'صح' : (cLong ? 'غلط' : 'غلط · الصح:')) + '</span>'
        + ((ok || cLong) ? '' : '<span class="ci" dir="ltr">' + tx(item.c) + '</span>') + '</div>'
      : '<div class="fb ' + (ok ? 'ok' : 'no') + '">' + (ok ? 'صح' : (cLong ? 'غلط' : 'غلط · الصح: ' + isoText(item.c))) + '</div>';
    fb.innerHTML = fbHtml
      + '<button class="next" type="button" id="nx">' + (last ? 'خلصت الجزء' : 'اللي بعده') + '</button>';
    if (!ok && item.e) {
      document.getElementById('whywrap').innerHTML =
        '<div class="whywrap"><button class="why" type="button" id="why" aria-expanded="false">شرح السؤال</button></div>'
        + '<div class="panel" id="panel" hidden><div class="ph"><b>شرح مبسط</b>'
        + '<button class="x" type="button" id="px" aria-label="اقفل الشرح">×</button></div>'
        + '<p' + (EN ? ' class="ci" dir="ltr"' : '') + '>' + (EN ? tx(item.e) : isoText(item.e)) + '</p></div>';
      document.getElementById('why').addEventListener('click', function () {
        var pn = document.getElementById('panel');
        pn.hidden = !pn.hidden;
        document.getElementById('why').setAttribute('aria-expanded', pn.hidden ? 'false' : 'true');
      });
      document.getElementById('px').addEventListener('click', function () {
        document.getElementById('panel').hidden = true;
        document.getElementById('why').setAttribute('aria-expanded', 'false');
        document.getElementById('why').focus();
      });
    }
    document.getElementById('nx').addEventListener('click', next);
    document.getElementById('nx').focus();
  }

  function next() {
    if (dr.qi === dr.queue.length - 1) { return renderDone(); }
    dr.qi++;
    renderQ();
  }

  /* ---------- نهاية المجموعة ---------- */
  function renderDone() {
    view = 'done';
    var u = UNITS[dr.unit];
    var rest = unansweredIn(dr.items);
    var perfect = (dr.missed.length === 0);
    var h = '<div class="band" dir="ltr" style="text-align:left">'
      + '<span class="kick">' + u.name + '</span>'
      + '<div class="verdict">' + (perfect ? 'Perfect run!' : 'Part done!') + '</div>'
      + '<p>' + (perfect
      ? 'You answered all ' + dr.queue.length + ' questions right.'
      : 'You got ' + dr.hit + ' of ' + dr.queue.length + ' right.') + '</p></div>';
    h += '<div class="card" dir="ltr" style="text-align:left">';
    if (!perfect) {
      h += '<div class="missed"><div class="mtitle">What you got wrong</div><ul>';
      for (var i = 0; i < dr.missed.length; i++) {
        h += '<li><span class="mw">' + dr.missed[i].t + '</span><span class="mm">' + dr.missed[i].c + '</span></li>';
      }
      h += '</ul></div>';
    }
    h += '<div style="margin-top:14px" class="list">';
    if (rest.length) {
      h += '<button class="next" type="button" id="again">Next part · ' + Math.min(rest.length, dr.size) + ' questions</button>';
    } else {
      h += '<div class="fb ok" style="text-align:center">'
        + (dr.lesson ? 'Lesson complete · ' : 'Unit complete · ') + dr.items.length + ' questions</div>';
    }
    h += '<button class="next ghost" type="button" id="back">Back</button>';
    h += '</div></div>';
    root.innerHTML = h;
    var again = document.getElementById('again');
    if (again) { again.addEventListener('click', function () { startDrill(dr.unit, dr.lesson); }); }
    document.getElementById('back').addEventListener('click', function () {
      if (UNITS[dr.unit].lessons.length <= 1) { return renderUnits(); }
      renderUnit();
    });
  }

  /* الترم متسجل من أول مرة → على الوحدات على طول. مش متسجل (لينك مباشر) → خطوة الجزء. */
  if (HAS_PARTS && partIdx < 0) { renderParts(); } else { renderUnits(); }

  window.__DRILL = {
    build: BUILD,
    part: PART,
    subject: D.subject,
    id: D.id,
    units: UNITS,
    parts: HAS_PARTS ? PARTS_DEF : null,
    get term() { return term(); },
    get view() { return view; },
    get partIdx() { return partIdx; },
    get unitIdx() { return unitIdx; },
    get answered() { return answeredMap(); },
    get queue() { return dr ? dr.queue : []; },
    get qi() { return dr ? dr.qi : 0; },
    get hit() { return dr ? dr.hit : 0; },
    get item() { return dr ? dr.queue[dr.qi] : null; },
    get missed() { return dr ? dr.missed : []; },
    openUnit: function (i) { openUnit(i); },
    start: function (i) { startDrill(i, null); },
    reset: function () {
      var o = load();
      if (o.subjects && o.subjects[D.id]) { o.subjects[D.id].answered = {}; }
      save(o);
      partIdx = HAS_PARTS ? termPartIdx() : -1;
      if (HAS_PARTS && partIdx < 0) { renderParts(); } else { renderUnits(); }
    }
  };
})();
