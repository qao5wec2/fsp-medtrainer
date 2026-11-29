/* FSP MedTrainer - pure logic (no DOM). Works in browser and node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FSP = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var INTERVALS = [0, 1, 2, 4, 8, 16]; // index = box (1..5), days until next review
  var DAY = 86400000;

  function dayKey(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
  }
  function addDays(key, n) {
    var p = key.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2] + n, 12);
    return dayKey(d);
  }
  function daysBetween(a, b) {
    var pa = a.split('-'), pb = b.split('-');
    var da = new Date(+pa[0], +pa[1] - 1, +pa[2], 12), db = new Date(+pb[0], +pb[1] - 1, +pb[2], 12);
    return Math.round((db - da) / DAY);
  }

  /* Leitner: correct -> next box (max 5), wrong -> box 1. */
  function review(card, correct, today) {
    card = card || {};
    today = today || dayKey();
    var c = {
      box: card.box || 0, due: card.due || null, seen: (card.seen || 0) + 1,
      ok: card.ok || 0, bad: card.bad || 0, star: !!card.star, last: card.last || null
    };
    if (correct) { c.ok++; c.box = Math.min(5, c.box + 1); c.last = 'ok'; }
    else { c.bad++; c.box = 1; c.last = 'bad'; }
    c.due = addDays(today, INTERVALS[c.box]);
    return c;
  }
  function isDue(card, today) {
    today = today || dayKey();
    return !!(card && card.box > 0 && card.due && card.due <= today);
  }

  function cleanTerm(s) {
    return String(s || '').replace(/\*/g, '').replace(/\s+/g, ' ').replace(/\s+([,\/])/g, '$1').trim();
  }
  function fold(s) {
    s = String(s || '').toLowerCase();
    return s.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '');
  }
  function lev(a, b) {
    var m = a.length, n = b.length, i, j, prev = [], cur;
    if (!m) return n; if (!n) return m;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur = [i];
      for (j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }
  /* Accepted answers: whole term plus every synonym part (split at / , ;). */
  function answerVariants(term) {
    var t = cleanTerm(term), out = [t];
    t.replace(/\([^)]*\)/g, '').split(/\s*[\/,;]\s*/).forEach(function (p) {
      p = p.trim(); if (p && out.indexOf(p) < 0) out.push(p);
    });
    return out;
  }
  /* returns 'exact' | 'typo' | 'wrong' ; umlaut spelling (ae/oe/ue/ss) counts as exact. */
  function checkTyped(input, term) {
    var f = fold(input); if (!f) return 'wrong';
    var vs = answerVariants(term), best = 99, i, fv;
    for (i = 0; i < vs.length; i++) {
      fv = fold(vs[i]); if (!fv) continue;
      if (fv === f) return 'exact';
      var d = lev(f, fv); if (d < best) best = d;
    }
    return (best <= 1 && f.length >= 4) || (best <= 2 && f.length >= 9) ? 'typo' : 'wrong';
  }

  function inPages(t, from, to) {
    if (!from && !to) return true;
    var p = t.page || 0;
    return p >= (from || 1) && p <= (to || 9999);
  }
  /* filters: {deps:[names]|[], mode:'all'|'red'|'star'|'vip'|'unknown'|'wrong'|'due', from, to}  progress: {cards:{}} */
  function filterTerms(terms, f, prog, today) {
    f = f || {}; prog = prog || { cards: {} }; today = today || dayKey();
    var deps = f.deps && f.deps.length ? f.deps : null, mode = f.mode || 'all';
    return terms.filter(function (t) {
      if (t.note) return false;
      if (deps && deps.indexOf(t.dep) < 0) return false;
      if (!inPages(t, f.from, f.to)) return false;
      var c = prog.cards[t.id];
      switch (mode) {
        case 'red': return !!t.red;
        case 'star': return !!(c && c.star);
        case 'pdfstar': return !!t.star;
        case 'vip': return !!t.vip;
        case 'unknown': return !c || c.box < 2;
        case 'wrong': return !!(c && c.bad > 0);
        case 'due': return isDue(c, today);
        default: return true;
      }
    });
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x;
    }
    return a;
  }
  function bigrams(s) {
    var o = {}; s = fold(s);
    for (var i = 0; i < s.length - 1; i++) o[s.substr(i, 2)] = 1;
    return o;
  }
  function sim(a, b) {
    var x = bigrams(a), y = bigrams(b), n = 0, k;
    for (k in x) if (y[k]) n++;
    return n / (Object.keys(x).length + Object.keys(y).length - n + 1);
  }
  /* 3 hard distractors: same department, similar text, similar length; random among the top 10. */
  function distractors(target, pool, field, n) {
    n = n || 3;
    var tv = field(target), cand = pool.filter(function (t) {
      return t.id !== target.id && field(t) && fold(field(t)) !== fold(tv);
    });
    var scored = cand.map(function (t) {
      var s = sim(field(t), tv) * 2 + (t.dep === target.dep ? 1 : 0) + (t.sub === target.sub ? .3 : 0)
        - Math.abs(field(t).length - tv.length) / 80 + Math.random() * .25;
      return { t: t, s: s };
    }).sort(function (a, b) { return b.s - a.s; });
    var top = shuffle(scored.slice(0, 10)).slice(0, n).map(function (x) { return x.t; });
    return top;
  }
  function streaks(days, today) {
    today = today || dayKey();
    var keys = Object.keys(days).filter(function (k) { return days[k].n > 0; }).sort();
    var longest = 0, run = 0, prev = null;
    keys.forEach(function (k) {
      run = prev && daysBetween(prev, k) === 1 ? run + 1 : 1;
      if (run > longest) longest = run; prev = k;
    });
    var cur = 0, k = days[today] && days[today].n > 0 ? today : addDays(today, -1);
    while (days[k] && days[k].n > 0) { cur++; k = addDays(k, -1); }
    return { current: cur, longest: longest };
  }
  function parseRange(s) {
    s = String(s || '').trim(); if (!s) return { from: 0, to: 0 };
    var m = s.match(/^(\d+)\s*[-\u2013]\s*(\d+)$/);
    if (m) return { from: Math.min(+m[1], +m[2]), to: Math.max(+m[1], +m[2]) };
    m = s.match(/^(\d+)$/); if (m) return { from: +m[1], to: +m[1] };
    return null;
  }
  return {
    INTERVALS: INTERVALS, dayKey: dayKey, addDays: addDays, daysBetween: daysBetween, review: review, isDue: isDue,
    cleanTerm: cleanTerm, fold: fold, lev: lev, answerVariants: answerVariants, checkTyped: checkTyped,
    filterTerms: filterTerms, shuffle: shuffle, distractors: distractors, streaks: streaks, parseRange: parseRange, inPages: inPages
  };
});
