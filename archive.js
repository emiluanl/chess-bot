/*
 * Archive of games, puzzles, lessons and achievements. Stored in the browser.
 * If the stored data cannot be understood (broken or from another version) it is
 * left as it is and everything works in memory only.
 */
(function () {
  'use strict';

  var KEY = 'chessbot.archive.v1';
  var LIMIT = 200;
  var REASONS = ['mate', 'resignation', 'time', 'stalemate', 'repetition', 'fifty', 'material', 'agreement'];

  var cache = null, cachedText, memoryOnly = false;

  function empty() { return { v: 1, games: [], puzzles: {}, lessons: [], achievements: {} }; }
  function isObject(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }

  function read() {
    var text = null;
    if (memoryOnly) return cache;
    try { text = window.localStorage.getItem(KEY); } catch (e) { memoryOnly = true; }
    if (!memoryOnly) {
      if (cache && text === cachedText) return cache;
      cachedText = text;
      if (text === null || text === undefined) { cache = empty(); return cache; }
      var d = null;
      try { d = JSON.parse(text); } catch (e) { d = null; }
      if (isObject(d) && d.v === 1 &&
          (d.games === undefined || Array.isArray(d.games)) &&
          (d.puzzles === undefined || isObject(d.puzzles)) &&
          (d.lessons === undefined || Array.isArray(d.lessons)) &&
          (d.achievements === undefined || isObject(d.achievements))) {
        var base = empty();
        Object.keys(base).forEach(function (k) { if (d[k] === undefined) d[k] = base[k]; });
        cache = d;
        return cache;
      }
      memoryOnly = true; /* not understood: leave it alone */
    }
    cache = empty();
    return cache;
  }

  function write(d) {
    cache = d;
    if (memoryOnly) return;
    try {
      var text = JSON.stringify(d);
      window.localStorage.setItem(KEY, text);
      cachedText = text;
    } catch (e) { memoryOnly = true; /* full or blocked */ }
  }

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function isValid(p) {
    return isObject(p) && typeof p.id === 'string' && Array.isArray(p.moves) &&
      typeof p.result === 'string';
  }
  /* From newest to oldest; in storage they are kept in order of arrival. */
  function games(d) { return d.games.filter(isValid).reverse(); }

  function day(date) {
    var f = new Date(date);
    if (isNaN(f.getTime())) return '';
    return f.getFullYear() + '-' + ('0' + (f.getMonth() + 1)).slice(-2) + '-' + ('0' + f.getDate()).slice(-2);
  }

  function didWin(p) {
    return p.mode === 'bot' && p.result === (p.human === 'b' ? 'black' : 'white');
  }

  /* Replays the moves with the engine to know how mate was given and if a pawn was promoted. */
  function feats(p) {
    var h = {};
    if (p.mode !== 'bot' || typeof window.createEngine !== 'function') return h;
    try {
      var m = window.createEngine(), lastMove = null, promo = false;
      for (var i = 0; i < p.moves.length; i++) {
        var t = p.moves[i];
        lastMove = m.playMove({ from: t.slice(0, 2), to: t.slice(2, 4), promotion: t.charAt(4) || null });
        if (!lastMove) return {};
        if (lastMove.promotion && lastMove.color === p.human) promo = true;
      }
      if (promo) h.promo = true;
      var e = m.status();
      if (lastMove && e.reason === 'mate' && lastMove.color === p.human) {
        h.mate = true;
        var piece = lastMove.promotion || lastMove.piece;
        var king = findKing(m.fen(), p.human === 'w' ? 'k' : 'K');
        var dx = king[0] - (lastMove.to.charCodeAt(0) - 97), dy = king[1] - (Number(lastMove.to.charAt(1)) - 1);
        /* Only counts if that piece is the one giving check, not one uncovered by it. */
        if (piece === 'n' && Math.abs(dx * dy) === 2) h.knightMate = true;
        if (piece === 'p' && Math.abs(dx) === 1 && dy === (p.human === 'w' ? 1 : -1)) h.pawnMate = true;
      }
    } catch (x) { return {}; }
    return h;
  }

  function findKing(fen, letter) {
    var rows = fen.split(' ')[0].split('/');
    for (var f = 0; f < 8; f++) {
      var x = 0;
      for (var i = 0; i < rows[f].length; i++) {
        var c = rows[f].charAt(i);
        if (c === letter) return [x, 7 - f];
        x += c >= '1' && c <= '8' ? Number(c) : 1;
      }
    }
    return [99, 99];
  }

  function tally(d) {
    var l = games(d), r = {
      games: l.length, vsBot: 0, twoPlayer: 0, won: 0, lost: 0, draw: 0,
      streak: { current: 0, best: 0 }, byLevel: {}, highestLevel: null, time: 0,
      fastestWin: null, puzzles: { 1: 0, 2: 0, 3: 0, total: 0 }, byDay: []
    };
    var inARow = 0, byDate = {};
    for (var i = l.length - 1; i >= 0; i--) { /* from oldest to newest */
      var p = l[i];
      r.time += Number(p.seconds) || 0;
      byDate[day(p.date)] = (byDate[day(p.date)] || 0) + 1;
      if (p.mode !== 'bot') { r.twoPlayer++; continue; }
      r.vsBot++;
      var n = r.byLevel[p.level] || (r.byLevel[p.level] = { games: 0, won: 0, lost: 0, draw: 0 });
      n.games++;
      if (p.result === 'draw') { r.draw++; n.draw++; inARow = 0; }
      else if (didWin(p)) {
        r.won++; n.won++; inARow++;
        r.streak.best = Math.max(r.streak.best, inARow);
        r.highestLevel = Math.max(r.highestLevel || 0, Number(p.level) || 0) || null;
        if (p.reason === 'mate') {
          var moves = Math.ceil(p.moves.length / 2);
          if (r.fastestWin === null || moves < r.fastestWin) r.fastestWin = moves;
        }
      } else { r.lost++; n.lost++; inARow = 0; }
    }
    r.streak.current = inARow;
    Object.keys(d.puzzles).forEach(function (id) {
      var kind = /^m([123])/.exec(id);
      if (kind) r.puzzles[kind[1]]++;
      r.puzzles.total++;
    });
    var today = new Date();
    for (var k = 55; k >= 0; k--) {
      var f = day(new Date(today.getFullYear(), today.getMonth(), today.getDate() - k, 12));
      r.byDay.push({ date: f, games: byDate[f] || 0 });
    }
    return r;
  }

  /* [id, name, how to earn it, goal, how far along you are] */
  function level(n) {
    return function (x) { return x.l.some(function (p) { return didWin(p) && Number(p.level) >= n; }) ? 1 : 0; };
  }
  function anyGame(f) { return function (x) { return x.l.some(f) ? 1 : 0; }; }
  function withoutHelp(p, n) { return didWin(p) && Number(p.level) >= n && !p.hints && !p.undone; }
  function feat(k) { return anyGame(function (p) { return !!(p.feats && p.feats[k]); }); }
  function days(x) {
    var v = {};
    x.l.forEach(function (p) { if (p.moves.length >= 10) v[day(p.date)] = 1; });
    return Object.keys(v).length;
  }

  var ACHIEVEMENTS = [
    ['firstwin', 'Curtain up', 'Play a game of at least ten moves per side.', 1,
      anyGame(function (p) { return p.moves.length >= 20; })],
    ['easy', 'The first king falls', 'Beat the bot at any level.', 1, level(1)],
    ['apprentice', 'The apprentice beats the master', 'Beat the bot at Apprentice or higher.', 1, level(1.5)],
    ['middle', 'Neither hot nor cold', 'Beat the bot at Medium or higher.', 1, level(2)],
    ['advanced', 'Now we are talking', 'Beat the bot at Advanced or higher.', 1, level(2.5)],
    ['hard', 'David versus Goliath', 'Beat the bot at Hard.', 1, level(3)],
    ['streak3', 'Three in a row', 'Win three games in a row against the bot.', 3,
      function (x) { return x.c.streak.current; }],
    ['streak5', 'High five', 'Win five games in a row against the bot.', 5,
      function (x) { return x.c.streak.current; }],
    ['nonet', 'Without a net', 'Win at Apprentice or higher with no hints and no undo.', 1,
      anyGame(function (p) { return withoutHelp(p, 1.5); })],
    ['nocheatsheet', 'No cheat sheet', 'Win at Medium or higher with no hints and no undo.', 1,
      anyGame(function (p) { return withoutHelp(p, 2); })],
    ['lightning', 'Blink and you miss it', 'Win by checkmate in 25 moves or fewer.', 1,
      anyGame(function (p) { return didWin(p) && p.reason === 'mate' && p.moves.length <= 50; })],
    ['pawnmate', 'The mighty little pawn', 'Checkmate the bot with a pawn.', 1, feat('pawnMate')],
    ['knightmate', 'Championship kick', 'Checkmate the bot with a knight.', 1, feat('knightMate')],
    ['promo', 'From soldier to queen', 'Promote a pawn against the bot.', 1, feat('promo')],
    ['puzzle1', 'Eagle eye', 'Solve your first puzzle.', 1, function (x) { return x.c.puzzles.total; }],
    ['puzzles10', 'Mate hunter', 'Solve ten puzzles.', 10, function (x) { return x.c.puzzles.total; }],
    ['mate3', 'Three steps ahead', 'Solve five mate-in-three puzzles.', 5,
      function (x) { return x.c.puzzles[3]; }],
    ['clean10', 'First try', 'Solve ten puzzles with no mistakes and no hints.', 10, function (x) {
      return Object.keys(x.d.puzzles).filter(function (k) {
        return x.d.puzzles[k] && !x.d.puzzles[k].misses && !x.d.puzzles[k].hint;
      }).length;
    }],
    ['allpuzzles', 'Not one left', 'Solve all forty puzzles.', 40, function (x) { return x.c.puzzles.total; }],
    ['lessons', 'Straight A', 'Finish all ten lessons.', 10,
      function (x) { return x.d.lessons.length; }],
    ['days3', 'Getting a taste for it', 'Play games on three different days.', 3, days],
    ['days7', 'A regular here', 'Play games on seven different days.', 7, days]
  ];

  function context(d) { return { d: d, l: games(d), c: tally(d) }; }

  function card(d, x, def) {
    var date = d.achievements[def[0]] || null;
    return {
      id: def[0], fullName: def[1], how: def[2], earned: !!date, date: date,
      progressLine: date ? def[3] : Math.min(def[4](x), def[3]), meta: def[3]
    };
  }

  /* Notes down the achievements just earned and returns them. */
  function award(d) {
    var x = context(d), fresh = [], nowValue = new Date().toISOString();
    ACHIEVEMENTS.forEach(function (def) {
      if (d.achievements[def[0]] || def[4](x) < def[3]) return;
      d.achievements[def[0]] = nowValue;
      fresh.push(card(d, x, def));
    });
    return fresh;
  }

  function save(q) {
    var nothing = { id: null, achievements: [] };
    try {
      if (!isObject(q) || !Array.isArray(q.moves) || REASONS.indexOf(q.reason) < 0 ||
          ['white', 'black', 'draw'].indexOf(q.result) < 0 ||
          (q.mode !== 'bot' && q.mode !== 'two')) return nothing;
      var d = read();
      var p = {
        id: '', date: new Date().toISOString(), mode: q.mode, level: q.mode === 'bot' ? q.level : null,
        human: q.mode === 'bot' ? q.human : null, result: q.result, reason: q.reason,
        moves: q.moves.map(String), seconds: Math.max(0, Number(q.seconds) || 0),
        hints: Number(q.hints) || 0, undone: Number(q.undone) || 0
      };
      var before = games(d)[0];
      if (before && ['mode', 'level', 'human', 'result', 'reason'].every(function (k) { return before[k] === p[k]; }) &&
          before.moves.join(' ') === p.moves.join(' ')) return { id: before.id, achievements: [] };
      p.id = 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36);
      p.feats = feats(p);
      d.games.push(p);
      while (d.games.length > LIMIT) d.games.shift();
      var fresh = award(d);
      write(d);
      return { id: p.id, achievements: fresh };
    } catch (e) { return nothing; }
  }

  function safe(f, ifFails) {
    return function () {
      try { return f.apply(null, arguments); } catch (e) { return ifFails(); }
    };
  }
  function emptyList() { return []; }

  window.Archive = {
    save: save,
    list: safe(function () { return clone(games(read())); }, emptyList),
    game: safe(function (id) {
      var p = games(read()).filter(function (x) { return x.id === id; })[0];
      return p ? clone(p) : null;
    }, function () { return null; }),
    erase: safe(function (id) {
      var d = read(), n = d.games.length;
      d.games = d.games.filter(function (p) { return !p || p.id !== id; });
      if (d.games.length !== n) write(d);
      return d.games.length !== n;
    }, function () { return false; }),
    /* Deletes games, puzzles, lessons and achievements. */
    eraseAll: safe(function () {
      var d = read(), base = empty();
      Object.keys(base).forEach(function (k) { d[k] = base[k]; });
      write(d);
    }, function () {}),
    puzzleSolved: safe(function (id, how) {
      if (typeof id !== 'string' || !id) return [];
      var d = read(), c = how || {};
      var brandNew = { misses: Number(c.misses) || 0, hint: !!c.hint, date: new Date().toISOString() };
      var v = d.puzzles[id];
      /* Keeps the best attempt: first without a hint, then with fewer mistakes. */
      if (!v || brandNew.hint < v.hint || (brandNew.hint === v.hint && brandNew.misses < v.misses)) d.puzzles[id] = brandNew;
      var fresh = award(d);
      write(d);
      return fresh;
    }, emptyList),
    puzzles: safe(function () { return clone(read().puzzles); }, function () { return {}; }),
    lessonDone: safe(function (id) {
      if (typeof id !== 'string' || !id) return [];
      var d = read();
      if (d.lessons.indexOf(id) < 0) d.lessons.push(id);
      var fresh = award(d);
      write(d);
      return fresh;
    }, emptyList),
    lessons: safe(function () { return read().lessons.slice(); }, emptyList),
    summary: safe(function () { return tally(read()); }, function () { return tally(empty()); }),
    achievements: safe(function () {
      var d = read(), x = context(d);
      return ACHIEVEMENTS.map(function (def) { return card(d, x, def); });
    }, emptyList)
  };
})();
