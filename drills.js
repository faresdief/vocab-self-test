/* محرّك التدريبات المشترك لكل المواد (عربي، تاريخ، وأي مادة جديدة).
   الصفحة بتحمّل ملف بيانات المادة اللي بيحط window.DRILL، وبعدها الملف ده.
   الترتيب: المادة → الجزء (زي الكتاب) → الوحدة → الدروس → تدريب شامل على الوحدة. */
(function () {
  "use strict";

  var BUILD = 'BAC-DRILLS-BUILD-2026-12-22-1';
  var KEY = 'bac-drill-v1';
  var PROF = 'bac-profile-v1';
  var PART = 30;

  var D = window.DRILL;
  if (!D) {
    /* المادة اتفتحت قبل كده على الجهاز ده؟ لو لأ، ملف بياناتها مش في الكاش،
       وساعتها الصفحة كانت بتفضل فاضية. بنقولها للطالب ونعرض زرار يعيد المحاولة. */
    var r0 = document.getElementById('root');
    if (r0) {
      r0.innerHTML = '<div class="card"><p>هذه المادة تحتاج زيارة واحدة مع اتصال بالإنترنت، وبعدها تعمل بدون اتصال.</p>'
        + '<button class="next" type="button" id="retry-load">إعادة المحاولة</button></div>';
      var b0 = document.getElementById('retry-load');
      if (b0) { b0.addEventListener('click', function () { location.reload(); }); }
    }
    return;
  }
  if (!D.items) { D.items = []; }

  /* ---------- تحميل الوحدات على مراحل ----------
     الصفحة بتحمّل وحدة واحدة الأول (الوحدة الأولى)، والباقي بيوصل في الخلفية
     ملف لكل وحدة، فالصفحة بتفتح بسرعة والبيانات كلها بتكتمل بعد لحظات. */
  var PENDING = (window.__DEFER || []).slice();
  /* ترتيب الملفات زي ما مكتوب في __DEFER، وبنحتفظ بأسئلة أول ملف (BASE_ITEMS)
     عشان نعيد تركيب قايمة الأسئلة بترتيب الملفات مهما كان ترتيب وصولها. */
  var DEFER_LIST = PENDING.slice();
  var BASE_ITEMS = D.items.slice();
  var PUSHED = [];
  var BOOTED = false;
  function deferIndex(src) {
    if (!src) { return -1; }
    var file = String(src).split('?')[0].split('/').pop();
    for (var i = 0; i < DEFER_LIST.length; i++) {
      if (String(DEFER_LIST[i]).split('?')[0].split('/').pop() === file) { return i; }
    }
    return -1;
  }
  function rebuildItems() {
    BYID = null;
    var rows = PUSHED.slice();
    rows.sort(function (a, b) {
      var ia = a.i < 0 ? 1e6 : a.i, ib = b.i < 0 ? 1e6 : b.i;
      return ia - ib;
    });
    var out = BASE_ITEMS.slice();
    for (var k = 0; k < rows.length; k++) { out = out.concat(rows[k].a); }
    D.items = normalizeItems(out);
  }
  function refreshAfterPush() {
    UNITS = buildUnits(secItems(secKey));
    PARTS_DEF = partDefs();
    /* آخر ملف وصل: لو التقسيم مش مغطّي الوحدات المعلنة في البيانات، منعرضش أجزاء.
       المقارنة بعدد الوحدات المعلن (D.order، أو آخر جزء في PARTS) مش بعدد الملفات
       اللي وصلت: ملف الشامل بيتحمّل بعد ملفات الوحدات، فكانت خطوة الأجزاء بتختفي
       لحظة وصول آخر ملف وتفضل مخفية بعدها. ولو البيانات فيها وحدات أكتر من
       المعلن، يبقى التقسيم مش مغطّيها، ومنعرضش أجزاء. */
    if (!PENDING.length && PARTS_DEF) {
      var n = 0, want = ORDER ? ORDER.length : 0;
      for (var pi = 0; pi < PARTS_DEF.length; pi++) {
        n += (PARTS_DEF[pi].to - PARTS_DEF[pi].from + 1);
        if (!ORDER && PARTS_DEF[pi].to + 1 > want) { want = PARTS_DEF[pi].to + 1; }
      }
      if (n !== want || UNITS.length > want) { PARTS_DEF = null; }
    }
    HAS_PARTS = !!PARTS_DEF;
    if (!HAS_PARTS) { partIdx = -1; }
    if (view === 'units') { renderUnits(); }
    else if (view === 'parts') { if (PARTS_DEF) { renderParts(); } else { renderUnits(); } }
  }
  window.__PUSH = function (arr) {
    if (!arr || !arr.length) { return; }
    var cs = document.currentScript;
    PUSHED.push({ i: deferIndex(cs && cs.src), a: arr });
    rebuildItems();
    if (BOOTED) { refreshAfterPush(); }
  };

  /* ---------- الملفات الكبيرة بتتحمّل وقت الحاجة ----------
     ملف زي chem-deep-v2.js (588 KB) كان بيتحمّل مع فتح الصفحة، قبل ما الطالب
     يفتح أي سؤال. الصفحة بتعلن الملفات دي في window.__LAZY، والمحرّك بيطلبها
     أول ما الطالب يبدأ تدريب، وفي الخلفية: الصفحة بتفتح من غير ما تستناها،
     والشرح اللي جوه الملف بيرسم بس بعد ما الملف يوصل فعلاً. */
  var LAZY = (window.__LAZY || []).slice();
  var LAZY_REQ = {};
  function lazyOne(src) {
    var st = LAZY_REQ[src];
    if (st) { return st.p; }
    st = { ok: false };
    st.p = new Promise(function (res) {
      var sc = document.createElement('script');
      sc.src = src;
      sc.async = true;
      sc.onload = function () { st.ok = true; res(true); };
      sc.onerror = function () {
        /* مفيش نت والملف مش في الكاش: بنشيل الطلب عشان نحاول تاني في زيارة
           أو تدريب جاي، وبنكمّل عادي من غير شرح خطوة بخطوة. */
        delete LAZY_REQ[src];
        res(false);
      };
      document.head.appendChild(sc);
    });
    LAZY_REQ[src] = st;
    return st.p;
  }
  /* طلب الملفات في الخلفية. بيتنادى مع كل سؤال، وطلب واحد بس لكل ملف. */
  function warmLazy() {
    for (var i = 0; i < LAZY.length; i++) { lazyOne(LAZY[i]); }
  }
  function lazyAll() {
    var ps = [];
    for (var i = 0; i < LAZY.length; i++) { ps.push(lazyOne(LAZY[i])); }
    return Promise.all(ps);
  }
  var FAILED = false;
  function loadDeferred() {
    if (!PENDING.length) { return; }
    FAILED = false;
    var left = PENDING.length;
    function done(ok) {
      if (!ok) { FAILED = true; }
      left--;
      if (left > 0) { return; }
      PENDING = [];
      refreshAfterPush();
    }
    for (var i = 0; i < PENDING.length; i++) {
      (function (src) {
        var sc = document.createElement('script');
        sc.src = src;
        sc.async = true;
        sc.onload = function () { done(true); };
        sc.onerror = function () { done(false); };
        document.head.appendChild(sc);
      })(PENDING[i]);
    }
  }
  function pendingNote() {
    if (PENDING.length) { return '<p class="pending">جارٍ تحميل باقي الوحدات…</p>'; }
    if (FAILED) {
      return '<p class="pending bad">تعذّر تحميل بقية وحدات هذه المادة. افتح الصفحة مرة أخرى مع اتصال بالإنترنت لتحميلها كاملة.'
        + ' <button class="back" type="button" id="retryload">إعادة المحاولة</button></p>';
    }
    return '';
  }

  /* أجزاء الكتاب — مأخوذة من فهرس كتاب الوزارة لكل مادة (الجزء الأول / الجزء الثاني).
     from/to = ترتيب الوحدة أو الفصل في الكتاب، من الصفر.
     أي مادة مش موجودة هنا بتفضل على الوحدات على طول، من غير خطوة جزء. */
  var PARTS = {
    ar:     [{ n: 'الجزء الأول', from: 0, to: 2, sec: 'text' }, { n: 'الجزء الثاني', from: 3, to: 5, sec: 'text' },
             { n: 'النحو', from: 6, to: 9, term: false, sec: 'nahw' }],
    hist:   [{ n: 'الجزء الأول', from: 0, to: 2 }, { n: 'الجزء الثاني', from: 3, to: 5 },
             { n: 'التاريخ المصري كله', from: 6, to: 6, term: false }],
    psy:    [{ n: 'الجزء الأول', from: 0, to: 2 }, { n: 'الجزء الثاني', from: 3, to: 5 },
             { n: 'علم النفس كله', from: 6, to: 6, term: false }],
    chem:   [{ n: 'الجزء الأول', from: 0, to: 1 }, { n: 'الجزء الثاني', from: 2, to: 3 },
             { n: 'الكيمياء كلها', from: 4, to: 4, term: false }],
    phys:   [{ n: 'الجزء الأول', from: 0, to: 1 }, { n: 'الجزء الثاني', from: 2, to: 6 },
             { n: 'الفيزياء كلها', from: 7, to: 7, term: false }],
    math:   [{ n: 'الجزء الأول', from: 0, to: 3 }, { n: 'الجزء الثاني', from: 4, to: 7 },
             { n: 'الرياضيات كلها', from: 8, to: 8, term: false }],
    acc:    [{ n: 'الجزء الأول', from: 0, to: 4 }, { n: 'الجزء الثاني', from: 5, to: 9 },
             { n: 'المحاسبة كلها', from: 10, to: 10, term: false }],
    bizadm: [{ n: 'الجزء الأول', from: 0, to: 4 }, { n: 'الجزء الثاني', from: 5, to: 9 },
             { n: 'إدارة الأعمال كلها', from: 10, to: 10, term: false }],
    prog:   [{ n: 'الجزء الأول', from: 0, to: 3 }, { n: 'الجزء الثاني', from: 4, to: 6 },
             { n: 'البرمجة والذكاء الاصطناعي كلها', from: 7, to: 7, term: false }],
    eng:    [{ n: 'الجزء الأول', from: 0, to: 4 }, { n: 'الجزء الثاني', from: 5, to: 9 },
             { n: 'الإنجليزية كلها', from: 10, to: 10, term: false }],
    fr:     [{ n: 'الجزء الأول', from: 0, to: 2 }, { n: 'الجزء الثاني', from: 3, to: 5 },
             { n: 'الفرنسية كلها', from: 6, to: 6, term: false }],
    zh:     [{ n: 'الجزء الأول', from: 0, to: 5 }, { n: 'الجزء الثاني', from: 6, to: 8 },
             { n: 'الصينية كلها', from: 9, to: 9, term: false }]
  };

  /* فروع المادة (نحو / نصوص وقراءة…). لازم تتعرف قبل partDefs لأن
     تقسيم الأجزاء بيعتمد على الفرع المختار. */
  var SECTIONS = {
    ar:  [{ k: 'nahw', n: 'نحو', t: 'النحو' }, { k: 'text', n: 'نصوص وقراءة', t: 'نصوص وقراءة' }, { k: 'story', n: 'القصة', t: 'القصة' }],
    eng: [{ k: 'vocab', n: 'كلمات' }, { k: 'gram', n: 'قواعد' }, { k: 'text', n: 'قراءة' }],
    fr:  [{ k: 'gram', n: 'قواعد' }, { k: 'vocab', n: 'مفردات' }, { k: 'phonics', n: 'أصوات' }, { k: 'text', n: 'قراءة' }],
    es:  [{ k: 'gram', n: 'قواعد' }, { k: 'vocab', n: 'مفردات' }, { k: 'text', n: 'قراءة' }],
    zh:  [{ k: 'gram', n: 'قواعد' }, { k: 'vocab', n: 'مفردات' }, { k: 'text', n: 'قراءة' }],
    it:  [{ k: 'gram', n: 'قواعد' }, { k: 'vocab', n: 'مفردات' }, { k: 'text', n: 'قراءة' }]
  };
  var SEC_DEF = SECTIONS[String(D.id).replace(/-en$/, '')] || null;
  var secKey = '';
  /* «مختلط»: كل مجموعة قايمة أسئلتها جاهزة بمعرّفاتها. المادة بتوصل مجموعتها
     الأساسية في D.mix، وأي مجموعة تانية بتتضاف هنا في المحرّك. */
  var MIX = D.mix || null;
  var MIX_EXTRA = {
    ar: [{
      n: 'مراجعة شاملة: نحو ونصوص وقصة',
      sub: 'على المنهج كله: دروس النحو الخمسة ودروس النصوص الستة والقصة',
      one: true,
      ids: ['nh-001', 'ar-001', 'ar-s1-01', 'nh-003', 'ar-002', 'ar-s2-01', 'nh-005', 'ar-008', 'ar-s3-01', 'nh-006', 'ar-015', 'ar-s4-01', 'nh-101', 'ar-018', 'ar-s5-01', 'nh-102', 'ar-019', 'ar-s6-01', 'nh-104', 'ar-026', 'ar-s7-01', 'nh-105', 'ar-034', 'ar-s8-01', 'nh-301', 'ar-040', 'ar-s9-01', 'nh-302', 'ar-048', 'ar-s10-01', 'nh-304', 'ar-056', 'nh-305', 'ar-062', 'nh-401', 'ar-069', 'nh-402', 'ar-074', 'nh-403', 'ar-082', 'nh-406', 'ar-089', 'nh-501', 'ar-096', 'nh-503', 'ar-103', 'nh-505', 'ar-108', 'nh-506', 'ar-115']
    }]
  };
  function mixSets() {
    var out = [];
    if (MIX && MIX.ids && MIX.ids.length) { out.push({ n: MIX.n || 'الشامل', ids: MIX.ids }); }
    var ex = MIX_EXTRA[String(D.id).replace(/-en$/, '')] || null;
    if (ex) { for (var i = 0; i < ex.length; i++) { out.push(ex[i]); } }
    return out;
  }
  var MIXES = mixSets();
  function secDefOf(k) {
    if (!SEC_DEF || !k) { return null; }
    for (var i = 0; i < SEC_DEF.length; i++) { if (SEC_DEF[i].k === k) { return SEC_DEF[i]; } }
    return null;
  }

  /* دروس إضافية خارج المنهج: في بعض المواد فيه دروس في بيانات المادة مش من كتاب
     الوزارة، ومعلَّمة في اسمها بكلمة «إضافي». الدروس دي بتتجمّع في وحدة واحدة
     في آخر فرعها، فمش بتتخلط بدروس الكتاب ولا بتدخل في تدريب الوحدة الشامل. */
  var OFFBOOK = {
    ar: { sec: 'nahw', mark: /\s*·\s*إضافي\s*$/, unit: 'دروس إضافية (خارج منهج البكالوريا)' }
  };
  var OFF = OFFBOOK[String(D.id).replace(/-en$/, '')] || null;
  function offbookItem(it) {
    if (!OFF) { return false; }
    if (it.__off) { return true; }
    if (secOf(it) === OFF.sec && OFF.mark.test(String(it.l || ''))) { it.__off = 1; return true; }
    return false;
  }
  /* الأسئلة الإضافية بتتنقل لآخر قايمة الأسئلة، فبتطلع وحدة في آخر الفرع،
     واسم الدرس بيتشال منه «· إضافي» لأن اسم الوحدة بيقولها. */
  function normalizeItems(arr) {
    if (!OFF) { return arr; }
    var keep = [], off = [];
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      if (offbookItem(it)) {
        it.l = String(it.l || '').replace(OFF.mark, '');
        it.u = OFF.unit;
        off.push(it);
      } else { keep.push(it); }
    }
    return off.length ? keep.concat(off) : arr;
  }

  /* محتوى إنجليزي جوه صفحة عربية: كل نص إنجليزي بيتحط في جزيرة LTR لوحده
     (dir=ltr + isolate) عشان العربي اللي جنبه ميعيدش ترتيبه بالعربي اللي جنبه. */
  var EN = D.lang === 'en';
  /* محتوى لاتيني: النسخ الإنجليزية بتعلن lang=en، وصفحة الإنجليزية نفسها
     بتعلن dir=ltr من غير lang. الاتنين بيتقروا من الشمال. */
  var LATIN = EN || D.dir === 'ltr';
  /* المقاطع الرياضية جوه نص عربي: أرقام وحروف وأسطر وأسس وعلامات حساب.
     بنلفّها كلها في جزيرة LTR واحدة، وإلا الأس والأقواس والإشارات بتتقلب. */
  var MCH = '0-9A-Za-z\u0660-\u0669\u06F0-\u06F9'
    /* الأقواس مش جزء من الجزيرة الأساسية: قوس حوالين كلام عربي («(كتاب الوزارة، ص٦)»)
       لازم يفضل برة، وإلا اتقفل في جزيرة LTR واتقلب مكانه. الفاصلة والنقطة وأكبر/أصغر بيفضلوا. */
    + '\u00B0%^\/=+\\-\u2212\u00D7\u00F7\u00B7\u2022.,<>'
    + '\u00B2\u00B3\u00B9\u2070-\u209F\u207A-\u207F'
    + '\u221A\u2264\u2265\u2260\u2248\u221E'
    /* حروف يونانية (θ، Δ، Σ، λ…) جزء من المعادلة، فلازم تدخل في الجزيرة نفسها؛
       من غير كده علامة زي θ بتتقص وتقف بعيد عن المعادلة. */
    + '\u0370-\u03FF'
    /* الفاصلة العلوية جوه الكلمة جزء منها: Thaler's وdon't لازم يفضلوا مقطع واحد،
       وإلا بيتقسموا لجزر LTR منفصلة وتظهر مسافات حوالين العلامة. */
    + '\u0027\u2019'
    /* حروف لاتينية مش ASCII (é، ñ، ü، ß، ő…): من غيرها الجزيرة بتتقسم حوالين الحرف
       المشكول، فـ«Il est réceptionniste» بيطلع «ceptionnisteél est r» في نص RTL.
       وعلامات التشكيل اللاتينية (U+0300-036F) جوه الجزيرة عشان الحرف المفكوك يفضل معاها. */
    + '\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u1E00-\u1EFF\u0300-\u036F'
    /* علامات الترقيم المقلوبة (¿ ¡) بتاعة الإسباني تفضل جوه الجزيرة. */
    + '\u00A1\u00BF'
    /* علامات تنصيص لاتينية («» “” „ …): جوه الجزيرة عشان جملة إسباني مقتبسة
       ما تتقسمش لمقطعين يتقلب ترتيبهم في نص عربي. */
    + '\u00AB\u00BB\u201C\u201D\u201E\u2026';
  var RX_ISO = new RegExp('[' + MCH + ']+(?:[ \t]+[' + MCH + ']+)*', 'g');
  /* نفس المقطع بس بالأقواس جواه: قوس جوه تعبير رياضي لازم يترسم مع التعبير،
     وإلا «(a+b)^n» بيطلع «)a+b( ^n» لأن القوسين بياخدوا اتجاه الفقرة (RTL).
     المقطع اللي أقواسه مش مقفولة جوه نفسه بيرجع للتقسيم القديم في isoText. */
  var MCH_B = MCH + '()\\[\\]{}';
  var RX_ISOB = new RegExp('[' + MCH_B + ']+(?:[ \t]+[' + MCH_B + ']+)*', 'g');
  function brIn(v) { return /[()\[\]{}]/.test(v); }
  function brOk(v) {
    var st = [], pairs = { ')': '(', ']': '[', '}': '{' };
    for (var i = 0; i < v.length; i++) {
      var c = v.charAt(i);
      if (c === '(' || c === '[' || c === '{') { st.push(c); }
      else if (pairs[c]) { if (st.pop() !== pairs[c]) { return false; } }
    }
    return !st.length;
  }
  var RX_MATHY = new RegExp('[0-9A-Za-z\u0660-\u0669\u00B2\u00B3\u00B9\u2070-\u209F'
    + '\u2212\u00D7\u00F7\u221A\u0370-\u03FF\u2264\u2265\u2260\u2248\u221E%^\/=+\-'
    + '\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u1E00-\u1EFF]');
  /* كل نص السؤال بيتعرض كنص، مش كوسوم: أكواد زي <main> تظهر حرفية. */
  function esc(v) {
    return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  /* كلمة واحدة مسطّرة في نص السؤال: الحقل ul فيه الكلمة، بنسطّرها بعد الهروب
     من الوسوم، فمفيش أي علامات جوّه النص نفسه. */
  function qHtml(it) {
    var raw = String(it.q);
    if (!it.ul) { return EN ? tx(it.q) : isoText(it.q); }
    var pos = it.ul ? raw.indexOf(it.ul) : -1;
    if (pos < 0) { return EN ? tx(it.q) : isoText(it.q); }
    /* بنحط علامتين حوالين الكلمة المسطّرة، وبعدين نعزل النص كله مرة واحدة، وبعدها
       نستبدل العلامتين بالوسم. كده الجزيرة اللاتينية تفضل واحدة والتسطير شغال. */
    var S = '\u0001', E = '\u0002';
    var marked = raw.slice(0, pos) + S + it.ul + E + raw.slice(pos + it.ul.length);
    var out = EN ? esc(marked) : isoText(marked);
    return out.replace(S, '<u class="ul">').replace(E, '</u>');
  }
  /* جزيرة لاتينية طويلة (سؤال إنجليزي كامل جوه صفحة عربية) لازم تلتف على السطر،
     وإلا تتقطع عند حد الكارت على الموبايل. القصيرة تفضل في سطرها زي ما هي. */
  function ciCls(str) {
    var s = String(str);
    return (s.length > 28 || s.split(/\s+/).length > 4) ? 'ci cw' : 'ci';
  }
  function isoText(v) {
    var str = String(v);
    if (EN) { return esc(str); }
    /* نص فيه عزل اتجاه جاهز (LRI/PDI): الكاتب ضبط ترتيبه بنفسه، فلا نكسره
       بتقسيمه لمقاطع. التقسيم بيفصل علامات زي | عن بعضها فترجع بالمقلوب. */
    if (str.indexOf('\u2066') >= 0 || str.indexOf('\u2069') >= 0) {
      return esc(str).replace(/\u2066([\s\S]*?)\u2069/g, '<span class="' + ciCls(str) + ' iso" dir="ltr">$1</span>');
    }
    /* نص لاتيني بالكامل (إنجليزي/فرنسي/إسباني/إيطالي…): الجملة كلها جزيرة واحدة،
       ما بنقسمهاش على المسافات وعلامات الترقيم. التقسيم كان بيقطع الكلمة عند الحرف
       المشكول (Il est réceptionniste) أو عند علامة تنصيص، والترتيب بيتقلب في نص RTL. */
    if (!/[\u0600-\u06FF]/.test(str)) {
      return '<span class="' + ciCls(str) + '" dir="ltr">' + esc(str) + '</span>';
    }
    var out = '', last = 0, m;
    RX_ISOB.lastIndex = 0;
    while ((m = RX_ISOB.exec(str))) {
      var start = m.index, tok = m[0];
      if (brIn(tok) && !brOk(tok)) {
        /* قوس مش مقفول جوه المقطع (قوس حوالين كلام عربي): بنقسّم زي الأول. */
        RX_ISO.lastIndex = start;
        var base = RX_ISO.exec(str);
        if (!base || base.index >= start + tok.length) {
          out += esc(str.slice(last, start + tok.length));
          last = start + tok.length;
          continue;
        }
        out += esc(str.slice(last, base.index));
        start = base.index;
        tok = base[0];
      } else {
        out += esc(str.slice(last, start));
      }
      out += RX_MATHY.test(tok) ? '<span class="ci" dir="ltr">' + esc(tok) + '</span>' : esc(tok);
      last = start + tok.length;
    }
    return out + esc(str.slice(last));
  }
  function tx(v) {
    if (!EN) { return esc(v); }
    return esc(v)
      .replace(/ = /g, '\u00A0=\u00A0')
      .replace(/([A-Za-z]) \(/g, '$1\u00A0(');
  }
  var CDIR = EN ? 'ltr' : 'auto';
  /* اتجاه الخيار: عربي دايمًا RTL، فالجزيرة اللاتينية تفضل جوه السطر بدل ما تقلب الاتجاه. */
  var ODIR = EN ? 'ltr' : 'rtl';
  var CCLS = EN ? ' class="ci"' : '';

  var root = document.getElementById('root');
  var view = 'units';
  var partIdx = -1;
  var unitIdx = 0;
  var dr = null;
  var exam = null;
  var timer = null;
  var EXAM_N = 20;          /* عدد أسئلة الامتحان */
  var EXAM_MIN = 1;         /* دقيقة لكل سؤال */


  /* ---------- ترحيل التقدّم بعد حذف الأسئلة المكرّرة ----------
     كل سؤال مكرّر اتشال من البنك ليه توأم اتساب في نفس الدرس. تقدّم الطالب
     اللي كان مسجّل على المحذوف بيتنقل للمتروك مرة واحدة بس عند أول تحميل،
     وبعدها مفتاح المحذوف بيتشال. مفيش أي تقدّم تاني بيتغيّر. */
  var MERGED_IDS = {
    'eng-5c02': 'eng-152',
    'eng-5c03': 'eng-153',
    'eng-6d05': 'eng-185',
    'bizadm-n001': 'bus-011',
    'bizadm-n004': 'bus-002',
    'bizadm-n009': 'bus-017',
    'bizadm-n017': 'bus-039',
    'fr-320': 'fr-313',
    'mat-en-2306': 'mat-en-2303'
  };
  var MERGED_ONCE = 'merged-dup-2026-12-18';
  function owns(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  /* بيرجّع true لما التخزين يتلمس (الترحيل اتنفّذ أول مرة)، فنحفظ مرة واحدة بس. */
  function migrateMerged(o) {
    if (!o.merged || typeof o.merged !== 'object') { o.merged = {}; }
    if (owns(o.merged, MERGED_ONCE)) { return false; }
    var subs = o.subjects || {};
    for (var sid in subs) {
      if (!owns(subs, sid)) { continue; }
      var st = subs[sid] || {}, fields = ['answered', 'miss'];
      for (var fi = 0; fi < fields.length; fi++) {
        var m = st[fields[fi]];
        if (!m || typeof m !== 'object') { continue; }
        for (var from in MERGED_IDS) {
          if (!owns(MERGED_IDS, from) || !owns(m, from)) { continue; }
          if (!owns(m, MERGED_IDS[from])) { m[MERGED_IDS[from]] = m[from]; }
          delete m[from];
        }
      }
    }
    o.merged[MERGED_ONCE] = Date.now();
    return true;
  }

  /* ---------- ترحيل معرّفات بنك الصينية ----------
     معرّفات الصينية كانت ch-001..ch-144، وده نفس بادئة بنك الكيمياء، فتقدّم
     الطالب في مادة كان ممكن يتلبّس على التانية. المعرّفات بقت zh-c001..zh-c144،
     وتقدّم الطالب المسجّل على القديم بيتنقل للجديد مرة واحدة، في مادة الصينية بس. */
  var RENAMED_IDS = {
    'ch-001': 'zh-c001', 'ch-002': 'zh-c002', 'ch-003': 'zh-c003', 'ch-004': 'zh-c004',
    'ch-005': 'zh-c005', 'ch-006': 'zh-c006', 'ch-007': 'zh-c007', 'ch-008': 'zh-c008',
    'ch-009': 'zh-c009', 'ch-010': 'zh-c010', 'ch-011': 'zh-c011', 'ch-012': 'zh-c012',
    'ch-013': 'zh-c013', 'ch-014': 'zh-c014', 'ch-015': 'zh-c015', 'ch-016': 'zh-c016',
    'ch-017': 'zh-c017', 'ch-018': 'zh-c018', 'ch-019': 'zh-c019', 'ch-020': 'zh-c020',
    'ch-021': 'zh-c021', 'ch-022': 'zh-c022', 'ch-023': 'zh-c023', 'ch-024': 'zh-c024',
    'ch-025': 'zh-c025', 'ch-026': 'zh-c026', 'ch-027': 'zh-c027', 'ch-028': 'zh-c028',
    'ch-029': 'zh-c029', 'ch-030': 'zh-c030', 'ch-031': 'zh-c031', 'ch-032': 'zh-c032',
    'ch-033': 'zh-c033', 'ch-034': 'zh-c034', 'ch-035': 'zh-c035', 'ch-036': 'zh-c036',
    'ch-037': 'zh-c037', 'ch-038': 'zh-c038', 'ch-039': 'zh-c039', 'ch-040': 'zh-c040',
    'ch-041': 'zh-c041', 'ch-042': 'zh-c042', 'ch-043': 'zh-c043', 'ch-044': 'zh-c044',
    'ch-045': 'zh-c045', 'ch-046': 'zh-c046', 'ch-047': 'zh-c047', 'ch-048': 'zh-c048',
    'ch-049': 'zh-c049', 'ch-050': 'zh-c050', 'ch-051': 'zh-c051', 'ch-052': 'zh-c052',
    'ch-053': 'zh-c053', 'ch-054': 'zh-c054', 'ch-055': 'zh-c055', 'ch-056': 'zh-c056',
    'ch-057': 'zh-c057', 'ch-058': 'zh-c058', 'ch-059': 'zh-c059', 'ch-060': 'zh-c060',
    'ch-061': 'zh-c061', 'ch-062': 'zh-c062', 'ch-063': 'zh-c063', 'ch-064': 'zh-c064',
    'ch-065': 'zh-c065', 'ch-066': 'zh-c066', 'ch-067': 'zh-c067', 'ch-068': 'zh-c068',
    'ch-069': 'zh-c069', 'ch-070': 'zh-c070', 'ch-071': 'zh-c071', 'ch-072': 'zh-c072',
    'ch-073': 'zh-c073', 'ch-074': 'zh-c074', 'ch-075': 'zh-c075', 'ch-076': 'zh-c076',
    'ch-077': 'zh-c077', 'ch-078': 'zh-c078', 'ch-079': 'zh-c079', 'ch-080': 'zh-c080',
    'ch-081': 'zh-c081', 'ch-082': 'zh-c082', 'ch-083': 'zh-c083', 'ch-084': 'zh-c084',
    'ch-085': 'zh-c085', 'ch-086': 'zh-c086', 'ch-087': 'zh-c087', 'ch-088': 'zh-c088',
    'ch-089': 'zh-c089', 'ch-090': 'zh-c090', 'ch-091': 'zh-c091', 'ch-092': 'zh-c092',
    'ch-093': 'zh-c093', 'ch-094': 'zh-c094', 'ch-095': 'zh-c095', 'ch-096': 'zh-c096',
    'ch-097': 'zh-c097', 'ch-098': 'zh-c098', 'ch-099': 'zh-c099', 'ch-100': 'zh-c100',
    'ch-101': 'zh-c101', 'ch-102': 'zh-c102', 'ch-103': 'zh-c103', 'ch-104': 'zh-c104',
    'ch-105': 'zh-c105', 'ch-106': 'zh-c106', 'ch-107': 'zh-c107', 'ch-108': 'zh-c108',
    'ch-109': 'zh-c109', 'ch-110': 'zh-c110', 'ch-111': 'zh-c111', 'ch-112': 'zh-c112',
    'ch-113': 'zh-c113', 'ch-114': 'zh-c114', 'ch-115': 'zh-c115', 'ch-116': 'zh-c116',
    'ch-117': 'zh-c117', 'ch-118': 'zh-c118', 'ch-119': 'zh-c119', 'ch-120': 'zh-c120',
    'ch-121': 'zh-c121', 'ch-122': 'zh-c122', 'ch-123': 'zh-c123', 'ch-124': 'zh-c124',
    'ch-125': 'zh-c125', 'ch-126': 'zh-c126', 'ch-127': 'zh-c127', 'ch-128': 'zh-c128',
    'ch-129': 'zh-c129', 'ch-130': 'zh-c130', 'ch-131': 'zh-c131', 'ch-132': 'zh-c132',
    'ch-133': 'zh-c133', 'ch-134': 'zh-c134', 'ch-135': 'zh-c135', 'ch-136': 'zh-c136',
    'ch-137': 'zh-c137', 'ch-138': 'zh-c138', 'ch-139': 'zh-c139', 'ch-140': 'zh-c140',
    'ch-141': 'zh-c141', 'ch-142': 'zh-c142', 'ch-143': 'zh-c143', 'ch-144': 'zh-c144'
  };
  var RENAMED_ONCE = 'zh-ids-2026-12-19';
  /* بيرجّع true لما التخزين يتلمس (الترحيل اتنفّذ أول مرة)، فنحفظ مرة واحدة بس.
     الترحيل ده مقصور على مادة الصينية (subjects.zh) عشان بنك الكيمياء لسه
     بيستخدم ch-001..ch-144 وتقدّمه ما يتغيّرش. */
  function migrateRenamed(o) {
    if (!o.renamed || typeof o.renamed !== 'object') { o.renamed = {}; }
    if (owns(o.renamed, RENAMED_ONCE)) { return false; }
    var st = (o.subjects || {}).zh;
    if (st) {
      var fields = ['answered', 'miss'];
      for (var fi = 0; fi < fields.length; fi++) {
        var m = st[fields[fi]];
        if (!m || typeof m !== 'object') { continue; }
        for (var from in RENAMED_IDS) {
          if (!owns(RENAMED_IDS, from) || !owns(m, from)) { continue; }
          if (!owns(m, RENAMED_IDS[from])) { m[RENAMED_IDS[from]] = m[from]; }
          delete m[from];
        }
      }
    }
    o.renamed[RENAMED_ONCE] = Date.now();
    return true;
  }

  /* ---------- ترحيل تقدّم نسخة الفيزياء الإنجليزية ----------
     الصفحة الإنجليزية كانت بتفتح من غير معرّف مادة، فتقدّم الطالب فيها اتسجّل
     تحت subjects["undefined"]. الملف بقى ليه معرّف phys-en، فالتقديم القديم
     بيتنقل ليه مرة واحدة والمفتاح القديم بيتشال. */
  var UNDEF_ID = 'phys-en';
  var UNDEF_ONCE = 'phys-en-2026-12-22';
  function migrateUndef(o) {
    if (!o.merged || typeof o.merged !== 'object') { o.merged = {}; }
    if (owns(o.merged, UNDEF_ONCE)) { return false; }
    var subs = o.subjects || {};
    if (owns(subs, 'undefined')) {
      var from = subs['undefined'] || {}, to = subs[UNDEF_ID];
      if (!to || typeof to !== 'object') { to = subs[UNDEF_ID] = { answered: {} }; }
      var fields = ['answered', 'miss', 'runs'];
      for (var fi = 0; fi < fields.length; fi++) {
        var m = from[fields[fi]], n = 0;
        if (!m || typeof m !== 'object') { continue; }
        for (var c in m) { if (owns(m, c)) { n++; } }
        if (!n) { continue; }
        if (!to[fields[fi]] || typeof to[fields[fi]] !== 'object') { to[fields[fi]] = {}; }
        for (var k in m) {
          if (!owns(m, k) || owns(to[fields[fi]], k)) { continue; }
          to[fields[fi]][k] = m[k];
        }
      }
      delete subs['undefined'];
    }
    o.merged[UNDEF_ONCE] = Date.now();
    return true;
  }

  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (!o || typeof o !== 'object') { o = {}; }
      if (!o.subjects) { o.subjects = {}; }
      /* ترحيل مرة واحدة: تقدّم الأسئلة المكرّرة اللي اتشالت بيتنقل لتوأمها. */
      if (migrateMerged(o)) { save(o); }
      /* ترحيل معرّفات الصينية ch-* إلى zh-c*: مرة واحدة لكل جهاز. */
      if (migrateRenamed(o)) { save(o); }
      /* ترحيل تقدّم الفيزياء الإنجليزية من المفتاح «undefined» إلى phys-en. */
      if (migrateUndef(o)) { save(o); }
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
  /* ---------- أخطائي: كل سؤال غلط بيتسجل في نفس بروفايل الجهاز، وبيفضل
     لحد ما الطالب يجاوبه صح. الأكتر غلط بيطلع الأول. ---------- */
  function missMap() {
    var o = load();
    return (o.subjects && o.subjects[D.id] && o.subjects[D.id].miss) || {};
  }
  function missSave(m) {
    var o = load();
    if (!o.subjects) { o.subjects = {}; }
    if (!o.subjects[D.id]) { o.subjects[D.id] = { answered: {} }; }
    o.subjects[D.id].miss = m;
    save(o);
  }
  function missAdd(item) {
    var m = missMap(), cur = m[item.id] || {};
    m[item.id] = { n: (cur.n || 0) + 1, ts: Date.now() };
    missSave(m);
  }
  function missClear(id) {
    var m = missMap();
    if (m[id]) { delete m[id]; missSave(m); }
  }
  /* أسئلة الأخطاء مرتبة: الأكتر غلط الأول، وبعدها الأقدم. */
  function missItems() {
    var m = missMap(), rows = [];
    for (var i = 0; i < D.items.length; i++) {
      var rec = m[D.items[i].id];
      if (rec) { rows.push({ it: D.items[i], n: rec.n || 1, ts: rec.ts || 0 }); }
    }
    rows.sort(function (a, b) { return (b.n - a.n) || (a.ts - b.ts); });
    var out = [];
    for (var k = 0; k < rows.length; k++) { out.push(rows[k].it); }
    return out;
  }
  function stopTimer() {
    if (timer) { clearInterval(timer); timer = null; }
  }
  function clockText(sec) {
    var m = Math.floor(sec / 60), r = sec % 60;
    return arNum(m) + ':' + (r < 10 ? '٠' : '') + arNum(r);
  }

  function arNum(n) {
    var d = '٠١٢٣٤٥٦٧٨٩';
    return String(n).replace(/[0-9]/g, function (c) { return d.charAt(+c); });
  }

  /* ---------- رقم الوحدة في ترتيب الكتاب ----------
     كارت الوحدة بيحمل اسمها بس، فمش باين رقمها. بنحسب الرقم من ترتيب الوحدة
     في كتاب المادة (نفس الترتيب اللي الأجزاء ماشية عليه) وبنكتبه فوق الاسم:
     «الوحدة الأولى»، «الوحدة الثانية»…
     لو اسم الوحدة فيه رقمها أصلًا (الوحدة الأولى: …، Unit 3: …، الوحدة ١ · …)
     مانضيفش رقم تاني فوقه. والفرع اللي هو نفسه الوحدة (النحو) أو فرع مش وحدات
     (القصة) والدروس الإضافية مابياخدوش رقم. */
  var ORD = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة',
             'الثامنة', 'التاسعة', 'العاشرة', 'الحادية عشرة', 'الثانية عشرة'];
  var RX_UNIT_AR = /الوحدة\s*(?:[٠-٩0-9]+|الأولى|الثانية|الثالثة|الرابعة|الخامسة|السادسة|السابعة|الثامنة|التاسعة|العاشرة)/;
  var RX_UNIT_LAT = /\b(?:unit|unité|unidad|unità)\s*[0-9]+/i;
  function hasUnitNumber(name) {
    var s = String(name == null ? '' : name);
    return RX_UNIT_AR.test(s) || RX_UNIT_LAT.test(s);
  }
  function unitOrdinal(n) {
    return ORD[n - 1] || arNum(n);
  }
  function unitNumberLabel(u, all) {
    if (!u) { return ''; }
    var name = String(u.name == null ? '' : u.name).trim();
    if (!name || hasUnitNumber(name)) { return ''; }
    if (secKey === 'story') { return ''; }
    var sd = secDefOf(secKey);
    if (sd && name === String(sd.t || sd.n).trim()) { return ''; }
    if (/^دروس\s+إضافية/.test(name)) { return ''; }
    /* وحدة الشامل على المادة كلها مش وحدة في الكتاب، فمش بتاخد رقم */
    if (/(كلها|كله)\s*$/.test(name) || /^\s*all\b/i.test(name) || /\bas a whole\b/i.test(name) || /\ball units\b/i.test(name)) { return ''; }
    var ls = u.lessons || [];
    if (ls.length === 1 && /^تدريب شامل/.test(String(ls[0].name || ''))) { return ''; }
    var its = u.items || [];
    if (its.length) {
      var whole = true;
      for (var k = 0; k < its.length; k++) {
        if (!/-all-\d+$/.test(String(its[k].id || ''))) { whole = false; break; }
      }
      if (whole) { return ''; }
    }
    var pos = -1;
    for (var i = 0; i < UNITS.length; i++) { if (UNITS[i] === u) { pos = i; break; } }
    if (pos < 0) { return ''; }
    return 'الوحدة ' + unitOrdinal(pos + 1);
  }

  /* ترتيب الوحدات من ملف البيانات لو موجود (D.order). ده اللي بيثبّت ترتيب
     الوحدات وتقسيمها على الجزأين، بدل ما يتحسب من ترتيب وصول الملفات. */
  var ORDER = null;
  if (D.order && D.order.length) {
    ORDER = [];
    for (var oi = 0; oi < D.order.length; oi++) { ORDER.push(String(D.order[oi]).trim()); }
  }
  function orderPos(name) {
    if (!ORDER) { return -1; }
    var s = String(name == null ? '' : name).trim();
    for (var i = 0; i < ORDER.length; i++) { if (ORDER[i] === s) { return i; } }
    return -1;
  }

  /* الوحدات، وجوّه كل وحدة دروسها بترتيب ظهورها في الملف. */
  function buildUnits(src) {
    var order = [], map = {};
    for (var i = 0; i < src.length; i++) {
      var u = src[i].u;
      if (!map[u]) { map[u] = { name: u, items: [], lessons: [], lmap: {} }; order.push(u); }
      var un = map[u];
      un.items.push(src[i]);
      var l = src[i].l || '';
      if (!un.lmap[l]) { un.lmap[l] = { name: l, items: [] }; un.lessons.push(un.lmap[l]); }
      un.lmap[l].items.push(src[i]);
    }
    var out = [];
    for (var k = 0; k < order.length; k++) { out.push(map[order[k]]); }
    if (ORDER) {
      out.sort(function (a, b) {
        var pa = orderPos(a.name), pb = orderPos(b.name);
        return (pa < 0 ? 1e6 : pa) - (pb < 0 ? 1e6 : pb);
      });
    }
    return out;
  }
  D.items = normalizeItems(D.items);
  var UNITS = buildUnits(D.items);

  /* أجزاء المادة — بنستخدمها بس لو التقسيم بيغطي الوحدات كلها بالظبط.
     لو المادة عندها تقسيم في ملف بياناتها (D.parts + D.order) بنستخدمه هو،
     فالتقسيم بيفضل ثابت من أول فتحة مهما كان ترتيب وصول ملفات الوحدات. */
  function partDefs() {
    if (D.parts && D.parts.length) {
      var out = [], covered = 0, complete = true;
      for (var i = 0; i < D.parts.length; i++) {
        var p = D.parts[i], from = -1, to = -1, ok = true;
        var us = p.units || [];
        for (var k = 0; k < us.length; k++) {
          var pos = orderPos(us[k]);
          if (pos < 0) { ok = false; break; }
          if (from < 0 || pos < from) { from = pos; }
          if (pos > to) { to = pos; }
        }
        if (!ok || from < 0) { complete = false; continue; }
        out.push({ n: p.n, from: from, to: to, term: p.term !== false });
        covered += (to - from + 1);
      }
      if (!complete || !out.length) { return null; }
      if (covered !== (ORDER ? ORDER.length : UNITS.length)) { return null; }
      return out;
    }
    var key = String(D.id).replace(/-en$/, '');
    var p2 = PARTS[key];
    if (!p2 || !p2.length) { return null; }
    /* جزء بيخص فرعًا واحد (النحو مثلًا): بنحوّل مداه من ترتيب الوحدة في الكتاب
       لترتيبها جوه الفرع اللي الطالب واقف فيه. من غير كده الجزء كان بيتقص
       على قايمة وحدات مفلترة، فكان بيطلع فاضي أو بياخد وحدات مش بتاعته. */
    var secDef0 = SECTIONS[key] || null;
    var hasSec = false;
    for (var s0 = 0; s0 < p2.length; s0++) { if (p2[s0].sec) { hasSec = true; } }
    if (hasSec && secDef0) {
      /* «مختلط» = كل الفروع مع بعض، ومكانه شاشة الشامل مش خطوة أجزاء */
      if (!secKey) { return null; }
      var allU = buildUnits(D.items), filt = buildUnits(secItems(secKey)), rank = {};
      for (var f0 = 0; f0 < filt.length; f0++) { rank[filt[f0].name] = f0; }
      var out3 = [], cov = 0;
      for (var j0 = 0; j0 < p2.length; j0++) {
        if (p2[j0].sec !== secKey) { continue; }
        var f1 = -1, t1 = -1;
        for (var g0 = p2[j0].from; g0 <= p2[j0].to && g0 < allU.length; g0++) {
          var r0 = rank[allU[g0].name];
          if (r0 === undefined) { continue; }
          if (f1 < 0 || r0 < f1) { f1 = r0; }
          if (r0 > t1) { t1 = r0; }
        }
        if (f1 < 0) { continue; }
        out3.push({ n: p2[j0].n, from: f1, to: t1, term: p2[j0].term !== false });
        cov += (t1 - f1 + 1);
      }
      if (!out3.length || cov !== filt.length) { return null; }
      /* جزء واحد بس بيغطي الفرع كله: خطوة اختيار الجزء مالهاش لازمة */
      return out3.length > 1 ? out3 : null;
    }
    var maxTo = 0;
    for (var t = 0; t < p2.length; t++) { if (p2[t].to > maxTo) { maxTo = p2[t].to; } }
    var expected = maxTo + 1, covered2 = 0, keep = [];
    for (var j = 0; j < p2.length; j++) {
      if (p2[j].from > p2[j].to) { continue; }
      keep.push(p2[j]);
      covered2 += (p2[j].to - p2[j].from + 1);
    }
    if (!keep.length || covered2 !== expected) { return null; }
    return keep;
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
  /* ---------- فروع المادة ----------
     بعض المواد ليها فروع (نحو / نصوص وقراءة، كلمات / جرامر). فرع كل سؤال في الحقل s،
     والطالب بيختار الفرع من شريط فوق قايمة الوحدات. الافتراضي «مختلط» = كل الأسئلة،
     والاختيار بيتحفظ لكل مادة في بروفايل الجهاز. */
  function secOf(it) {
    if (it && it.s) { return it.s; }
    return SEC_DEF && SEC_DEF.length ? SEC_DEF[SEC_DEF.length - 1].k : '';
  }
  function secItems(k) {
    if (!k || !SEC_DEF) { return D.items; }
    var out = [];
    for (var i = 0; i < D.items.length; i++) { if (secOf(D.items[i]) === k) { out.push(D.items[i]); } }
    return out;
  }
  function secLive() {
    var out = [];
    if (!SEC_DEF) { return out; }
    for (var i = 0; i < SEC_DEF.length; i++) {
      if (secItems(SEC_DEF[i].k).length) { out.push(SEC_DEF[i]); }
    }
    return out;
  }
  function setSection(k) {
    k = k || '';
    if (k === secKey) { return; }
    secKey = k;
    var o = prof();
    if (!o.sec || typeof o.sec !== 'object') { o.sec = {}; }
    if (k) { o.sec[D.id] = k; } else { delete o.sec[D.id]; }
    o.at = Date.now();
    saveProf(o);
    UNITS = buildUnits(secItems(secKey));
    PARTS_DEF = partDefs();
    HAS_PARTS = !!PARTS_DEF;
    partIdx = HAS_PARTS ? (partIdx >= 0 ? partIdx : termPartIdx()) : -1;
    if (HAS_PARTS && partIdx < 0) { renderParts(); } else { renderUnits(); }
  }
  /* ---------- سطر المصدر فوق السؤال ----------
     الطالب لازم يعرف السؤال ده من أنهي نص. السطر بيتكوّن من بيانات السؤال نفسه
     (عنوان الدرس/الوحدة) مش من نص مكتوب بإيد، فمش ممكن يختلف عن الدرس. */
  function cleanLesson(name) {
    var t = String(name || '').replace(/\s+/g, ' ').trim();
    t = t.replace(/^الوحدة\s*[0-9٠-٩]+\s*[:：]\s*/, '');
    t = t.replace(/^الدرس\s+(الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن)\s*[:：]?\s*/, '');
    t = t.replace(/^(Unit|Unité|Unità|Unidad|Lezione|Paso)\s*[0-9]+\s*[:：]\s*/i, '');
    t = t.replace(/^[0-9٠-٩]+(\.[0-9٠-٩]+)?\s+/, '');
    t = t.replace(/^第[一二三四五六七八九十]+课\s*[:：]?\s*/, '');
    t = t.replace(/^\s*\([^)]*\)\s*[:：]?\s*/, '');
    t = t.replace(/\s*\((?:Section|Part)[^)]*\)\s*$/i, '');
    t = t.split(' · ')[0];
    return t.replace(/\s+/g, ' ').trim();
  }
  function srcLabel(it) {
    if (!SEC_DEF || !it) { return ''; }
    var sec = secOf(it);
    var lesson = String(it.l || '');
    var name = cleanLesson(lesson || it.u || '');
    if (sec === 'nahw') { return 'نحو'; }
    var head = 'من نص';
    if (sec === 'gram') { head = 'من درس القواعد'; }
    else if (sec === 'vocab') { head = 'من كلمات'; }
    else if (sec === 'story') { head = 'من قصة'; }
    else if (/شعري/.test(lesson)) { head = 'من نص شعري'; }
    return name ? head + ': ' + shortName(name, 46) : head;
  }
  /* اسم النص: عربي يتعرض زي ما هو، وأي اسم لاتيني أو صيني بيتلف في جزيرة LTR
     واحدة عشان حروفه متتقلبش جوه السطر العربي (Les repas de la journée). */
  function srcName(name) {
    var str = String(name || '');
    if (/[\u0600-\u06FF]/.test(str)) { return isoText(str); }
    return '<bdi dir="ltr">' + esc(str) + '</bdi>';
  }
  function srcLine(it) {
    var label = srcLabel(it);
    if (!label) { return ''; }
    var idx = label.indexOf(': ');
    var body = idx > 0 ? label.slice(0, idx) + ': ' + srcName(label.slice(idx + 2)) : label;
    return '<div class="src' + (EN ? ' ci' : '') + '">' + body + '</div>';
  }

  /* سطر المرجع («المرجع: الجزء الأول، ص ٦٢») بيتكتب في شاشة السؤال وشاشات
     المراجعة كلها، عشان رقم الصفحة ما يغيبش في اللحظة اللي الطالب بيرجع فيها للكتاب. */
  function refLine(it) {
    if (!it || !it.p) { return ''; }
    return 'المرجع: ' + (it.ps ? it.ps + '، ص ' : 'ص ')
      + '<bdi class="ci" dir="ltr">' + arNum(it.p) + '</bdi>'
      + (it.p2 ? ' إلى <bdi class="ci" dir="ltr">' + arNum(it.p2) + '</bdi>' : '');
  }
  /* نسخة قصيرة للقوايم: «ص ٦٢» أو «ص ٦٢ إلى ٦٤». */
  function pageTxt(it) {
    if (!it || !it.p) { return ''; }
    return 'ص ' + arNum(it.p) + (it.p2 ? ' إلى ' + arNum(it.p2) : '');
  }

  /* شريط الفروع: بيظهر بس لما المادة يكون فيها فرع فيه أسئلة. */
  function secRow() {
    var live = secLive();
    if (!live.length) { return ''; }
    var h = '<div class="secrow" role="tablist" aria-label="فروع المادة">';
    for (var i = 0; i < live.length; i++) {
      h += '<button type="button" role="tab" data-sec="' + live[i].k + '"'
        + ' aria-selected="' + (secKey === live[i].k ? 'true' : 'false') + '"'
        + (secKey === live[i].k ? ' class="on"' : '') + '>' + live[i].n + '</button>';
    }
    h += '<button type="button" role="tab" data-sec="" aria-selected="' + (secKey ? 'false' : 'true') + '"'
      + (secKey ? '' : ' class="on"') + '>مختلط</button>';
    return h + '</div>';
  }
  function wireSecRow() {
    var btns = root.querySelectorAll('.secrow [data-sec]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function (e) {
        setSection(e.currentTarget.getAttribute('data-sec'));
      });
    }
  }
  if (SEC_DEF) {
    var _po = prof();
    var _pk = (_po.sec && typeof _po.sec === 'object') ? _po.sec[D.id] : '';
    if (_pk && secItems(_pk).length) {
      secKey = _pk;
      UNITS = buildUnits(secItems(secKey));
      PARTS_DEF = partDefs();
      HAS_PARTS = !!PARTS_DEF;
    }
  }
  if (HAS_PARTS) { partIdx = termPartIdx(); } else { partIdx = -1; }

  function unitsOfPart(pi) {
    if (!HAS_PARTS || pi < 0 || !PARTS_DEF[pi]) { return UNITS; }
    var p = PARTS_DEF[pi], out = [];
    for (var i = p.from; i <= p.to && i < UNITS.length; i++) { out.push(UNITS[i]); }
    return out;
  }
  function unitIndexIn(all, u) {
    for (var i = 0; i < UNITS.length; i++) { if (UNITS[i] === u) { return i; } }
    return 0;
  }

  /* جزء الشامل على المادة: جزء فيه وحدة واحدة بدروس واحدة (مراجعة شاملة).
     بنستخدمه عشان كارت الشامل يفضل متاح من شاشة الوحدات كمان، مش من شاشة
     الأجزاء بس: الطالب اللي عنده ترم محفوظ بيدخل على الوحدات على طول. */
  function wholePart() {
    if (!PARTS_DEF) { return null; }
    for (var i = 0; i < PARTS_DEF.length; i++) {
      var p = PARTS_DEF[i];
      if (p.term !== false) { continue; }
      var us = unitsOfPart(i);
      if (us.length === 1 && us[0].lessons.length === 1) { return { i: i, p: p, u: us[0] }; }
    }
    return null;
  }
  function wholeCard(wp) {
    var items = wp.u.items;
    var d = answeredIn(items), total = items.length, rest = total - d;
    var ttl = stripPartPrefix(wp.u.name);
    return '<button class="unit allq" type="button" id="allsubj">'
      + '<span class="top"><span class="ttl' + (EN ? ' ci' : '') + '" dir="' + CDIR + '">'
      + (EN ? ttl : isoText(ttl)) + '</span>'
      + cntHtml(d, total, rest) + '</span>'
      + barHtml(d, total)
      + '<span class="sub">' + (cntLoading()
        ? 'جارٍ تحميل أسئلة الشامل…'
        : (rest === 0
          ? 'أُتمّت أسئلة الشامل · اضغط للمراجعة من جديد'
          : 'الشامل على المادة كلها · متبقٍ ' + cnt(rest, NUM_Q))) + '</span>'
      + '</button>';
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
  /* ---------- نتيجة التدريب ----------
     answered فيه حالة كل سؤال (صح/غلط + وقت)، ومنه بنحسب نتيجة أي تدريب.
     runs فيه آخر نتيجة مسجّلة لكل تدريب (صح/إجمالي + وقت)، وهي اللي بتظهر
     في شاشة «خلصت» لما الطالب يفتح تدريب خلّصه قبل كده. */
  function scoreOf(items) {
    var st = answeredMap(), total = items.length, done = 0, ok = 0, last = 0;
    for (var i = 0; i < items.length; i++) {
      var a = st[items[i].id];
      if (!a) { continue; }
      done++;
      if (a.ok) { ok++; }
      if (a.ts && a.ts > last) { last = a.ts; }
    }
    return { total: total, done: done, ok: ok, pct: total ? Math.round(ok / total * 100) : 0, last: last };
  }
  function runsMap() {
    var o = load();
    return (o.subjects[D.id] && o.subjects[D.id].runs) || {};
  }
  function runSave(key, rec) {
    if (!key) { return; }
    var o = load();
    if (!o.subjects[D.id]) { o.subjects[D.id] = { answered: {} }; }
    if (!o.subjects[D.id].runs) { o.subjects[D.id].runs = {}; }
    o.subjects[D.id].runs[key] = rec;
    save(o);
  }
  /* مفتاح نتيجة التدريب: الدرس أو الوحدة أو مجموعة المختلط */
  function scopeKeyOf(d) {
    if (!d) { return ''; }
    if (d.mode === 'mix') { return 'M|' + (d.title || ''); }
    if (d.mode === 'miss') { return ''; }
    if (d.lesson) { return 'L|' + d.lesson.name; }
    var u = UNITS[d.unit];
    return 'U|' + (u ? u.name : '');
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
  /* اسم الوحدة أو الدرس اللي جواه أقواس فيها أقسام الكتاب (Section A / Section B):
     الاسم القصير فوق، والأقسام في سطر صغير تحته، بدل زرار طويل على الموبايل. */
  function splitSections(name) {
    var s = String(name == null ? '' : name).trim();
    var m = s.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
    if (m && /(section|part|القسم|جزء)/i.test(m[2])) {
      return { short: m[1].trim(), sec: m[2].trim() };
    }
    return { short: s, sec: '' };
  }
  function secLine(parts) {
    if (!parts.sec) { return ''; }
    return '<span class="sub2 secs' + (EN ? ' ci' : '') + '" dir="' + CDIR + '">'
      + (EN ? parts.sec : isoText(parts.sec)) + '</span>';
  }
  function lessonLabel(name) {
    /* «الوحدة 9: …» جوه وحدة اسمها نفس الاسم — بنشيل التكرار */
    return String(name).replace(/^الوحدة\s*[0-9٠-٩]+\s*[:：]\s*/, '');
  }

  /* زر الرجوع: مكانه في الشريط العلوي جنب زر الوضع الليلي، بنفس مقاسه وشكله.
     السهم بيشاور لليمين لأنه رجوع في صفحة عربية. onCard للشاشات اللي مالهاش
     شريط كحلي (شاشة السؤال) فبياخد لون الكارت. */
  function navBack(id, onCard) {
    return '<button class="navback' + (onCard ? ' oncard' : '') + '" type="button" id="' + id + '"'
      + ' aria-label="رجوع" title="رجوع">'
      + '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg>'
      + '</button>';
  }

  /* رجوع للصفحة الرئيسية: أول درجة في السلم، من أي شاشة في المادة. */
  function wireHome() {
    var th = document.getElementById('tohome');
    if (th) { th.addEventListener('click', function () { location.href = 'index.html'; }); }
  }

  /* ---------- الأجزاء ---------- */
  function renderParts() {
    stopTimer();
    if (!PARTS_DEF) { HAS_PARTS = false; partIdx = -1; return renderUnits(); }
    view = 'parts';
    var h = '<div class="band navband">' + navBack('tohome') + '<span class="kick">مادة</span><h1>' + D.subject + '</h1>'
      + '<p>' + (PARTS_DEF.length > 2 ? 'المنهج كالكتاب. اختر الجزء، ثم الوحدة، ثم الدرس.' : 'المنهج مقسوم إلى جزأين كالكتاب. اختر الجزء، ثم الوحدة، ثم الدرس.') + '</p></div>'
      + (D.note ? '<div class="card"><p class="note">' + D.note + '</p></div>' : '');
    h += secRow() + pendingNote();
    h += '<div class="list">';
    /* الشامل على المادة (جزء فيه وحدة واحدة بدرس واحد) مش جزء من الكتاب:
       مكانه شاشة الوحدات، مش خطوة الأجزاء. */
    var wpSkip = wholePart();
    for (var i = 0; i < PARTS_DEF.length; i++) {
      /* جزء مش ترم (term:false) ومداه وحدة واحدة = الشامل على المادة. بنستثنيه
         من قايمة الأجزاء من أول لحظة، حتى قبل ما وحداته توصل. */
      if ((wpSkip && wpSkip.i === i) || (PARTS_DEF[i].term === false && PARTS_DEF[i].from === PARTS_DEF[i].to)) { continue; }
      var p = PARTS_DEF[i];
      var us = unitsOfPart(i);
      var all = [];
      for (var k = 0; k < us.length; k++) { all = all.concat(us[k].items); }
      var d = answeredIn(all), total = all.length, rest = total - d;
      var names = [];
      for (var k2 = 0; k2 < us.length; k2++) { names.push(stripPartPrefix(us[k2].name)); }
      /* جزء فيه وحدة واحدة = الشامل على المادة. الاسم بيتاخد من الوحدة نفسها
         مش من خريطة الأجزاء، فالإصدار الإنجليزي بياخد اسمه بدل الاسم العربي. */
      var pTitle = (us.length === 1) ? stripPartPrefix(us[0].name) : p.n;
      h += '<button class="unit" type="button" data-part="' + i + '">'
        + '<span class="top"><span class="ttl' + (EN ? ' ci' : '') + '" dir="' + CDIR + '">'
        + (EN ? pTitle : isoText(pTitle)) + '</span>'
        + cntHtml(d, total, rest) + '</span>'
        + barHtml(d, total)
        + '<span class="sub">' + arNum(us.length) + ' وحدة · '
        + (cntLoading() ? 'جارٍ التحميل…' : (rest === 0 ? 'أُتمّت أسئلة الجزء' : 'متبقٍ ' + cnt(rest, NUM_Q))) + '</span>'
        + '<span class="sub2">' + names.join(' · ') + '</span>'
        + '</button>';
    }
    h += '</div>';
    root.innerHTML = h;
    wireSecRow();
    wireHome();
    var rl = document.getElementById('retryload');
    if (rl) { rl.addEventListener('click', function () { PENDING = (window.__DEFER || []).slice(); renderUnits(); loadDeferred(); }); }
    var btns = root.querySelectorAll('[data-part]');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', function (e) {
        partIdx = parseInt(e.currentTarget.getAttribute('data-part'), 10);
        if (PARTS_DEF[partIdx].term !== false) { setTerm(partIdx === 1 ? 'p2' : 'p1'); }
        renderUnits();
      });
    }
  }

  /* ---------- الوحدات ---------- */
  /* سطر الترم: بيوري الطالب هو في أنهي ترم، وبيدي طريقة يغيّره من غير ما يخرج. */
  function termRow() {
    if (!HAS_PARTS || partIdx < 0) { return ''; }
    if (PARTS_DEF[partIdx].term === false) {
      return '<div class="qhead backrow">'
        + '<button class="back" type="button" id="toparts2">الأجزاء</button>'
        + '<span class="step">' + PARTS_DEF[partIdx].n + '</span></div>';
    }
    return '<div class="qhead backrow">'
      + '<button class="back" type="button" id="toparts3">الأجزاء</button>'
      + '<button class="back" type="button" id="chgterm">تغيير الفصل الدراسي</button>'
      + '<span class="step">الفصل الدراسي ' + (partIdx === 0 ? 'الأول' : 'الثاني')
      + ' · ' + PARTS_DEF[partIdx].n + '</span></div>';
  }

  /* الأداتين اللي فوق قايمة الوحدات: أخطائي، وامتحان بالوقت */
  function toolCards() {
    var mc = missItems().length;
    return '<button class="unit tool" type="button" id="openmiss">'
      + '<span class="top"><span class="ttl">أخطائي</span>'
      + '<span class="cnt"><b>' + cnt(mc, NUM_Q) + '</b></span></span>'
      + '<span class="sub">' + (mc
        ? 'الأسئلة التي أخطأت فيها · الأكثر خطأً يأتي أولًا'
        : 'لا توجد أخطاء حتى الآن · أي سؤال تخطئ فيه يُسجَّل هنا') + '</span>'
      + '</button>'
      + '<button class="unit tool exam" type="button" id="openexam">'
      + '<span class="top"><span class="ttl">امتحان بالوقت</span>'
      + '<span class="cnt"><b>' + cnt(EXAM_N, NUM_Q) + '</b></span></span>'
      + '<span class="sub">على وحدة أو على الفصل الدراسي كاملًا · دقيقة لكل سؤال · دون تصحيح أثناء الحل</span>'
      + '</button>';
  }
  function wireToolCards() {
    var om = document.getElementById('openmiss');
    if (om) { om.addEventListener('click', renderMistakes); }
    var oe = document.getElementById('openexam');
    if (oe) { oe.addEventListener('click', renderExamSetup); }
  }

  /* ---------- مختلط: الشامل على الفرعين معًا ---------- */
  function mixItems(set) {
    if (!set || !set.ids) { return []; }
    var out = [];
    for (var i = 0; i < set.ids.length; i++) {
      var it = metaOf(set.ids[i]);
      if (it) { out.push(it); }
    }
    return out;
  }
  /* توزيع أسئلة المجموعة على فروع المادة، بيتكتب في سطر صغير تحت الكارت */
  function mixSecLine(items) {
    var seen = {}, out = [];
    for (var i = 0; i < items.length; i++) {
      var k = secOf(items[i]);
      seen[k] = (seen[k] || 0) + 1;
    }
    if (SEC_DEF) {
      for (var j = 0; j < SEC_DEF.length; j++) {
        var n = seen[SEC_DEF[j].k];
        if (!n) { continue; }
        out.push('من ' + (SEC_DEF[j].t || SEC_DEF[j].n) + ' ' + arNum(n));
        delete seen[SEC_DEF[j].k];
      }
    }
    for (var k2 in seen) { if (seen[k2]) { out.push('من ' + esc(k2) + ' ' + arNum(seen[k2])); } }
    return out.join(' · ');
  }
  function mixCard(si) {
    var set = MIXES[si];
    var items = mixItems(set);
    var total = items.length || (set && set.ids ? set.ids.length : 0);
    var d = answeredIn(items), rest = total - d;
    var secs = mixSecLine(items);
    return '<button class="unit allq" type="button" data-mix="' + si + '">'
      + '<span class="top"><span class="ttl">' + esc(set.n) + '</span>'
      + cntHtml(d, total, rest) + '</span>'
      + barHtml(d, total)
      + '<span class="sub">' + (cntLoading()
        ? 'جارٍ تحميل أسئلة المجموعة…'
        : (rest === 0
          ? 'أُتمّت أسئلة المجموعة · اضغط لنتيجتك'
          : (set.sub ? esc(set.sub) + ' · ' : 'الأسئلة التي لم تُجب عنها · ') + 'متبقٍ ' + cnt(rest, NUM_Q))) + '</span>'
      + (secs ? '<span class="sub2">' + secs + '</span>' : '')
      + '</button>';
  }
  function renderMixed() {
    stopTimer();
    view = 'units';
    partIdx = -1;
    var h = '<div class="band navband">' + navBack('tohome') + '<span class="kick">' + D.subject + '</span><h1>مختلط</h1>'
      + '<p>مراجعة على فروع المادة معًا: نحو ونصوص وقراءة وقصة في مجموعة واحدة، بالتبادل.</p></div>'
      + '';
    if (D.note) { h += '<div class="card"><p class="note">' + D.note + '</p></div>'; }
    h += secRow() + pendingNote();
    h += '<div class="list">';
    for (var si = 0; si < MIXES.length; si++) { h += mixCard(si); }
    h += toolCards();
    h += '</div>';
    root.innerHTML = h;
    var mb = root.querySelectorAll('[data-mix]');
    for (var b = 0; b < mb.length; b++) {
      mb[b].addEventListener('click', function (e) {
        startMix(parseInt(e.currentTarget.getAttribute('data-mix'), 10));
      });
    }
    wireToolCards();
    wireSecRow();
    wireHome();
    var rlm = document.getElementById('retryload');
    if (rlm) { rlm.addEventListener('click', function () { PENDING = (window.__DEFER || []).slice(); renderUnits(); loadDeferred(); }); }
  }

  function startMix(si, force) {
    var set = MIXES[si] || MIXES[0];
    if (!set) { return renderUnits(); }
    var items = mixItems(set);
    /* ملفات وحدات لسه بتوصل: منبدأش بمجموعة ناقصة */
    if (PENDING.length && set.ids && items.length < set.ids.length) { return renderMixed(); }
    if (!items.length) { return renderMixed(); }
    var rest = unansweredIn(items);
    /* خلصت المجموعة: بنعرض نتيجتها وزرار «عيد»، مش بنبدأ من غير ما الطالب يطلب. */
    if (!rest.length && !force) { return showMixResult(si); }
    /* المجموعة المعلَّمة one بتمشي مرة واحدة كاملة، زي الشامل القديم.
       والإعادة كمان بتمشي كاملة عشان تطلع نتيجة واحدة واضحة. */
    var size = (set.one || force) ? items.length : chunkSize(items.length);
    dr = { unit: -1, lesson: null, items: items, size: size, queue: (force ? items : rest).slice(0, size),
           qi: 0, hit: 0, missed: [], log: {}, ord: {}, mode: 'mix', mix: si, title: set.n };
    view = 'drill';
    renderQ();
  }

  function renderUnits() {
    stopTimer();
    view = 'units';
    /* مختلط: مجموعة واحدة فيها نحو ونصوص مع بعض */
    if (MIXES.length && SEC_DEF && !secKey) { return renderMixed(); }
    if (HAS_PARTS && partIdx < 0) { return renderParts(); }
    var us = unitsOfPart(partIdx);
    var h = '';
    if (HAS_PARTS && partIdx >= 0) {
      h += '<div class="band navband">' + navBack('tohome') + '<span class="kick">' + D.subject + '</span>'
        + '<h1>' + PARTS_DEF[partIdx].n + '</h1>'
        + '<p>الوحدات في هذا الجزء. اختر وحدة لدراسة دروسها، وفي آخرها تدريب شامل عليها.</p></div>'
        + termRow();
    } else {
      var sd0 = secDefOf(secKey);
      h += '<div class="band navband">' + navBack('tohome') + '<span class="kick">' + D.subject + '</span>'
        + '<h1>' + (sd0 && sd0.t ? sd0.t : D.subject) + '</h1>'
        + '<p>' + (sd0 && sd0.t
          ? 'الوحدات في هذا الفرع، كل وحدة بدروسها وفي آخرها تدريب شامل عليها.'
          : 'تدريبات على المنهج. اختر وحدة لدراسة دروسها، وفي آخرها تدريب شامل عليها.') + '</p></div>'
        + '';
    }
    if (D.note) { h += '<div class="card"><p class="note">' + D.note + '</p></div>'; }
    h += secRow() + pendingNote();
    h += '<div class="list">';
    /* الشامل على المادة: كارت فوق القايمة كمان، عشان يوصل له الطالب اللي
       بيدخل على الوحدات على طول من غير ما يعدّي على شاشة الأجزاء. */
    var wpTop = (HAS_PARTS && partIdx >= 0 && !(PARTS_DEF[partIdx] && PARTS_DEF[partIdx].term === false))
      ? wholePart() : null;
    if (wpTop) { h += wholeCard(wpTop); }
    /* أداتين على طول في أول القايمة: أخطائي، وامتحان بالوقت */
    h += toolCards();
    /* فرع اتختار ومالوش أسئلة: بنقولها صريح بدل صفحة فاضية.
       ده بيحصل لما ملف بيانات الفرع ما يوصلش للجهاز. */
    if (!us.length) {
      var secName = '';
      if (SEC_DEF) {
        for (var q0 = 0; q0 < SEC_DEF.length; q0++) { if (SEC_DEF[q0].k === secKey) { secName = SEC_DEF[q0].n; } }
      }
      h += '<div class="card" id="secempty"><p class="lead">'
        + (secName ? 'أسئلة «' + esc(secName) + '» لم تصل إلى هذا الجهاز.' : 'أسئلة هذه المادة لم تصل إلى هذا الجهاز.')
        + '</p><p class="note">افتح الصفحة مرة واحدة مع اتصال بالإنترنت، وبعدها تعمل دون اتصال.</p>'
        + '<button class="next" type="button" id="retry-sec">إعادة المحاولة</button></div>';
    }
    for (var i = 0; i < us.length; i++) {
      var u = us[i], d = answeredIn(u.items), total = u.items.length, rest = total - d;
      var nLessons = u.lessons.length;
      var sub = cntLoading()
        ? 'جارٍ تحميل أسئلة الوحدة…'
        : (nLessons > 1 ? cnt(nLessons, NUM_D) + ' · ' : '')
          + (rest === 0 ? 'أُتمّت أسئلة الوحدة' : 'متبقٍ ' + cnt(rest, NUM_Q));
      var uparts = splitSections(stripPartPrefix(u.name));
      var ulab = unitNumberLabel(u, us);
      h += '<button class="unit" type="button" data-unit="' + unitIndexIn(us, u) + '">'
        + (ulab ? '<span class="unum">' + ulab + '</span>' : '')
        + '<span class="top"><span class="ttl' + (EN ? ' ci' : '') + '" dir="' + CDIR + '">'
        + (EN ? uparts.short : isoText(uparts.short)) + '</span>'
        + cntHtml(d, total, rest) + '</span>'
        + secLine(uparts)
        + barHtml(d, total)
        + '<span class="sub">' + sub + '</span>'
        + '</button>';
    }
    h += '</div>';
    root.innerHTML = h;
    var tp = document.getElementById('toparts');
    if (tp) { tp.addEventListener('click', renderParts); }
    wireToolCards();
    var tp2 = document.getElementById('toparts2');
    if (tp2) { tp2.addEventListener('click', renderParts); }
    var tp3 = document.getElementById('toparts3');
    if (tp3) { tp3.addEventListener('click', renderParts); }
    var wcTop = document.getElementById('allsubj');
    if (wcTop && wpTop) {
      wcTop.addEventListener('click', function () { openUnit(unitIndexIn(UNITS, wpTop.u)); });
    }
    var ct = document.getElementById('chgterm');
    if (ct) {
      ct.addEventListener('click', function () {
        partIdx = partIdx === 0 ? 1 : 0;
        if (PARTS_DEF[partIdx].term !== false) { setTerm(partIdx === 1 ? 'p2' : 'p1'); }
        renderUnits();
      });
    }
    wireSecRow();
    wireHome();
    var rl2 = document.getElementById('retryload');
    if (rl2) { rl2.addEventListener('click', function () { PENDING = (window.__DEFER || []).slice(); renderUnits(); loadDeferred(); }); }
    var rs = document.getElementById('retry-sec');
    if (rs) { rs.addEventListener('click', function () { PENDING = (window.__DEFER || []).slice(); renderUnits(); loadDeferred(); }); }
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
    if (u.lessons.length <= 1) { return startDrill(i, u.lessons[0] || null); }
    renderUnit();
  }

  function renderUnit() {
    stopTimer();
    view = 'unit';
    var u = UNITS[unitIdx];
    var d = answeredIn(u.items), total = u.items.length, rest = total - d;
    var pct = total ? Math.round(d / total * 100) : 0;
    var h = '<div class="band navband">' + navBack('tounits') + '<span class="kick">' + D.subject
      + (HAS_PARTS && partIdx >= 0 ? ' · ' + PARTS_DEF[partIdx].n : '') + '</span>'
      + '<h1' + (EN ? ' class="ci" dir="ltr" style="text-align:left"' : '') + '>'
      + (EN ? stripPartPrefix(u.name) : isoText(stripPartPrefix(u.name))) + '</h1>'
      + '<p>' + cnt(u.lessons.length, NUM_D) + ' · تم حل ' + arNum(d) + ' من ' + cnt(total, NUM_Q) + '</p></div>';
    h += '<div class="list">';
    for (var i = 0; i < u.lessons.length; i++) {
      var l = u.lessons[i];
      var ld = answeredIn(l.items), lt = l.items.length, lrest = lt - ld;
      var lpct = lt ? Math.round(ld / lt * 100) : 0;
      var lparts = splitSections(lessonLabel(l.name));
      h += '<button class="unit les" type="button" data-lesson="' + i + '">'
        + '<span class="top"><span class="ttl' + (EN ? ' ci' : '') + '" dir="' + CDIR + '">'
        + (EN ? lparts.short : isoText(lparts.short)) + '</span>'
        + '<span class="cnt"><b>' + arNum(ld) + '</b> من ' + arNum(lt) + '</span></span>'
        + secLine(lparts)
        + '<span class="bar"><i style="width:' + lpct + '%"></i></span>'
        + '<span class="sub">' + (lrest === 0 ? 'أُتمّت أسئلة الدرس' : 'متبقٍ ' + cnt(lrest, NUM_Q)) + '</span>'
        + '</button>';
    }
    /* وحدة فيها درس شامل جاهز في بياناتها: مانعرضش كارت الشامل التلقائي فوقه */
    var hasOwnComp = false;
    for (var hc = 0; hc < u.lessons.length; hc++) {
      if (/^تدريب شامل/.test(String(u.lessons[hc].name))) { hasOwnComp = true; break; }
    }
    if (!hasOwnComp) { h += '<button class="unit allq" type="button" id="unitall">'
      + '<span class="top"><span class="ttl">تدريب شامل على الوحدة</span>'
      + '<span class="cnt"><b>' + arNum(d) + '</b> من ' + arNum(total)
      + '<span class="pc' + (rest === 0 ? ' full' : '') + '">' + arNum(pct) + '٪</span></span></span>'
      + '<span class="bar"><i style="width:' + pct + '%"></i></span>'
      + '<span class="sub">' + (rest === 0 ? 'أُتمّت أسئلة الوحدة كلها' : 'الأسئلة التي لم تُجب عنها · ' + cnt(rest, NUM_Q)) + '</span>'
      + '</button>'; }
    h += '</div>';
    root.innerHTML = h;
    document.getElementById('tounits').addEventListener('click', renderUnits);
    var ua = document.getElementById('unitall');
    if (ua) { ua.addEventListener('click', function () { startDrill(unitIdx, null); }); }
    var btns = root.querySelectorAll('[data-lesson]');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', function (e) {
        startDrill(unitIdx, u.lessons[parseInt(e.currentTarget.getAttribute('data-lesson'), 10)]);
      });
    }
  }

  /* ---------- التدريب ---------- */
  function startDrill(ui, lesson, force) {
    /* ملفات المادة لسه بتوصل: ما نبدأش تدريب على جزء من الأسئلة. بنرجّع الطالب
       لشاشة الوحدات اللي بتقول «جارٍ تحميل باقي الوحدات…» لحد ما توصل كلها. */
    if (PENDING.length) { return renderUnits(); }
    var u = UNITS[ui];
    var items = lesson ? lesson.items : u.items;
    var rest = unansweredIn(items);
    /* التدريب خلص قبل كده: بنعرض نتيجته ونخلي الطالب هو اللي يقرر يعيده. */
    if (!rest.length && !force) { return showLessonResult(ui, lesson); }
    var size = force ? items.length : chunkSize(items.length);
    var queue = (force ? items : rest).slice(0, size);
    if (!lesson) {
      /* التدريب الشامل على الوحدة: نفس مسار الدرس — اختيار، ثم تأكيد، ثم
         تصحيح بالصح والخطأ والشرح، والسؤال اللي تخطئ فيه يتسجل في «أخطائي»
         على طول. مفيش هنا أي انتقال تلقائي لغير السؤال. */
      dr = { unit: ui, lesson: null, items: items, size: size, queue: queue,
             qi: 0, hit: 0, missed: [], log: {}, ord: {}, mode: 'unit', picked: null };
      view = 'drill';
      renderQ();
      return;
    }
    dr = { unit: ui, lesson: lesson, items: items, size: size, queue: queue, qi: 0, hit: 0, missed: [], log: {}, ord: {}, picked: null };
    view = 'drill';
    renderQ();
  }

  function scopeLabel() {
    if (!dr) { return ''; }
    if (dr.mode === 'miss') { return 'أخطائي'; }
    if (dr.mode === 'exam' || dr.mode === 'mix') { return dr.title; }
    return dr.lesson ? lessonLabel(dr.lesson.name) : 'تدريب شامل على الوحدة';
  }

  var largeQuestion = false;
  var questionSizeEnabled = document.body.hasAttribute('data-question-size');
  var closeActiveFocus = null;

  function questionSizeButton(examMode) {
    if (!questionSizeEnabled) { return ''; }
    if (examMode) {
      return '<button type="button" class="question-size" id="question-size" aria-controls="question-text" aria-pressed="'
        + String(largeQuestion) + '">تكبير نص السؤال</button>';
    }
    return '<button type="button" class="question-size" id="question-size" aria-haspopup="dialog" aria-controls="question-focus">تكبير السؤال</button>';
  }


  /* ===== قراءة السؤال بالصوت العربي من الجهاز ===== */
  function arabicVoice() {
    if (!('speechSynthesis' in window)) { return null; }
    var vs = window.speechSynthesis.getVoices() || [];
    for (var i = 0; i < vs.length; i++) {
      if (/^ar([-_]|$)/i.test(vs[i].lang || '')) { return vs[i]; }
    }
    return null;
  }
  function sayButton() {
    /* الزرار بيظهر طول ما المتصفح بيعرف ينطق. الصوت نفسه بيتحدد وقت الضغط،
       لأن كروم على أندرويد بيرجع قايمة أصوات فاضية أول ما الصفحة تفتح. */
    if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') { return ''; }
    return '<button type="button" class="sayq" id="sayq" aria-label="قراءة السؤال بصوت عالٍ">'
      + '<span aria-hidden="true">🔊</span> اقرأ السؤال</button>'
      + '<span class="sayhint" id="sayhint" role="status" aria-live="polite"></span>';
  }
  function ttsText(item) {
    var parts = [String(item.q || '')];
    if (item.ul) { parts.push('المطلوب إعراب كلمة ' + item.ul); }
    if (item.o && item.o.length) { parts.push('الخيارات: ' + item.o.join('، ')); }
    return parts.join('. ');
  }
  var SAY_NOVOICE = 'لا يوجد صوت عربي على هذا الجهاز. فعّل صوتًا عربيًا من إعدادات الجهاز.';
  function hookSay(item) {
    var b = document.getElementById('sayq');
    if (!b) { return; }
    var hint = document.getElementById('sayhint');
    function tell(msg) { if (hint) { hint.textContent = msg; } }
    b.addEventListener('click', function () {
      if (!('speechSynthesis' in window)) { tell(SAY_NOVOICE); return; }
      /* الصوت بيتحدد دلوقتي، وقت الضغط، مش وقت فتح الصفحة. */
      var v = arabicVoice();
      try {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(ttsText(item));
        if (v) { u.voice = v; u.lang = v.lang || 'ar-EG'; } else { u.lang = 'ar-EG'; }
        u.rate = 0.95;
        var started = false;
        u.onstart = function () { started = true; tell(''); };
        u.onerror = function () { if (!v) { tell(SAY_NOVOICE); } };
        window.speechSynthesis.speak(u);
        /* من غير صوت عربي معروف: بنسيب الجهاز يجرب، ولو ما بدأش في لحظة بنقولها صريح */
        if (!v) { setTimeout(function () { if (!started) { tell(SAY_NOVOICE); } }, 900); }
      } catch (e) { tell(SAY_NOVOICE); }
    });
  }

  function hookExamQuestionSize() {
    var button = document.getElementById('question-size');
    if (!button) { return; }
    var grid = root.querySelector('.qgrid');
    function apply() {
      grid.classList.toggle('question-large', largeQuestion);
      button.setAttribute('aria-pressed', String(largeQuestion));
    }
    apply();
    button.addEventListener('click', function () { largeQuestion = !largeQuestion; apply(); });
  }

  function ensureConfirm(cw, active) {
    if (!cw) { return null; }
    var b = cw.querySelector('#confirm');
    if (!b) {
      b = document.createElement('button');
      b.className = 'next';
      b.type = 'button';
      b.id = 'confirm';
      b.textContent = 'تأكيد';
      b.addEventListener('click', onConfirm);
      cw.appendChild(b);
    }
    b.disabled = !active;
    return b;
  }

  function hookQuestionFocus(stepTxt, reopen) {
    var button = document.getElementById('question-size');
    if (!button) { return; }
    var grid = root.querySelector('.qgrid');
    var anchor = document.createComment('focus grid position');
    grid.parentNode.insertBefore(anchor, grid);
    var dialog = document.createElement('dialog');
    dialog.id = 'question-focus';
    dialog.className = 'question-focus';
    dialog.setAttribute('aria-labelledby', 'question-focus-title');
    dialog.innerHTML = '<div class="focus-shell"><header class="focus-head"><div><h2 id="question-focus-title">شاشة التركيز</h2>'
      + '<p class="focus-step"></p></div><button type="button" class="question-size focus-close" autofocus>العودة إلى التدريب</button></header>'
      + '<div class="focus-content"></div></div>';
    dialog.querySelector('.focus-step').textContent = stepTxt;
    root.appendChild(dialog);
    var exit = dialog.querySelector('.focus-close');
    var content = dialog.querySelector('.focus-content');
    var frame = null;
    var oldSideScroll = 0;
    try { frame = window.frameElement; } catch (e) { /* standalone or cross-origin */ }

    function close(restore) {
      if (closeActiveFocus !== close) { return; }
      closeActiveFocus = null;
      if (dialog.open && typeof dialog.close === 'function') { dialog.close(); }
      else { dialog.removeAttribute('open'); }
      anchor.parentNode.insertBefore(grid, anchor.nextSibling);
      if (frame) { frame.classList.remove('frame-focus'); }
      document.body.classList.remove('focus-active');
      var pending = grid.querySelector('#confirm:disabled');
      if (pending) { pending.remove(); }
      grid.querySelector('.qside').scrollTop = oldSideScroll;
      if (restore) { button.focus({preventScroll:true}); }
    }
    function open() {
      if (closeActiveFocus) { return; }
      oldSideScroll = grid.querySelector('.qside').scrollTop;
      content.appendChild(grid);
      if (!grid.querySelector('.opt[disabled]')) {
        ensureConfirm(grid.querySelector('#confirmwrap'), dr.picked !== undefined && dr.picked !== null);
      }
      if (frame) { frame.classList.add('frame-focus'); }
      document.body.classList.add('focus-active');
      closeActiveFocus = close;
      if (typeof dialog.showModal === 'function') { dialog.showModal(); }
      else { dialog.setAttribute('open', ''); exit.focus(); }
    }
    exit.addEventListener('click', function () { close(true); });
    dialog.addEventListener('cancel', function (e) { e.preventDefault(); close(true); });
    button.addEventListener('click', open);
    if (reopen) { open(); }
  }

  /* التنقل بين الأسئلة من غير إجابة: السؤال اللي بنسيبه بيفضل زي ما هو،
     ما بيتحسبش غلط وما بيتسجّلش، وبنرجع له في أي وقت. */
  function navHtml(ix, len, prevId, nextId) {
    return '<div class="qnavrow">'
      + '<button class="qnavbtn prev" type="button" id="' + prevId + '"' + (ix === 0 ? ' disabled' : '') + '>السؤال السابق</button>'
      + '<button class="qnavbtn nxt" type="button" id="' + nextId + '"' + (ix === len - 1 ? ' disabled' : '') + '>السؤال التالي</button>'
      + '</div>';
  }

  function goTo(ix) {
    if (!dr || ix < 0 || ix >= dr.queue.length || ix === dr.qi) { return; }
    var wasFocused = !!closeActiveFocus;
    if (wasFocused) { closeActiveFocus(false); }
    dr.qi = ix;
    /* الاختيار المرسوم بيرجع لاختيار السؤال نفسه: سؤال متجاوب بترجع له إجابته،
       وسؤال لسه ما اتجاوبش بيرجع فاضي زي ما كان. */
    dr.picked = (dr.log && dr.log[ix]) ? dr.log[ix].picked : null;
    renderQ(wasFocused);
  }

  function renderQ(reopenFocus) {
    /* أول ما الطالب يفتح أسئلة درس: نطلب ملف الشرح العميق في الخلفية. */
    warmLazy();
    var u = UNITS[dr.unit];
    var item = dr.queue[dr.qi];
    /* ترتيب الخيارات بيتحسب مرة واحدة لكل سؤال في التدريب الواحد، فلو رجعنا
       للسؤال تاني بنلاقي الخيارات في نفس مكانها زي ما سيبناها. */
    if (!dr.ord) { dr.ord = {}; }
    var ord = dr.ord[dr.qi];
    if (!ord) {
      ord = [];
      for (var z = 0; z < item.o.length; z++) { ord.push(z); }
      shuffle(ord);
      dr.ord[dr.qi] = ord;
    }

    var chunks = chunkCount(dr.items.length);
    /* رقم المجموعة من موضع السؤال في قايمة التدريب، مش من عدد اللي اتجاوب:
       الرجوع لسؤال في مجموعة قديمة بيعرض مجموعته هو، والرقم ما بيتغيّرش
       كل ما الطالب يجاوب سؤال. */
    var pos = 0;
    for (var q = 0; q < dr.items.length; q++) { if (dr.items[q] === dr.queue[dr.qi]) { pos = q; break; } }
    var cno = Math.floor(pos / dr.size) + 1;
    var stepTxt = (chunks > 1 ? 'المجموعة ' + arNum(cno) + ' · ' : '')
      + 'السؤال ' + arNum(dr.qi + 1) + ' من ' + arNum(dr.queue.length);

    var h = '<div class="card">';
    h += '<div class="qhead">' + navBack('quit', true)
      + '<span class="step"><span class="uname"><bdi' + (EN ? ' class="ci" dir="ltr"' : '') + '>'
      + (EN ? scopeLabel() : shortName(scopeLabel(), 34)) + '</bdi> · </span>' + stepTxt + '</span></div>'
      + '<div class="bar qbar"><i style="width:' + Math.round((dr.qi + 1) / dr.queue.length * 100) + '%"></i></div>';
    h += '<div class="qgrid' + (EN ? ' en' : '') + '">';
    h += '<div class="qstem">' + questionSizeButton(false) + sayButton() + srcLine(item);
    if (D.kind === 'term') {
      h += '<div class="term" id="question-text">' + qHtml(item) + '</div>';
      h += '<div class="ask">ما معنى هذه الكلمة؟</div>';
    } else {
      h += '<div class="qtext' + (EN ? ' ci' : '') + '" id="question-text" dir="' + CDIR + '">' + qHtml(item) + '</div>';
    }
    /* صفحة واحدة أو مدى صفحات: «ص ٦» أو «ص ١ إلى ٦». */
    if (item.p) { h += '<div class="ref">' + refLine(item) + '</div>'; }
    h += '</div>';
    h += '<div class="qside">';
    h += '<div class="opts" id="opts">';
    for (var i = 0; i < ord.length; i++) {
      /* خيار واحد = سطر واحد: النص كله جوه عنصر واحد عشان الجزيرة اللاتينية
         (أو المعادلة) تفضل جوه الجملة، ما تتحولش لعمود لوحدها في الفليكس. */
      h += '<button class="opt' + (EN ? ' ci' : '') + '" dir="' + ODIR + '" type="button" aria-pressed="false" data-i="' + ord[i] + '">'
        + '<span class="otxt" dir="' + ODIR + '">' + (EN ? tx(item.o[ord[i]]) : isoText(item.o[ord[i]])) + '</span></button>';
    }
    h += '</div><div id="confirmwrap"></div><div id="fb"></div><div id="whywrap"></div><div id="nextwrap"></div>';
    /* التنقل بين الأسئلة تحت الإجابات: السؤال، الإجابات، وبعدها الزرارين */
    h += navHtml(dr.qi, dr.queue.length, 'navprev', 'navnext');
    h += '</div></div></div>';
    root.innerHTML = h;
    hookSay(item);
    document.getElementById('quit').addEventListener('click', function () {
      if (dr.mode === 'miss') { return renderMistakes(); }
      if (dr.mode === 'mix') { return renderUnits(); }
      if (UNITS[dr.unit].lessons.length <= 1 || view !== 'drill') { return renderUnits(); }
      renderUnit();
    });
    var np = document.getElementById('navprev');
    if (np) { np.addEventListener('click', function () { goTo(dr.qi - 1); }); }
    var nn = document.getElementById('navnext');
    if (nn) { nn.addEventListener('click', function () { goTo(dr.qi + 1); }); }
    hookQuestionFocus(stepTxt, reopenFocus);
    var cardEl = root.querySelector('.card');
    if (!reopenFocus && cardEl && cardEl.scrollIntoView) {
      try { cardEl.scrollIntoView({ block: 'start' }); } catch (e) { window.scrollTo(0, 0); }
    }
    var opts = root.querySelectorAll('.opt');
    for (var k = 0; k < opts.length; k++) { opts[k].addEventListener('click', onSelect); }
    /* السؤال اللي اتجاوب في التدريب ده بيرجع معروض بإجابته وتصحيحه لما نرجع له. */
    if (!dr.log) { dr.log = {}; }
    var done = dr.log[dr.qi];
    if (done) { paintAnswer(item, done.picked, done.ok, true); }
  }

  /* خطوة أولى: الطالب بيختار بس. الاختيار بيتعلّم، ويقدر يغيّره،
     وزرار «كمل» هو اللي بيثبّت الإجابة ويطلع التصحيح. */
  function onSelect(e) {
    var picked = parseInt(e.currentTarget.getAttribute('data-i'), 10);
    dr.picked = picked;
    var opts = root.querySelectorAll('.opt');
    for (var i = 0; i < opts.length; i++) {
      var on = (parseInt(opts[i].getAttribute('data-i'), 10) === picked);
      opts[i].className = 'opt' + (on ? ' sel' : '');
      opts[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var cw = document.getElementById('confirmwrap');
    if (cw) {
      var firstSelection = !cw.firstElementChild;
      var b = ensureConfirm(cw, true);
      if (firstSelection && !closeActiveFocus) { b.focus(); }
    }
  }

  function onConfirm() {
    if (dr.picked === undefined || dr.picked === null) { return; }
    var fake = { currentTarget: { getAttribute: function () { return String(dr.picked); } } };
    onPick(fake);
  }

  function deepHtml(dp) {
    var h = '';
    if (dp.req) { h += '<p class="dreq">' + dp.req + '</p>'; }
    if (dp.steps && dp.steps.length) {
      h += '<ol class="dsteps">';
      for (var i = 0; i < dp.steps.length; i++) { h += '<li>' + dp.steps[i] + '</li>'; }
      h += '</ol>';
    }
    var ruleTxt = dp.rule || ((window.DEEP_RULES && dp.r) ? window.DEEP_RULES[dp.r] : '');
    if (ruleTxt) { h += '<div class="drule"><b>القاعدة</b><p>' + ruleTxt + '</p></div>'; }
    if (dp.wrong) {
      var ks = Object.keys(dp.wrong);
      if (ks.length) {
        h += '<div class="dwrong"><b>لماذا الخيارات الأخرى خطأ</b><ul>';
        for (var k = 0; k < ks.length; k++) { h += '<li><span class="dopt">' + ks[k] + '</span><span class="dwhy">' + dp.wrong[ks[k]] + '</span></li>'; }
        h += '</ul></div>';
      }
    }
    if (dp.tip) { h += '<p class="dtip"><b>تلميح</b> ' + dp.tip + '</p>'; }
    return h;
  }

  /* زرار «لم أفهم؟» ولوحة الشرح خطوة بخطوة. بيتنادى وقت الإجابة لو الشرح
     العميق وصل، أو بعد ما يوصل الملف لو الطالب جاوب قبل ما يخلص تحميله. */
  function paintDeep(dp) {
    var ww = document.getElementById('whywrap');
    if (!ww || document.getElementById('whydeep')) { return; }
    ww.insertAdjacentHTML('beforeend',
      '<div class="whywrap"><button class="why deep" type="button" id="whydeep" aria-expanded="false">لم أفهم؟ شرح خطوة بخطوة</button></div>'
      + '<div class="panel" id="deeppanel" hidden><div class="ph"><b>خطوة بخطوة</b>'
      + '<button class="x" type="button" id="dpx" aria-label="إغلاق الشرح">×</button></div>'
      + deepHtml(dp) + '</div>');
    document.getElementById('whydeep').addEventListener('click', function () {
      var dpn = document.getElementById('deeppanel');
      dpn.hidden = !dpn.hidden;
      this.setAttribute('aria-expanded', dpn.hidden ? 'false' : 'true');
      if (!dpn.hidden) { dpn.scrollIntoView({ block: 'nearest' }); }
    });
    document.getElementById('dpx').addEventListener('click', function () {
      document.getElementById('deeppanel').hidden = true;
      document.getElementById('whydeep').setAttribute('aria-expanded', 'false');
      document.getElementById('whydeep').focus();
    });
  }

  /* الملف لسه بيتحمّل: بنضيف الشرح أول ما يوصل، ولو الطالب لسه واقف على نفس
     السؤال. لو مشي لسؤال تاني أو خرج من التدريب، مفيش حاجة بتترسم. */
  function waitDeep(id) {
    lazyAll().then(function () {
      if (view !== 'drill' || !dr || !dr.queue) { return; }
      var cur = dr.queue[dr.qi];
      if (!cur || cur.id !== id) { return; }
      var d = (window.DEEP && window.DEEP[id]) || null;
      if (d) { paintDeep(d); }
    });
  }

  /* رسم السؤال بعد الإجابة: الاختيار متعلَّم، والصح والغلط ظاهرين، والشرح
     متاح، وزرار «التالي» في مكانه. بيتنادى مرة وقت الإجابة، ومرة تانية كل
     ما نرجع للسؤال، فاللي الطالب شافه أول مرة بيفضل زي ما هو. */
  function paintAnswer(item, picked, ok, quiet) {
    var cw = document.getElementById('confirmwrap');
    if (cw) { cw.innerHTML = ''; }
    var opts = root.querySelectorAll('.opt');
    for (var i = 0; i < opts.length; i++) {
      var idx = parseInt(opts[i].getAttribute('data-i'), 10);
      opts[i].disabled = true;
      opts[i].setAttribute('aria-pressed', (idx === picked) ? 'true' : 'false');
      if (idx === item.a) { opts[i].className = 'opt right'; }
      else if (idx === picked) { opts[i].className = 'opt wrong'; }
      else { opts[i].className = 'opt'; }
    }

    var last = (dr.qi === dr.queue.length - 1);
    var fb = document.getElementById('fb');
    /* a long answer is already sitting in green above: don't print it again in red */
    var cLong = String(item.c || '').length > 40;
    var fbHtml = EN
      ? '<div class="fb fbrow ' + (ok ? 'ok' : 'no') + '"><span>' + (ok ? 'صحيح' : (cLong ? 'خطأ' : 'خطأ · الصحيح:')) + '</span>'
        + ((ok || cLong) ? '' : '<span class="ci" dir="ltr">' + tx(item.c) + '</span>') + '</div>'
      : '<div class="fb ' + (ok ? 'ok' : 'no') + '">' + (ok ? 'صحيح' : (cLong ? 'خطأ' : 'خطأ · الصحيح: ' + isoText(item.c))) + '</div>';
    fb.innerHTML = fbHtml;
    /* الشرح بين التصحيح وزرار «التالي»، فالطالب يقرأ السبب قبل ما يكمّل. */
    var nw = document.getElementById('nextwrap');
    if (nw) {
      nw.innerHTML = '<button class="next" type="button" id="nx">' + (last ? 'انتهت المجموعة' : 'التالي') + '</button>';
    }
    /* بعد الإجابة بقى فيه زرار «التالي» أساسي، فزرار التنقل يرجع ثانوي عشان
       ما يبقاش قدام الطالب زرارين بنفس الشكل بيعملوا حاجة واحدة. */
    var nr = root.querySelector('.qnavrow');
    if (nr) { nr.className = 'qnavrow answered'; }
    /* الشرح متاح بعد أي إجابة، صح أو غلط: لو الإجابة غلط اللوحة مفتوحة زي الأول،
       ولو صح اللوحة مقفولة والزرار بيقول إن فيه شرح تحت. */
    if (item.e) {
      document.getElementById('whywrap').innerHTML =
        '<div class="whywrap"><button class="why" type="button" id="why" aria-expanded="' + (ok ? 'false' : 'true') + '">شرح السؤال</button></div>'
        + '<div class="panel" id="panel"' + (ok ? ' hidden' : '') + '><div class="ph"><b>شرح مبسط</b>'
        + '<button class="x" type="button" id="px" aria-label="إغلاق الشرح">×</button></div>'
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
    /* «لم أفهم؟» — شرح أعمق خطوة بخطوة، يظهر دائمًا إن كان للدرس شرح عميق متاح.
       الشرح ده في ملف بيتحمّل عند الحاجة، فلو لسه ما وصلش بنستناه ونضيفه للسؤال
       اللي لسه معروض، بدل ما نعطّل التصحيح أو نعرض لوحة فاضية. */
    var dp = (window.DEEP && window.DEEP[item.id]) || null;
    if (dp) { paintDeep(dp); }
    else if (LAZY.length) { waitDeep(item.id); }
    document.getElementById('nx').addEventListener('click', next);
    /* التركيز على «التالي» بيمرّر الصفحة لتحت، فالخيارات اللي الطالب لسه
       جاوبها تطلع برة الشاشة. بنركّز من غير تمرير، وبنمرّر لأول خيار
       عشان الخيار الصح يفضل ظاهر كامل على الموبايل والديسكتوب. */
    if (quiet) { return; }
    var nxBtn = document.getElementById('nx');
    try { nxBtn.focus({ preventScroll: true }); } catch (e2) { nxBtn.focus(); }
    var firstOpt = root.querySelector('.opt');
    if (firstOpt && firstOpt.scrollIntoView) {
      try { firstOpt.scrollIntoView({ block: 'start' }); } catch (e3) { }
    }
  }

  function onPick(e) {
    var item = dr.queue[dr.qi];
    /* إجابة السؤال بتتسجل مرة واحدة في التدريب: الرجوع له بيعرضها ما بيعيدهاش،
       فمفيش سؤال بيتحسب مرتين في النتيجة. */
    if (dr.log[dr.qi]) { return; }
    var picked = parseInt(e.currentTarget.getAttribute('data-i'), 10);
    var ok = (picked === item.a);
    dr.log[dr.qi] = { picked: picked, ok: ok };
    dr.picked = picked;
    markAnswered(item.id, ok);
    /* صح → السؤال يخرج من أخطائي. غلط → يتسجل ويتراكم. */
    if (ok) { missClear(item.id); } else { missAdd(item); }
    if (ok) { dr.hit++; } else { dr.missed.push({ t: item.q, c: item.c, p: item.p, p2: item.p2, ps: item.ps }); }
    paintAnswer(item, picked, ok);
  }

  function next() {
    var wasFocused = !!closeActiveFocus;
    if (wasFocused) { closeActiveFocus(false); }
    if (dr.qi === dr.queue.length - 1) {
      return dr.mode === 'miss' ? renderDoneMiss() : renderDone();
    }
    dr.qi++;
    dr.picked = (dr.log && dr.log[dr.qi]) ? dr.log[dr.qi].picked : null;
    renderQ(wasFocused);
  }

  /* عدد اللي اتجاوب في المجموعة دي: الصح + الغلط. اللي عدّينا عليه بالسؤال
     السابق/التالي ما بيتحسبش إجابة، فما ينفعش نقول إن المجموعة كاملة. */
  function doneCounts() {
    var answered = dr.hit + dr.missed.length;
    return { answered: answered, skipped: Math.max(0, dr.queue.length - answered),
             perfect: (answered === dr.queue.length && dr.missed.length === 0) };
  }

  /* صيغة العدد مع الاسم: واحد -> سؤال واحد، اتنين -> سؤالين،
     من ٣ لـ ١٠ -> جمع (أسئلة)، وأكتر من كده -> مفرد منصوب (سؤالًا). */
  var NUM_Q = { one: 'سؤال واحد', two: 'سؤالين', few: 'أسئلة', many: 'سؤالًا' };
  var NUM_D = { one: 'درس واحد', two: 'درسين', few: 'دروس', many: 'درسًا' };
  var NUM_U = { one: 'وحدة واحدة', two: 'وحدتين', few: 'وحدات', many: 'وحدة' };
  /* اسم السؤال لوحده، للكروت اللي بتحط الرقم في <b> وبعده الاسم. */
  function qNoun(n) {
    if (n === 2) { return 'سؤالين'; }
    if (n > 10) { return 'سؤالًا'; }
    if (n >= 3) { return 'أسئلة'; }
    return 'سؤال';
  }
  function cnt(n, f) {
    if (n === 1) { return f.one; }
    if (n === 2) { return f.two; }
    if (n <= 10) { return arNum(n) + ' ' + f.few; }
    return arNum(n) + ' ' + f.many;
  }

  /* الكارت بيعلّم «جارٍ التحميل» بدل ما يعرض أرقام بتتغيّر تحت إيد الطالب
     (٠ من ٤ ثم ٠ من ٤٠ ثم ٠ من ٥٠) لحد ما ملفات الوحدات تخلص. */
  function cntLoading() { return PENDING.length > 0; }
  function cntHtml(d, total, rest) {
    if (cntLoading()) { return '<span class="cnt loading">جارٍ التحميل…</span>'; }
    var pct = total ? Math.round(d / total * 100) : 0;
    return '<span class="cnt"><b>' + arNum(d) + '</b> من ' + arNum(total)
      + '<span class="pc' + (rest === 0 ? ' full' : '') + '">' + arNum(pct) + '٪</span></span>';
  }
  function barHtml(d, total) {
    if (cntLoading()) { return ''; }
    var pct = total ? Math.round(d / total * 100) : 0;
    return '<span class="bar"><i style="width:' + pct + '%"></i></span>';
  }

  function doneLine(c) {
    if (c.perfect) { return 'أجبت عن جميع الأسئلة إجابة صحيحة: ' + arNum(dr.queue.length) + '.'; }
    return 'أجبت إجابة صحيحة عن ' + arNum(dr.hit) + ' من ' + arNum(dr.queue.length) + '.'
      + (c.skipped ? ' ولم تُجب عن ' + cnt(c.skipped, NUM_Q) + '.' : '');
  }

  /* ---------- كتلة الدرجة ----------
     الدرجة هي أول حاجة في الكارت: كلمة التقدير كبيرة، والرقم جنبها، وشريط
     بأربع نطاقات وعلامة على مكان الدرجة. النسبة هي اللي بتحدد النطاق. */
  function gradeOf(correct, total) {
    var p = total ? Math.round(correct / total * 100) : 0;
    if (p >= 100) { return { key: 'top', word: 'أداء كامل', pct: p }; }
    if (p >= 85) { return { key: 'ex', word: 'ممتاز', pct: p }; }
    if (p >= 70) { return { key: 'vg', word: 'جيد جدًا', pct: p }; }
    if (p >= 50) { return { key: 'gd', word: 'جيد', pct: p }; }
    return { key: 'low', word: 'محتاج مراجعة', pct: p };
  }

  function gradeBlock(correct, total) {
    var g = gradeOf(correct, total);
    return '<div class="gradeblock" data-grade="' + g.key + '" data-pct="' + g.pct + '">'
      + '<div class="gbtop"><span class="gbword">' + g.word + '</span>'
      + '<span class="gbscore">' + arNum(correct) + ' من ' + arNum(total)
      + ' · ٪' + arNum(g.pct) + '</span></div>'
      + '<div class="gbrail"><i></i>'
      + '<span class="gbdiv" style="inset-inline-start:50%"></span>'
      + '<span class="gbdiv" style="inset-inline-start:70%"></span>'
      + '<span class="gbdiv" style="inset-inline-start:85%"></span>'
      + '<b class="gbmark"></b></div>'
      + '<div class="gbtick"><span>محتاج مراجعة</span><span>ممتاز</span></div></div>';
  }

  /* الشريط بيتملا والعلامة بتتحرك لمكانها بعد ما الصفحة ترسم، فالشكل بيدخل
     بحركة هادية بدل ما يقفز. */
  function paintGrade() {
    var gb = root.querySelector('.gradeblock');
    if (!gb) { return; }
    var pct = parseInt(gb.getAttribute('data-pct'), 10) || 0;
    var fill = gb.querySelector('.gbrail>i');
    var mark = gb.querySelector('.gbmark');
    requestAnimationFrame(function () {
      if (fill) { fill.style.width = pct + '%'; }
      if (mark) { mark.style.insetInlineStart = pct + '%'; }
    });
  }

  function renderDone() {
    view = 'done';
    var u = UNITS[dr.unit] || { name: (dr.title || D.subject) };
    var rest = unansweredIn(dr.items);
    var counts = doneCounts(), perfect = counts.perfect;
    /* التدريب خلص كله: بنسجّل نتيجته عشان شاشة «خلصت» تعرضها في أي وقت بعدين. */
    var scAll = scoreOf(dr.items);
    if (scAll.total && scAll.done === scAll.total) {
      runSave(scopeKeyOf(dr), { correct: scAll.ok, total: scAll.total, ts: Date.now() });
    }
    var h = '<div class="band navband">' + navBack('back') + '<span class="kick">' + u.name + '</span>'
      + '<p>' + doneLine(counts) + '</p></div>';
    h += '<div class="card">'
      + gradeBlock(dr.hit, dr.queue.length);
    /* قائمة الأخطاء بتظهر بس لو فيه أخطاء فعلًا؛ التخطي مش خطأ. */
    if (dr.missed.length) {
      h += '<div class="missed"><div class="mtitle">الأسئلة التي أخطأت فيها</div><ul>';
      for (var i = 0; i < dr.missed.length; i++) {
        var mi = dr.missed[i], mref = pageTxt(mi);
        h += '<li><span class="mw' + (LATIN ? ' ci' : '') + '"' + (LATIN ? ' dir="ltr"' : '') + '>'
          + (EN ? tx(mi.t) : isoText(mi.t)) + '</span>'
          + '<span class="mm' + (LATIN ? ' ci' : '') + '"' + (LATIN ? ' dir="ltr"' : '') + '>'
          + (EN ? tx(mi.c) : isoText(mi.c)) + (mref ? ' · ' + mref : '') + '</span></li>';
      }
      h += '</ul></div>';
    }
    h += '<div style="margin-top:14px" class="list">';
    if (rest.length) {
      h += '<button class="next" type="button" id="again">المجموعة التالية · '
        + cnt(Math.min(rest.length, dr.size), NUM_Q) + '</button>';
    } else {
      h += '<p class="grademeta">'
        + (dr.mode === 'mix' ? 'أُتمّ الشامل · ' : (dr.lesson ? 'أُتمّ الدرس · ' : 'أُتمّت الوحدة · ')) + cnt(dr.items.length, NUM_Q) + '</p>';
    }
    h += '<button class="next redo" type="button" id="redo">عيد التدريب</button>';
    h += '</div></div>';
    root.innerHTML = h;
    paintGrade();
    var rd = document.getElementById('redo');
    if (rd) { rd.addEventListener('click', redoDrill); }
    var again = document.getElementById('again');
    if (again) { again.addEventListener('click', function () { if (dr.mode === 'mix') { startMix(dr.mix || 0); } else { startDrill(dr.unit, dr.lesson); } }); }
    document.getElementById('back').addEventListener('click', function () {
      if (dr.mode === 'mix' || !UNITS[dr.unit] || UNITS[dr.unit].lessons.length <= 1) { return renderUnits(); }
      renderUnit();
    });
  }

  /* ---------- شاشة «خلصت» ----------
     تظهر لما الطالب يفتح تدريب خلّصه قبل كده: نتيجته المحفوظة، وسؤال «تحب
     تعيد التدريب؟» بزرار «عيد» يبدأ من الأول، وزرار رجوع واضح للقايمة. */
  function renderResult(opt) {
    stopTimer();
    view = 'result';
    var items = opt.items || [];
    var sc = scoreOf(items);
    var key = opt.key || '';
    var rec = key ? runsMap()[key] : null;
    /* مفيش نتيجة مسجّلة (تدريب اتخلص قبل ما الشاشة دي تتضاف): بنحسبها من
       إجابات الطالب المحفوظة ونحفظها، مش من رقم مخترع. */
    if (!rec && sc.total && sc.done === sc.total) {
      rec = { correct: sc.ok, total: sc.total, ts: sc.last || Date.now() };
      runSave(key, rec);
    }
    var correct = rec ? rec.correct : sc.ok;
    var total = rec ? rec.total : sc.total;
    var pct = total ? Math.round(correct / total * 100) : 0;
    var st = answeredMap(), wrong = [];
    for (var i = 0; i < items.length; i++) {
      var a = st[items[i].id];
      if (a && !a.ok) { wrong.push(items[i]); }
    }
    var when = '';
    if (rec && rec.ts) {
      try {
        when = new Date(rec.ts).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
      } catch (e) { when = ''; }
    }
    var h = '<div class="band navband">' + navBack('rback') + '<span class="kick">' + esc(opt.kicker || D.subject) + '</span>'
      + '<div class="verdict">خلصت</div>'
      + '<p' + (EN ? ' class="ci" dir="ltr"' : '') + '>' + esc(opt.title || '') + '</p></div>';
    h += '<div class="card result">'
      + gradeBlock(correct, total)
      + '<p class="scoreline">جبت ' + arNum(correct) + ' صح من ' + cnt(total, NUM_Q)
      + (when ? ' · آخر مرة ' + when : '') + '</p>';
    if (wrong.length) {
      h += '<div class="missed"><div class="mtitle">الأسئلة التي أخطأت فيها</div><ul>';
    for (var w = 0; w < wrong.length; w++) {
      var wref = pageTxt(wrong[w]);
      h += '<li><span class="mw' + (LATIN ? ' ci' : '') + '"' + (LATIN ? ' dir="ltr"' : '') + '>'
        + (EN ? tx(wrong[w].q) : isoText(wrong[w].q))
        + '</span><span class="mm' + (LATIN ? ' ci' : '') + '"' + (LATIN ? ' dir="ltr"' : '') + '>'
        + (EN ? tx(wrong[w].c) : isoText(wrong[w].c)) + (wref ? ' · ' + wref : '') + '</span></li>';
    }
      h += '</ul></div>';
    }
    h += '<p class="ask">تحب تعيد التدريب؟</p>'
      + '<button class="next redo" type="button" id="redo">عيد</button>'
      + '</div>';
    root.innerHTML = h;
    paintGrade();
    document.getElementById('redo').addEventListener('click', function () { opt.retry(); });
    document.getElementById('rback').addEventListener('click', function () { opt.back(); });
  }

  function showLessonResult(ui, lesson) {
    var u = UNITS[ui];
    if (!u) { return renderUnits(); }
    var items = lesson ? lesson.items : u.items;
    renderResult({
      kicker: u.name,
      title: lesson ? lessonLabel(lesson.name) : 'تدريب شامل على الوحدة',
      items: items,
      key: lesson ? 'L|' + lesson.name : 'U|' + u.name,
      backLabel: lesson ? 'رجوع للدروس' : 'رجوع للوحدة',
      retry: function () { startDrill(ui, lesson, true); },
      back: function () { if (u.lessons.length <= 1) { renderUnits(); } else { renderUnit(); } }
    });
  }

  function showMixResult(si) {
    var set = MIXES[si] || MIXES[0];
    if (!set) { return renderUnits(); }
    renderResult({
      kicker: D.subject,
      title: set.n,
      items: mixItems(set),
      key: 'M|' + (set.n || ''),
      backLabel: 'رجوع',
      retry: function () { startMix(si, true); },
      back: function () { renderMixed(); }
    });
  }

  /* «عيد»: نفس التدريب من الأول على كل أسئلته، والنتيجة الجديدة بتتسجل مكان القديمة. */
  function redoDrill() {
    if (!dr) { return renderUnits(); }
    if (dr.mode === 'mix') { return startMix(dr.mix || 0, true); }
    if (dr.mode === 'miss') { return startMissDrill(); }
    return startDrill(dr.unit, dr.lesson, true);
  }

  /* ---------- أخطائي ---------- */
  var BYID = null;
  function metaOf(id) {
    if (!BYID) {
      BYID = {};
      for (var i = 0; i < D.items.length; i++) { BYID[D.items[i].id] = D.items[i]; }
    }
    return BYID[id] || null;
  }

  function renderMistakes() {
    stopTimer();
    view = 'miss';
    var list = missItems(), m = missMap();
    var h = '<div class="band navband">' + navBack('tounits') + '<span class="kick">' + D.subject + '</span><h1>أخطائي</h1>'
      + '<p>' + (list.length
        ? (list.length === 1
            ? 'سؤال واحد أخطأت فيه. ويبقى السؤال هنا إلى أن تُجيب عنه إجابةً صحيحة، والأكثر خطأً يأتي أولًا.'
            : list.length === 2
              ? 'سؤالين أخطأت فيهما. ويبقى السؤالان هنا إلى أن تُجيب عنهما إجابةً صحيحة، والأكثر خطأً يأتي أولًا.'
              : list.length <= 10
                ? cnt(list.length, NUM_Q) + ' أخطأت فيها. وتبقى الأسئلة هنا إلى أن تُجيب عنها إجابةً صحيحة، والأكثر خطأً يأتي أولًا.'
                : cnt(list.length, NUM_Q) + ' أخطأت فيه. وتبقى الأسئلة هنا إلى أن تُجيب عنها إجابةً صحيحة، والأكثر خطأً يأتي أولًا.')
        : 'لا توجد أخطاء حتى الآن. أي سؤال تخطئ فيه يُسجَّل هنا، ويمكنك الرجوع إليه في أي وقت.') + '</p></div>';
    if (list.length) {
      h += '<div class="list"><button class="next" type="button" id="dodrill">'
        + 'تدرّب على أخطائي · ' + cnt(Math.min(list.length, PART), NUM_Q) + '</button></div>';
      h += '<div class="card"><div class="missed"><div class="mtitle">الأسئلة التي أخطأت فيها</div><ul>';
      for (var i = 0; i < list.length && i < 30; i++) {
        var it = list[i], meta = metaOf(it.id) || {}, mref = pageTxt(it);
        var n = (m[it.id] || {}).n || 1;
        h += '<li><span class="mw' + (EN ? ' ci' : '') + '"' + (EN ? ' dir="ltr" style="text-align:left"' : '') + '>'
          + (EN ? tx(it.q) : isoText(it.q)) + '</span>'
          + '<span class="mm">' + (EN ? shortName(meta.u || '', 26) : isoText(shortName(meta.u || '', 26)))
          + ' · أخطأت ' + arNum(n) + (n === 1 ? ' مرة' : ' مرات')
          + (mref ? ' · ' + mref : '') + '</span></li>';
      }
      h += '</ul></div></div>';
      if (list.length > 30) {
        var moreN = list.length - 30;
        h += '<div class="card"><p class="lead">وهناك ' + (moreN === 1 ? 'سؤال واحد آخر' : cnt(moreN, NUM_Q) + ' أخرى') + ' داخل التدريب.</p></div>';
      }
    }
    root.innerHTML = h;
    document.getElementById('tounits').addEventListener('click', renderUnits);
    var d = document.getElementById('dodrill');
    if (d) { d.addEventListener('click', startMissDrill); }
  }

  function startMissDrill() {
    var list = missItems();
    if (!list.length) { return renderMistakes(); }
    var cap = Math.min(list.length, PART);
    dr = { unit: unitIdx, lesson: null, items: list, size: cap,
           queue: list.slice(0, cap), qi: 0, hit: 0, missed: [], log: {}, ord: {}, mode: 'miss', picked: null };
    view = 'drill';
    renderQ();
  }

  function renderDoneMiss() {
    stopTimer();
    view = 'done';
    var left = missItems().length, counts = doneCounts(), perfect = counts.perfect;
    var h = '<div class="band navband">' + navBack('backunits') + '<span class="kick">أخطائي</span>'
      + '<div class="verdict">' + (perfect ? 'أتقنتها كلها' : 'انتهت المجموعة') + '</div>'
      + '<p>' + doneLine(counts) + '</p></div>';
    h += '<div class="card"><p class="lead">'
      + (left ? 'متبقٍ ' + cnt(left, NUM_Q) + ' في أخطائي.' : 'لا توجد أسئلة في أخطائي. أي سؤال تخطئ فيه سيُسجَّل من جديد.')
      + '</p><div class="list" style="margin-top:14px">';
    if (left) {
      h += '<button class="next" type="button" id="moremiss">أكمل على أخطائي · '
        + cnt(Math.min(left, PART), NUM_Q) + '</button>';
    }
    h += '<button class="next ghost" type="button" id="backmiss">رجوع لأخطائي</button>'
      + '<button class="next ghost" type="button" id="backunits">رجوع للوحدات</button>'
      + '</div></div>';
    root.innerHTML = h;
    var mm = document.getElementById('moremiss');
    if (mm) { mm.addEventListener('click', startMissDrill); }
    document.getElementById('backmiss').addEventListener('click', renderMistakes);
    document.getElementById('backunits').addEventListener('click', renderUnits);
  }

  /* ---------- امتحان بالوقت ---------- */
  function scopePool(key) {
    var us = unitsOfPart(partIdx);
    if (key === 'all') {
      var all = [];
      for (var i = 0; i < us.length; i++) { all = all.concat(us[i].items); }
      return { title: 'الفصل الدراسي كله', items: all };
    }
    var u = UNITS[parseInt(key, 10)];
    return { title: stripPartPrefix(u.name), items: u.items };
  }

  function examCard(name, sub, pool, key) {
    var n = Math.min(pool, EXAM_N);
    return '<button class="unit tool" type="button" data-scope="' + key + '">'
      + '<span class="top"><span class="ttl' + (EN ? ' ci' : '') + '" dir="' + CDIR + '">'
      + (EN ? stripPartPrefix(name) : isoText(stripPartPrefix(name))) + '</span>'
      + '<span class="cnt"><b>' + arNum(n) + '</b> ' + qNoun(n) + '</span></span>'
      + '<span class="sub">' + (sub ? sub + ' · ' : '') + 'الوقت ' + arNum(n * EXAM_MIN) + ' دقيقة</span>'
      + '</button>';
  }

  function renderExamSetup() {
    stopTimer();
    view = 'examsetup';
    var us = unitsOfPart(partIdx), all = [];
    for (var i = 0; i < us.length; i++) { all = all.concat(us[i].items); }
    var h = '<div class="band navband">' + navBack('tounits') + '<span class="kick">' + D.subject + '</span><h1>امتحان بالوقت</h1>'
      + '<p>اختر الوحدة أو الفصل الدراسي كاملًا. الامتحان ' + cnt(EXAM_N, NUM_Q) + ' (أو كل أسئلة الوحدة إن كانت أقل)، '
      + 'ودقيقة لكل سؤال، دون تصحيح أثناء الحل. النتيجة والأسئلة التي أخطأت فيها في النهاية.</p></div>';
    h += '<div class="list">';
    h += examCard('الفصل الدراسي كله', cnt(us.length, NUM_U), all.length, 'all');
    for (var j = 0; j < us.length; j++) {
      h += examCard(us[j].name, cnt(us[j].lessons.length, NUM_D), us[j].items.length, String(unitIndexIn(us, us[j])));
    }
    h += '</div>';
    root.innerHTML = h;
    document.getElementById('tounits').addEventListener('click', renderUnits);
    var btns = root.querySelectorAll('[data-scope]');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', function (e) {
        renderExamReady(e.currentTarget.getAttribute('data-scope'));
      });
    }
  }

  function renderExamReady(key) {
    stopTimer();
    view = 'examready';
    var sc = scopePool(key);
    var n = Math.min(sc.items.length, EXAM_N), mins = n * EXAM_MIN;
    var h = '<div class="band navband">' + navBack('back') + '<span class="kick">' + D.subject + '</span><h1>هل أنت جاهز للامتحان؟</h1>'
      + '<p>الامتحان على ' + (EN ? sc.title : isoText(sc.title)) + '.</p></div>';
    h += '<div class="card"><div class="missed"><div class="mtitle">قبل البدء</div><ul>'
      + '<li><span class="mw">عدد الأسئلة</span><span class="mm">' + cnt(n, NUM_Q) + '</span></li>'
      + '<li><span class="mw">الوقت</span><span class="mm">' + arNum(mins) + ' دقيقة · دقيقة لكل سؤال</span></li>'
      + '<li><span class="mw">التصحيح</span><span class="mm">لا يوجد أثناء الحل</span></li>'
      + '<li><span class="mw">الأسئلة التي تخطئ فيها</span><span class="mm">تُضاف إلى «أخطائي» تلقائيًا</span></li>'
      + '</ul></div>'
      + '<button class="next" type="button" id="go" style="margin-top:14px">ابدأ الامتحان</button></div>';
    root.innerHTML = h;
    document.getElementById('back').addEventListener('click', renderExamSetup);
    document.getElementById('go').addEventListener('click', function () { startExam(sc.items, sc.title); });
  }

  function startExam(pool, title) {
    var q = shuffle(pool.slice()).slice(0, Math.min(pool.length, EXAM_N));
    exam = { title: title, queue: q, qi: 0, answers: [], ord: {},
             total: q.length, timed: true, endsAt: Date.now() + q.length * EXAM_MIN * 60000 };
    view = 'exam';
    renderExamQ();
    stopTimer();
    timer = setInterval(function () {
      if (!exam || view !== 'exam') { return stopTimer(); }
      var left = Math.max(0, Math.round((exam.endsAt - Date.now()) / 1000));
      var el = document.getElementById('clock');
      if (el) {
        el.textContent = clockText(left);
        el.className = 'clock' + (left <= 60 ? ' low' : '');
      }
      if (left <= 0) { submitExam('time'); }
    }, 1000);
  }

  /* في الامتحان: التنقل بيسيب السؤال من غير إجابة، والإجابة اللي اتسجلت قبل
     كده بتفضل مكانها لما نرجع له. */
  function examGoTo(ix) {
    if (!exam || ix < 0 || ix >= exam.total || ix === exam.qi) { return; }
    exam.qi = ix;
    renderExamQ();
  }

  function renderExamQ() {
    var item = exam.queue[exam.qi];
    /* ترتيب الخيارات بيتحسب أول عرض للسؤال ويثبت لآخر الامتحان، زي التدريب:
       الرجوع لسؤال اتجاوب عنه بيلاقي الخيارات في نفس مكانها. */
    if (!exam.ord) { exam.ord = {}; }
    var ord = exam.ord[exam.qi];
    if (!ord) {
      ord = [];
      for (var z = 0; z < item.o.length; z++) { ord.push(z); }
      shuffle(ord);
      exam.ord[exam.qi] = ord;
    }
    var left = exam.timed ? Math.max(0, Math.round((exam.endsAt - Date.now()) / 1000)) : 0;
    var h = '<div class="card">';
    h += '<div class="qhead">' + navBack('quit', true)
      + '<button class="back" type="button" id="quit2">إنهاء الامتحان</button>'
      + (exam.timed
        ? '<span class="clock' + (left <= 60 ? ' low' : '') + '" id="clock" role="timer" aria-label="الوقت الباقي">'
          + clockText(left) + '</span>'
        : '<span class="clock2"></span>') + '</div>';
    h += '<div class="qhead"><span class="step">امتحان · السؤال ' + arNum(exam.qi + 1)
      + ' من ' + arNum(exam.total) + '</span></div>'
;
    h += '<div class="bar qbar"><i style="width:' + Math.round((exam.qi + 1) / exam.total * 100) + '%"></i></div>';
    h += '<div class="qgrid' + (EN ? ' en' : '') + '">';
    h += '<div class="qstem">' + questionSizeButton(true) + sayButton() + srcLine(item) + '<div class="qtext' + (EN ? ' ci' : '') + '" id="question-text" dir="' + CDIR + '">'
      + qHtml(item) + '</div>'
      + (item.p ? '<div class="ref">' + refLine(item) + '</div>' : '') + '</div>';
    h += '<div class="qside"><div class="opts" id="opts">';
    for (var i = 0; i < ord.length; i++) {
      var sel = (exam.answers[exam.qi] === ord[i]);
      h += '<button class="opt' + (EN ? ' ci' : '') + (sel ? ' sel' : '') + '" dir="' + ODIR + '" type="button" aria-pressed="'
        + (sel ? 'true' : 'false') + '" data-i="' + ord[i] + '">'
        + '<span class="otxt" dir="' + ODIR + '">' + (EN ? tx(item.o[ord[i]]) : isoText(item.o[ord[i]])) + '</span></button>';
    }
    h += '</div>' + navHtml(exam.qi, exam.total, 'xnavprev', 'xnavnext') + '</div></div>';
    /* آخر سؤال: التسليم قرار الطالب (زر)، مش نتيجة اختياره للإجابة. */
    if (exam.qi === exam.total - 1) {
      h += '<div class="list"><button class="next" type="button" id="xsubmit">تسليم الامتحان</button></div>';
    }
    h += '</div>';
    root.innerHTML = h;
    hookExamQuestionSize();
    hookSay(item);
    var cardEl = root.querySelector('.card');
    if (cardEl && cardEl.scrollIntoView) {
      try { cardEl.scrollIntoView({ block: 'start' }); } catch (e) { window.scrollTo(0, 0); }
    }
    document.getElementById('quit').addEventListener('click', function () { submitExam('quit'); });
    document.getElementById('quit2').addEventListener('click', function () { submitExam('quit'); });
    var xs = document.getElementById('xsubmit');
    if (xs) { xs.addEventListener('click', function () { submitExam('submit'); }); }
    var xp = document.getElementById('xnavprev');
    if (xp) { xp.addEventListener('click', function () { examGoTo(exam.qi - 1); }); }
    var xn = document.getElementById('xnavnext');
    if (xn) { xn.addEventListener('click', function () { examGoTo(exam.qi + 1); }); }
    var opts = root.querySelectorAll('.opt');
    for (var k = 0; k < opts.length; k++) { opts[k].addEventListener('click', onPickExam); }
  }

  /* في الامتحان: الاختيار بيتسجل ويمشي على طول، من غير أي علامة صح أو غلط.
     آخر سؤال ما بيسلّمش الامتحان لوحده: بيتسجل وبيظهر زر «تسليم الامتحان»،
     والطالب يقدر يغيّر إجابته أو يرجع للسؤال اللي قبله قبل ما يسلّم. */
  function onPickExam(e) {
    exam.answers[exam.qi] = parseInt(e.currentTarget.getAttribute('data-i'), 10);
    if (exam.qi === exam.total - 1) { return renderExamQ(); }
    exam.qi++;
    renderExamQ();
  }

  function submitExam(why) {
    stopTimer();
    if (!exam) { return renderUnits(); }
    var e2 = exam;
    exam = null;
    var hit = 0, wrong = [], skipped = 0;
    for (var i = 0; i < e2.total; i++) {
      var it = e2.queue[i], a = e2.answers[i];
      if (a === undefined || a === null) { skipped++; continue; }
      var ok = (a === it.a);
      markAnswered(it.id, ok);
      if (ok) { missClear(it.id); hit++; } else { missAdd(it); wrong.push(it); }
    }
    view = 'examdone';
    renderExamResult(e2, hit, wrong, skipped, why);
  }

  /* جملة «لم تُجب عن» بصيغة العدد الصحيحة */
  function skippedPhrase(n) {
    if (n === 1) { return 'سؤال واحد لم تُجب عنه'; }
    if (n === 2) { return 'سؤالين لم تُجب عنهما'; }
    if (n <= 10) { return arNum(n) + ' أسئلة لم تُجب عنها'; }
    return arNum(n) + ' سؤالًا لم تُجب عنه';
  }

  /* صياغة عربية سليمة لعدد الأسئلة اللي ما اتجاوبتش في الامتحان */
  function skippedText(n) {
    if (n === 1) { return 'سؤال واحد لم تُجب عنه'; }
    if (n === 2) { return 'سؤالين لم تُجب عنهما'; }
    if (n <= 10) { return arNum(n) + ' أسئلة لم تُجب عنها'; }
    return arNum(n) + ' سؤالًا لم تُجب عنه';
  }

  function renderExamResult(e2, hit, wrong, skipped, why) {
    var pct = e2.total ? Math.round(hit / e2.total * 100) : 0;
    var h = '<div class="band navband">' + navBack('backunits') + '<span class="kick">' + D.subject + ' · امتحان</span>'
      + '<div class="verdict">' + arNum(hit) + ' من ' + arNum(e2.total) + '</div>'
      + '<p>' + arNum(pct) + '٪ صحيحة'
      + (skipped ? ' · ' + skippedPhrase(skipped) : '')
      + (why === 'time' ? ' · انتهى الوقت' : '') + '</p></div>';
    h += '<div class="card">';
    if (wrong.length) {
      h += '<div class="missed"><div class="mtitle">الأسئلة التي أخطأت فيها</div><ul>';
      for (var i = 0; i < wrong.length; i++) {
        var wref = pageTxt(wrong[i]);
        h += '<li><span class="mw' + (EN ? ' ci' : '') + '"' + (EN ? ' dir="ltr" style="text-align:left"' : '') + '>'
          + (EN ? tx(wrong[i].q) : isoText(wrong[i].q)) + '</span>'
          + '<span class="mm' + (EN ? ' ci' : '') + '"' + (EN ? ' dir="ltr"' : '') + '>الصحيح: '
          + (EN ? tx(wrong[i].c) : isoText(wrong[i].c)) + (wref ? ' · ' + wref : '') + '</span></li>';
      }
      h += '</ul></div>'
        + '<p class="lead" style="margin-top:10px">أُضيفت هذه الأسئلة إلى «أخطائي».</p>';
    } else if (skipped) {
      h += '<div class="fb ok">' + skippedText(skipped) + (hit ? '، وأجبت عن الباقي إجابةً صحيحة.' : '.') + '</div>';
    } else {
      h += '<div class="fb ok">لا توجد أخطاء. أجبت عن جميع الأسئلة إجابة صحيحة.</div>';
    }
    h += '<div class="list" style="margin-top:14px">';
    if (wrong.length) {
      h += '<button class="next" type="button" id="tomiss">راجع أخطائي · '
        + cnt(wrong.length, NUM_Q) + '</button>';
    }
    h += '</div></div>';
    root.innerHTML = h;
    var tm = document.getElementById('tomiss');
    if (tm) { tm.addEventListener('click', renderMistakes); }
    document.getElementById('backunits').addEventListener('click', renderUnits);
  }

  /* الترم متسجل من أول مرة → على الوحدات على طول. مش متسجل (لينك مباشر) → خطوة الجزء. */
  if (HAS_PARTS && partIdx < 0) { renderParts(); } else { renderUnits(); }
  BOOTED = true;
  loadDeferred();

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
    get item() { return dr ? dr.queue[dr.qi] : (exam ? exam.queue[exam.qi] : null); },
    get missed() { return dr ? dr.missed : []; },
    openUnit: function (i) { openUnit(i); },
    /* الفروع — للفحص والاختبار */
    get section() { return secKey; },
    chooseSection: function (k) { setSection(k); },
    srcLine: function (i) { return srcLabel(D.items[i || 0]); },
    qHtml: function (i) { return qHtml(D.items[i || 0]); },
    sections: function () {
      var out = [];
      if (!SEC_DEF) { return out; }
      for (var i = 0; i < SEC_DEF.length; i++) {
        out.push({ k: SEC_DEF[i].k, n: SEC_DEF[i].n, count: secItems(SEC_DEF[i].k).length });
      }
      return out;
    },
    start: function (i) { startDrill(i, null); },
    /* أدوات للفحص والاختبار */
    mistakes: missItems,
    mistakeCount: function () { return missItems().length; },
    showMistakes: renderMistakes,
    missDrill: startMissDrill,
    showExam: renderExamSetup,
    examReady: renderExamReady,
    examStart: function (key) { var sc = scopePool(key); startExam(sc.items, sc.title); },
    examSubmit: submitExam,
    get exam() { return exam; },
    get clock() { var el = document.getElementById('clock'); return el ? el.textContent : null; },
    reset: function () {
      var o = load();
      if (o.subjects && o.subjects[D.id]) { o.subjects[D.id].answered = {}; }
      save(o);
      partIdx = HAS_PARTS ? termPartIdx() : -1;
      if (HAS_PARTS && partIdx < 0) { renderParts(); } else { renderUnits(); }
    }
  };
})();
