/* محرّك التدريبات المشترك لكل المواد (عربي، تاريخ، وأي مادة جديدة).
   الصفحة بتحمّل ملف بيانات المادة اللي بيحط window.DRILL، وبعدها الملف ده.
   إضافة وحدة جديدة = تحديث ملف بيانات المادة بس، من غير أي تغيير هنا. */
(function () {
  "use strict";

  var BUILD = 'BAC-DRILLS-BUILD-2026-12-16-09';
  var KEY = 'bac-drill-v1';
  var PART = 30;

  var D = window.DRILL;
  if (!D || !D.items || !D.items.length) { return; }

  /* محتوى إنجليزي جوه صفحة عربية: كل نص إنجليزي بيتحط في جزيرة LTR لوحده
     (dir=ltr + isolate) عشان العربي اللي جنبه ميعيدش ترتيبه. */
  var EN = D.lang === 'en';
  /* في الإنجليزي: منع إن علامة = تبدأ سطر لوحدها (المسافة العادية بتسمح بالقطع قبلها). */
  /* عربي: أي مقطع فيه أرقام أو حروف لاتينية أو رموز (درجة، نسبة، أس، قسمة، يساوي، سالب)
     بيتحط في جزيرة LTR لوحده، والكلام العربي حواليه بيفضل زي ما هو. */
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
  var unitIdx = 0;
  var queue = [];
  var qi = 0;
  var hit = 0;
  var missed = [];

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
  function units() {
    var order = [], map = {};
    for (var i = 0; i < D.items.length; i++) {
      var u = D.items[i].u;
      if (!map[u]) { map[u] = []; order.push(u); }
      map[u].push(D.items[i]);
    }
    var out = [];
    for (var k = 0; k < order.length; k++) { out.push({ name: order[k], items: map[order[k]] }); }
    return out;
  }
  var UNITS = units();

  function doneCount(unit) {
    var st = answeredMap(), n = 0;
    for (var i = 0; i < unit.items.length; i++) { if (st[unit.items[i].id]) { n++; } }
    return n;
  }
  function unanswered(unit) {
    var st = answeredMap(), out = [];
    for (var i = 0; i < unit.items.length; i++) { if (!st[unit.items[i].id]) { out.push(unit.items[i]); } }
    return out;
  }
  function partCount(unit) {
    /* أقرب عدد أجزاء بتخلّي الجزء حوالي PART، من غير ما يبقى الجزء أكبر بكتير */
    var n = unit.items.length, best = 1, bestGap = Math.abs(n - PART);
    for (var k = 2; k <= Math.ceil(n / PART) + 1; k++) {
      var gap = Math.abs(n / k - PART);
      if (gap < bestGap) { bestGap = gap; best = k; }
    }
    return best;
  }
  function partSize(unit) {
    return Math.ceil(unit.items.length / partCount(unit));
  }
  function partNo(unit) {
    return Math.floor(doneCount(unit) / partSize(unit)) + 1;
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------- الوحدات ---------- */
  function renderUnits() {
    view = 'units';
    var h = '<div class="band"><span class="kick">مادة</span><h1>' + D.subject + '</h1>'
      + '<p>تدريبات على المنهج. كل وحدة بتتقسم أجزاء، والجزء حوالي ' + arNum(PART)
      + ' سؤال من اللي لسه محلتهوش.</p></div>'
      + (D.note ? '<div class="card"><p class="note">' + D.note + '</p></div>' : '');
    h += '<div class="list">';
    for (var i = 0; i < UNITS.length; i++) {
      var u = UNITS[i], d = doneCount(u), total = u.items.length, rest = total - d;
      var pct = Math.round(d / total * 100);
      h += '<button class="unit" type="button" data-unit="' + i + '">'
        + '<span class="top"><span class="ttl' + (EN ? ' ci' : '') + '" dir="' + CDIR + '">' + (EN ? u.name : isoText(u.name)) + '</span>'
        + '<span class="cnt"><b>' + arNum(d) + '</b> من ' + arNum(total)
        + '<span class="pc' + (rest === 0 ? ' full' : '') + '">' + arNum(pct) + '٪</span></span></span>'
        + '<span class="bar"><i style="width:' + pct + '%"></i></span>'
        + '<span class="sub">' + (rest === 0
          ? 'خلصت أسئلة الوحدة'
          : 'الجزء ' + arNum(partNo(u)) + ' · فاضل ' + arNum(rest) + ' سؤال') + '</span>'
        + '</button>';
    }
    h += '</div>';
    root.innerHTML = h;
    var btns = root.querySelectorAll('[data-unit]');
    for (var b = 0; b < btns.length; b++) { btns[b].addEventListener('click', function (e) { start(parseInt(e.currentTarget.getAttribute('data-unit'), 10)); }); }
  }

  function start(i) {
    unitIdx = i;
    var rest = unanswered(UNITS[i]);
    if (!rest.length) { return renderUnits(); }
    queue = rest.slice(0, partSize(UNITS[i]));
    qi = 0; hit = 0; missed = [];
    view = 'drill';
    renderQ();
  }

  /* ---------- السؤال ---------- */
  function renderQ() {
    var u = UNITS[unitIdx];
    var item = queue[qi];
    var ord = [];
    for (var z = 0; z < item.o.length; z++) { ord.push(z); }
    shuffle(ord);

    var h = '<div class="card">';
    h += '<div class="qhead"><button class="back" type="button" id="quit">الوحدات</button>'
      + '<span class="step"><span class="uname"><bdi' + (EN ? ' class="ci" dir="ltr"' : '') + '>' + u.name + '</bdi> · </span>الجزء ' + arNum(partNo(u)) + ' · سؤال ' + arNum(qi + 1) + ' من ' + arNum(queue.length) + '</span></div>'
      + '<div class="bar qbar"><i style="width:' + Math.round((qi + 1) / queue.length * 100) + '%"></i></div>';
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
    document.getElementById('quit').addEventListener('click', renderUnits);
    var cardEl = root.querySelector('.card');
    if (cardEl && cardEl.scrollIntoView) {
      try { cardEl.scrollIntoView({ block: 'start' }); } catch (e) { window.scrollTo(0, 0); }
    }
    var opts = root.querySelectorAll('.opt');
    for (var k = 0; k < opts.length; k++) { opts[k].addEventListener('click', onPick); }
  }

  function onPick(e) {
    var item = queue[qi];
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
    if (ok) { hit++; } else { missed.push({ t: item.q, c: item.c }); }

    var last = (qi === queue.length - 1);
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
    if (qi === queue.length - 1) { return renderDone(); }
    qi++;
    renderQ();
  }

  /* ---------- نهاية الجزء: شاشة إنجليزي ---------- */
  function renderDone() {
    view = 'done';
    var u = UNITS[unitIdx];
    var rest = unanswered(u);
    var perfect = (missed.length === 0);
    var h = '<div class="band" dir="ltr" style="text-align:left">'
      + '<span class="kick">' + u.name + '</span>'
      + '<div class="verdict">' + (perfect ? 'Perfect run!' : 'Part done!') + '</div>'
      + '<p>' + (perfect
      ? 'You answered all ' + queue.length + ' questions right.'
      : 'You got ' + hit + ' of ' + queue.length + ' right.') + '</p></div>';
    h += '<div class="card" dir="ltr" style="text-align:left">';
    if (!perfect) {
      h += '<div class="missed"><div class="mtitle">What you got wrong</div><ul>';
      for (var i = 0; i < missed.length; i++) {
        h += '<li><span class="mw">' + missed[i].t + '</span><span class="mm">' + missed[i].c + '</span></li>';
      }
      h += '</ul></div>';
    }
    h += '<div style="margin-top:14px" class="list">';
    if (rest.length) {
      h += '<button class="next" type="button" id="again">Next part · ' + Math.min(rest.length, PART) + ' questions</button>';
    } else {
      h += '<div class="fb ok" style="text-align:center">Unit complete · ' + u.items.length + ' questions</div>';
    }
    h += '<button class="next ghost" type="button" id="back">Back to units</button>';
    h += '</div></div>';
    root.innerHTML = h;
    var again = document.getElementById('again');
    if (again) { again.addEventListener('click', function () { start(unitIdx); }); }
    document.getElementById('back').addEventListener('click', renderUnits);
  }

  renderUnits();

  window.__DRILL = {
    build: BUILD,
    part: PART,
    subject: D.subject,
    id: D.id,
    units: UNITS,
    get view() { return view; },
    get answered() { return answeredMap(); },
    get queue() { return queue; },
    get qi() { return qi; },
    get hit() { return hit; },
    get item() { return queue[qi]; },
    get missed() { return missed; },
    start: function (i) { start(i); },
    reset: function () {
      var o = load();
      if (o.subjects && o.subjects[D.id]) { o.subjects[D.id].answered = {}; }
      save(o);
      renderUnits();
    }
  };
})();
