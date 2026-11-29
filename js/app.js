/* FSP MedTrainer - UI. Vanilla JS, no dependencies. */
(function () {
  'use strict';
  var L = window.FSP;
  var DEPS = [
    ['Anatomie', '🫀'], ['Orthopädie', '🦴'], ['Neurologie', '🧠'], ['Augenheilkunde', '👁️'], ['Kardiologie', '❤️'],
    ['Hämatologie', '🩸'], ['Pulmologie', '🫁'], ['Gynäkologie', '🌸'], ['HNO', '👂'], ['Gastroenterologie', '🍽️'],
    ['Dermatologie', '🧴'], ['Endokrinologie', '⚗️'], ['Nephrologie und Andrologie', '💧'], ['Chirurgie und Pathologie', '🔬'],
    ['Richtung und Bewegung', '🧭'], ['Infektionen', '🦠'], ['Medikamente', '💊'], ['Weitere Fachbegriffe', '📚'], ['Wortbausteine', '🧩']
  ];
  var ICON = {}; DEPS.forEach(function (d) { ICON[d[0]] = d[1]; });
  var DIRS = {
    'term-de': ['Fachbegriff → Deutsch', 'term', 'de'],
    'de-term': ['Deutsch → Fachbegriff', 'de', 'term'],
    'ar-term': ['Arabisch → Fachbegriff', 'ar', 'term'],
    'en-term': ['Englisch → Fachbegriff', 'en', 'term']
  };
  var MODES = [['all', 'Alle'], ['red', 'Rot markiert'], ['pdfstar', 'PDF-Stern *'], ['star', 'Meine Sterne'], ['vip', 'VIP (rot + Stern)'],
    ['unknown', 'Unbekannt'], ['wrong', 'Früher falsch'], ['due', 'Heute fällig']];
  var DB = [], BYID = {}, CMP = [], dbInfo = { source: 'demo', count: 0 };
  var P, tab = 'home', sess = null, sheet = null;
  var $ = function (s) { return document.querySelector(s); };
  var view = $('#view');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save() { try { localStorage.setItem('fsp.progress', JSON.stringify(P)); } catch (e) { toast('Speichern fehlgeschlagen (Speicher voll?)'); } }
  function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 2600); }
  function clean(s) { return L.cleanTerm(s); }
  function ct(t) { return clean(t.term); }
  function field(f) { return function (t) { return f === 'term' ? ct(t) : (t[f] || ''); }; }

  /* ---------- data ---------- */
  function defaults() {
    return { cards: {}, days: {}, goal: 20, theme: 'auto', speed: 0.9, auto: true,
      filter: { deps: [], mode: 'all', from: 0, to: 0 }, best: {}, exams: [], v: 1 };
  }
  function indexDB(terms) {
    DB = terms; BYID = {}; terms.forEach(function (t, i) { t.order = t.order || i + 1; BYID[t.id] = t; });
  }
  function boot() {
    P = Object.assign(defaults(), load('fsp.progress', {}));
    P.filter = Object.assign(defaults().filter, P.filter || {});
    applyTheme();
    var imp = load('fsp.db', null);
    var p = [fetch('data/compare.json').then(function (r) { return r.json(); }).then(function (j) { CMP = j; }).catch(function () { })];
    if (imp && imp.terms && imp.terms.length) {
      indexDB(imp.terms); dbInfo = { source: 'import', count: imp.terms.length, name: imp.name || 'Importierte Datenbank', date: imp.date || '' };
    } else {
      p.push(fetch('data/index.json').then(function (r) { return r.json(); }).then(function (ix) {
        return Promise.all(ix.departments.map(function (d) { return fetch('data/' + d.file).then(function (r) { return r.json(); }); }));
      }).then(function (parts) {
        var all = []; parts.forEach(function (a) { all = all.concat(a.terms || a); });
        indexDB(all); dbInfo = { source: 'demo', count: all.length };
      }));
    }
    Promise.all(p).then(function () { render(); }).catch(function () { view.innerHTML = '<div class="card">Daten konnten nicht geladen werden. Bitte online öffnen und neu laden.</div>'; });
  }
  function applyTheme() {
    var t = P.theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : P.theme;
    document.documentElement.setAttribute('data-theme', t);
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'dark' ? '#0b1b2e' : '#0f766e';
  }

  /* ---------- progress ---------- */
  function card(id) { return P.cards[id]; }
  function record(t, ok, countLeitner) {
    var today = L.dayKey();
    if (countLeitner !== false) P.cards[t.id] = L.review(P.cards[t.id], ok, today);
    var d = P.days[today] || (P.days[today] = { n: 0, ok: 0 });
    d.n++; if (ok) d.ok++;
    save();
  }
  function filtered() { return L.filterTerms(DB, P.filter, P, L.dayKey()); }
  function pct(a, b) { return b ? Math.round(a * 100 / b) : 0; }
  function learned(t) { var c = card(t.id); return c && c.box >= 3; }

  /* ---------- audio ---------- */
  function voice() {
    var vs = speechSynthesis.getVoices(); if (!vs.length) return null;
    return vs.filter(function (v) { return /^de/i.test(v.lang); }).sort(function (a, b) { return (/de-DE/i.test(b.lang) ? 1 : 0) - (/de-DE/i.test(a.lang) ? 1 : 0); })[0] || null;
  }
  function speak(text, done, rate) {
    if (!('speechSynthesis' in window)) { toast('Dieses Gerät hat keine Sprachausgabe.'); if (done) done(); return; }
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(clean(text).replace(/\//g, ', '));
    u.lang = 'de-DE'; u.rate = rate || P.speed; var v = voice(); if (v) u.voice = v;
    u.onend = function () { if (done) done(); }; u.onerror = function () { if (done) done(); };
    speechSynthesis.speak(u);
  }

  /* ---------- helpers for UI ---------- */
  function badges(t) {
    var s = '';
    if (t.vip) s += '<span class="b vip">VIP</span>';
    if (t.red) s += '<span class="b red">rot</span>';
    if (t.star) s += '<span class="b star">★ PDF</span>';
    if (t.yellow) s += '<span class="b yel">gelb</span>';
    var c = card(t.id); if (c && c.star) s += '<span class="b mine">⭐</span>';
    return s;
  }
  function rtl(s) { return '<span dir="rtl" lang="ar" class="ar">' + esc(s) + '</span>'; }
  function bar(p) { return '<div class="bar"><i style="width:' + p + '%"></i></div>'; }
  function filterSummary() {
    var f = P.filter, parts = [];
    parts.push(f.deps.length ? (f.deps.length === 1 ? f.deps[0] : f.deps.length + ' Fachgebiete') : 'Alle Fachgebiete');
    parts.push((MODES.filter(function (m) { return m[0] === f.mode; })[0] || MODES[0])[1]);
    if (f.from || f.to) parts.push('Seiten ' + (f.from || 1) + '–' + (f.to || '…'));
    return parts.join(' · ');
  }
  function dayN(k) { return (P.days[k] || { n: 0 }).n; }

  /* ---------- views ---------- */
  function render() {
    document.querySelectorAll('#nav button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    var fn = { home: vHome, study: vStudy, search: vSearch, stats: vStats, settings: vSettings }[tab];
    view.innerHTML = fn();
    if (tab === 'search') { var q = $('#q'); if (q && q.value) q.focus(); }
    if (sess && sess.after) sess.after();
    renderSheet();
  }
  function vHome() {
    var today = L.dayKey(), n = dayN(today), g = P.goal, st = L.streaks(P.days, today);
    var due = DB.filter(function (t) { return L.isDue(card(t.id), today); }).length;
    var goalP = Math.min(100, pct(n, g));
    var h = '<div class="hero"><div><div class="hi">FSP MedTrainer</div><div class="sub">Medizinisches Deutsch für die Fachsprachprüfung</div></div>' +
      '<div class="ring" style="--p:' + goalP + '"><b>' + n + '</b><span>/ ' + g + '</span></div></div>';
    if (dbInfo.source === 'demo') h += '<div class="card warn"><b>Nur Beispieldaten (' + dbInfo.count + ' Begriffe).</b> Die vollständige Fachbegriffe-Datenbank wird aus Urheberrechtsgründen nicht öffentlich ausgeliefert. Importiere deine Datei unter <a href="#" data-act="tab" data-v="settings">Einstellungen → Datenbank importieren</a>.</div>';
    h += '<div class="row3"><div class="stat"><b>🔥 ' + st.current + '</b><span>Tage in Folge</span></div><div class="stat"><b>' + due + '</b><span>heute fällig</span></div><div class="stat"><b>' + DB.filter(learned).length + '</b><span>gelernt</span></div></div>';
    h += '<button class="primary wide" data-act="studyDue"' + (due ? '' : ' disabled') + '>' + (due ? 'Fällige Wörter wiederholen (' + due + ')' : 'Heute nichts fällig') + '</button>';
    h += '<h3>Fachgebiete</h3><div class="grid">';
    DEPS.forEach(function (d) {
      var ts = DB.filter(function (t) { return t.dep === d[0] && !t.note; }); if (!ts.length) return;
      var l = ts.filter(learned).length;
      h += '<button class="dep" data-act="dep" data-v="' + esc(d[0]) + '"><span class="ic">' + d[1] + '</span><b>' + esc(d[0]) + '</b><small>' + l + ' / ' + ts.length + '</small>' + bar(pct(l, ts.length)) + '</button>';
    });
    return h + '</div>';
  }

  function vStudy() {
    if (sess) return vSession();
    var f = P.filter, n = filtered().length;
    var h = '<h2>Lernen</h2><div class="card"><div class="fhead"><div><b>Filter</b><div class="sub">' + esc(filterSummary()) + '</div></div><div class="cnt">' + n + '<small>Wörter</small></div></div>';
    h += '<div class="chips">' + MODES.map(function (m) { return '<button class="chip' + (f.mode === m[0] ? ' on' : '') + '" data-act="fmode" data-v="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div>';
    h += '<details' + (f.deps.length ? ' open' : '') + '><summary>Fachgebiete (' + (f.deps.length || 'alle') + ')</summary><div class="chips">' +
      '<button class="chip' + (!f.deps.length ? ' on' : '') + '" data-act="fdep" data-v="">Alle</button>' +
      DEPS.filter(function (d) { return DB.some(function (t) { return t.dep === d[0]; }); }).map(function (d) { return '<button class="chip' + (f.deps.indexOf(d[0]) >= 0 ? ' on' : '') + '" data-act="fdep" data-v="' + esc(d[0]) + '">' + d[1] + ' ' + esc(d[0]) + '</button>'; }).join('') + '</div></details>';
    h += '<details' + (f.from || f.to ? ' open' : '') + '><summary>PDF-Seiten</summary><div class="pr"><input id="pgr" inputmode="numeric" placeholder="z. B. 1-5 oder 10-12" value="' + (f.from || f.to ? (f.from || 1) + '-' + (f.to || '') : '') + '"><button class="chip" data-act="prange">Anwenden</button><button class="chip" data-act="pclear">Alle Seiten</button></div></details></div>';
    var dis = n ? '' : ' disabled';
    h += '<h3>Lernmodus</h3><div class="grid modes">' + [
      ['flash', '🗂️', 'Karteikarten', 'Aufdecken, wischen, Stern, Audio'], ['mcq', '✅', 'MCQ-Prüfung', '4 Antworten, 10–100 Fragen'],
      ['type', '⌨️', 'Tippen', 'Begriff schreiben'], ['match', '🧩', 'Zuordnen', 'Zeit + Bestzeit'],
      ['listen', '🎧', 'Hören', 'Aussprache, Tempo, Autoplay'], ['compare', '⚖️', 'Vergleich', 'Ähnliche Begriffe']
    ].map(function (m) {
      return '<button class="mode" data-act="mode" data-v="' + m[0] + '"' + (m[0] === 'compare' ? '' : dis) + '><span class="ic">' + m[1] + '</span><b>' + m[2] + '</b><small>' + m[3] + '</small></button>';
    }).join('') + '</div>';
    if (!n) h += '<p class="sub">Keine Wörter für diesen Filter. Ändere den Filter oben.</p>';
    return h;
  }

  /* ---- sessions ---- */
  function vSession() {
    var s = sess;
    var head = '<div class="shead"><button class="icon" data-act="exit" aria-label="Zurück">←</button><b>' + s.title + '</b><span class="sub">' + esc(filterSummary()) + '</span></div>';
    return head + s.html();
  }
  function startMode(m) {
    var terms = filtered();
    if (m === 'compare') return (sess = cmpSession()), render();
    if (!terms.length) return toast('Keine Wörter für diesen Filter.');
    sess = { flash: flashSession, mcq: mcqSetup, type: typeSetup, match: matchSession, listen: listenSession }[m](terms);
    render();
  }

  /* Flashcards */
  function flashSession(terms) {
    var s = { title: 'Karteikarten', dir: 'term-de', terms: terms, q: [], i: 0, flip: false, known: 0, unk: 0, started: false };
    s.start = function () {
      var d = DIRS[s.dir];
      s.q = L.shuffle(s.terms.filter(function (t) { return t[d[1]] && t[d[2]]; }));
      s.i = 0; s.flip = false; s.known = 0; s.unk = 0; s.started = true;
    };
    s.html = function () {
      var d = DIRS[s.dir];
      if (!s.started) {
        var n = s.terms.filter(function (t) { return t[d[1]] && t[d[2]]; }).length;
        return '<div class="card"><b>Richtung</b><div class="chips">' + Object.keys(DIRS).map(function (k) { return '<button class="chip' + (s.dir === k ? ' on' : '') + '" data-act="fdir" data-v="' + k + '">' + DIRS[k][0] + '</button>'; }).join('') + '</div><p class="sub">' + n + ' Karten verfügbar' + (n < s.terms.length ? ' (' + (s.terms.length - n) + ' ohne ' + (d[1] === 'term' ? d[2] : d[1]) + '-Feld ausgelassen)' : '') + '.</p><button class="primary wide" data-act="fstart"' + (n ? '' : ' disabled') + '>Starten</button></div>';
      }
      if (s.i >= s.q.length) {
        return '<div class="card center"><h2>Fertig 🎉</h2><p>Gewusst: <b>' + s.known + '</b> · Nicht gewusst: <b>' + s.unk + '</b></p><button class="primary wide" data-act="fstart">Nochmal mischen</button><button class="wide" data-act="exit">Beenden</button></div>';
      }
      var t = s.q[s.i], front = t[d[1]], back = t[d[2]];
      function show(f, v) { return f === 'ar' ? rtl(v) : esc(f === 'term' ? ct(t) : v); }
      var c = card(t.id), extras = '';
      if (s.flip) {
        if (t.ar && d[1] !== 'ar' && d[2] !== 'ar') extras += '<div class="ex">' + rtl(t.ar) + '</div>';
        if (t.en && d[1] !== 'en' && d[2] !== 'en') extras += '<div class="ex">🇬🇧 ' + esc(t.en) + '</div>';
        if (t.ex) extras += '<div class="ex it">' + esc(t.ex) + '</div>';
        if (t.corr) extras += '<div class="ex corr">Hinweis: ' + esc(t.corr) + '</div>';
      }
      return '<div class="fprog">' + (s.i + 1) + ' / ' + s.q.length + bar(pct(s.i, s.q.length)) + '</div>' +
        '<div class="fc' + (s.flip ? ' flip' : '') + '" id="fc"><div class="fcin"><div class="badges">' + badges(t) + '</div>' +
        '<div class="lab">' + (s.flip ? 'Antwort' : 'Frage') + '</div><div class="big">' + (s.flip ? show(d[2], back) : show(d[1], front)) + '</div>' + extras +
        '<div class="hint">' + (s.flip ? '← nicht gewusst · gewusst →' : 'Tippen zum Aufdecken') + '</div></div></div>' +
        '<div class="fbtns"><button class="bad" data-act="funk">✗ Unbekannt</button><button data-act="fstar" class="' + (c && c.star ? 'on' : '') + '">' + (c && c.star ? '⭐' : '☆') + '</button><button data-act="fsay">🔊</button><button data-act="fshuf">🔀</button><button class="good" data-act="fknow">✓ Gewusst</button></div>' +
        '<p class="sub center">Seite ' + (t.page || '–') + ' · ' + esc(t.dep) + '</p>';
    };
    s.after = function () { bindSwipe(s); };
    return s;
  }
  function bindSwipe(s) {
    var el = $('#fc'); if (!el || !s.started || s.i >= s.q.length) return;
    var x0 = null, dx = 0, moved = false;
    el.addEventListener('pointerdown', function (e) { x0 = e.clientX; dx = 0; moved = false; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', function (e) {
      if (x0 === null) return; dx = e.clientX - x0; if (Math.abs(dx) > 8) moved = true;
      el.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 25 + 'deg)'; el.style.setProperty('--sw', Math.max(-1, Math.min(1, dx / 120)));
      el.classList.toggle('swr', dx > 40); el.classList.toggle('swl', dx < -40);
    });
    function end() {
      if (x0 === null) return; var d = dx; x0 = null;
      if (d > 90) { el.style.transform = 'translateX(120vw)'; setTimeout(function () { fAnswer(true); }, 120); }
      else if (d < -90) { el.style.transform = 'translateX(-120vw)'; setTimeout(function () { fAnswer(false); }, 120); }
      else { el.style.transform = ''; el.classList.remove('swr', 'swl'); if (!moved) { s.flip = !s.flip; render(); } }
    }
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', function () { x0 = null; el.style.transform = ''; });
  }
  function fAnswer(ok) {
    var s = sess, t = s.q[s.i]; record(t, ok); if (ok) s.known++; else s.unk++;
    s.i++; s.flip = false; render();
  }

  /* MCQ */
  function mcqSetup(terms) {
    var s = { title: 'MCQ-Prüfung', terms: terms, n: 10, dir: 'term-de', started: false };
    s.html = function () {
      if (!s.started) {
        return '<div class="card"><b>Anzahl Fragen</b><div class="chips">' + [10, 20, 50, 100].map(function (n) { return '<button class="chip' + (s.n === n ? ' on' : '') + '" data-act="mn" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div>' +
          '<b>Richtung</b><div class="chips">' + Object.keys(DIRS).map(function (k) { return '<button class="chip' + (s.dir === k ? ' on' : '') + '" data-act="mdir" data-v="' + k + '">' + DIRS[k][0] + '</button>'; }).join('') + '</div>' +
          '<p class="sub">' + s.terms.length + ' Wörter im Filter. Falsch beantwortete Fragen kommen automatisch am Ende noch einmal.</p><button class="primary wide" data-act="mstart">Prüfung starten</button></div>';
      }
      if (s.done) return mcqResult(s);
      var q = s.q[s.i], d = DIRS[s.dir], t = q.t;
      var h = '<div class="fprog">Frage ' + (s.i + 1) + ' / ' + s.q.length + (q.retry ? ' · Wiederholung' : '') + bar(pct(s.i, s.q.length)) + '</div>' +
        '<div class="card q"><div class="badges">' + badges(t) + '</div><div class="lab">' + DIRS[s.dir][0] + '</div><div class="big">' + (d[1] === 'ar' ? rtl(t.ar) : esc(d[1] === 'term' ? ct(t) : t[d[1]])) + '</div></div><div class="opts">';
      q.opts.forEach(function (o, i) {
        var cls = 'opt';
        if (q.pick != null) { if (o.t.id === t.id) cls += ' right'; else if (i === q.pick) cls += ' wrong'; else cls += ' dim'; }
        h += '<button class="' + cls + '" data-act="mpick" data-v="' + i + '"' + (q.pick != null ? ' disabled' : '') + '>' + esc(o.text) + '</button>';
      });
      h += '</div>';
      if (q.pick != null) {
        var ok = q.opts[q.pick].t.id === t.id;
        h += '<div class="card fb ' + (ok ? 'okc' : 'badc') + '"><b>' + (ok ? '✓ Richtig' : '✗ Falsch') + '</b>';
        if (!ok) {
          var w = q.opts[q.pick].t;
          h += '<p>Richtig: <b>' + esc(q.opts.filter(function (o) { return o.t.id === t.id; })[0].text) + '</b></p><p class="sub">Deine Antwort „' + esc(q.opts[q.pick].text) + '“ gehört zu: <b>' + esc(d[2] === 'term' ? (w.de || '') : ct(w)) + '</b>.</p>';
          q.opts.forEach(function (o, i) { if (i !== q.pick && o.t.id !== t.id) h += '<p class="sub">„' + esc(o.text) + '“ → ' + esc(d[2] === 'term' ? (o.t.de || '') : ct(o.t)) + '</p>'; });
        }
        if (t.ex) h += '<p class="it">' + esc(t.ex) + '</p>';
        if (t.corr) h += '<p class="corr">Hinweis: ' + esc(t.corr) + '</p>';
        h += '<button class="primary wide" data-act="mnext">' + (s.i + 1 >= s.q.length ? 'Ergebnis' : 'Weiter') + '</button></div>';
      }
      return h;
    };
    return s;
  }
  function mcqStart(s) {
    var d = DIRS[s.dir], pool = DB.filter(function (t) { return !t.note && t[d[1]] && t[d[2]]; });
    var src = L.shuffle(s.terms.filter(function (t) { return t[d[1]] && t[d[2]]; })).slice(0, s.n);
    if (pool.length < 4) return toast('Zu wenige Wörter für 4 Antworten.');
    s.q = src.map(function (t) {
      var ds = L.distractors(t, pool, field(d[2]), 3);
      var opts = L.shuffle([t].concat(ds)).map(function (x) { return { t: x, text: field(d[2])(x) }; });
      return { t: t, opts: opts, pick: null, retry: false, first: true };
    });
    s.i = 0; s.started = true; s.done = false; s.score = 0; s.mist = []; s.total = s.q.length;
  }
  function mcqResult(s) {
    var p = pct(s.score, s.total), d = DIRS[s.dir];
    var h = '<div class="card center"><h2>' + s.score + ' / ' + s.total + ' (' + p + ' %)</h2><p>' + (p >= 80 ? 'Sehr gut!' : p >= 60 ? 'Solide, wiederhole die Fehler.' : 'Noch Luft nach oben.') + '</p></div>';
    if (s.mist.length) {
      h += '<h3>Fehlerbericht (' + s.mist.length + ')</h3>';
      s.mist.forEach(function (m) { h += '<div class="card mrow"><b>' + esc(d[1] === 'ar' ? m.t.ar : d[1] === 'term' ? ct(m.t) : m.t[d[1]]) + '</b><div>✓ ' + esc(field(d[2])(m.t)) + '</div><div class="sub">✗ deine Antwort: ' + esc(m.wrong) + '</div></div>'; });
      h += '<button class="primary wide" data-act="mredo">Nur Fehler erneut üben</button>';
    }
    return h + '<button class="wide" data-act="exit">Beenden</button>';
  }

  /* Typing */
  function typeSetup(terms) {
    var s = { title: 'Tippen', terms: terms, dir: 'de', started: false, res: null };
    s.html = function () {
      if (!s.started) return '<div class="card"><b>Gezeigt wird</b><div class="chips">' + [['de', 'Deutsche Definition'], ['en', 'Englisch'], ['ar', 'Arabisch']].map(function (k) { return '<button class="chip' + (s.dir === k[0] ? ' on' : '') + '" data-act="tdir" data-v="' + k[0] + '">' + k[1] + '</button>'; }).join('') +
        '</div><p class="sub">Du tippst den Fachbegriff. Synonyme werden akzeptiert, ae/oe/ue zählen als Umlaute. Tippfehler werden angezeigt und zählen als falsch.</p><button class="primary wide" data-act="tstart">Starten</button></div>';
      if (s.i >= s.q.length) return '<div class="card center"><h2>Fertig 🎉</h2><p>Richtig: <b>' + s.ok + '</b> von ' + s.q.length + '</p><button class="primary wide" data-act="tstart">Nochmal</button><button class="wide" data-act="exit">Beenden</button></div>';
      var t = s.q[s.i];
      var h = '<div class="fprog">' + (s.i + 1) + ' / ' + s.q.length + bar(pct(s.i, s.q.length)) + '</div><div class="card q"><div class="badges">' + badges(t) + '</div><div class="lab">Wie heißt der Fachbegriff?</div><div class="big">' + (s.dir === 'ar' ? rtl(t.ar) : esc(t[s.dir])) + '</div></div>';
      if (!s.res) {
        h += '<input id="ti" class="ti" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Fachbegriff eingeben"><div class="um">' + ['ä', 'ö', 'ü', 'ß'].map(function (c) { return '<button data-act="um" data-v="' + c + '">' + c + '</button>'; }).join('') + '</div><button class="primary wide" data-act="tcheck">Prüfen</button><button class="wide" data-act="tskip">Weiß ich nicht</button>';
      } else {
        h += '<div class="card fb ' + (s.res === 'exact' ? 'okc' : s.res === 'typo' ? 'warnc' : 'badc') + '"><b>' + (s.res === 'exact' ? '✓ Richtig' : s.res === 'typo' ? '≈ Fast richtig (Tippfehler)' : '✗ Falsch') + '</b><p>Deine Eingabe: ' + esc(s.val || '–') + '</p><p>Richtig: <b>' + esc(ct(t)) + '</b></p>' + (L.answerVariants(t.term).length > 1 ? '<p class="sub">Akzeptiert: ' + esc(L.answerVariants(t.term).join(' | ')) + '</p>' : '') + (t.ex ? '<p class="it">' + esc(t.ex) + '</p>' : '') + '<button class="primary wide" data-act="tnext">Weiter</button></div>';
      }
      return h;
    };
    s.after = function () { var i = $('#ti'); if (i) { i.focus(); i.onkeydown = function (e) { if (e.key === 'Enter') tCheck(); }; } else if (s.res) { document.onkeydown = function (e) { if (e.key === 'Enter') { document.onkeydown = null; tNext(); } }; } };
    return s;
  }
  function tCheck() {
    var s = sess, i = $('#ti'); if (!i) return; s.val = i.value; s.res = L.checkTyped(s.val, s.q[s.i].term);
    record(s.q[s.i], s.res === 'exact'); if (s.res === 'exact') s.ok++; render();
  }
  function tNext() { sess.i++; sess.res = null; sess.val = ''; render(); }

  /* Matching */
  function matchSession(terms) {
    var s = { title: 'Zuordnen', best: P.best.match || null };
    var pick = L.shuffle(terms.filter(function (t) { return t.de; })).slice(0, 6);
    if (pick.length < 2) { toast('Zu wenige Wörter.'); return null; }
    s.pairs = pick; s.left = L.shuffle(pick); s.right = L.shuffle(pick); s.sel = null; s.done = {}; s.err = 0; s.t0 = null; s.elapsed = 0; s.fin = false; s.bad = {};
    s.html = function () {
      var h = '<div class="mt"><span>⏱ <b id="clock">' + (s.fin ? s.elapsed.toFixed(1) : '0.0') + '</b> s</span><span>Fehler: ' + s.err + '</span><span>Bestzeit: ' + (P.best.match ? P.best.match.toFixed(1) + ' s' : '–') + '</span></div>';
      if (s.fin) {
        h += '<div class="card center"><h2>Geschafft! 🎉</h2><p>Zeit: <b>' + s.elapsed.toFixed(1) + ' s</b> · Fehler: ' + s.err + '<br>Wertung (Zeit + 3 s je Fehler): <b>' + s.score.toFixed(1) + ' s</b></p>' + (s.newBest ? '<p class="okc card">🏆 Neue Bestzeit!</p>' : '') + '<button class="primary wide" data-act="mode" data-v="match">Neue Runde</button><button class="wide" data-act="exit">Beenden</button></div>';
        return h;
      }
      h += '<div class="mg"><div>' + s.left.map(function (t) { return '<button class="mc' + (s.done[t.id] ? ' done' : '') + (s.sel && s.sel.side === 'l' && s.sel.id === t.id ? ' sel' : '') + (s.bad['l' + t.id] ? ' bad' : '') + '" data-act="mc" data-side="l" data-v="' + esc(t.id) + '"' + (s.done[t.id] ? ' disabled' : '') + '>' + esc(ct(t)) + '</button>'; }).join('') + '</div><div>' +
        s.right.map(function (t) { return '<button class="mc' + (s.done[t.id] ? ' done' : '') + (s.sel && s.sel.side === 'r' && s.sel.id === t.id ? ' sel' : '') + (s.bad['r' + t.id] ? ' bad' : '') + '" data-act="mc" data-side="r" data-v="' + esc(t.id) + '"' + (s.done[t.id] ? ' disabled' : '') + '>' + esc(t.de) + '</button>'; }).join('') + '</div></div><p class="sub center">Tippe einen Begriff und dann seine Bedeutung.</p>';
      return h;
    };
    s.after = function () {
      clearInterval(s.iv);
      if (s.t0 && !s.fin) s.iv = setInterval(function () { var c = $('#clock'); if (!c) return clearInterval(s.iv); c.textContent = ((Date.now() - s.t0) / 1000).toFixed(1); }, 100);
    };
    return s;
  }
  function matchTap(side, id) {
    var s = sess; if (s.done[id]) return; if (!s.t0) s.t0 = Date.now();
    if (!s.sel || s.sel.side === side) { s.sel = { side: side, id: id }; return render(); }
    var a = s.sel; s.sel = null;
    if (a.id === id) {
      s.done[id] = true; var first = !s.touched || !s.touched[id]; record(BYID[id], first);
      if (Object.keys(s.done).length === s.pairs.length) {
        s.elapsed = (Date.now() - s.t0) / 1000; s.fin = true; s.score = s.elapsed + 3 * s.err;
        s.newBest = !P.best.match || s.score < P.best.match; if (s.newBest) { P.best.match = s.score; save(); }
        clearInterval(s.iv);
      }
    } else {
      s.err++; s.touched = s.touched || {}; s.touched[a.id] = 1; s.touched[id] = 1; record(BYID[a.id], false);
      s.bad['l' + (a.side === 'l' ? a.id : id)] = 1; s.bad['r' + (a.side === 'r' ? a.id : id)] = 1;
      setTimeout(function () { if (sess === s) { s.bad = {}; render(); } }, 500);
    }
    render();
  }

  /* Listening */
  function listenSession(terms) {
    var s = { title: 'Hören', q: L.shuffle(terms), i: 0, playing: false, mean: true, text: true, tok: 0 };
    function play() {
      var tok = ++s.tok, t = s.q[s.i]; s.playing = true;
      speak(t.term, function () {
        if (tok !== s.tok) return;
        var nxt = function () { if (tok !== s.tok) return; if (P.auto && s.i + 1 < s.q.length) { s.i++; render(); play(); } else { s.playing = false; render(); } };
        if (s.mean && t.de) speak(t.de, function () { setTimeout(nxt, 1200); }, P.speed); else setTimeout(nxt, 1200);
      });
      render();
    }
    s.play = play; s.stop = function () { s.tok++; s.playing = false; if ('speechSynthesis' in window) speechSynthesis.cancel(); };
    s.html = function () {
      var t = s.q[s.i];
      return '<div class="fprog">' + (s.i + 1) + ' / ' + s.q.length + bar(pct(s.i, s.q.length)) + '</div><div class="card center q"><div class="badges">' + badges(t) + '</div>' +
        (s.text ? '<div class="big">' + esc(ct(t)) + '</div><div>' + esc(t.de || '') + '</div>' : '<div class="big">🎧</div>') +
        '</div><div class="fbtns"><button data-act="lprev">⏮</button><button class="primary" data-act="lplay">' + (s.playing ? '⏸ Stopp' : '▶ Abspielen') + '</button><button data-act="lnext">⏭</button></div>' +
        '<div class="card"><label>Tempo: <b id="spv">' + P.speed.toFixed(2) + '×</b><input type="range" min="0.5" max="1.3" step="0.05" value="' + P.speed + '" id="sp"></label>' +
        '<label class="tg"><input type="checkbox" data-act="lauto" ' + (P.auto ? 'checked' : '') + '> Automatisch weiter</label><label class="tg"><input type="checkbox" data-act="lmean" ' + (s.mean ? 'checked' : '') + '> Deutsche Bedeutung mitsprechen</label><label class="tg"><input type="checkbox" data-act="ltext" ' + (s.text ? 'checked' : '') + '> Text anzeigen</label>' +
        '<p class="sub">Audioquelle: Text-to-Speech der Geräte-Stimme (de-DE), keine Aufnahme eines Muttersprachlers. Qualität hängt von deinem Gerät ab.</p></div>';
    };
    s.after = function () { var r = $('#sp'); if (r) r.oninput = function () { P.speed = +r.value; $('#spv').textContent = P.speed.toFixed(2) + '×'; save(); }; };
    return s;
  }

  /* Comparison */
  function cmpSession() {
    var s = { title: 'Vergleich', g: null, quiz: null };
    s.html = function () {
      if (!CMP.length) return '<div class="card">Keine Vergleichsdaten geladen.</div>';
      if (s.quiz) {
        var q = s.quiz;
        if (q.i >= q.list.length) return '<div class="card center"><h2>' + q.ok + ' / ' + q.list.length + '</h2><button class="primary wide" data-act="cquiz">Nochmal</button><button class="wide" data-act="cback">Zurück</button></div>';
        var it = q.list[q.i];
        var h = '<div class="fprog">' + (q.i + 1) + ' / ' + q.list.length + '</div><div class="card q"><div class="lab">Welcher Begriff passt?</div><div class="big sm">' + esc(it.d) + '</div></div><div class="opts">';
        it.opts.forEach(function (o, i) { var cls = 'opt'; if (q.pick != null) { if (o === it.a) cls += ' right'; else if (i === q.pick) cls += ' wrong'; else cls += ' dim'; } h += '<button class="' + cls + '" data-act="cpick" data-v="' + i + '"' + (q.pick != null ? ' disabled' : '') + '>' + esc(o) + '</button>'; });
        h += '</div>'; if (q.pick != null) h += '<button class="primary wide" data-act="cnext">Weiter</button>';
        return h;
      }
      if (s.g != null) {
        var g = CMP[s.g];
        return '<div class="card"><h3>' + esc(g.title) + '</h3><p class="sub">' + esc(g.rule) + '</p></div>' + g.items.map(function (i) { return '<div class="card cmp"><div class="fhead"><b class="big sm">' + esc(i.t) + '</b><button class="icon" data-act="say" data-v="' + esc(i.t) + '">🔊</button></div><p>' + esc(i.d) + '</p>' + (i.ar ? '<p>' + rtl(i.ar) + '</p>' : '') + (i.m ? '<p class="sub">Merkhilfe: ' + esc(i.m) + '</p>' : '') + '</div>'; }).join('') + '<button class="primary wide" data-act="cquiz">Quiz zu dieser Gruppe</button><button class="wide" data-act="cback">Alle Gruppen</button>';
      }
      return '<p class="sub">Leicht verwechselbare Begriffe im direkten Vergleich. Eigene Zusammenstellung, unabhängig vom PDF.</p>' + CMP.map(function (g, i) { return '<button class="card rowbtn" data-act="cg" data-v="' + i + '"><b>' + esc(g.title) + '</b><span class="sub">' + esc(g.items.map(function (x) { return x.t; }).join(' · ')) + '</span></button>'; }).join('') + '<button class="primary wide" data-act="cquizall">Quiz über alle Gruppen</button>';
    };
    return s;
  }
  function cmpQuiz(groups) {
    var list = [];
    groups.forEach(function (g) { g.items.forEach(function (i) { list.push({ d: i.d, a: i.t, opts: L.shuffle(g.items.map(function (x) { return x.t; })) }); }); });
    list = L.shuffle(list).slice(0, 15);
    sess.quiz = { list: list, i: 0, ok: 0, pick: null };
  }

  /* Search */
  function vSearch() {
    var h = '<h2>Suche</h2><input id="q" class="ti" type="search" placeholder="Fachbegriff, Deutsch, Arabisch, Englisch" value="' + esc(vSearch.q || '') + '" autocomplete="off"><div id="res">' + searchRes(vSearch.q || '') + '</div>';
    return h;
  }
  function searchRes(q) {
    q = q.trim(); if (q.length < 2) return '<p class="sub">Mindestens 2 Zeichen. ' + DB.length + ' Einträge durchsuchbar.</p>';
    var f = L.fold(q), ql = q.toLowerCase();
    var r = DB.filter(function (t) { return L.fold(t.term + ' ' + (t.de || '')).indexOf(f) >= 0 || (t.en || '').toLowerCase().indexOf(ql) >= 0 || (t.ar || '').indexOf(q) >= 0; });
    var h = '<p class="sub">' + r.length + ' Treffer' + (r.length > 80 ? ' (erste 80)' : '') + '</p>';
    return h + r.slice(0, 80).map(function (t) { return '<button class="card rowbtn" data-act="open" data-v="' + esc(t.id) + '"><b>' + esc(ct(t) || t.de) + '</b><span>' + esc(t.de || '') + '</span><span class="sub">' + esc(t.dep) + ' · S. ' + (t.page || '–') + ' ' + badges(t) + '</span></button>'; }).join('');
  }
  function renderSheet() {
    var el = $('#sheet'); if (!sheet) { el.classList.remove('open'); el.innerHTML = ''; return; }
    var t = BYID[sheet]; if (!t) return; var c = card(t.id);
    el.innerHTML = '<div class="sh"><button class="icon x" data-act="closeSheet">✕</button><div class="badges">' + badges(t) + '</div><h2>' + esc(ct(t) || 'Hinweis') + '</h2>' +
      (t.de ? '<p>' + esc(t.de) + '</p>' : '') + (t.ar ? '<p>' + rtl(t.ar) + '</p>' : '') + (t.en ? '<p>🇬🇧 ' + esc(t.en) + '</p>' : '') + (t.ex ? '<p class="it">' + esc(t.ex) + '</p>' : '') +
      (t.corr ? '<p class="corr">Korrekturhinweis: ' + esc(t.corr) + '</p>' : '') +
      '<p class="sub">' + esc(t.dep) + (t.sub ? ' · ' + esc(t.sub) : '') + ' · PDF-Seite ' + (t.page || '–') + '<br>Leitner-Stufe: ' + (c ? c.box : 0) + ' · richtig ' + (c ? c.ok : 0) + ' · falsch ' + (c ? c.bad : 0) + '</p>' +
      '<div class="fbtns"><button data-act="say" data-v="' + esc(t.term) + '">🔊</button><button data-act="sstar" data-v="' + esc(t.id) + '">' + (c && c.star ? '⭐ Stern entfernen' : '☆ Stern setzen') + '</button></div></div>';
    el.classList.add('open');
  }

  /* Stats */
  function vStats() {
    var today = L.dayKey(), ts = DB.filter(function (t) { return !t.note; }), lc = ts.filter(learned).length, st = L.streaks(P.days, today);
    var due = ts.filter(function (t) { return L.isDue(card(t.id), today); }).length, vip = ts.filter(function (t) { return t.vip; }), vl = vip.filter(learned).length;
    var tot = 0, ok = 0; Object.keys(P.cards).forEach(function (k) { tot += P.cards[k].ok + P.cards[k].bad; ok += P.cards[k].ok; });
    var h = '<h2>Statistik</h2><div class="row3"><div class="stat"><b>' + ts.length + '</b><span>Wörter gesamt</span></div><div class="stat"><b>' + lc + '</b><span>gelernt (Stufe ≥ 3)</span></div><div class="stat"><b>' + (ts.length - lc) + '</b><span>noch offen</span></div></div>' +
      '<div class="row3"><div class="stat"><b>' + pct(ok, tot) + ' %</b><span>Trefferquote</span></div><div class="stat"><b>' + due + '</b><span>fällig</span></div><div class="stat"><b>🔥 ' + st.current + ' / ' + st.longest + '</b><span>Serie / Rekord</span></div></div>' +
      '<div class="card"><b>VIP-Fortschritt</b><div class="sub">' + vl + ' / ' + vip.length + ' gelernt</div>' + bar(pct(vl, vip.length)) + '</div>';
    h += '<div class="card"><b>Letzte 14 Tage</b><div class="chart">';
    var max = 1, days = []; for (var i = 13; i >= 0; i--) { var k = L.addDays(today, -i); days.push([k, dayN(k)]); if (dayN(k) > max) max = dayN(k); }
    days.forEach(function (d) { h += '<div class="col"><i style="height:' + Math.max(2, d[1] * 100 / max) + '%" class="' + (d[1] >= P.goal ? 'goal' : '') + '"></i><span>' + d[0].slice(8) + '</span></div>'; });
    h += '</div><div class="sub">Tagesziel: ' + P.goal + ' Antworten · heute ' + dayN(today) + '</div></div>';
    h += '<div class="card"><b>Fachgebiete</b>';
    DEPS.forEach(function (d) { var a = ts.filter(function (t) { return t.dep === d[0]; }); if (!a.length) return; var l = a.filter(learned).length; h += '<div class="drow"><span>' + d[1] + ' ' + esc(d[0]) + '</span><span class="sub">' + pct(l, a.length) + ' % · ' + l + '/' + a.length + '</span>' + bar(pct(l, a.length)) + '</div>'; });
    h += '</div>';
    var weak = ts.filter(function (t) { var c = card(t.id); return c && c.bad > 0; }).sort(function (a, b) { var x = card(a.id), y = card(b.id); return (y.bad - y.ok) - (x.bad - x.ok); }).slice(0, 10);
    h += '<div class="card"><b>Schwächste Wörter</b>' + (weak.length ? weak.map(function (t) { var c = card(t.id); return '<button class="rowbtn plain" data-act="open" data-v="' + esc(t.id) + '"><b>' + esc(ct(t)) + '</b> <span class="sub">' + esc(t.de || '') + ' · ✗' + c.bad + ' ✓' + c.ok + '</span></button>'; }).join('') : '<p class="sub">Noch keine Fehler erfasst.</p>') + '</div>';
    var ex = P.exams.slice(-5).reverse();
    h += '<div class="card"><b>Letzte Prüfungen</b>' + (ex.length ? ex.map(function (e) { return '<div class="drow"><span>' + esc(e.date) + ' · ' + esc(e.mode) + '</span><span>' + e.ok + '/' + e.n + ' (' + pct(e.ok, e.n) + ' %)</span></div>'; }).join('') : '<p class="sub">Noch keine MCQ-Prüfung.</p>') + '</div>';
    return h;
  }

  /* Settings */
  function vSettings() {
    return '<h2>Einstellungen</h2><div class="card"><b>Design</b><div class="chips">' + [['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']].map(function (m) { return '<button class="chip' + (P.theme === m[0] ? ' on' : '') + '" data-act="theme" data-v="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="card"><b>Tagesziel</b><div class="pr"><input id="goal" type="number" min="5" max="500" value="' + P.goal + '"><button class="chip" data-act="goal">Speichern</button></div></div>' +
      '<div class="card"><b>Datenbank</b><p class="sub">Aktuell: ' + (dbInfo.source === 'import' ? esc(dbInfo.name) + ' (' + dbInfo.count + ' Einträge, lokal importiert)' : 'Beispieldaten (' + dbInfo.count + ' Begriffe)') + '</p><p class="sub">Die PDF-Datenbank wird nur lokal auf deinem Gerät gespeichert, nicht öffentlich ausgeliefert.</p><label class="filebtn">Datenbank importieren (.json)<input type="file" accept=".json,application/json" id="impdb"></label>' + (dbInfo.source === 'import' ? '<button class="wide" data-act="dropdb">Importierte Datenbank entfernen</button>' : '') + '</div>' +
      '<div class="card"><b>Lernfortschritt sichern</b><p class="sub">Alles liegt im Browser dieses Geräts. Exportiere regelmäßig eine Sicherung.</p><button class="wide" data-act="export">Sicherung herunterladen</button><label class="filebtn">Sicherung wiederherstellen<input type="file" accept=".json,application/json" id="restore"></label><button class="wide danger" data-act="reset">Fortschritt zurücksetzen</button></div>' +
      '<div class="card"><b>Audio</b><button class="wide" data-act="say" data-v="Der Patient klagt über Schmerzen im Oberbauch.">🔊 Test (Deutsch)</button><p class="sub">' + ('speechSynthesis' in window ? (voice() ? 'Deutsche Stimme: ' + esc(voice().name) : 'Keine deutsche Stimme gefunden. Installiere eine in den Geräteeinstellungen.') : 'Keine Sprachausgabe verfügbar.') + '</p></div>' +
      '<p class="sub center">FSP MedTrainer v1.0 · Übersetzungen und Beispielsätze sind KI-erstellt und nicht von einer Fachperson geprüft.</p>';
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act],#nav button'); if (!b) return;
    if (b.closest('#nav')) { if (sess && sess.stop) sess.stop(); sess = null; sheet = null; tab = b.dataset.tab; return render(); }
    var a = b.dataset.act, v = b.dataset.v, s = sess;
    if (a === 'tab') { e.preventDefault(); tab = v; return render(); }
    var acts = {
      dep: function () { P.filter.deps = [v]; P.filter.mode = 'all'; save(); tab = 'study'; render(); },
      studyDue: function () { P.filter = { deps: [], mode: 'due', from: 0, to: 0 }; save(); tab = 'study'; startMode('flash'); },
      fmode: function () { P.filter.mode = v; save(); render(); },
      fdep: function () { if (!v) P.filter.deps = []; else { var i = P.filter.deps.indexOf(v); if (i >= 0) P.filter.deps.splice(i, 1); else P.filter.deps.push(v); } save(); render(); },
      prange: function () { var r = L.parseRange($('#pgr').value); if (!r) return toast('Format: 1-5 oder 10-12'); P.filter.from = r.from; P.filter.to = r.to; save(); render(); },
      pclear: function () { P.filter.from = 0; P.filter.to = 0; save(); render(); },
      mode: function () { if (sess && sess.stop) sess.stop(); sess = null; startMode(v); },
      exit: function () { if (s && s.stop) s.stop(); clearInterval(s && s.iv); document.onkeydown = null; sess = null; render(); },
      fdir: function () { s.dir = v; render(); }, fstart: function () { s.start(); render(); },
      fknow: function () { fAnswer(true); }, funk: function () { fAnswer(false); },
      fstar: function () { toggleStar(s.q[s.i].id); render(); }, fsay: function () { speak(s.q[s.i].term); }, fshuf: function () { s.q = L.shuffle(s.q); s.i = 0; s.flip = false; render(); },
      mn: function () { s.n = +v; render(); }, mdir: function () { s.dir = v; render(); }, mstart: function () { mcqStart(s); render(); },
      mpick: function () {
        var q = s.q[s.i]; if (q.pick != null) return; q.pick = +v; var ok = q.opts[q.pick].t.id === q.t.id;
        record(q.t, ok, q.first);
        if (q.first) { if (ok) s.score++; else { s.mist.push({ t: q.t, wrong: q.opts[q.pick].text }); s.q.push({ t: q.t, opts: L.shuffle(q.opts), pick: null, retry: true, first: false }); } }
        render();
      },
      mnext: function () {
        s.i++; if (s.i >= s.q.length) {
          s.done = true; P.exams.push({ date: L.dayKey(), mode: DIRS[s.dir][0], n: s.total, ok: s.score }); if (P.exams.length > 100) P.exams.shift(); save();
        } render();
      },
      mredo: function () { var m = s.mist.map(function (x) { return x.t; }); var d = s.dir; sess = mcqSetup(m); sess.dir = d; sess.n = m.length; mcqStart(sess); render(); },
      tdir: function () { s.dir = v; render(); },
      tstart: function () { s.q = L.shuffle(s.terms.filter(function (t) { return t[s.dir]; })); if (!s.q.length) return toast('Keine Wörter mit diesem Feld.'); s.started = true; s.i = 0; s.ok = 0; s.res = null; render(); },
      tcheck: tCheck, tskip: function () { var i = $('#ti'); if (i) i.value = ''; tCheck(); }, tnext: tNext,
      um: function () { var i = $('#ti'); if (i) { i.value += v; i.focus(); } },
      mc: function () { matchTap(b.dataset.side, v); },
      lplay: function () { if (s.playing) { s.stop(); render(); } else s.play(); },
      lnext: function () { s.stop(); s.i = Math.min(s.q.length - 1, s.i + 1); render(); }, lprev: function () { s.stop(); s.i = Math.max(0, s.i - 1); render(); },
      lauto: function () { P.auto = b.checked; save(); }, lmean: function () { s.mean = b.checked; }, ltext: function () { s.text = b.checked; render(); },
      cg: function () { s.g = +v; render(); }, cback: function () { s.g = null; s.quiz = null; render(); },
      cquiz: function () { cmpQuiz(s.g != null ? [CMP[s.g]] : CMP); render(); }, cquizall: function () { cmpQuiz(CMP); render(); },
      cpick: function () { var q = s.quiz, it = q.list[q.i]; if (q.pick != null) return; q.pick = +v; var ok = it.opts[q.pick] === it.a; if (ok) q.ok++; var d = P.days[L.dayKey()] || (P.days[L.dayKey()] = { n: 0, ok: 0 }); d.n++; if (ok) d.ok++; save(); render(); },
      cnext: function () { s.quiz.i++; s.quiz.pick = null; render(); },
      say: function () { speak(v); },
      open: function () { sheet = v; renderSheet(); }, closeSheet: function () { sheet = null; renderSheet(); },
      sstar: function () { toggleStar(v); renderSheet(); },
      theme: function () { P.theme = v; save(); applyTheme(); render(); },
      goal: function () { var g = +$('#goal').value; if (g >= 5) { P.goal = g; save(); toast('Tagesziel gespeichert'); } },
      export: exportBackup, dropdb: function () { if (confirm('Importierte Datenbank entfernen?')) { localStorage.removeItem('fsp.db'); location.reload(); } },
      reset: function () { if (confirm('Gesamten Lernfortschritt löschen?')) { var keep = { theme: P.theme, goal: P.goal }; P = Object.assign(defaults(), keep); save(); toast('Zurückgesetzt'); render(); } }
    };
    if (acts[a]) acts[a]();
  });
  function toggleStar(id) { var c = P.cards[id] || (P.cards[id] = { box: 0, due: null, seen: 0, ok: 0, bad: 0 }); c.star = !c.star; save(); }
  document.addEventListener('input', function (e) {
    if (e.target.id === 'q') { vSearch.q = e.target.value; $('#res').innerHTML = searchRes(vSearch.q); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches('input[type=checkbox][data-act]')) { t.click && 0; var a = t.dataset.act; if (a === 'lauto') { P.auto = t.checked; save(); } if (a === 'lmean') sess.mean = t.checked; if (a === 'ltext') { sess.text = t.checked; render(); } return; }
    if (t.id === 'impdb' && t.files[0]) readFile(t.files[0], importDB);
    if (t.id === 'restore' && t.files[0]) readFile(t.files[0], restoreBackup);
  });
  function readFile(f, cb) { var r = new FileReader(); r.onload = function () { try { cb(JSON.parse(r.result)); } catch (e) { toast('Datei ist kein gültiges JSON.'); } }; r.readAsText(f); }
  function importDB(j) {
    var terms = Array.isArray(j) ? j : j.terms;
    if (!Array.isArray(terms) || !terms.length || !terms.every(function (t) { return t && t.id && (t.term != null) && t.dep; })) return toast('Unbekanntes Format: erwartet {terms:[{id,term,de,dep,...}]}');
    try { localStorage.setItem('fsp.db', JSON.stringify({ name: j.name || 'Importierte Datenbank', date: L.dayKey(), terms: terms })); } catch (e) { return toast('Speicher voll, Import nicht möglich.'); }
    indexDB(terms); dbInfo = { source: 'import', count: terms.length, name: j.name || 'Importierte Datenbank' };
    toast(terms.length + ' Einträge importiert'); tab = 'home'; render();
  }
  function exportBackup() {
    var blob = new Blob([JSON.stringify({ format: 'fsp-medtrainer-backup', version: 1, date: new Date().toISOString(), progress: P }, null, 1)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'fsp-medtrainer-sicherung-' + L.dayKey() + '.json'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function restoreBackup(j) {
    if (!j || j.format !== 'fsp-medtrainer-backup' || !j.progress || !j.progress.cards) return toast('Das ist keine FSP-MedTrainer-Sicherung.');
    P = Object.assign(defaults(), j.progress); save(); applyTheme(); toast('Fortschritt wiederhergestellt'); tab = 'home'; render();
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheet) { sheet = null; renderSheet(); } });

  /* test hooks (used by tests/ui.html) */
  window.__fsp = { get P() { return P; }, get DB() { return DB; } };

  if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { }); });
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  boot();
})();
