/*
 * Game interface. Classic script (no modules) so that it works by opening
 * index.html with a double click. The rules and the bot live in engine.js.
 */
(function () {
  'use strict';

  var KEY = 'chessbot.game.v1';
  var SCORE_KEY = 'chessbot.score.v1';
  var LEVELS = [1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  var LEVEL_NAME = { 1: 'Easy', 1.25: 'Novice', 1.5: 'Apprentice', 1.75: 'Amateur', 2: 'Medium', 2.5: 'Advanced', 3: 'Hard' };
  var BOT_TIME = { 1: 300, 1.25: 400, 1.5: 400, 1.75: 400, 2: 500, 2.5: 1000, 3: 2000 };
  var NO_WORKER_TIME = { 1: 150, 1.25: 250, 1.5: 250, 1.75: 250, 2: 350, 2.5: 500, 3: 700 };
  var MIN_PAUSE = 450; /* so that the bot's reply does not look instant */

  var NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  var VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  /* ------------------------------------------------------------------ */
  /* Piece drawings (original), in a 100 x 100 box                      */
  /* ------------------------------------------------------------------ */

  var PEDESTAL = '<path d="M25 79H75Q79 79 79 83V91H21V83Q21 79 25 79Z"/>';

  var DRAWINGS = {
    p: '<path d="M42 47H58C58 62 63 71 71 79H29C37 71 42 62 42 47Z"/>' +
       '<rect x="34" y="40" width="32" height="8" rx="4"/>' +
       '<circle cx="50" cy="28" r="13.5"/>' + PEDESTAL,
    r: '<path d="M26 18H37V26H44.5V18H55.5V26H63V18H74V37L65 45L68 70L74 79H26L32 70L35 45L26 37Z"/>' +
       '<path class="detail" d="M36 45H64M33 69H67"/>' + PEDESTAL,
    n: '<path d="M30 79C30 66 39 60 47 52C50 49 50 46 48 44C43 47 40 52 33 54C28 57 22 56 19 51' +
       'C17 47 19 44 22 41L34 24C37 20 41 18 45 17L47 6L56 16C70 19 79 33 79 49C79 63 73 70 71 79Z"/>' +
       '<circle class="dot" cx="39" cy="30" r="3.6"/>' +
       '<path class="detail" d="M25 47L28 44M58 24C68 31 72 44 69 56"/>' + PEDESTAL,
    b: '<path d="M39 70H61C62 74 66 77 71 79H29C34 77 38 74 39 70Z"/>' +
       '<path d="M50 18C61 27 71 39 68 50C66 57 62 60 59 63H41C38 60 34 57 32 50C29 39 39 27 50 18Z"/>' +
       '<rect x="34" y="62" width="32" height="9" rx="4"/>' +
       '<circle cx="50" cy="13" r="6.5"/>' +
       '<path class="detail" d="M59 33L45 49"/>' + PEDESTAL,
    q: '<path d="M29 66L17 31L35 49L34 23L46 46L50 18L54 46L66 23L65 49L83 31L71 66Z"/>' +
       '<circle cx="17" cy="28" r="6"/><circle cx="33" cy="19" r="6"/><circle cx="50" cy="13" r="6"/>' +
       '<circle cx="67" cy="19" r="6"/><circle cx="83" cy="28" r="6"/>' +
       '<path d="M29 65H71L68 73L73 79H27L32 73Z"/>' +
       '<path class="detail" d="M33 72H67"/>' + PEDESTAL,
    k: '<path d="M45 4H55V12H63V21H55V44H45V21H37V12H45Z"/>' +
       '<path d="M50 40C54 29 82 26 83 46C84 57 72 61 68 70H32C28 61 16 57 17 46C18 26 46 29 50 40Z"/>' +
       '<path d="M30 68H70L69 79H31Z"/>' +
       '<path class="detail" d="M50 42V67"/>' + PEDESTAL
  };

  /* Second set: pieces with straight shapes. */
  var GEOMETRIC = {
    p: '<circle cx="50" cy="33" r="17"/><path d="M39 52H61L73 80H27Z"/><path d="M22 80H78V91H22Z"/>',
    r: '<path d="M22 14H36V25H43V14H57V25H64V14H78V40H68V76H32V40H22Z"/><path d="M20 76H80V91H20Z"/>',
    n: '<path d="M32 78 52 48 24 55 19 40 50 18 55 6 66 18C80 28 83 52 76 78Z"/><path d="M22 78H80V91H22Z"/><circle class="dot" cx="48" cy="31" r="4.500"/>',
    b: '<circle cx="50" cy="12" r="6"/><path d="M50 18 72 46 50 70 28 46Z"/><path d="M42 68H58L68 80H32Z"/><path d="M24 80H76V91H24Z"/><path class="detail" d="M59 36 43 54"/>',
    q: '<path d="M14 24 34 46 50 14 66 46 86 24 73 76H27Z"/><path d="M22 76H78V91H22Z"/><circle cx="14" cy="20" r="6"/><circle cx="50" cy="11" r="6"/><circle cx="86" cy="20" r="6"/>',
    k: '<path d="M44 4H56V13H66V24H56V36H44V24H34V13H44Z"/><path d="M20 36H80L68 76H32Z"/><path d="M22 76H78V91H22Z"/>'
  };
  var pieceSetName = 'classic';

  function drawing(piece, color, pieceSet) {
    return '<svg class="piece ' + (color === 'w' ? 'white' : 'black') +
           '" viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
           ((pieceSet || pieceSetName) === 'geometric' ? GEOMETRIC : DRAWINGS)[piece] + '</svg>';
  }

  function pieceName(piece, color) {
    return (color === 'w' ? 'white ' : 'black ') + NAMES[piece];
  }

  /* ------------------------------------------------------------------ */
  /* Elements and state                                                 */
  /* ------------------------------------------------------------------ */

  function $(id) { return document.getElementById(id); }

  var boardEl = $('board');
  var statusEl = $('status');
  var listEl = $('list-moves');
  var announcerEl = $('announcer');
  var finalEl = $('final');
  var colorSelect = $('sel-color');
  var levelSelect = $('sel-level');
  var undoBtn = $('btn-undo');
  var resignBtn = $('btn-resign');
  var backBtn = $('btn-back');
  var forwardBtn = $('btn-forward');
  var returnBtn = $('btn-return');
  var promoteDlg = $('dlg-promote');
  var resignDlg = $('dlg-resign');

  var engine = createEngine();

  var game = { human: 'w', level: 2, moves: [], resigned: false, flipped: false };
  var squares = {};
  var selection = null;
  var focusSquare = 'e2';
  var finalHidden = false;
  var dragState = null;
  var ignoreClick = false;
  var promotionAsk = null;
  /* Review: null is the present; a number is how many half-moves are shown. */
  var view = null;
  var movesWhenLooking = 0;
  var reviewEngine = createEngine();
  var animations = [];
  var queryEngine = createEngine(); /* to ask "what if...?" without touching the game */
  var notice = null;      /* what the status answers to your last tap: a reason or a move */
  var neutralNotice = false; /* it is a move being told, not a "you can't" */
  var news = false;   /* the bot has just moved and you have not replied yet */
  var newGameDlg = $('dlg-new');
  var hintBtn = $('btn-hint');
  /* The hint asked for this position: { key, move, reason, step, worker, watchdog }. */
  var hint = null;
  var HINT_TIME = 900;
  var mistakesDlg = $('dlg-mistakes');
  var mistakesBtn = $('btn-mistakes');
  var analysis = null;   /* the mistake review of the finished game */
  var shownMistake = null; /* the mistake being shown on the board */
  var scoreBtn = $('btn-score');
  var zeroDlg = $('dlg-zero');
  var scoreDlg = $('dlg-score');
  var warningsChk = $('chk-notices');
  /* The dropped move that is still being checked or has a warning. Neither saved nor counted. */
  var doubt = null;
  var advice = null;    /* { level, applied }: level change suggested by the final dialog */

  /* ------------------------------------------------------------------ */
  /* Save and restore                                                   */
  /* ------------------------------------------------------------------ */

  function storage() {
    try { return window.localStorage || null; } catch (e) { return null; }
  }

  function save() {
    var a = storage();
    if (!a) return;
    try {
      a.setItem(KEY, JSON.stringify({
        human: game.human,
        level: game.level,
        resigned: game.resigned,
        flipped: game.flipped,
        color: colorSelect.value,
        counted: game.counted === true,
        lowest: game.lowest || 0,
        startedAt: game.startedAt || 0,
        hints: game.hints || 0,
        undone: game.undone || 0,
        pace: game.pace || 'none',
        time: game.time || null,
        clock: clock ? clock.status() : null,
        moves: game.moves.map(function (j) { return j.from + j.to + (j.promotion || ''); })
      }));
    } catch (e) { /* no room or private mode: you can still play, without saving */ }
  }

  /* Returns true if there was a valid saved game. */
  function recover() {
    var a = storage();
    if (!a) return false;
    try {
      var d = JSON.parse(a.getItem(KEY));
      if (!d || (d.human !== 'w' && d.human !== 'b') || !Array.isArray(d.moves)) return false;
      engine.reset();
      var moves = [];
      for (var i = 0; i < d.moves.length; i++) {
        var t = d.moves[i];
        if (typeof t !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(t)) throw new Error('broken data');
        var spec = { from: t.slice(0, 2), to: t.slice(2, 4), promotion: t.charAt(4) || null };
        var record = makeMove(spec);
        if (!record) throw new Error('impossible move');
        moves.push(record);
      }
      game.human = d.human;
      game.level = LEVELS.indexOf(d.level) >= 0 ? d.level : 2;
      game.counted = d.counted === true;
      game.startedAt = Number(d.startedAt) || 0;
      game.hints = Number(d.hints) || 0;
      game.undone = Number(d.undone) || 0;
      game.lowest = LEVELS.indexOf(d.lowest) >= 0 ? d.lowest : 0;
      game.resigned = d.resigned === true;
      game.pace = typeof d.pace === 'string' ? d.pace : 'none';
      game.time = d.time === 'w' || d.time === 'b' ? d.time : null;
      game.savedClock = d.clock;
      game.flipped = d.flipped === true;
      game.moves = moves;
      colorSelect.value = d.color === 'w' || d.color === 'b' || d.color === 'random' ? d.color : d.human;
      levelSelect.value = String(game.level);
      return true;
    } catch (e) {
      engine.reset();
      return false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Score by level, stored apart from the game                         */
  /* ------------------------------------------------------------------ */

  var localScore = {};  /* in case the browser does not allow saving */
  var noRoom = false;

  function readScore() {
    var raw = localScore;
    var a = storage();
    if (a && !noRoom) {
      try { raw = JSON.parse(a.getItem(SCORE_KEY)); } catch (e) { raw = null; }
    }
    var clean = {};
    function count(n) { return typeof n === 'number' && n >= 0 && n < 1e9 && n % 1 === 0 ? n : 0; }
    LEVELS.forEach(function (level) {
      var f = (raw && typeof raw === 'object' && raw[level]) || {};
      /* r is the streak: wins in a row as positive, losses as negative. */
      clean[level] = { w: count(f.w), d: count(f.d), l: count(f.l), r: count(f.r) || -count(-f.r) };
    });
    return clean;
  }

  function writeScore(m) {
    localScore = m;
    var a = storage();
    if (!a) return;
    try { a.setItem(SCORE_KEY, JSON.stringify(m)); noRoom = false; } catch (e) { noRoom = true; }
  }

  /* Called when a game ends while playing, never when opening it: each one counts once. */
  function countGame() {
    if (game.counted || !isOver()) return;
    game.counted = true;
    var marker = result().marker;
    /* If you changed level halfway, the easiest one the bot played at counts. */
    var level = game.lowest || game.level;
    var m = readScore();
    var f = m[level];
    if (marker === '½-½') { f.d++; f.r = 0; }
    else if ((marker === '1-0') === (game.human === 'w')) { f.w++; f.r = Math.max(f.r, 0) + 1; }
    else { f.l++; f.r = Math.min(f.r, 0) - 1; }
    writeScore(m);
    var leap = f.r >= 2 ? 1 : f.r <= -3 ? -1 : 0;
    var other = leap ? LEVELS[LEVELS.indexOf(level) + leap] : undefined;
    advice = other ? { level: other, goesUp: leap > 0, applied: false } : null;
    archiveBotGame();
  }

  function figures(f) {
    return f.w + ' won, ' + f.d + ' drawn, ' + f.l + ' lost';
  }

  function paintScore() {
    var level = Number(levelSelect.value);
    var f = readScore()[level];
    $('m-w').textContent = f.w;
    $('m-d').textContent = f.d;
    $('m-l').textContent = f.l;
    scoreBtn.setAttribute('aria-label', 'Score at ' + LEVEL_NAME[level] + ': ' + figures(f) + '. See every level.');
  }

  function paintTable() {
    var m = readScore();
    var tableBody = $('score-rows');
    tableBody.textContent = '';
    LEVELS.forEach(function (level) {
      var tr = document.createElement('tr');
      var th = element('th', '', LEVEL_NAME[level]);
      th.setAttribute('scope', 'row');
      if (level === Number(levelSelect.value)) {
        tr.className = 'chosen';
        tr.setAttribute('aria-current', 'true');
        th.appendChild(element('small', '', 'current'));
      }
      tr.appendChild(th);
      [m[level].w, m[level].d, m[level].l].forEach(function (n) { tr.appendChild(element('td', '', String(n))); });
      tableBody.appendChild(tr);
    });
  }

  function showScore() {
    paintTable();
    openDialog(scoreDlg);
    $('score-close').focus();
  }

  function askZero() {
    $('zero-text').textContent = 'The results of all seven levels will be erased. This cannot be undone.';
    openDialog(zeroDlg);
    $('zero-no').focus();
  }

  function setToZero() {
    writeScore({});
    advice = null;
    closeDialog(zeroDlg);
    paint();
    paintTable();
    announce('Score reset to zero.');
  }

  function paintAdvice() {
    $('final-advice').hidden = !advice;
    if (!advice) return;
    var fullName = LEVEL_NAME[advice.level];
    $('final-advice-text').textContent = advice.applied ? 'Done: the next game will be at ' + fullName + '.'
      : advice.goesUp ? 'You are on a roll. Try ' + fullName + '?' : 'This one is tough. Try ' + fullName + ' and build some confidence.';
    var b = $('final-level');
    b.hidden = advice.applied;
    b.textContent = 'Switch to ' + fullName;
  }

  /* Makes the move in the engine and returns what must be written down, or null. */
  function makeMove(spec) {
    var san = engine.notation(spec);
    var done = engine.playMove(spec);
    if (!done) return null;
    return {
      from: done.from,
      to: done.to,
      promotion: done.promotion,
      piece: done.piece,
      color: done.color,
      capture: done.capture,
      san: san
    };
  }

  /* ------------------------------------------------------------------ */
  /* Queries                                                            */
  /* ------------------------------------------------------------------ */

  function isOver() {
    return game.resigned || !!game.time || engine.status().over;
  }

  function canPlay() {
    return view === null && !doubt && !isOver() && !bot.pending && engine.status().turn === game.human;
  }

  /* The moves shown on the board, and the engine at that position. */
  function viewedMoves() {
    return view === null ? game.moves : game.moves.slice(0, view);
  }

  function viewedEngine() {
    if (view === null) return engine;
    reviewEngine.reset();
    viewedMoves().forEach(function (j) {
      reviewEngine.playMove({ from: j.from, to: j.to, promotion: j.promotion });
    });
    return reviewEngine;
  }

  function pieces(src) {
    var boardMap = {};
    var rows = (src || engine).fen().split(' ')[0].split('/');
    for (var f = 0; f < 8; f++) {
      var c = 0;
      for (var i = 0; i < rows[f].length; i++) {
        var ch = rows[f].charAt(i);
        if (ch >= '1' && ch <= '8') { c += Number(ch); continue; }
        var drop = ch.toLowerCase();
        boardMap['abcdefgh'.charAt(c) + (8 - f)] = { piece: drop, color: ch === drop ? 'b' : 'w' };
        c++;
      }
    }
    return boardMap;
  }

  function sameMove(a, b) {
    return a.from === b.from && a.to === b.to && a.promotion === b.promotion;
  }

  /* The legal move of that engine that matches the requested one, if any. */
  function findLegal(src, move) {
    return src.legalMoves().filter(function (m) { return sameMove(m, move); })[0];
  }

  function targetsOf(from) {
    return engine.legalMoves().filter(function (m) { return m.from === from; });
  }

  function blackView() {
    return (game.human === 'b') !== game.flipped;
  }

  /* ------------------------------------------------------------------ */
  /* Explanations: why it is not possible, and who gives check          */
  /* ------------------------------------------------------------------ */

  var HOW_IT_MOVES = {
    p: 'A pawn moves forward and captures only diagonally.',
    n: 'A knight jumps in an L: two squares straight and one to the side.',
    b: 'A bishop moves only diagonally.',
    r: 'A rook moves only in straight lines, never diagonally.',
    q: 'A queen moves in straight lines or diagonally, but not like that.',
    k: 'A king moves just one square in any direction.'
  };

  function the(piece) { return 'the ' + NAMES[piece]; }
  function aPiece(piece) { return 'a ' + NAMES[piece]; }
  function file(c) { return c.charCodeAt(0) - 97; }
  function rank(c) { return Number(c.charAt(1)) - 1; }
  function squareAt(x, y) { return 'abcdefgh'.charAt(x) + (y + 1); }

  function fenOf(boardMap, turn) {
    var rows = [];
    for (var y = 7; y >= 0; y--) {
      var text = '', blanks = 0;
      for (var x = 0; x < 8; x++) {
        var p = boardMap[squareAt(x, y)];
        if (!p) { blanks++; continue; }
        if (blanks) { text += blanks; blanks = 0; }
        text += p.color === 'w' ? p.piece.toUpperCase() : p.piece;
      }
      rows.push(text + (blanks || ''));
    }
    return rows.join('/') + ' ' + turn + ' - - 0 1';
  }

  /*
   * Pieces attacking the king of that color. To ask about a single one, the
   * other enemy pieces are swapped for own knights (they block the same and do
   * not attack): the engine rejects the position if the king is still attacked.
   */
  function attackers(boardMap, color) {
    var opponent = color === 'w' ? 'b' : 'w';
    var kings = {};
    Object.keys(boardMap).forEach(function (k) { if (boardMap[k].piece === 'k') kings[boardMap[k].color] = k; });
    var a = kings[color], b = kings[opponent];
    if (Math.max(Math.abs(file(a) - file(b)), Math.abs(rank(a) - rank(b))) === 1) {
      return [{ piece: 'k', at: b }];
    }
    return Object.keys(boardMap).filter(function (k) {
      if (boardMap[k].color !== opponent || k === b) return false;
      var trial = {};
      Object.keys(boardMap).forEach(function (o) {
        var p = boardMap[o];
        trial[o] = p.color === opponent && o !== k && o !== b ? { piece: 'n', color: color } : p;
      });
      return !queryEngine.loadFEN(fenOf(trial, opponent));
    }).map(function (k) { return { piece: boardMap[k].piece, at: k }; });
  }

  /* The board as it would look if the piece went from one square to another. */
  function after(boardMap, from, to) {
    var brandNew = {};
    Object.keys(boardMap).forEach(function (k) { brandNew[k] = boardMap[k]; });
    var p = brandNew[from];
    delete brandNew[from];
    /* En passant: the captured pawn is not on the destination square. */
    if (p.piece === 'p' && file(from) !== file(to) && !boardMap[to]) {
      delete brandNew[to.charAt(0) + from.charAt(1)];
    }
    var promo = p.piece === 'p' && (rank(to) === 0 || rank(to) === 7);
    brandNew[to] = promo ? { piece: 'q', color: p.color } : p;
    return brandNew;
  }

  function whoAttacks(a) {
    return the(a.piece) + ' on ' + a.at;
  }

  function fromPiece(a) {
    return 'from ' + whoAttacks(a);
  }

  function isEnPassant(from, to) {
    var u = game.moves[game.moves.length - 1];
    return !!u && u.piece === 'p' && u.color !== game.human &&
      Math.abs(rank(u.to) - rank(u.from)) === 2 && u.to === to.charAt(0) + from.charAt(1);
  }

  /* Why the piece cannot get there, leaving king safety aside; or null. */
  function obstacle(boardMap, from, to) {
    var p = boardMap[from], q = boardMap[to];
    var dx = file(to) - file(from), dy = rank(to) - rank(from);
    var ax = Math.abs(dx), ay = Math.abs(dy);
    var ownPiece = q && q.color === p.color;
    var occupied = ownPiece ? 'On ' + to + ' you already have a piece.' : null;

    if (p.piece === 'p') {
      var d = p.color === 'w' ? 1 : -1;
      var exit = p.color === 'w' ? 1 : 6;
      if (dx === 0 && (dy === d || dy === 2 * d)) {
        if (dy === 2 * d && rank(from) !== exit) return 'A pawn can move two squares only on its first move.';
        var step = squareAt(file(from), rank(from) + d);
        if (dy === 2 * d && boardMap[step]) return 'Your pawn cannot jump: there is ' + aPiece(boardMap[step].piece) + ' on ' + step + '.';
        if (q) return 'A pawn does not capture straight ahead, only diagonally.';
        return null;
      }
      if (ax === 1 && dy === d) {
        if (ownPiece) return occupied;
        if (q || isEnPassant(from, to)) return null;
        return 'A pawn moves diagonally only to capture, and ' + to + ' is empty.';
      }
      if (dy * d < 0) return 'A pawn never moves backwards.';
      return HOW_IT_MOVES.p;
    }

    var shape = {
      n: ax * ay === 2,
      b: ax === ay,
      r: ax === 0 || ay === 0,
      q: ax === ay || ax === 0 || ay === 0,
      k: ax <= 1 && ay <= 1
    }[p.piece];
    if (!shape) return HOW_IT_MOVES[p.piece];
    if (p.piece !== 'n') {
      var steps = Math.max(ax, ay);
      for (var i = 1; i < steps; i++) {
        var middle = squareAt(file(from) + Math.sign(dx) * i, rank(from) + Math.sign(dy) * i);
        var m = boardMap[middle];
        if (m) {
          return 'The way is blocked by ' + (m.color === p.color ? 'your ' : "the bot's ") + NAMES[m.piece] + ' on ' + middle + '.';
        }
      }
    }
    return occupied;
  }

  function noCastling(boardMap, from, to) {
    var color = game.human;
    var y = rank(from), short = file(to) === 6;
    var rook = (short ? 'h' : 'a') + (y + 1);
    var cannot = 'You cannot castle: ';
    if (game.moves.some(function (j) { return j.color === color && j.piece === 'k'; })) {
      return cannot + 'your king has already moved.';
    }
    var t = boardMap[rook];
    if (!t || t.piece !== 'r' || t.color !== color) return cannot + 'you have no rook on ' + rook + '.';
    var straightAhead = short ? 'K' : 'Q';
    if (color === 'b') straightAhead = straightAhead.toLowerCase();
    if (engine.fen().split(' ')[2].indexOf(straightAhead) < 0) return cannot + 'that rook has already moved.';
    var middle = short ? [5, 6] : [3, 2, 1];
    for (var i = 0; i < middle.length; i++) {
      var c = squareAt(middle[i], y);
      if (boardMap[c]) return cannot + 'there is ' + aPiece(boardMap[c].piece) + ' between the king and the rook, on ' + c + '.';
    }
    if (engine.status().check) return 'You cannot castle while in check.';
    for (var k = 0; k < 2; k++) {
      var passes = squareAt(middle[k], y);
      var a = attackers(after(boardMap, from, passes), color)[0];
      if (a) return cannot + 'on ' + passes + ' your king would be attacked by ' + whoAttacks(a) + '.';
    }
    return null;
  }

  /* Why moving from one square to another is not allowed (it is already known to be illegal). */
  function whyNot(from, to) {
    var boardMap = pieces();
    var p = boardMap[from];
    var check = engine.status().check;
    var home = 'e' + (p.color === 'w' ? 1 : 8);
    if (p.piece === 'k' && from === home && rank(to) === rank(from) &&
        Math.abs(file(to) - file(from)) === 2) {
      var e = noCastling(boardMap, from, to);
      if (e) return e;
    }
    var reason = obstacle(boardMap, from, to);
    if (reason) return reason;
    var behind = attackers(after(boardMap, from, to), p.color);
    if (!behind.length) return 'That move is not possible.';
    /* In check, the piece already giving it matters first, not another that would be uncovered. */
    var checkers = check ? attackers(boardMap, p.color) : [];
    var still = behind.filter(function (t) { return checkers.some(function (d) { return d.at === t.at; }); })[0];
    var a = still || behind[0];
    if (p.piece === 'k') {
      return 'On ' + to + ' your king ' + (still ? 'would still be' : 'would be') + ' attacked by ' + whoAttacks(a) + '.';
    }
    if (still) return 'That does not save your king ' + fromPiece(a) + '.';
    if (check) {
      return 'That stops ' + the(checkers[0].piece) + ', but exposes your king to ' +
        whoAttacks(a) + '.';
    }
    if (p.piece === 'p' && !boardMap[to] && file(from) !== file(to)) {
      return 'If you capture en passant, ' + whoAttacks(a) + ' would attack your king.';
    }
    return 'Your ' + NAMES[p.piece] + ' protects your king ' + fromPiece(a) + ': it cannot leave like that.';
  }

  /* The chosen piece has no moves at all: explain what the problem is. */
  function whyStuck(from) {
    var boardMap = pieces();
    var p = boardMap[from];
    var check = engine.status().check;
    var possible = [];
    for (var x = 0; x < 8; x++) {
      for (var y = 0; y < 8; y++) {
        var c = squareAt(x, y);
        if (c !== from && !obstacle(boardMap, from, c)) possible.push(c);
      }
    }
    var yourPiece = 'Your ' + NAMES[p.piece];
    if (check) {
      var attacking = attackers(boardMap, p.color);
      if (p.piece === 'k') return 'Your king has no safe square: capture the attacker or block it.';
      if (attacking.length > 1) return 'Two pieces attack you at once: only the king can move.';
      return yourPiece + ' cannot stop ' + whoAttacks(attacking[0]) + '.';
    }
    if (!possible.length) {
      if (p.piece === 'p') return yourPiece + ' is blocked: there is a piece in front of it, and pawns do not capture straight ahead.';
      return yourPiece + ' is blocked: it has no free square to go to.';
    }
    if (p.piece === 'k') return 'Your king cannot move: the free squares next to it are under attack.';
    return whyNot(from, possible[0]);
  }

  function warn(text) {
    if (window.Sounds) window.Sounds.notAllowed();
    neutralNotice = false;
    notice = (engine.status().check ? 'Check! ' : '') + text + ' Your turn.';
  }

  /* What the bot has just done. */
  function botStory(j) {
    if (j.san.indexOf('O-O') === 0) return 'The bot castled: its king is on ' + j.to + '.';
    var capture = j.capture ? 'captured your ' + NAMES[j.capture] : '';
    if (j.promotion) {
      return 'The bot ' + (capture ? capture + ' and ' : '') + 'promoted: it has ' + aPiece(j.promotion) + ' on ' + j.to + '.';
    }
    if (capture) {
      var isBlank = j.piece === 'p' && j.capture === 'p' && wasEnPassant(j);
      return 'The bot ' + capture + (isBlank ? ' en passant: its pawn is on ' : ' on ') + j.to +
        (isBlank ? '.' : ' with its ' + NAMES[j.piece] + '.');
    }
    return 'The bot moved its ' + NAMES[j.piece] + ' from ' + j.from + ' to ' + j.to + '.';
  }

  /* Was it en passant? In the previous position the destination square was empty. */
  function wasEnPassant(j) {
    var u = game.moves[game.moves.length - 2];
    return !!u && u.piece === 'p' && Math.abs(rank(u.to) - rank(u.from)) === 2 &&
      u.to === j.to.charAt(0) + j.from.charAt(1);
  }

  /* The status when it is your turn. */
  function turnText() {
    var j = game.moves[game.moves.length - 1];
    var brandNew = news && j && j.color !== game.human;
    if (!engine.status().check) {
      return brandNew ? botStory(j) + ' Your turn.'
        : 'Your turn: you play ' + (game.human === 'w' ? 'white' : 'black') + '.';
    }
    var a = attackers(pieces(), game.human);
    if (a.length > 1) return 'Double check! You are attacked by ' + whoAttacks(a[0]) + ' and ' + whoAttacks(a[1]) + '. Your turn: move the king.';
    var threat = 'Your king is under attack from ' + whoAttacks(a[0]) + '.';
    if (brandNew && j.capture) threat = 'The bot captured your ' + NAMES[j.capture] + ' and attacks your king with ' + whoAttacks(a[0]) + '.';
    return 'Check! ' + threat + ' Your turn: deal with it.';
  }

  /* ------------------------------------------------------------------ */
  /* Hint: the best move for you according to the engine, in its own Worker */
  /* ------------------------------------------------------------------ */

  function positionKey() {
    return game.moves.length + '|' + engine.fen();
  }

  function clearHint() {
    if (!hint) return;
    clearTimeout(hint.watchdog);
    if (hint.worker) hint.worker.terminate();
    hint = null;
  }

  /* First time: which piece. Second time: where to. */
  function askHint() {
    if (canPlay() && !hint) game.hints = (game.hints || 0) + 1;
    dropDoubt();
    if (!canPlay() || dragState) return;
    selection = null;
    notice = null;
    if (hint) {
      if (hint.move) hint.step = 2;
      paint();
      return;
    }
    var p = hint = { posKey: positionKey(), move: null, reason: '', step: 1, worker: null, watchdog: null };
    paint();
    try {
      if (bot.noWorker) throw new Error('no Worker');
      p.worker = createWorker();
      p.worker.onmessage = function (e) { receiveHint(p, e.data.move); };
      p.worker.onerror = function (e) {
        if (e && e.preventDefault) e.preventDefault();
        hintHere(p);
      };
      p.watchdog = setTimeout(function () { hintHere(p); }, HINT_TIME + 6000);
      p.worker.postMessage({ id: 0, moves: movesForBot(), level: 3, timeMs: HINT_TIME });
    } catch (e) {
      hintHere(p);
    }
  }

  /* Plan B without a Worker: think here, with less time. */
  function hintHere(p) {
    if (p !== hint || p.move) return;
    clearTimeout(p.watchdog);
    if (p.worker) p.worker.terminate();
    p.worker = null;
    p.watchdog = setTimeout(function () {
      if (p !== hint) return;
      loadQuery();
      receiveHint(p, queryEngine.think({ level: 3, timeMs: NO_WORKER_TIME[3] }));
    }, 80);
  }

  function loadQuery() {
    queryEngine.reset();
    movesForBot().forEach(function (m) { queryEngine.playMove(m); });
  }

  function receiveHint(p, move) {
    if (p !== hint || p.move) return;
    clearTimeout(p.watchdog);
    if (p.worker) p.worker.terminate();
    p.worker = null;
    var legal = move && findLegal(engine, move);
    /* If the position has already changed, the answer is discarded. */
    if (!legal || p.posKey !== positionKey() || !canPlay()) {
      hint = null;
    } else {
      p.reason = hintReason(legal, engine.fen());
      p.move = legal;
    }
    paint();
  }

  /* What the move is for, only if it can be verified; otherwise, an empty string. */
  function hintReason(m, before) {
    queryEngine.loadFEN(before);
    var check = queryEngine.status().check;
    var attacker = null;
    if (!check) {
      /* Who could capture that piece now, if it were the bot's turn? */
      var fields = before.split(' ');
      fields[1] = game.human === 'w' ? 'b' : 'w';
      fields[3] = '-';
      if (queryEngine.loadFEN(fields.join(' '))) {
        attacker = queryEngine.legalMoves().filter(function (r) { return r.to === m.from; })[0] || null;
      }
    }
    queryEngine.loadFEN(before);
    if (!queryEngine.playMove({ from: m.from, to: m.to, promotion: m.promotion })) return '';
    var e = queryEngine.status();
    if (e.over && e.reason === 'mate') return 'give checkmate';
    var parts = [];
    if (m.piece === 'k' && Math.abs(file(m.to) - file(m.from)) === 2) parts.push('castle');
    if (m.capture) parts.push('capture ' + aPiece(m.capture));
    if (m.promotion) parts.push('promote to a ' + NAMES[m.promotion]);
    if (e.check) parts.push('give check');
    if (check) parts.push('get out of check');
    if (parts.length) {
      var lastMove = parts.pop();
      return parts.length ? parts.join(', ') + ' and ' + lastMove : lastMove;
    }
    if (!attacker) return '';
    /* It only says the move saves the piece if nobody can capture it where it lands (en passant included). */
    var step = m.piece === 'p' && Math.abs(rank(m.to) - rank(m.from)) === 2
      ? squareAt(file(m.from), (rank(m.from) + rank(m.to)) / 2) : null;
    var still = queryEngine.legalMoves().some(function (r) {
      return r.to === m.to || (r.piece === 'p' && r.capture === 'p' && r.to === step);
    });
    if (still) return '';
    return 'escape ' + whoAttacks({ piece: attacker.piece, at: attacker.from });
  }

  function hintText() {
    var j = hint.move;
    var what = 'your ' + NAMES[j.piece] + (hint.step === 2 ? ' from ' + j.from + ' to ' + j.to : ' on ' + j.from);
    var text = (engine.status().check ? 'Check! ' : '') + 'Hint: ' +
      (hint.reason ? 'move ' + what + ' to ' + hint.reason + '.' : 'a good option is to move ' + what + '.');
    var tail = hint.step === 1 ? ' Press again to see where.' : ' Your turn.';
    return text.length + tail.length > 100 ? text : text + tail;
  }

  /* ------------------------------------------------------------------ */
  /* Mistakes: once the game is over, where it was decided              */
  /* ------------------------------------------------------------------ */

  var NEAR_MATE = 29000;   /* from here on the engine is talking about mate */
  var CLEAR_LOSS = 150;  /* a pawn and a half */
  var DECIDED = 600;       /* more than a rook ahead */

  function clearAnalysis() {
    shownMistake = null;
    if (!analysis) return;
    stopAnalysis();
    analysis = null;
    closeDialog(mistakesDlg);
  }

  function stopAnalysis() {
    if (!analysis) return;
    clearTimeout(analysis.watchdog);
    if (analysis.worker) analysis.worker.terminate();
    analysis.worker = null;
    analysis.stopped = true;
  }

  /* Your moves, with the position before and after each one. */
  function yourMoves() {
    var list = [];
    queryEngine.reset();
    game.moves.forEach(function (j, i) {
      var before = queryEngine.fen();
      var options = queryEngine.legalMoves().length;
      queryEngine.playMove({ from: j.from, to: j.to, promotion: j.promotion });
      if (j.color === game.human && options > 1) {
        var e = queryEngine.status();
        list.push({ i: i, j: j, before: before, after: queryEngine.fen(), over: e.over ? e.reason : null });
      }
    });
    return list;
  }

  /* A Hard-level search on a position; it answers later. */
  function query(a, fen, ms, onReady) {
    var isDone = false;
    function answer(r) {
      if (isDone || a !== analysis || a.stopped) return;
      isDone = true;
      clearTimeout(a.watchdog);
      onReady(r);
    }
    function here() {
      if (a.worker) a.worker.terminate();
      a.worker = null;
      a.noWorker = true;
      clearTimeout(a.watchdog);
      a.watchdog = setTimeout(function () {
        if (a !== analysis || a.stopped) return;
        queryEngine.loadFEN(fen);
        answer(queryEngine.think({ level: 3, timeMs: Math.min(ms, 120) }));
      }, 20);
    }
    if (a.noWorker || bot.noWorker) { here(); return; }
    try {
      if (!a.worker) a.worker = createWorker();
      a.worker.onmessage = function (e) { answer(e.data.move); };
      a.worker.onerror = function (e) {
        if (e && e.preventDefault) e.preventDefault();
        here();
      };
      a.watchdog = setTimeout(here, ms + 5000);
      a.worker.postMessage({ id: 0, fen: fen, level: 3, timeMs: ms });
    } catch (e) {
      here();
    }
  }

  /* Value before and after your move, both seen from your side. */
  function appraise(a, x, ms, onReady) {
    query(a, x.before, ms, function (best) {
      if (!best || best.score === null) { onReady(null); return; }
      if (x.over) {
        onReady({ best: best, before: best.score, after: x.over === 'mate' ? 30000 : 0, reply: null });
        return;
      }
      /* If the bot has only one reply, it is played and the search looks after it. */
      queryEngine.loadFEN(x.after);
      var onlyMove = queryEngine.legalMoves();
      var fen = x.after, signOf = -1;
      if (onlyMove.length === 1) {
        queryEngine.playMove(onlyMove[0]);
        var e = queryEngine.status();
        if (e.over) {
          onReady({ best: best, before: best.score, after: e.reason === 'mate' ? -30000 : 0, reply: onlyMove[0] });
          return;
        }
        fen = queryEngine.fen();
        signOf = 1;
      }
      query(a, fen, ms, function (r) {
        if (!r || r.score === null) { onReady(null); return; }
        onReady({ best: best, before: best.score, after: signOf * r.score, reply: signOf < 0 ? r : onlyMove[0] });
      });
    });
  }

  /* How much the mistake weighs; 0 if it is not one. */
  function weight(x, v) {
    if (!v) return 0;
    var m = v.best, j = x.j;
    if (sameMove(m, j)) return 0;
    var before = v.before, after = v.after;
    if (before < -NEAR_MATE) return 0;                       /* it was already lost */
    if (after < -NEAR_MATE) return 100000;                /* allows a mate */
    if (before > NEAR_MATE) {
      if (after > NEAR_MATE) return 0;
      if (30000 - before <= 5) return 90000;                  /* misses a short mate */
    }
    if (before >= DECIDED && after >= DECIDED) return 0;  /* still winning by far */
    if (before <= -DECIDED && after <= -DECIDED) return 0;
    var loss = Math.min(before, 2000) - Math.max(after, -2000);
    return loss >= CLEAR_LOSS ? loss : 0;
  }

  /* In how many moves (1 to 3) the side to move in queryEngine has a forced mate; 0 if it
     cannot be proved. It tries every reply; at 3 moves it only starts with checks. */
  function sureMate(fen) {
    function strength(n) {
      return queryEngine.legalMoves().some(function (m) {
        queryEngine.playMove(m);
        var e = queryEngine.status();
        var proven = e.over ? e.reason === 'mate' : n > 1 && (n < 3 || e.check) &&
          queryEngine.legalMoves().every(function (r) {
            queryEngine.playMove(r);
            var still = !queryEngine.status().over && strength(n - 1);
            queryEngine.undo();
            return still;
          });
        queryEngine.undo();
        return proven;
      });
    }
    queryEngine.loadFEN(fen);
    for (var n = 1; n <= 3; n++) if (strength(n)) return n;
    return 0;
  }

  /* What is said about a mistake: only things that can be verified. */
  function describeMistake(x, v) {
    var m = v.best, j = x.j;
    queryEngine.loadFEN(x.before);
    var legal = findLegal(queryEngine, m);
    if (!legal) return null;
    var san = queryEngine.notation(legal);
    var reason = hintReason(legal, x.before);
    var consequence = '';
    if (v.after < -NEAR_MATE) {
      var n = sureMate(x.after);
      consequence = n ? 'After ' + j.san + ' the bot could mate you in ' + (n === 1 ? 'one move.' : n + ' moves.')
        : 'According to the review, after ' + j.san + ' the bot could end up mating you.';
    } else if (v.before > NEAR_MATE && reason !== 'give checkmate') {
      var k = sureMate(x.before);
      consequence = k ? 'You had mate in ' + (k === 1 ? 'one move.' : k + ' moves.')
        : 'According to the review you had a forced mate, although a long one.';
    } else if (v.reply) {
      queryEngine.loadFEN(x.after);
      var r = queryEngine.legalMoves().filter(function (l) {
        return l.from === v.reply.from && l.to === v.reply.to;
      })[0];
      if (r && r.capture && VALUE[r.capture] > (j.capture ? VALUE[j.capture] : 0)) {
        consequence = 'After ' + j.san + ' the bot could capture your ' + NAMES[r.capture] + '.';
      }
    }
    return { i: x.i, move: j.san, best: legal, san: san, reason: reason, consequence: consequence };
  }

  function analyze() {
    var a = analysis = { mistakes: [], isDone: false, stopped: false, worker: null, noWorker: false, watchdog: null, text: '', progressLine: 0 };
    var list = yourMoves();
    var startedAt = Date.now();
    var candidates = [];
    var k = 0, c = 0;

    function first() {
      if (k >= list.length) {
        candidates.sort(function (p, q) { return q.weight - p.weight; });
        second();
        return;
      }
      var x = list[k];
      a.text = 'Reviewing your move ' + (k + 1) + ' of ' + list.length + '…';
      a.progressLine = 0.7 * k / list.length;
      paintMistakes();
      var ms = Math.max(30, Math.min(220, (8500 - (Date.now() - startedAt)) / (2 * (list.length - k))));
      appraise(a, x, ms, function (v) {
        var w = weight(x, v);
        if (w) candidates.push({ x: x, weight: w });
        k++;
        first();
      });
    }

    /* Every candidate is calculated again with more time; the ones not confirmed are dropped. */
    function second() {
      if (c >= candidates.length || a.mistakes.length >= 3 || Date.now() - startedAt > 13000) {
        a.isDone = true;
        stopAnalysis();
        paintMistakes();
        return;
      }
      var x = candidates[c].x;
      a.text = 'Checking the possible mistakes…';
      a.progressLine = 0.7 + 0.3 * c / candidates.length;
      paintMistakes();
      appraise(a, x, 500, function (v) {
        var fact = weight(x, v) && describeMistake(x, v);
        if (fact) a.mistakes.push(fact);
        c++;
        second();
      });
    }

    first();
  }

  function betterPhrase(d) {
    return 'Better was ' + d.san + ' (your ' + NAMES[d.best.piece] + ' from ' + d.best.from + ' to ' + d.best.to + ')' +
      (d.reason ? ', to ' + d.reason : '') + '.';
  }

  function paintMistakes() {
    var a = analysis;
    if (!a) return;
    var text = a.text;
    if (a.isDone) {
      text = !a.mistakes.length ? 'I found no clear mistakes in your moves.'
        : a.mistakes.length === 1 ? 'This is the move that cost you the most.' : 'These are the moves that cost you the most.';
    }
    $('mistakes-text').textContent = text;
    var bar = $('mistakes-progress');
    bar.hidden = a.isDone;
    bar.value = a.progressLine;
    $('mistakes-note').hidden = !a.isDone;
    $('mistakes-close').textContent = a.isDone ? 'Close' : 'Cancel';
    var ol = $('mistakes-list');
    ol.textContent = '';
    if (!a.isDone) return;
    a.mistakes.forEach(function (d) {
      var li = document.createElement('li');
      li.appendChild(element('p', 'mistake-title', 'Move ' + (Math.floor(d.i / 2) + 1) + ': you played ' + d.move + '.'));
      li.appendChild(element('p', '', betterPhrase(d) + (d.consequence ? ' ' + d.consequence : '')));
      var b = element('button', '', 'Show on the board');
      b.type = 'button';
      b.setAttribute('aria-label', 'Show on the board: move ' + (Math.floor(d.i / 2) + 1));
      b.addEventListener('click', function () { showMistake(d); });
      li.appendChild(b);
      ol.appendChild(li);
    });
  }

  /* Jumps to the position before the mistake, with the better move marked (1 and 2). */
  function showMistake(d) {
    closeDialog(mistakesDlg);
    goTo(d.i);
    shownMistake = d;
    paint();
    window.scrollTo(0, 0);
    forwardBtn.focus({ preventScroll: true });
  }

  function mistakeText(d) {
    var text = 'Looking back: here you played ' + d.move + '. Better was ' + d.san + ' (from 1 to 2)';
    var tail = d.reason ? ', to ' + d.reason : '';
    return text + (text.length + tail.length > 100 ? '' : tail) + '.';
  }

  function openMistakes() {
    if (!isOver()) return;
    openDialog(mistakesDlg);
    if (!analysis || (analysis.stopped && !analysis.isDone)) analyze();
    else paintMistakes();
    $('mistakes-close').focus();
  }

  function closeMistakes() {
    if (analysis && !analysis.isDone) clearAnalysis();
    closeDialog(mistakesDlg);
  }

  /* ------------------------------------------------------------------ */
  /* Warnings: before giving a piece away (optional, off by default)    */
  /* ------------------------------------------------------------------ */

  var WARNINGS_KEY = 'chessbot.warnings.v1';
  var TIME_BEFORE = 400;    /* calculated while you think */
  var TIME_AFTER = 300;  /* when the piece is dropped */
  var WARNING_DEADLINE = 480;     /* if it does not arrive in time, the move is simply played */
  var SERIOUS_LOSS = 200;   /* two pawns */

  /* A Worker that serves a single query: asking for another one cancels the previous one. */
  function calculator() {
    var w = null, occupied = false, serial = 0;
    function turnOff() {
      serial++;
      if (w && occupied) { w.terminate(); w = null; }
      occupied = false;
    }
    function request(fen, ms, onReady) {
      turnOff();
      var id = serial;
      function answer(r) {
        if (id !== serial) return;
        occupied = false;
        onReady(r);
      }
      try {
        if (bot.noWorker) throw new Error('no Worker');
        if (!w) w = createWorker();
        w.onmessage = function (e) { if (e.data.id === id) answer(e.data.move); };
        w.onerror = function (e) {
          if (e && e.preventDefault) e.preventDefault();
          answer(null);
        };
        occupied = true;
        w.postMessage({ id: id, fen: fen, level: 3, timeMs: ms });
      } catch (e) {
        answer(null);
      }
    }
    return { request: request, turnOff: turnOff };
  }

  var eyeBefore = calculator();
  var eyeAfter = calculator();
  var beforeMove = null; /* what your position was worth: { key, value, move, later } */

  /* While you think about your move, it works out what the best one is worth. */
  function lookBefore() {
    if (!warningsChk.checked || !canPlay() || bot.noWorker) return;
    var posKey = positionKey();
    if (beforeMove && beforeMove.posKey === posKey) return;
    var a = beforeMove = { posKey: posKey, worth: undefined, move: null, later: null };
    var fen = engine.fen();
    function noteDown(v) {
      a.worth = v;
      if (a.later) a.later();
    }
    eyeBefore.request(fen, TIME_BEFORE, function (r) {
      a.move = r;
      if (!r || r.score !== null) { noteDown(r ? r.score : null); return; }
      /* Opening move, without a value: look at the position it leads to. */
      queryEngine.loadFEN(fen);
      if (!queryEngine.playMove(r)) { noteDown(null); return; }
      eyeBefore.request(queryEngine.fen(), TIME_BEFORE, function (s) {
        noteDown(s && s.score !== null ? -s.score : null);
      });
    });
  }

  /* Returns true if the move is put on hold while it is being checked. */
  function inspect(spec, animated) {
    if (!warningsChk.checked || bot.noWorker) return false;
    lookBefore();
    var a = beforeMove;
    queryEngine.loadFEN(engine.fen());
    if (!a || a.posKey !== positionKey() || !queryEngine.playMove(spec) || queryEngine.status().over) return false;
    var d = doubt = { spec: spec, fen: queryEngine.fen(), text: '', threat: null, watchdog: null };
    var reply;
    function carryOn() {
      if (doubt === d) playPending();
    }
    function decide() {
      if (doubt !== d || d.text || reply === undefined || a.worth === undefined) return;
      if (!judgeMove(d, a, reply)) { carryOn(); return; }
      clearTimeout(d.watchdog);
      paint();
      window.requestAnimationFrame(function () {
        if (doubt === d) $('doubt-change').focus({ preventScroll: true });
      });
    }
    d.watchdog = setTimeout(carryOn, WARNING_DEADLINE);
    a.later = decide;
    selection = null;
    notice = null;
    paint();
    if (animated) animateMove(spec);
    eyeAfter.request(d.fen, TIME_AFTER, function (r) {
      reply = r;
      decide();
    });
    return true;
  }

  /* If it deserves a warning, it writes the reason in d. Values are seen from your side. */
  function judgeMove(d, a, r) {
    var before = a.worth;
    if (before === null || !r || r.score === null) return false;
    if (a.move && sameMove(a.move, d.spec)) return false;
    var after = -r.score;
    var mate = after < -NEAR_MATE && before > -NEAR_MATE;
    var serious = before > -DECIDED && after < DECIDED &&
      Math.min(before, 2000) - Math.max(after, -2000) >= SERIOUS_LOSS;
    if (!mate && !serious) return false;
    if (mate) {
      var n = sureMate(d.fen);
      d.text = n ? 'Careful: the bot could checkmate you in ' + (n === 1 ? 'one move.' : n + ' moves.')
        : 'Careful: by my calculation, that move leaves your king in serious danger.';
      return true;
    }
    d.text = 'Careful: by my calculation, that move loses quite a lot.';
    /* A capture is only named if it is legal and the bot wins material with it. */
    queryEngine.loadFEN(d.fen);
    var c = findLegal(queryEngine, r);
    if (!c || !c.capture) return true;
    queryEngine.playMove(c);
    var regained = queryEngine.legalMoves().some(function (m) { return m.to === c.to; });
    var balanceOf = VALUE[c.capture] - (regained ? VALUE[c.piece] : 0) - (d.spec.capture ? VALUE[d.spec.capture] : 0);
    if (balanceOf >= 2) {
      d.text = 'Careful: the bot could capture your ' + NAMES[c.capture] + ' on ' + c.to + ' with its ' + NAMES[c.piece] + '.';
      d.threat = c;
    }
    return true;
  }

  /* Takes back the move on hold, if there is one. */
  function dropDoubt() {
    if (!doubt) return false;
    clearTimeout(doubt.watchdog);
    eyeAfter.turnOff();
    doubt = null;
    return true;
  }

  function playPending() {
    var d = doubt;
    if (!dropDoubt()) return;
    stopAnimations();
    if (applyMove(d.spec, false)) botTurn();
  }

  function takeBack() {
    var d = doubt;
    if (!dropDoubt()) return;
    stopAnimations();
    selection = null;
    focusSquare = d.spec.from;
    paint();
    focusOn(focusSquare, true);
    announce('Move taken back. Your turn.');
  }

  function readWarnings() {
    var a = storage();
    try { return !!a && a.getItem(WARNINGS_KEY) === '1'; } catch (e) { return false; }
  }

  function switchWarnings() {
    var a = storage();
    if (a) {
      try { a.setItem(WARNINGS_KEY, warningsChk.checked ? '1' : '0'); } catch (e) { /* lasts until the page is reloaded */ }
    }
    dropDoubt();
    eyeBefore.turnOff();
    beforeMove = null;
    paint();
    announce(warningsChk.checked ? 'Warnings on.' : 'Warnings off.');
  }

  /* ------------------------------------------------------------------ */
  /* Board                                                              */
  /* ------------------------------------------------------------------ */

  function buildBoard() {
    cancelDrag();
    boardEl.textContent = '';
    squares = {};
    var isBlack = blackView();
    for (var y = 0; y < 8; y++) {
      var rank = document.createElement('div');
      rank.className = 'row';
      rank.setAttribute('role', 'row');
      for (var x = 0; x < 8; x++) {
        var c = isBlack ? 7 - x : x;
        var f = isBlack ? y : 7 - y;
        var fullName = 'abcdefgh'.charAt(c) + (f + 1);
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'gridcell');
        b.setAttribute('data-square', fullName);
        b.dataset.x = x;
        b.dataset.y = y;
        b.tabIndex = -1;
        var content = document.createElement('span');
        content.className = 'content';
        b.appendChild(content);
        if (x === 0) b.appendChild(coordinate('row-n', String(f + 1)));
        if (y === 7) b.appendChild(coordinate('col-n', 'abcdefgh'.charAt(c)));
        rank.appendChild(b);
        squares[fullName] = { makeButton: b, content: content, drawn: '', base: 'square ' + ((c + f) % 2 ? 'light' : 'dark') };
      }
      boardEl.appendChild(rank);
    }
  }

  function coordinate(cls, text) {
    var s = document.createElement('span');
    s.className = 'coord ' + cls;
    s.setAttribute('aria-hidden', 'true');
    s.textContent = text;
    return s;
  }

  function paintBoard() {
    var seen = viewedEngine();
    var onHold = doubt && view === null ? doubt : null;
    if (onHold) queryEngine.loadFEN(onHold.fen);
    var boardMap = pieces(onHold ? queryEngine : seen);
    var status = onHold ? { check: false } : seen.status();
    var seenBoard = viewedMoves();
    var lastMove = onHold ? onHold.spec : seenBoard[seenBoard.length - 1];
    var threat = onHold && onHold.threat;
    var plays = canPlay();
    var targets = {};
    if (selection && plays) {
      targetsOf(selection).forEach(function (m) { targets[m.to] = true; });
    }
    if (!squares[focusSquare]) focusSquare = 'e2';
    var checkers = {};
    if (status.check) attackers(boardMap, status.turn).forEach(function (a) { checkers[a.at] = true; });

    var lookedAt = shownMistake && view === shownMistake.i ? shownMistake.best : null;
    var marker = lookedAt || (hint && hint.move);
    var hasTarget = !!lookedAt || (!!hint && hint.step === 2);

    Object.keys(squares).forEach(function (fullName) {
      var c = squares[fullName];
      var p = boardMap[fullName];
      var posKey = p ? p.color + p.piece : '';
      if (c.drawn !== posKey) {
        c.content.innerHTML = p ? drawing(p.piece, p.color) : '';
        c.drawn = posKey;
      }
      var classes = c.base;
      var label = fullName + ', ' + (p ? pieceName(p.piece, p.color) : 'empty');
      if (p) classes += ' occupied';
      if (plays && p && p.color === game.human) classes += ' own';
      if (lastMove && (lastMove.from === fullName || lastMove.to === fullName)) {
        classes += ' last';
        label += ', last move';
      }
      if (selection === fullName) {
        classes += ' selected';
        label += ', selected';
      }
      if (targets[fullName]) {
        classes += ' target';
        label += p ? ', you can capture here' : ', you can move here';
      }
      if (status.check && p && p.piece === 'k' && p.color === status.turn) {
        classes += ' check';
        label += ', in check';
      }
      if (checkers[fullName]) {
        classes += ' attacker';
        label += ', gives check';
      }
      if (threat && threat.from === fullName) {
        classes += ' attacker';
        label += ', could capture';
      }
      if (threat && threat.to === fullName) {
        classes += ' check';
        label += ', could be captured';
      }
      if (marker && marker.from === fullName) {
        classes += ' hint';
        label += lookedAt ? ', moving this piece was better' : ', hint: move this piece';
      }
      if (marker && hasTarget && marker.to === fullName) {
        classes += ' hint-target';
        label += lookedAt ? ', here' : ', hint: bring it here';
      }
      c.makeButton.className = classes + (c.moving ? ' moving' : '');
      c.makeButton.setAttribute('aria-label', label);
      c.makeButton.setAttribute('aria-selected', selection === fullName ? 'true' : 'false');
      c.makeButton.tabIndex = fullName === focusSquare ? 0 : -1;
    });
  }

  /* ------------------------------------------------------------------ */
  /* Panel                                                              */
  /* ------------------------------------------------------------------ */

  function result() {
    var e = engine.status();
    if (game.resigned) {
      return {
        heading: 'The bot wins',
        reason: 'You resigned.',
        marker: game.human === 'w' ? '0-1' : '1-0'
      };
    }
    if (game.time) {
      var t = byTime(game.time, engine).result;
      var isYours = game.time === game.human;
      if (t === 'draw') {
        return {
          heading: 'Draw',
          reason: isYours ? 'You ran out of time, but the bot has no pieces left to give mate.' : 'The bot ran out of time, but you have no pieces left to give mate.',
          marker: '½-½'
        };
      }
      return { heading: isYours ? 'The bot wins' : 'You won!', reason: isYours ? 'You ran out of time.' : 'The bot ran out of time.', marker: t === 'white' ? '1-0' : '0-1' };
    }
    if (!e.over) return null;
    if (e.reason === 'mate') {
      var youWin = e.winner === game.human;
      return {
        heading: youWin ? 'You won!' : 'The bot wins',
        reason: 'Checkmate: ' + (youWin ? "the bot's king" : 'your king') + ' is under attack and has no escape.',
        marker: e.winner === 'w' ? '1-0' : '0-1'
      };
    }
    var reasons = {
      stalemate: 'Stalemate: the side to move has no legal move and is not in check.',
      repetition: 'The same position has come up three times.',
      fifty: 'Each side made 50 moves without a capture or a pawn move.',
      material: 'There are not enough pieces left to give mate.'
    };
    return { heading: 'Draw', reason: reasons[e.reason], marker: '½-½' };
  }

  /* Move number i told in words, after the way it appears on the scoresheet. */
  function tell(i, skipCheck) {
    var j = game.moves[i];
    var yours = j.color === game.human;
    var who = (yours ? 'your ' : "the bot's ") + NAMES[j.piece];
    var prey = j.capture ? ' captured ' + aPiece(j.capture) : '';
    var what;
    if (j.san.indexOf('O-O') === 0) {
      what = (yours ? 'you castled' : 'the bot castled') + (j.san.indexOf('O-O-O') === 0 ? ' queenside' : ' kingside') + ', king to ' + j.to;
    } else if (j.promotion) {
      what = who + (prey ? prey + ' on ' + j.to + ' and promoted to ' + aPiece(j.promotion)
        : ' promoted to ' + aPiece(j.promotion) + ' on ' + j.to);
    } else if (prey) {
      what = who + prey + ' on ' + j.to;
    } else {
      what = who + ' went from ' + j.from + ' to ' + j.to;
    }
    if (j.san.indexOf('#') >= 0) what += ', with checkmate';
    else if (j.san.indexOf('+') >= 0 && !skipCheck) what += ', with check';
    return j.san + ': ' + what + '.';
  }

  /* Pressing the last move keeps you in the present: it is told in the status. */
  function tellLast() {
    var e = engine.status();
    var inCheck = e.check && !e.over && e.turn === game.human;
    notice = (inCheck ? 'Check! ' : '') + 'Last move, ' + tell(game.moves.length - 1, inCheck) +
      (canPlay() ? ' Your turn.' : '');
    neutralNotice = true;
    paintStatus();
  }

  function reviewText() {
    if (shownMistake && view === shownMistake.i) return mistakeText(shownMistake);
    var text = view ? 'Looking back, ' + tell(view - 1) : 'Looking back: this is how the game began.';
    var tail = bot.pending ? ' The bot is still thinking.'
      : game.moves.length > movesWhenLooking ? ' The bot has already moved.' : '';
    /* With the longest move, the extra words would make the bar grow and shift the board. */
    return text.length + tail.length > 100 ? text : text + tail;
  }

  function paintStatus() {
    var e = engine.status();
    var r = result();
    var cls = '', text;
    if (view !== null) {
      cls = 'review';
      text = reviewText();
    } else if (doubt && doubt.text) {
      cls = 'notice';
      text = doubt.text;
    } else if (notice) {
      cls = neutralNotice ? '' : 'notice';
      text = notice;
    } else if (r) {
      cls = 'over';
      text = r.heading + (/[!?]$/.test(r.heading) ? ' ' : '. ') + r.reason;
    } else if (bot.pending) {
      cls = 'thinking';
      text = (e.check ? 'The bot is in check! ' : '') + 'The bot is thinking';
    } else if (e.turn !== game.human) {
      text = 'The bot is to move.';
    } else if (hint) {
      cls = hint.move ? 'hint' : 'thinking';
      text = hint.move ? hintText() : (e.check ? 'Check! ' : '') + 'Looking for a hint';
    } else {
      cls = e.check ? 'check' : '';
      text = turnText();
    }
    if (statusEl.className !== cls || statusEl.textContent !== text) {
      statusEl.className = cls;
      statusEl.textContent = '';
      statusEl.appendChild(element('span', '', text));
      if (cls === 'thinking') {
        var score = element('span', 'dots');
        score.setAttribute('aria-hidden', 'true');
        score.innerHTML = '<i></i><i></i><i></i>';
        statusEl.appendChild(score);
      }
    }

    finalEl.hidden = !r || finalHidden || view !== null;
    paintAdvice();
    if (r) {
      $('final-title').textContent = r.heading;
      $('final-reason').textContent = r.reason;
    }
    var medals = $('final-achievements');
    medals.textContent = '';
    if (r && finalMedals.length) medals.appendChild(medalCard(finalMedals));
    finalEl.classList.toggle('with-achievements', !!(r && finalMedals.length));
  }

  function paintCaptures() {
    /* The lead is counted from what is left on the board (works with promotions). */
    var balance = 0;
    var boardMap = pieces(viewedEngine());
    Object.keys(boardMap).forEach(function (k) {
      balance += (boardMap[k].color === 'w' ? 1 : -1) * VALUE[boardMap[k].piece];
    });

    var below = blackView() ? 'b' : 'w';
    var above = below === 'w' ? 'b' : 'w';
    [['captures-top', above], ['captures-bottom', below]].forEach(function (pair) {
      var el = $(pair[0]);
      var color = pair[1];
      var loot = viewedMoves()
        .filter(function (j) { return j.color === color && j.capture; })
        .map(function (j) { return j.capture; })
        .sort(function (a, b) { return VALUE[a] - VALUE[b] || (a < b ? -1 : a > b ? 1 : 0); });
      var opponent = color === 'w' ? 'b' : 'w';
      var who = color === game.human ? 'You' : 'Bot';
      var lead = color === 'w' ? balance : -balance;
      var markup = '';
      loot.forEach(function (p, i) {
        var svg = drawing(p, opponent);
        if (i > 0 && loot[i - 1] !== p) svg = svg.replace('class="piece ', 'class="piece group ');
        markup += svg;
      });
      var reading = who + (color === game.human ? ' have captured ' : ' has captured ') + (loot.length
        ? loot.map(function (p) { return pieceName(p, opponent); }).join(', ')
        : 'nothing yet') + (lead > 0 ? '. Lead of ' + lead : '');
      el.innerHTML = '<b aria-hidden="true">' + who + '</b>' +
        '<span class="loot" aria-hidden="true">' + markup + '</span>' +
        (lead > 0 ? '<span class="lead" aria-hidden="true">+' + lead + '</span>' : '') +
        '<span class="only-reader">' + reading + '</span>';
      var hasRival = color !== game.human && !!currentRival();
      el.classList.toggle('with-rival', hasRival);
      if (hasRival) el.insertBefore(rivalChip(), el.firstChild);
      if (clock) {
        var card = clockCard(color, color === game.human ? 'you' : 'bot', function () { clock.carryOn(); botTurn(); });
        el.appendChild(card);
        setDigits(card, clock);
      }
    });
  }

  function element(label, cls, text) {
    var el = document.createElement(label);
    el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  /* Each move on the scoresheet is a button to see it on the board. */
  function moveButton(i, focusIndex) {
    var n = game.moves.length;
    var current = i === (view === null ? n : view) - 1;
    var j = game.moves[i];
    var b = element('button', 'san' + (i === n - 1 ? ' last' : '') + (view !== null && current ? ' viewing' : ''), j.san);
    b.type = 'button';
    b.setAttribute('data-move', i);
    b.title = 'See this move on the board';
    if (current) b.setAttribute('aria-current', 'step');
    b.tabIndex = i === focusIndex ? 0 : -1;
    return b;
  }

  function paintList() {
    var active = document.activeElement;
    var hadFocus = active && active !== listEl && listEl.contains(active);
    var before = listEl.scrollTop;
    listEl.textContent = '';
    var n = game.moves.length;
    var focusIndex = Math.max(0, (view === null ? n : view) - 1);
    for (var i = 0; i < n; i += 2) {
      var li = document.createElement('li');
      li.appendChild(element('span', 'num', (i / 2 + 1) + '.'));
      li.appendChild(moveButton(i, focusIndex));
      if (i + 1 < n) li.appendChild(moveButton(i + 1, focusIndex));
      listEl.appendChild(li);
    }
    var r = result();
    if (r) {
      var wins = { '1-0': 'white wins', '0-1': 'black wins' }[r.marker] || 'draw';
      listEl.appendChild(element('li', 'result', r.marker + ', ' + wins));
    }
    else if (!n) listEl.appendChild(element('li', 'blank', 'No moves yet.'));

    if (view === null) {
      listEl.scrollTop = listEl.scrollHeight;
    } else {
      /* No jumps: scroll only as much as needed to see the move being viewed. */
      var rank = listEl.children[Math.floor(focusIndex / 2)];
      var above = rank ? rank.offsetTop : 0;
      var below = rank ? above + rank.offsetHeight : 0;
      listEl.scrollTop = Math.max(below - listEl.clientHeight, Math.min(before, above));
    }
    if (hadFocus) focusMove(focusIndex);
  }

  function focusMove(i) {
    var b = listEl.querySelector('[data-move="' + i + '"]');
    if (b) b.focus({ preventScroll: true });
  }

  function paintReview() {
    var n = game.moves.length;
    var active = document.activeElement;
    backBtn.disabled = !n || view === 0;
    forwardBtn.disabled = view === null;
    returnBtn.hidden = view === null;
    document.body.classList.toggle('reviewing', view !== null);
    /* If the focused button disappears or is disabled, focus is not lost. */
    if ((active === backBtn && backBtn.disabled) && !forwardBtn.disabled) forwardBtn.focus();
    else if ((active === forwardBtn || active === returnBtn) && view === null && !backBtn.disabled) backBtn.focus();
  }

  function paintButtons() {
    undoBtn.disabled = view !== null || game.resigned || !!game.time ||
      (!doubt && !game.moves.some(function (j) { return j.color === game.human; }));
    $('doubt-buttons').hidden = !(doubt && doubt.text);
    resignBtn.disabled = view !== null || isOver();
    hintBtn.disabled = !canPlay() && !doubt;
    /* Once the game is over, the mistake review takes the place of Hint and Resign. */
    var finished = isOver() && game.moves.some(function (j) { return j.color === game.human; });
    mistakesBtn.hidden = !finished;
    hintBtn.hidden = finished;
    resignBtn.hidden = finished;
    var withChart = !!window.Curve && isOver() && game.moves.length > 0;
    $('btn-chart').hidden = $('final-chart').hidden = !withChart;
  }

  var openingOf = null;
  function paintOpening() {
    if (!window.Openings) return;
    var list = viewedMoves().map(toLetters);
    if (list.join(' ') === openingOf) return;
    openingOf = list.join(' ');
    var p = $('opening');
    p.textContent = p.title = openingName(list);
  }

  /* The rival: face, name and a bubble with its phrase, in the row of the pieces it captures. */
  var chip = null, speech = { move: -4, wait: null };

  function currentRival() { return window.Rivals ? window.Rivals.of(game.level) : null; }

  function rivalChip() {
    if (!chip) {
      chip = element('span', 'rival-chip');
      chip.face = chip.appendChild(element('span', 'rival-portrait'));
      var info = chip.appendChild(element('span', 'rival-info'));
      chip.fullName = info.appendChild(element('span', 'rival-name'));
      chip.difficulty = info.appendChild(element('span', 'rival-difficulty'));
      chip.bubble = chip.appendChild(element('span', 'rival-bubble'));
      chip.bubble.hidden = true;
    }
    var r = currentRival();
    if (r && chip.getAttribute('data-level') !== String(r.level)) {
      chip.setAttribute('data-level', String(r.level));
      chip.face.innerHTML = window.Rivals.portrait(r.level);
      chip.fullName.textContent = r.fullName;
      chip.difficulty.textContent = r.difficulty;
    }
    return chip;
  }

  /* Without a moment, it stays quiet. The final phrase stays; the others go away on their own. */
  function rivalSays(moment) {
    if (!currentRival()) return;
    var bubble = rivalChip().bubble;
    window.clearTimeout(speech.wait);
    bubble.textContent = moment ? window.Rivals.phrase(game.level, moment) : '';
    bubble.hidden = !bubble.textContent;
    if (moment === 'starts' || moment === 'capture' || moment === 'check') {
      speech.wait = window.setTimeout(function () { bubble.hidden = true; }, 5000);
    }
  }

  /* Now and then, and at most once every four moves of its own. */
  function comment(j) {
    if (j.color === game.human || isOver()) return;
    var n = game.moves.filter(function (x) { return x.color !== game.human; }).length;
    var check = engine.status().check;
    if ((!j.capture && !check) || (n >= speech.move && n - speech.move < 4) || Math.random() > 0.6) return;
    speech.move = n;
    rivalSays(check ? 'check' : 'capture');
  }

  function paint() {
    paintOpening();
    paintBoard();
    paintStatus();
    paintCaptures();
    paintList();
    paintButtons();
    paintReview();
    paintScore();
    lookBefore();
  }

  function announce(text) {
    announcerEl.textContent = text;
  }

  function announceMove(j) {
    var who = j.color === game.human ? 'You' : 'Bot';
    var text = who + ': ' + NAMES[j.piece] + ' from ' + j.from + ' to ' + j.to;
    if (j.capture) text += ', captures a ' + NAMES[j.capture];
    if (j.promotion) text += ', promotes to a ' + NAMES[j.promotion];
    text += '. ' + j.san + '.';
    var r = result();
    if (r) text += ' ' + r.heading + (/[!?]$/.test(r.heading) ? ' ' : '. ') + r.reason;
    else if (engine.status().check) text += ' Check.';
    announce(text);
  }

  /* Slides the piece from its previous square. */
  function animateMove(j) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var origin = squares[j.from], landing = squares[j.to];
    var svg = landing && landing.content.firstChild;
    if (!origin || !svg || !svg.animate) return;
    var a = origin.makeButton.getBoundingClientRect();
    var b = landing.makeButton.getBoundingClientRect();
    landing.moving = true;
    landing.makeButton.classList.add('moving');
    var anim = svg.animate(
      [{ transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px)' }, { transform: 'translate(0,0)' }],
      { duration: 180, easing: 'ease-out' }
    );
    animations.push(anim);
    anim.onfinish = anim.oncancel = function () {
      animations = animations.filter(function (a) { return a !== anim; });
      landing.moving = false;
      landing.makeButton.classList.remove('moving');
    };
  }

  function stopAnimations() {
    animations.forEach(function (a) { a.cancel(); });
  }

  /* ------------------------------------------------------------------ */
  /* Review: look at earlier moves without touching the game            */
  /* ------------------------------------------------------------------ */

  function goTo(k) {
    var n = game.moves.length;
    var landing = k >= n ? null : Math.max(0, k);
    var before = view === null ? n : view;
    var nowValue = landing === null ? n : landing;
    if (landing === view) return;
    shownMistake = null;
    dropDoubt();
    clearHint();
    cancelDrag();
    stopAnimations();
    if (view === null) movesWhenLooking = n;
    view = landing;
    selection = null;
    notice = null;
    paint();
    /* A single step is shown sliding, forwards or backwards. */
    if (nowValue === before + 1) animateMove(game.moves[nowValue - 1]);
    else if (nowValue === before - 1) {
      var j = game.moves[before - 1];
      animateMove({ from: j.to, to: j.from });
    }
    announce(view === null ? 'Back in the game. ' + statusEl.textContent : reviewText());
  }

  function step(d) {
    goTo((view === null ? game.moves.length : view) + d);
  }

  /* When trying to move while looking back, point out how to return. */
  function warnReview() {
    announce('You are looking at an earlier move. Press Back to the game to play.');
    if (returnBtn.animate && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      returnBtn.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }, { transform: 'scale(1)' }],
        { duration: 260, iterations: 2 }
      );
    }
  }

  /* ------------------------------------------------------------------ */
  /* Bot: in a Worker built from the engine's source text               */
  /* ------------------------------------------------------------------ */

  var bot = { worker: null, noWorker: false, url: null, serial: 0, pending: null };

  function workerCode() {
    return createEngine.toString() + '\n' +
      'var engine = createEngine();\n' +
      'onmessage = function (e) {\n' +
      '  var d = e.data;\n' +
      '  if (d.fen) engine.loadFEN(d.fen);\n' +
      '  else {\n' +
      '    engine.reset();\n' +
      '    for (var i = 0; i < d.moves.length; i++) engine.playMove(d.moves[i]);\n' +
      '  }\n' +
      '  postMessage({ id: d.id, move: engine.think({ level: d.level, timeMs: d.timeMs }) });\n' +
      '};\n';
  }

  function createWorker() {
    if (!bot.url) bot.url = URL.createObjectURL(new Blob([workerCode()], { type: 'text/javascript' }));
    return new Worker(bot.url);
  }

  function getWorker() {
    if (bot.noWorker) return null;
    if (bot.worker) return bot.worker;
    try {
      var w = createWorker();
      w.onmessage = function (e) {
        if (w !== bot.worker) return;
        receive(e.data.id, e.data.move);
      };
      w.onerror = function (e) {
        if (e && e.preventDefault) e.preventDefault();
        if (w !== bot.worker) return;
        thinkHere();
      };
      bot.worker = w;
    } catch (e) {
      bot.noWorker = true;
      return null;
    }
    return bot.worker;
  }

  function shutWorker() {
    if (bot.worker) bot.worker.terminate();
    bot.worker = null;
  }

  function movesForBot() {
    return game.moves.map(function (j) {
      return { from: j.from, to: j.to, promotion: j.promotion };
    });
  }

  function botTurn() {
    if (bot.pending || isOver() || engine.status().turn === game.human) return;
    var p = { id: ++bot.serial, level: game.level, startedAt: Date.now(), watchdog: null, wait: null, answered: false };
    bot.pending = p;
    selection = null;
    paint();

    var w = getWorker();
    if (!w) { thinkHere(); return; }
    try {
      p.watchdog = setTimeout(thinkHere, BOT_TIME[p.level] + 6000);
      w.postMessage({ id: p.id, moves: movesForBot(), level: p.level, timeMs: hurryBot(BOT_TIME[p.level]) });
    } catch (e) {
      thinkHere();
    }
  }

  /* Plan B if the Worker fails: think here, with less time. */
  function thinkHere() {
    var p = bot.pending;
    bot.noWorker = true;
    shutWorker();
    if (!p || p.answered) return;
    clearTimeout(p.watchdog);
    /* The pause lets the screen show "thinking" before calculating. */
    p.watchdog = setTimeout(function () {
      if (bot.pending !== p) return;
      receive(p.id, engine.think({ level: p.level, timeMs: hurryBot(NO_WORKER_TIME[p.level]) }));
    }, 80);
  }

  function receive(id, move) {
    var p = bot.pending;
    /* Answers from an earlier game or from an undone move: discarded. */
    if (!p || p.id !== id || p.answered) return;
    p.answered = true;
    clearTimeout(p.watchdog);
    p.wait = setTimeout(function () {
      if (bot.pending !== p) return;
      bot.pending = null;
      game.lowest = Math.min(game.lowest || p.level, p.level);
      if (!move || !applyMove(move, true)) paint();
    }, Math.max(0, (clock ? hurryBot(MIN_PAUSE) : MIN_PAUSE) - (Date.now() - p.startedAt)));
  }

  function cancelBot() {
    var p = bot.pending;
    bot.serial++;
    if (!p) return;
    clearTimeout(p.watchdog);
    clearTimeout(p.wait);
    bot.pending = null;
    /* If it was still calculating, the Worker is stopped so it does not get in the way. */
    if (!p.answered) shutWorker();
  }

  /* ------------------------------------------------------------------ */
  /* Actions                                                            */
  /* ------------------------------------------------------------------ */

  function applyMove(spec, animated) {
    if (outOfTime(clock, engine.status().turn)) return false;
    var record = makeMove(spec);
    if (!record) return false;
    ring(record);
    clearHint();
    game.moves.push(record);
    selection = null;
    notice = null;
    news = record.color !== game.human;
    finalHidden = false;
    clockRuns(clock, isOver(), record.color !== game.human);
    countGame();
    save();
    paint();
    /* While looking back, the move is written down without changing the board on view. */
    if (animated && view === null) animateMove(record);
    if (view === null) sendOff(record);
    if (isOver() && engine.status().winner === game.human && !game.resigned) celebrate();
    announceMove(record);
    comment(record);
    return true;
  }

  function playHuman(spec, animated) {
    if (!canPlay()) return;
    focusSquare = spec.to;
    if (inspect(spec, animated)) return;
    if (applyMove(spec, animated)) botTurn();
  }

  /* Tries to move; if it is a promotion, it asks for the piece first. */
  function tryMove(from, to, animated) {
    var options = targetsOf(from).filter(function (m) { return m.to === to; });
    if (!options.length) return false;
    if (options.length === 1) playHuman(options[0], animated);
    else askPromotion(from, to, animated);
    return true;
  }

  function askPromotion(from, to, animated) {
    var box = $('promote-options');
    box.textContent = '';
    promotionAsk = { from: from, to: to };
    var current = promotionAsk;
    ['q', 'r', 'b', 'n'].forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-piece', p);
      var fullName = NAMES[p].charAt(0).toUpperCase() + NAMES[p].slice(1);
      b.innerHTML = drawing(p, game.human) + '<span>' + fullName + '</span>';
      b.addEventListener('click', function () {
        if (promotionAsk !== current) return;
        closePromotion();
        playHuman({ from: from, to: to, promotion: p }, animated);
        focusOn(to);
      });
      box.appendChild(b);
    });
    openDialog(promoteDlg);
    box.firstChild.focus();
  }

  function openDialog(d) {
    if (d.showModal) { if (!d.open) d.showModal(); }
    else d.setAttribute('open', '');
  }

  function closeDialog(d) {
    if (d.close) { if (d.open) d.close(); }
    else d.removeAttribute('open');
  }

  function closePromotion() {
    promotionAsk = null;
    closeDialog(promoteDlg);
  }

  function idle() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function ring(j) {
    if (!window.Sounds) return;
    var e = engine.status();
    var which = e.over ? (e.reason !== 'mate' ? 'draw' : e.winner === game.human ? 'win' : 'lose')
      : e.check ? 'check' : j.promotion ? 'promote'
      : j.piece === 'k' && Math.abs(file(j.to) - file(j.from)) === 2 ? 'castling'
      : j.capture ? 'take' : 'move';
    try { window.Sounds[which](); } catch (x) { /* without sound the game works the same */ }
  }

  /* The captured piece shrinks and goes away. */
  function sendOff(j) {
    if (!j.capture || idle()) return;
    var spot = squares[j.to];
    /* En passant, the captured pawn was not on the destination square. */
    if (j.piece === 'p' && j.capture === 'p' && wasEnPassant(j)) spot = squares[j.to.charAt(0) + j.from.charAt(1)];
    if (!spot || !spot.makeButton.animate) return;
    var s = document.createElement('span');
    s.className = 'goodbye';
    s.innerHTML = drawing(j.capture, j.color === 'w' ? 'b' : 'w');
    spot.makeButton.appendChild(s);
    var a = s.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0.3) rotate(25deg)', opacity: 0 }],
      { duration: 260, easing: 'ease-in', fill: 'forwards' });
    a.onfinish = a.oncancel = function () { s.remove(); };
  }

  function celebrate(where) {
    if (idle()) return;
    var frame = where || boardEl.parentNode;
    for (var i = 0; i < 36; i++) {
      var c = document.createElement('i');
      c.className = 'spark c' + (i % 3);
      c.setAttribute('aria-hidden', 'true');
      c.style.left = (4 + Math.random() * 92) + '%';
      frame.appendChild(c);
      if (!c.animate) { c.remove(); continue; }
      var a = c.animate([{ transform: 'translateY(0) rotate(0)', opacity: 1 },
        { transform: 'translateY(' + (frame.clientHeight * (0.5 + Math.random() * 0.45)) + 'px) rotate(' + (Math.random() * 720 - 360) + 'deg)', opacity: 0 }],
        { duration: 900 + Math.random() * 700, delay: Math.random() * 200, easing: 'ease-in', fill: 'both' });
      a.onfinish = a.oncancel = (function (x) { return function () { x.remove(); }; })(c);
    }
  }

  function newGame() {
    dropDoubt();
    clearAnalysis();
    clearHint();
    cancelBot();
    cancelDrag();
    closePromotion();
    closeDialog(resignDlg);
    releaseClock();
    finalMedals = [];
    advice = null;
    var color = colorSelect.value;
    if (color === 'random') color = Math.random() < 0.5 ? 'w' : 'b';
    engine.reset();
    game = { human: color, level: Number(levelSelect.value), moves: [], resigned: false, flipped: false, startedAt: Date.now(), hints: 0, undone: 0, pace: $('home-clock').value || 'none' };
    mountClock(null);
    view = null;
    notice = null;
    news = false;
    closeDialog(newGameDlg);
    stopAnimations();
    selection = null;
    finalHidden = false;
    focusSquare = color === 'w' ? 'e2' : 'e7';
    buildBoard();
    save();
    paint();
    announce('New game. You play ' + (color === 'w' ? 'white' : 'black') + '.');
    speech.move = -4;
    rivalSays('starts');
    botTurn();
  }

  /* Removes your last move and, if the bot had already replied, its move too. */
  function undoMove() {
    game.undone = (game.undone || 0) + 1;
    /* With a move on hold, undoing means taking it back. */
    if (doubt) { takeBack(); return; }
    var hasOwn = game.moves.some(function (j) { return j.color === game.human; });
    if (view !== null || game.resigned || game.time || !hasOwn) return;
    finalMedals = [];
    rivalSays(null);
    clearAnalysis();
    clearHint();
    cancelBot();
    cancelDrag();
    closePromotion();
    var removedMove;
    do {
      removedMove = game.moves.pop();
      engine.undo();
    } while (removedMove.color !== game.human);
    clockTurn(clock, engine.status().turn);
    selection = null;
    notice = null;
    news = false;
    finalHidden = false;
    advice = null;
    focusSquare = removedMove.from;
    save();
    paint();
    announce('Move undone. Your turn.');
  }

  function flip() {
    clearHint();
    cancelDrag();
    game.flipped = !game.flipped;
    stopAnimations();
    buildBoard();
    save();
    paint();
  }

  function resign() {
    closeDialog(resignDlg);
    if (view !== null || isOver()) return;
    dropDoubt();
    clearHint();
    cancelBot();
    cancelDrag();
    closePromotion();
    game.resigned = true;
    if (clock) clock.pause();
    selection = null;
    notice = null;
    finalHidden = false;
    countGame();
    save();
    paint();
    announce('You resigned. The bot wins.');
    if (window.Sounds) window.Sounds.lose();
  }

  /* ------------------------------------------------------------------ */
  /* Mouse, finger and keyboard                                         */
  /* ------------------------------------------------------------------ */

  function squareOf(el) {
    var b = el && el.closest ? el.closest('[data-square]') : null;
    return b && boardEl.contains(b) ? b.getAttribute('data-square') : null;
  }

  function focusOn(fullName, noSlide) {
    if (!squares[fullName]) return;
    if (squares[focusSquare]) squares[focusSquare].makeButton.tabIndex = -1;
    focusSquare = fullName;
    squares[fullName].makeButton.tabIndex = 0;
    squares[fullName].makeButton.focus(noSlide ? { preventScroll: true } : undefined);
  }

  function onPress(fullName) {
    focusOn(fullName, true);
    if (view !== null) { warnReview(); return; }
    if (doubt && doubt.text) announce('Choose: Change my move or Play it anyway.');
    if (!canPlay()) return;
    if (selection && selection !== fullName && tryMove(selection, fullName, true)) return;
    var p = pieces()[fullName];
    notice = null;
    if (p && p.color === game.human) {
      selection = selection === fullName ? null : fullName;
      if (selection) {
        var n = targetsOf(fullName).length;
        announce(pieceName(p.piece, p.color) + ' on ' + fullName + ' selected: ' +
          (n === 0 ? 'it cannot move.' : n === 1 ? '1 possible move.' : n + ' possible moves.'));
        if (!n) warn(whyStuck(fullName));
      }
    } else {
      if (selection) warn(whyNot(selection, fullName));
      else if (p) warn('That piece belongs to the bot: you play ' + (game.human === 'w' ? 'white' : 'black') + '.');
      selection = null;
    }
    paintBoard();
    paintStatus();
  }

  boardEl.addEventListener('click', function (e) {
    var fullName = squareOf(e.target);
    if (!fullName || ignoreClick) return;
    onPress(fullName);
  });

  boardEl.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || dragState) return;
    var fullName = squareOf(e.target);
    if (!fullName || !canPlay()) return;
    var p = pieces()[fullName];
    if (!p || p.color !== game.human) return;
    dragState = { id: e.pointerId, from: fullName, x: e.clientX, y: e.clientY, ghost: null, drawing: drawing(p.piece, p.color) };
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onDrop);
    document.addEventListener('pointercancel', onAbort);
  });

  function placeGhost(e) {
    var sizePx = dragState.sizePx;
    dragState.ghost.style.transform =
      'translate(' + (e.clientX - sizePx / 2) + 'px,' + (e.clientY - sizePx / 2) + 'px)';
  }

  function onMove(e) {
    if (!dragState || e.pointerId !== dragState.id) return;
    if (!dragState.ghost) {
      if (Math.abs(e.clientX - dragState.x) + Math.abs(e.clientY - dragState.y) < 8) return;
      selection = dragState.from;
      notice = null;
      paintBoard();
      paintStatus();
      var box = squares[dragState.from].makeButton;
      dragState.sizePx = box.getBoundingClientRect().width * 1.12;
      var f = document.createElement('div');
      f.className = 'ghost';
      f.style.width = f.style.height = dragState.sizePx + 'px';
      f.innerHTML = dragState.drawing;
      document.body.appendChild(f);
      dragState.ghost = f;
      box.classList.add('dragged');
    }
    e.preventDefault();
    placeGhost(e);
  }

  function onDrop(e) {
    if (!dragState || e.pointerId !== dragState.id) return;
    var from = dragState.from;
    var dragging = !!dragState.ghost;
    cancelDrag();
    if (!dragging) return; /* it was a normal click: the click event handles it */
    ignoreClick = true;
    setTimeout(function () { ignoreClick = false; }, 0);
    var to = squareOf(document.elementFromPoint(e.clientX, e.clientY));
    if (to && to !== from) {
      if (tryMove(from, to, false)) return;
      if (canPlay()) warn(whyNot(from, to));
    }
    paintBoard();
    paintStatus();
  }

  function onAbort(e) {
    if (!dragState || e.pointerId !== dragState.id) return;
    cancelDrag();
    paintBoard();
  }

  function cancelDrag() {
    if (!dragState) return;
    if (dragState.ghost) dragState.ghost.remove();
    if (squares[dragState.from]) squares[dragState.from].makeButton.classList.remove('dragged');
    dragState = null;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onDrop);
    document.removeEventListener('pointercancel', onAbort);
  }

  boardEl.addEventListener('dragstart', function (e) { e.preventDefault(); });

  boardEl.addEventListener('keydown', function (e) {
    var b = e.target.closest ? e.target.closest('[data-square]') : null;
    if (!b) return;
    var x = Number(b.dataset.x), y = Number(b.dataset.y);
    if (e.key === 'ArrowLeft') x--;
    else if (e.key === 'ArrowRight') x++;
    else if (e.key === 'ArrowUp') y--;
    else if (e.key === 'ArrowDown') y++;
    else if (e.key === 'Home') x = 0;
    else if (e.key === 'End') x = 7;
    else if (e.key === 'Escape') {
      if (view !== null) { goTo(game.moves.length); return; }
      selection = null;
      notice = null;
      paintBoard();
      paintStatus();
      return;
    } else return;
    e.preventDefault();
    x = Math.max(0, Math.min(7, x));
    y = Math.max(0, Math.min(7, y));
    var landing = boardEl.children[y].children[x];
    focusOn(landing.getAttribute('data-square'));
  });

  backBtn.addEventListener('click', function () { step(-1); });
  forwardBtn.addEventListener('click', function () { step(1); });
  returnBtn.addEventListener('click', function () { goTo(game.moves.length); });

  listEl.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-move]') : null;
    if (!b) return;
    var i = Number(b.getAttribute('data-move'));
    goTo(i + 1);
    focusMove(i);
    if (i === game.moves.length - 1) tellLast();
  });

  /* Arrow keys on the scoresheet and its buttons: walk through the game. */
  function reviewKeys(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    var inList = listEl.contains(e.target);
    if (e.key === 'ArrowLeft' || (inList && e.key === 'ArrowUp')) step(-1);
    else if (e.key === 'ArrowRight' || (inList && e.key === 'ArrowDown')) step(1);
    else if (e.key === 'Home') goTo(0);
    else if (e.key === 'End' || e.key === 'Escape') goTo(game.moves.length);
    else return;
    e.preventDefault();
    if (inList) focusMove(Math.max(0, (view === null ? game.moves.length : view) - 1));
  }
  listEl.addEventListener('keydown', reviewKeys);
  $('review').addEventListener('keydown', reviewKeys);
  /* Escape returns to the present from anywhere else on the page. */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented || view === null) return;
    if (resignDlg.open || newGameDlg.open || promoteDlg.open || mistakesDlg.open || zeroDlg.open || e.target.tagName === 'SELECT') return;
    goTo(game.moves.length);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented || !doubt) return;
    if (resignDlg.open || newGameDlg.open || zeroDlg.open || scoreDlg.open || e.target.tagName === 'SELECT') return;
    takeBack();
  });
  $('doubt-change').addEventListener('click', takeBack);
  $('doubt-keep').addEventListener('click', function () {
    playPending();
    focusOn(focusSquare, true);
  });
  warningsChk.addEventListener('change', switchWarnings);

  /* With a game in progress, ask before erasing it. */
  $('btn-new').addEventListener('click', function () {
    var halfway = !isOver() && game.moves.some(function (j) { return j.color === game.human; });
    if (!halfway) { newGame(); return; }
    openDialog(newGameDlg);
    $('new-no').focus();
  });
  $('new-yes').addEventListener('click', newGame);
  $('new-no').addEventListener('click', function () { closeDialog(newGameDlg); });
  undoBtn.addEventListener('click', undoMove);
  hintBtn.addEventListener('click', askHint);
  mistakesBtn.addEventListener('click', openMistakes);
  $('mistakes-close').addEventListener('click', closeMistakes);
  mistakesDlg.addEventListener('cancel', function (e) { e.preventDefault(); closeMistakes(); });
  $('btn-flip').addEventListener('click', flip);
  $('btn-chart').addEventListener('click', showChart);
  $('final-chart').addEventListener('click', showChart);
  resignBtn.addEventListener('click', function () {
    if (isOver()) return;
    openDialog(resignDlg);
    $('resign-no').focus();
  });
  $('resign-yes').addEventListener('click', resign);
  $('resign-no').addEventListener('click', function () { closeDialog(resignDlg); });
  $('promote-cancel').addEventListener('click', function () {
    closePromotion();
    selection = null;
    paintBoard();
  });
  promoteDlg.addEventListener('cancel', function () {
    promotionAsk = null;
    selection = null;
    paintBoard();
  });
  $('final-new').addEventListener('click', newGame);
  $('final-close').addEventListener('click', function () {
    finalHidden = true;
    finalEl.hidden = true;
  });

  levelSelect.addEventListener('change', function () {
    game.level = Number(levelSelect.value);
    save();
    paintScore();
    rivalSays(null);
    paint();
    announce("Level changed. It applies from the bot's next move.");
  });

  scoreBtn.addEventListener('click', showScore);
  $('score-close').addEventListener('click', function () { closeDialog(scoreDlg); });
  $('score-zero').addEventListener('click', askZero);
  $('zero-yes').addEventListener('click', setToZero);
  $('zero-no').addEventListener('click', function () { closeDialog(zeroDlg); });
  $('final-level').addEventListener('click', function () {
    if (!advice) return;
    levelSelect.value = String(advice.level);
    game.level = advice.level;
    advice.applied = true;
    save();
    paintAdvice();
    paintScore();
    $('final-new').focus();
    announce('Done: the next game will be at ' + LEVEL_NAME[advice.level] + '.');
  });

  colorSelect.addEventListener('change', function () {
    save();
    announce('The color applies when you press New game.');
  });

  /* ------------------------------------------------------------------ */
  /* Cover and themes                                                   */
  /* ------------------------------------------------------------------ */

  var THEME_KEY = 'chessbot.theme.v1';
  var THEMES = [['night', 'Night'], ['poster', 'Poster'], ['sea', 'Sea'], ['walnut', 'Walnut']];
  var PIECE_SETS = [['classic', 'Classic'], ['geometric', 'Geometric']];
  var ABOUT_LEVEL = {
    1: 'Often gets distracted', 1.25: 'Looks after its pieces', 1.5: 'Watches your replies',
    1.75: 'Gives away very little', 2: 'Calculates two moves', 2.5: 'Calculates exchanges', 3: 'Everything it knows'
  };
  var theme = 'poster';
  var COVER_KNIGHT = '<svg class="knight" viewBox="0 0 200 200" aria-hidden="true" focusable="false">' +
    '<path class="body" d="M62 166C60 138 72 122 92 108C98 103 100 97 99 92C88 100 76 100 68 108C60 118 50 124 41 119C31 116 27 108 30 99C32 93 37 88 40 82C50 66 58 53 72 44C76 40 80 38 84 36L85 12C95 17 101 25 104 33C108 30 113 27 119 23L120 39C147 49 163 76 163 108C163 135 152 148 150 166Z"/>' +
    '<path class="shade" d="M122 42C147 53 163 79 163 108C163 135 152 148 150 166H130C136 142 147 128 146 105C145 80 136 58 122 42Z"/>' +
    '<path class="stroke" d="M116 45C135 58 146 80 146 106M125 76C133 90 134 106 128 122M99 92C106 84 108 74 105 66M34 110C43 109 51 105 57 99M90 24L96 36"/>' +
    '<path class="eye" d="M66 68C69 61 78 59 83 63C79 70 72 72 66 68ZM38 98C40 93 45 92 47 95C45 99 41 101 38 98Z"/>' +
    '<path class="body" d="M54 166H158Q166 166 166 176H46Q46 166 54 166ZM40 176H172Q176 176 176 181V190H36V181Q36 176 40 176Z"/></svg>';
  var cover = $('cover');
  var homeWarnings = $('home-notices');

  function readTheme() {
    var a = storage();
    try {
      var d = JSON.parse(a.getItem(THEME_KEY));
      if (THEMES.some(function (x) { return x[0] === d.theme; })) theme = d.theme;
      if (d.pieces === 'geometric') pieceSetName = 'geometric';
    } catch (e) { /* nothing saved: use the default */ }
  }

  function saveTheme() {
    var a = storage();
    if (!a) return;
    try { a.setItem(THEME_KEY, JSON.stringify({ theme: theme, pieces: pieceSetName })); } catch (e) { /* lasts until the page is reloaded */ }
  }

  function option(group, fullName, worth, selected, cls, onChoose) {
    var l = document.createElement('label');
    l.className = cls;
    var i = document.createElement('input');
    i.type = 'radio';
    i.name = fullName;
    i.value = worth;
    i.checked = selected;
    i.addEventListener('change', function () { onChoose(worth); });
    l.appendChild(i);
    $(group).appendChild(l);
    return l;
  }

  function applyTheme() {
    document.body.setAttribute('data-theme', theme);
    buildBoard();
    paint();
    paintSettings();
    paintCard();
  }

  /* Each theme is chosen by looking at its own bit of board with the pieces on it. */
  function paintSettings() {
    var focused = document.activeElement && document.activeElement.name;
    var worth = focused && document.activeElement.value;
    $('home-themes').textContent = '';
    THEMES.forEach(function (x) {
      var l = option('home-themes', 'home-theme', x[0], x[0] === theme, 'theme', function (v) { theme = v; saveTheme(); applyTheme(); });
      var m = element('span', 'sample', '');
      m.setAttribute('data-theme', x[0]);
      m.setAttribute('aria-hidden', 'true');
      m.innerHTML = '<i class="light">' + drawing('n', 'w') + '</i><i class="dark">' + drawing('q', 'w') +
        '</i><i class="light">' + drawing('k', 'b') + '</i><i class="dark">' + drawing('p', 'b') + '</i>';
      l.appendChild(m);
      l.appendChild(element('span', 'name', x[1]));
    });
    $('home-pieces').textContent = '';
    PIECE_SETS.forEach(function (x) {
      var l = option('home-pieces', 'home-set', x[0], x[0] === pieceSetName, 'set', function (v) { pieceSetName = v; saveTheme(); applyTheme(); });
      var m = element('span', 'sample-piece', '');
      m.setAttribute('aria-hidden', 'true');
      m.innerHTML = drawing('n', 'w', x[0]);
      l.appendChild(m);
      l.appendChild(element('span', 'name', x[1]));
    });
    $('home-figure').innerHTML = COVER_KNIGHT;
    if (focused === 'home-theme' || focused === 'home-set') {
      var i = cover.querySelector('input[name="' + focused + '"][value="' + worth + '"]');
      if (i) i.focus();
    }
  }

  function buildCover() {
    LEVELS.forEach(function (level, k) {
      var l = option('home-levels', 'home-level', String(level), false, 'level', function () {});
      var strength = element('span', 'strength', '');
      strength.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < LEVELS.length; i++) strength.appendChild(element('i', i <= k ? 'full' : '', ''));
      var r = window.Rivals && window.Rivals.of(level);
      if (r) {
        l.classList.add('with-face');
        l.appendChild(element('span', 'rival-portrait')).innerHTML = window.Rivals.portrait(level);
      }
      l.appendChild(element('span', 'name', r ? r.fullName : LEVEL_NAME[level]));
      l.appendChild(element('span', 'about', r ? r.difficulty : ABOUT_LEVEL[level]));
      l.appendChild(strength);
    });
    $('home-levels').addEventListener('change', paintCard);
    $('home-sound-box').hidden = !window.Sounds;
    if (window.Sounds) {
      $('home-sound').checked = window.Sounds.enabled();
      $('home-sound').addEventListener('change', function () { window.Sounds.activate(this.checked); paintSound(); });
    }
    paintSettings();
  }

  function checkRadio(fullName, worth) {
    var i = cover.querySelector('input[name="' + fullName + '"][value="' + worth + '"]');
    if (i) i.checked = true;
  }

  function checkedIn(fullName) {
    var i = cover.querySelector('input[name="' + fullName + '"]:checked');
    return i ? i.value : '';
  }

  /* Thumbnail of the saved game, from the side being played. */
  function paintResume() {
    var exists = game.moves.length > 0 && !isOver();
    $('home-resume').hidden = !exists;
    if (!exists) return;
    var rows = engine.fen().split(' ')[0].split('/');
    var list = [];
    rows.forEach(function (f, y) {
      var x = 0;
      f.split('').forEach(function (ch) {
        if (ch >= '1' && ch <= '8') {
          for (var n = 0; n < Number(ch); n++, x++) list.push({ x: x, y: y, svg: '' });
        } else {
          list.push({ x: x, y: y, svg: drawing(ch.toLowerCase(), ch === ch.toLowerCase() ? 'b' : 'w') });
          x++;
        }
      });
    });
    if (blackView()) list.reverse();
    $('home-mini').innerHTML = list.map(function (c) {
      return '<i class="' + ((c.x + c.y) % 2 ? 'dark' : 'light') + '">' + c.svg + '</i>';
    }).join('');
    $('home-summary').textContent = 'Level ' + LEVEL_NAME[game.level] + ' · you play ' +
      (game.human === 'w' ? 'white' : 'black') + ' · move ' + (Math.floor(game.moves.length / 2) + 1);
  }

  function onCover() { return !cover.hidden; }

  /* The card of the chosen rival. */
  function paintCard() {
    var f = $('home-card');
    var picked = document.querySelector('#home-levels input:checked');
    var r = window.Rivals && picked && window.Rivals.of(picked.value);
    f.hidden = !r;
    if (!r) return;
    f.textContent = '';
    f.appendChild(element('span', 'rival-portrait')).innerHTML = window.Rivals.portrait(r.level);
    var text = f.appendChild(element('div', ''));
    text.appendChild(element('p', 'rival-name', r.fullName + ' · ' + r.difficulty));
    text.appendChild(element('p', 'rival-motto', r.motto));
    text.appendChild(element('p', 'rival-set', r.pieceSet));
  }

  function showCover() {
    if (clock) clock.pause();
    $('home-clock').value = game.pace || 'none';
    dropDoubt();
    clearHint();
    cancelBot();
    cancelDrag();
    closePromotion();
    [resignDlg, newGameDlg, scoreDlg, zeroDlg, mistakesDlg].forEach(closeDialog);
    if (view !== null) goTo(game.moves.length);
    cover.hidden = false;
    document.body.classList.add('in-cover');
    checkRadio('home-level', String(game.level));
    checkRadio('home-color', colorSelect.value);
    homeWarnings.checked = warningsChk.checked;
    paintResume();
    paintSettings();
    paintCard();
    paintEntries();
    paintSound();
    window.scrollTo(0, 0);
  }

  function showBoard() {
    cover.hidden = true;
    document.body.classList.remove('in-cover');
    window.scrollTo(0, 0);
    paint();
    botTurn();
  }

  function enter() {
    App.go('board');
  }

  function begin() {
    levelSelect.value = checkedIn('home-level') || String(game.level);
    colorSelect.value = checkedIn('home-color') || 'w';
    var halfway = !isOver() && game.moves.some(function (j) { return j.color === game.human; });
    if (halfway) { openDialog(newGameDlg); $('new-no').focus(); return; }
    enter();
    newGame();
    paintScore();
  }

  window.addEventListener('hashchange', followAddress);
  $('btn-home').addEventListener('click', function () { App.go('home'); });
  $('home-two').addEventListener('click', function () { App.go('two'); });
  $('home-puzzles').addEventListener('click', function () { App.go('puzzles'); });
  $('home-progress').addEventListener('click', function () { App.go('progress'); });
  $('home-learn').addEventListener('click', function () { App.go('learn'); });
  $('puzzles-back').addEventListener('click', function () { App.go('home'); });
  $('puzzles-continue').addEventListener('click', function () { App.go('puzzle-' + firstWithout(0)); });
  document.addEventListener('click', function (e) {
    if (!window.Sounds || !e.target.closest || !e.target.closest('.btn-sound')) return;
    window.Sounds.activate(!window.Sounds.enabled());
    paintSound();
    play('button');
  });
  $('home-resume').addEventListener('click', enter);
  $('home-start').addEventListener('click', begin);
  $('new-yes').addEventListener('click', function () { if (onCover()) enter(); paintScore(); });
  /* If the user steps back on the cover, the selectors return to those of the game. */
  newGameDlg.addEventListener('close', function () {
    if (onCover()) levelSelect.value = String(game.level);
  });
  homeWarnings.addEventListener('change', function () {
    warningsChk.checked = homeWarnings.checked;
    switchWarnings();
  });
  document.addEventListener('click', function (e) {
    if (window.Sounds && e.target.closest &&
      e.target.closest('.cover button, .cover input, .actions button, #btn-home, .screen button:not(.square):not(.btn-sound)')) window.Sounds.button();
  });

  /* ------------------------------------------------------------------ */
  /* Loose board: the same drawing, for puzzles, two players and review */
  /* ------------------------------------------------------------------ */

  function play(fullName) { if (window.Sounds) { try { window.Sounds[fullName](); } catch (x) { /* no sound */ } } }

  function soundOf(m, j, onMate) {
    var e = m.status();
    play(e.over ? (e.reason === 'mate' ? (onMate || 'win') : 'draw') : e.check ? 'check' : j.promotion ? 'promote'
      : j.piece === 'k' && Math.abs(file(j.to) - file(j.from)) === 2 ? 'castling' : j.capture ? 'take' : 'move');
  }

  function moveOf(t) { return { from: t.slice(0, 2), to: t.slice(2, 4), promotion: t.charAt(4) || null }; }

  function mini(fen, op) {
    op = op || {};
    var m = createEngine();
    m.loadFEN(fen);
    var boardMap = pieces(m), box = element('span', 'mini-pos', ''), markup = '';
    var u = op.lastMove ? [op.lastMove.from, op.lastMove.to] : [];
    for (var y = 0; y < 8; y++) {
      for (var x = 0; x < 8; x++) {
        var c = op.flipped ? 7 - x : x, f = op.flipped ? y : 7 - y;
        var n = 'abcdefgh'.charAt(c) + (f + 1), p = boardMap[n];
        markup += '<i class="' + ((c + f) % 2 ? 'light' : 'dark') + (u.indexOf(n) >= 0 ? ' last' : '') + '">' +
          (p ? drawing(p.piece, p.color) : '') + '</i>';
      }
    }
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = markup;
    return box;
  }

  function looseBoard(container, op) {
    op = op || {};
    var m = createEngine();
    if (op.fen) m.loadFEN(op.fen);
    var flipped = !!op.flipped, mover = op.mover || null, lastMove = null, chosenOne = null, focusSquare = null;
    var marks = {}, lines = [], sqs = {}, drg = null, skipClick = false, alive = true;
    var frame = element('div', 'frame loose', ''), el = element('div', 'board-loose', '');
    el.setAttribute('role', 'grid');
    el.setAttribute('aria-label', 'Chess board');
    frame.appendChild(el);
    container.appendChild(frame);

    function mount() {
      el.textContent = '';
      sqs = {};
      for (var y = 0; y < 8; y++) {
        var row = element('div', 'row', '');
        row.setAttribute('role', 'row');
        for (var x = 0; x < 8; x++) {
          var c = flipped ? 7 - x : x, f = flipped ? y : 7 - y;
          var n = 'abcdefgh'.charAt(c) + (f + 1);
          var b = document.createElement('button');
          b.type = 'button';
          b.setAttribute('role', 'gridcell');
          b.setAttribute('data-square', n);
          var inside = element('span', 'content', '');
          b.appendChild(inside);
          if (x === 0) b.appendChild(coordinate('row-n', String(f + 1)));
          if (y === 7) b.appendChild(coordinate('col-n', 'abcdefgh'.charAt(c)));
          row.appendChild(b);
          sqs[n] = { b: b, inside: inside, x: x, y: y, base: 'square ' + ((c + f) % 2 ? 'light' : 'dark') };
        }
        el.appendChild(row);
      }
    }

    function can() { return alive && mover && m.status().turn === mover; }
    function targets(from) { return m.legalMoves().filter(function (v) { return v.from === from; }); }

    function repaint() {
      var boardMap = pieces(m), e = m.status(), checkers = {}, ds = {};
      if (e.check) attackers(boardMap, e.turn).forEach(function (a) { checkers[a.at] = true; });
      if (chosenOne) targets(chosenOne).forEach(function (v) { ds[v.to] = true; });
      if (!focusSquare) focusSquare = flipped ? 'e7' : 'e2';
      Object.keys(sqs).forEach(function (n) {
        var c = sqs[n], p = boardMap[n], k = c.base, t = n + ', ' + (p ? pieceName(p.piece, p.color) : 'empty');
        c.inside.innerHTML = p ? drawing(p.piece, p.color) : '';
        if (p) k += ' occupied';
        if (can() && p && p.color === mover) k += ' own';
        if (lastMove && (lastMove.from === n || lastMove.to === n)) { k += ' last'; t += ', last move'; }
        if (chosenOne === n) { k += ' selected'; t += ', selected'; }
        if (ds[n]) { k += ' target'; t += p ? ', you can capture here' : ', you can move here'; }
        if (e.check && p && p.piece === 'k' && p.color === e.turn) { k += ' check'; t += ', in check'; }
        if (checkers[n]) { k += ' attacker'; t += ', gives check'; }
        if (marks[n]) { k += ' ' + marks[n]; t += ', highlighted'; }
        c.b.className = k;
        c.b.setAttribute('aria-label', t);
        c.b.tabIndex = n === focusSquare ? 0 : -1;
      });
      var older = frame.querySelector('.arrows');
      if (older) older.remove();
      if (lines.length) {
        var svg = lines.map(function (l) {
          var a = sqs[l[0]], z = sqs[l[1]];
          /* The tip reaches the center of the square and shows where it is heading. */
          var x1 = a.x + 0.5, y1 = a.y + 0.5, x2 = z.x + 0.5, y2 = z.y + 0.5;
          var long = Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1)) || 1;
          var ux = (x2 - x1) / long, uy = (y2 - y1) / long;
          var px = x2 + ux * 0.2, py = y2 + uy * 0.2, bx = px - ux * 0.5, by = py - uy * 0.5;
          return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + bx + '" y2="' + by + '"/><polygon stroke="none" points="' +
            px + ',' + py + ' ' + (bx - uy * 0.3) + ',' + (by + ux * 0.3) + ' ' + (bx + uy * 0.3) + ',' + (by - ux * 0.3) + '"/>';
        }).join('');
        frame.insertAdjacentHTML('beforeend', '<svg class="arrows" viewBox="0 0 8 8" aria-hidden="true">' + svg + '</svg>');
      }
    }

    function slide(j) {
      var a = sqs[j.from], z = sqs[j.to], s = z && z.inside.firstChild;
      if (idle() || !a || !s || !s.animate) return;
      var p = a.b.getBoundingClientRect(), q = z.b.getBoundingClientRect();
      s.animate([{ transform: 'translate(' + (p.left - q.left) + 'px,' + (p.top - q.top) + 'px)' }, { transform: 'translate(0,0)' }],
        { duration: 180, easing: 'ease-out' });
    }

    function perform(spec, animated) {
      var capture = pieces(m)[spec.to];
      var piece = pieces(m)[spec.from].piece;
      if (!m.playMove(spec)) return;
      chosenOne = null;
      marks = {};
      lines = [];
      lastMove = spec;
      focusSquare = spec.to;
      repaint();
      if (animated) slide(spec);
      if (op.onMove) {
        op.onMove({ from: spec.from, to: spec.to, promotion: spec.promotion || null, fen: m.fen(), piece: piece,
          capture: capture ? capture.piece : (piece === 'p' && spec.from[0] !== spec.to[0] ? 'p' : null) });
      }
    }

    function attempt(from, to, animated) {
      var v = targets(from).filter(function (x) { return x.to === to; });
      if (!v.length) return false;
      if (v.length === 1) { perform(v[0], animated); return true; }
      var box = $('promote-options'), color = mover;
      box.textContent = '';
      promotionAsk = null;
      ['q', 'r', 'b', 'n'].forEach(function (p) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('data-piece', p);
        b.innerHTML = drawing(p, color) + '<span>' + NAMES[p].charAt(0).toUpperCase() + NAMES[p].slice(1) + '</span>';
        b.addEventListener('click', function () {
          closeDialog(promoteDlg);
          perform({ from: from, to: to, promotion: p }, animated);
        });
        box.appendChild(b);
      });
      openDialog(promoteDlg);
      box.firstChild.focus();
      return true;
    }

    function press(n) {
      focusSquare = n;
      if (!can()) return;
      var p = pieces(m)[n];
      if (chosenOne && chosenOne !== n && attempt(chosenOne, n, true)) return;
      if (p && p.color === mover) chosenOne = chosenOne === n ? null : n;
      else { if (chosenOne) play('notAllowed'); chosenOne = null; }
      repaint();
    }

    function nameOf(t) { var b = t && t.closest && t.closest('[data-square]'); return b && el.contains(b) ? b.getAttribute('data-square') : null; }

    el.addEventListener('click', function (e) {
      var n = nameOf(e.target);
      if (skipClick) { skipClick = false; return; }
      if (n) press(n);
    });
    function playMove(e) {
      if (!drg || e.pointerId !== drg.id) return;
      if (!drg.f) {
        if (Math.abs(e.clientX - drg.x) + Math.abs(e.clientY - drg.y) < 6) return;
        var sizePx = sqs[drg.n].b.getBoundingClientRect().width;
        drg.f = element('div', 'ghost', '');
        drg.f.style.width = drg.f.style.height = sizePx + 'px';
        drg.f.innerHTML = sqs[drg.n].inside.innerHTML;
        document.body.appendChild(drg.f);
        chosenOne = drg.n;
        repaint();
        sqs[drg.n].b.classList.add('dragged');
      }
      var middle = parseFloat(drg.f.style.width) / 2;
      drg.f.style.transform = 'translate(' + (e.clientX - middle) + 'px,' + (e.clientY - middle) + 'px)';
    }
    function release(e) {
      if (!drg || e.pointerId !== drg.id) return;
      var a = drg;
      over();
      if (!a.f || e.type === 'pointercancel') return;
      skipClick = true;
      window.setTimeout(function () { skipClick = false; }, 0);
      var n = nameOf(document.elementFromPoint(e.clientX, e.clientY));
      if (!n || n === a.n || !attempt(a.n, n, false)) repaint();
    }
    function over() {
      if (drg && drg.f) drg.f.remove();
      drg = null;
      window.removeEventListener('pointermove', playMove);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    }
    el.addEventListener('pointerdown', function (e) {
      var n = nameOf(e.target), p = n && pieces(m)[n];
      if (e.button || !can() || !p || p.color !== mover) return;
      over();
      drg = { n: n, x: e.clientX, y: e.clientY, id: e.pointerId };
      window.addEventListener('pointermove', playMove);
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
    });
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
    el.addEventListener('keydown', function (e) {
      var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (e.key === 'Escape' && chosenOne) { chosenOne = null; repaint(); e.preventDefault(); return; }
      var n = nameOf(e.target);
      if (!d || !n) return;
      e.preventDefault();
      var x = Math.max(0, Math.min(7, sqs[n].x + d[0])), y = Math.max(0, Math.min(7, sqs[n].y + d[1]));
      focusSquare = Object.keys(sqs).filter(function (k) { return sqs[k].x === x && sqs[k].y === y; })[0];
      repaint();
      sqs[focusSquare].b.focus();
    });

    mount();
    repaint();
    return {
      frame: frame,
      put: function (fen, u, o) {
        o = o || {};
        m.loadFEN(fen);
        lastMove = u || null;
        chosenOne = null;
        marks = {};
        lines = [];
        if (o.mover !== undefined) mover = o.mover;
        if (o.flipped !== undefined && !!o.flipped !== flipped) { flipped = !!o.flipped; focusSquare = null; mount(); }
        repaint();
        if (o.animateMove && u) slide(u);
      },
      mark: function (list, cls) { marks = {}; (list || []).forEach(function (n) { marks[n] = cls || 'hint'; }); repaint(); },
      arrows: function (list) { lines = list || []; repaint(); },
      clear: function () { alive = false; over(); frame.remove(); }
    };
  }

  /* ------------------------------------------------------------------ */
  /* Clock                                                              */
  /* ------------------------------------------------------------------ */

  var clock = null;       /* the one for the game against the bot */
  var twoClock = null;    /* the one for the two-player game */
  var noteTwo = null;  /* saves its time when the page is closed */
  var finalMedals = [];     /* the ones earned at the end of the game against the bot */

  function paceOf(id) {
    if (!window.Clock) return null;
    return window.Clock.paces.filter(function (r) { return r.id === id && (r.white || r.black); })[0] || null;
  }

  function clockPicker(sel, chosen) {
    if (!window.Clock) return;
    window.Clock.paces.forEach(function (r) {
      var o = element('option', '', r.id === 'none' ? r.fullName : r.id + ' ' + r.fullName);
      o.value = r.id;
      o.title = r.detail;
      sel.appendChild(o);
    });
    sel.value = chosen || 'none';
  }

  /* A new one already running, or the saved one, which comes back paused. */
  function createClock(pace, saved, onChange, onRunOut) {
    var r = paceOf(pace);
    if (!r) return null;
    var self = window.Clock.create({
      white: r.white, black: r.black, increment: r.increment,
      onChange: function () { if (self) onChange(self); },
      onRunOut: function (c) { if (self) onRunOut(self, c); }
    });
    self.increment = r.increment;
    window.setTimeout(function () { onChange(self); }, 0);
    if (saved) {
      self.restore({ white: saved.white, black: saved.black, turn: saved.turn, paused: true, ranOut: saved.ranOut });
    } else self.begin('w');
    return self;
  }

  function timeLeft(r, color) {
    var e = r.status();
    return color === 'w' ? e.white : e.black;
  }

  function outOfTime(r, color) { return !!r && !r.status().paused && timeLeft(r, color) === 0; }

  /* A move was made: the other side's clock runs. If paused, moving resumes it. */
  function clockRuns(r, over, stillPaused) {
    if (!r) return;
    var stopped = r.status().paused;
    if (stopped) r.carryOn();
    r.press();
    if (over || (stopped && stillPaused)) r.pause();
  }

  /* After an undo the turn changes, but the time spent does not come back. */
  function clockTurn(r, turn) {
    if (!r) return;
    var e = r.status();
    e.turn = turn;
    e.ranOut = null;
    r.restore(e);
  }

  function clockDigits(s) {
    if (s < 10) return '0:0' + (Math.floor(s * 10) / 10).toFixed(1);
    var t = Math.ceil(s);
    return Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60);
  }

  function clockCard(color, fullName, onPress) {
    var b = makeButton('', onPress, 'clock');
    b.setAttribute('data-color', color);
    b.setAttribute('data-name', fullName);
    return b;
  }

  function setDigits(b, r) {
    var c = b.getAttribute('data-color'), e = r.status(), s = timeLeft(r, c);
    /* Once the game is over only the digits stay: no pause and no button. */
    var ended = b.parentNode && b.parentNode.id === 'play-clocks' ? b.parentNode.hasAttribute('data-over') : isOver();
    var stopped = !ended && e.paused && e.turn === c;
    var running = !ended && !e.paused && !e.ranOut && e.turn === c;
    b.disabled = ended;
    var text = (b.getAttribute('data-show') ? b.getAttribute('data-show') + ' ' : '') + clockDigits(s) + (stopped ? ' II' : '');
    if (b.textContent !== text) b.textContent = text;
    b.className = 'clock' + (running ? ' running' : '') + (stopped ? ' paused' : '') + (s < 10 ? ' low' : '');
    b.setAttribute('aria-label', 'Clock, ' + b.getAttribute('data-name') + ': ' + clockDigits(s) + (stopped ? ', paused. Press to continue.' : ''));
    b.title = stopped ? 'Paused. Press to continue.' : '';
  }

  function paintClocks() {
    if (!clock) return;
    Array.prototype.forEach.call(document.querySelectorAll('.captures .clock'), function (b) { setDigits(b, clock); });
  }

  function releaseClock() {
    if (clock) clock.pause();
    clock = null;
    document.body.classList.remove('with-clock');
  }

  function mountClock(saved) {
    releaseClock();
    clock = createClock(game.pace, saved, function (r) {
      if (clock && r !== clock) return;
      paintClocks();
      if (clock) save();
    }, function (r, c) {
      window.setTimeout(function () { if (r === clock) timeIsUp(c); }, 0);
    });
    document.body.classList.toggle('with-clock', !!clock);
  }

  function releaseTwoClock() {
    if (twoClock) twoClock.pause();
    if (noteTwo) noteTwo();
    twoClock = null;
    noteTwo = null;
    $('play-clocks').textContent = '';
  }

  /* Whoever runs out of time loses, unless the opponent cannot give mate. */
  function byTime(color, m) {
    var opponent = color === 'w' ? 'b' : 'w';
    var boardMap = pieces(m);
    var theirs = Object.keys(boardMap).map(function (k) { return boardMap[k]; })
      .filter(function (p) { return p.color === opponent && p.piece !== 'k'; });
    var draw = !theirs.length || (theirs.length === 1 && (theirs[0].piece === 'b' || theirs[0].piece === 'n'));
    return { result: draw ? 'draw' : opponent === 'w' ? 'white' : 'black', reason: 'time' };
  }

  function timeIsUp(color) {
    if (isOver()) return;
    dropDoubt();
    clearHint();
    cancelBot();
    cancelDrag();
    closePromotion();
    closeDialog(resignDlg);
    game.time = color;
    selection = null;
    notice = null;
    finalHidden = false;
    countGame();
    save();
    paint();
    var r = byTime(color, engine).result;
    var youWin = r === (game.human === 'w' ? 'white' : 'black');
    play(r === 'draw' ? 'draw' : youWin ? 'win' : 'lose');
    if (youWin) celebrate();
    announce(result().heading + '. ' + result().reason);
  }

  /* With little time left, the bot thinks and waits less. */
  function hurryBot(normal) {
    if (!clock) return normal;
    var s = timeLeft(clock, game.human === 'w' ? 'b' : 'w');
    return Math.max(20, Math.round(Math.min(normal, s * 1000 / 30 + clock.increment * 500)));
  }

  function medalCard(list) {
    var box = element('div', 'achievements', '');
    box.setAttribute('role', 'status');
    box.appendChild(element('small', '', list.length > 1 ? 'Achievements earned' : 'Achievement earned'));
    list.slice(0, 3).forEach(function (l) {
      var rank = element('span', 'achievement-row', '');
      rank.innerHTML = '<svg class="medal" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="ribbon" d="M7 2h4l2 7H9zM13 2h4l-2 7h-4z"/><circle cx="12" cy="15.5" r="6.5"/><path class="shine" d="m12 12 1 2.3 2.500.2-1.900 1.600.600 2.400-2.200-1.300-2.200 1.300.600-2.400-1.900-1.600 2.500-.2z"/></svg>';
      rank.appendChild(element('b', '', typeof l === 'string' ? l : (l.fullName || l.id || '')));
      box.appendChild(rank);
    });
    if (list.length > 3) box.appendChild(element('span', 'achievement-more', 'and ' + (list.length - 3) + ' more'));
    return box;
  }

  /* ------------------------------------------------------------------ */
  /* Finished games and achievements                                    */
  /* ------------------------------------------------------------------ */

  function archive(info) {
    if (!window.Archive || !window.Archive.save) return [];
    try {
      var r = window.Archive.save(info);
      return (r && r.achievements) || [];
    } catch (x) { return []; /* without the archive the game works the same */ }
  }

  function archiveBotGame() {
    var e = engine.status();
    var onClock = game.time ? byTime(game.time, engine) : null;
    var winning = onClock ? onClock.result : game.resigned ? (game.human === 'w' ? 'black' : 'white')
      : e.winner === 'w' ? 'white' : e.winner === 'b' ? 'black' : 'draw';
    rivalSays(winning === 'draw' ? 'draw' : winning === (game.human === 'w' ? 'white' : 'black') ? 'loses' : 'wins');
    finalMedals = archive({
      /* The easiest level the bot played at, as in the score. */
      mode: 'bot', level: game.lowest || game.level, human: game.human,
      result: winning,
      reason: onClock ? 'time' : game.resigned ? 'resignation' : e.reason,
      moves: game.moves.map(function (j) { return j.from + j.to + (j.promotion || ''); }),
      seconds: game.startedAt ? Math.round((Date.now() - game.startedAt) / 1000) : 0,
      hints: game.hints || 0, undone: game.undone || 0
    });
  }

  /* ------------------------------------------------------------------ */
  /* Standalone play screen and puzzles                                 */
  /* ------------------------------------------------------------------ */

  var loose = null;   /* the board of the play screen */
  var serial = 0;       /* invalidates pending waits when the screen changes */

  function makeButton(text, onPress, cls) {
    var b = element('button', cls || '', text);
    b.type = 'button';
    b.addEventListener('click', onPress);
    return b;
  }

  function buttons(box, list) {
    var el = $(box);
    el.textContent = '';
    list.forEach(function (b) { if (b) el.appendChild(b); });
  }

  function say(text) { $('play-status').textContent = text; }

  function prepareGame(heading, back) {
    releaseTwoClock();
    serial++;
    if (loose) loose.clear();
    loose = null;
    $('screen-play').classList.remove('setup');
    $('play-title').textContent = heading;
    $('play-back').onclick = function () { App.go(back); };
    buttons('play-extra', []);
    buttons('play-buttons', []);
  }

  var PUZZLES_KEY = 'chessbot.puzzles.v1';
  var solvedIds = null;

  function readSolved() {
    if (!solvedIds) {
      try { solvedIds = JSON.parse(storage().getItem(PUZZLES_KEY)) || {}; } catch (x) { solvedIds = {}; }
    }
    return solvedIds;
  }

  function firstWithout(from) {
    var l = window.Puzzles.list, r = readSolved();
    for (var i = 0; i < l.length; i++) { var k = (from + i) % l.length; if (!r[l[k].id]) return k; }
    return 0;
  }

  function solvedCount() {
    var r = readSolved();
    return window.Puzzles.list.filter(function (x) { return r[x.id]; }).length;
  }

  function paintPuzzles() {
    var box = $('puzzles-list'), l = window.Puzzles.list, r = readSolved();
    box.textContent = '';
    $('puzzles-count').textContent = solvedCount() + ' of ' + l.length + ' solved';
    [1, 2, 3].forEach(function (n) {
      box.appendChild(element('h3', '', 'Mate in ' + n));
      var grid = element('div', 'grid', ''), k = 0;
      l.forEach(function (puzzle, i) {
        if (puzzle.mate !== n) return;
        k++;
        var black = puzzle.fen.split(' ')[1] === 'b';
        var b = makeButton('', function () { App.go('puzzle-' + i); }, 'puzzle' + (r[puzzle.id] ? ' done' : ''));
        b.setAttribute('aria-label', 'Puzzle ' + k + ', mate in ' + n + (r[puzzle.id] ? ', solved' : ''));
        b.appendChild(mini(puzzle.fen, { flipped: black }));
        b.appendChild(element('span', '', r[puzzle.id] ? 'Solved' : 'Puzzle ' + k));
        grid.appendChild(b);
      });
      box.appendChild(grid);
    });
  }

  function playPuzzle(i) {
    var puzzle = window.Puzzles.list[i];
    if (!puzzle) { App.go('puzzles'); return; }
    var turn = puzzle.fen.split(' ')[1] === 'b' ? 'b' : 'w';
    var who = turn === 'w' ? 'white' : 'black';
    var fen = puzzle.fen, remaining = puzzle.mate, misses = 0, usedHint = false, step = 0, isDone = false;
    prepareGame('Mate in ' + puzzle.mate, 'puzzles');
    var mine = serial;
    function request() { return (turn === 'w' ? 'White' : 'Black') + ' to play. Mate in ' + remaining + (remaining === 1 ? ' move.' : ' moves.'); }
    function paintFooter() {
      buttons('play-buttons', [
        isDone ? null : makeButton('Hint', function () { giveHint(); }),
        makeButton('Retry', function () { playPuzzle(i); }),
        makeButton('Next puzzle', function () { App.go('puzzle-' + firstWithout(i + 1)); }, isDone ? 'primary' : '')
      ]);
    }
    function giveHint() {
      if (isDone || loose === null) return;
      var m = createEngine();
      m.loadFEN(fen);
      var right = m.legalMoves().filter(function (v) { return window.Puzzles.probe(fen, v, remaining).works; })[0];
      if (!right) return;
      usedHint = true;
      step++;
      loose.mark(step > 1 ? [right.from, right.to] : [right.from], 'hint');
      say(step > 1 ? 'Hint: from ' + right.from + ' to ' + right.to + '.' : 'Hint: move the highlighted piece.');
    }
    loose = looseBoard($('play-board'), {
      fen: fen, flipped: turn === 'b', mover: turn,
      onMove: function (j) {
        var r = window.Puzzles.probe(fen, { from: j.from, to: j.to, promotion: j.promotion }, remaining);
        var m = createEngine();
        m.loadFEN(j.fen);
        if (!r.works) {
          misses++;
          play('notAllowed');
          say('That move does not mate in time. No problem: try again.');
          window.setTimeout(function () {
            if (mine !== serial) return;
            loose.put(fen, null, {});
            if (misses > 1) giveHint();
          }, 800);
          return;
        }
        if (r.ended) {
          isDone = true;
          readSolved()[puzzle.id] = { misses: misses, hint: usedHint };
          try { storage().setItem(PUZZLES_KEY, JSON.stringify(solvedIds)); } catch (x) { /* no storage */ }
          if (window.Archive && window.Archive.puzzleSolved) {
            try {
              var earnedNow = window.Archive.puzzleSolved(puzzle.id, { misses: misses, hint: usedHint });
              if (earnedNow && earnedNow.length) buttons('play-extra', [medalCard(earnedNow)]);
            } catch (x) { /* it works anyway */ }
          }
          play('win');
          celebrate(loose.frame);
          say('Checkmate! Puzzle solved' + (misses || usedHint ? '.' : ' on the first try.'));
          paintFooter();
          return;
        }
        soundOf(m, j);
        step = 0;
        say('Good! Your opponent replies.');
        window.setTimeout(function () {
          if (mine !== serial) return;
          var d = window.Puzzles.defend(j.fen, remaining - 1);
          var eaten = pieces(m)[d.to];
          var piece = pieces(m)[d.from].piece;
          m.playMove(d);
          remaining--;
          fen = m.fen();
          loose.put(fen, d, { animateMove: true });
          soundOf(m, { from: d.from, to: d.to, promotion: d.promotion, piece: piece, capture: eaten }, 'lose');
          say('Good! ' + request());
        }, 650);
      }
    });
    say(request());
    paintFooter();
  }

  /* ------------------------------------------------------------------ */
  /* Two players on the same device                                     */
  /* ------------------------------------------------------------------ */

  var TWO_KEY = 'chessbot.two.v1';

  function readTwo() {
    try {
      var d = JSON.parse(storage().getItem(TWO_KEY));
      if (d && Array.isArray(d.moves) && Array.isArray(d.names)) return d;
    } catch (x) { /* no game */ }
    return null;
  }

  function saveTwo(d) {
    try { storage().setItem(TWO_KEY, JSON.stringify(d)); } catch (x) { /* no storage */ }
  }

  function prepareTwo(before) {
    prepareGame('Two players', 'home');
    $('screen-play').classList.add('setup');
    window.scrollTo(0, 0);
    loose = looseBoard($('play-board'), { fen: createEngine().fen() });
    say('Write your names if you like.');
    var fields = ['white', 'black'].map(function (c, i) {
      var l = element('label', 'field', (c === 'white' ? 'White' : 'Black') + ' player');
      var input = document.createElement('input');
      input.id = 'two-' + c;
      input.maxLength = 16;
      input.autocomplete = 'off';
      input.value = before ? before.names[i] : '';
      l.appendChild(input);
      return l;
    });
    var g = element('label', 'home-tick', '');
    var box = document.createElement('input');
    box.type = 'checkbox';
    box.id = 'two-flip';
    box.checked = before ? before.flip : true;
    g.appendChild(box);
    g.appendChild(document.createTextNode(' Flip after every move'));
    var begin = makeButton('Start', startTwo, 'primary');
    var cr = null;
    if (window.Clock) {
      cr = element('label', 'field', 'Clock');
      var choose = document.createElement('select');
      choose.id = 'two-clock';
      clockPicker(choose, before && before.pace);
      cr.appendChild(choose);
    }
    buttons('play-extra', [fields[0], fields[1], g, cr, begin]);
    function startTwo() {
      var d = { names: [$('two-white').value.trim(), $('two-black').value.trim()], flip: box.checked,
        turnAround: false, moves: [], over: null, startedAt: Date.now(), undone: 0, archived: false,
        pace: $('two-clock') ? $('two-clock').value : 'none', clock: null };
      saveTwo(d);
      playTwo(d);
    }
  }

  function playTwo(d) {
    prepareGame('Two players', 'home');
    var m, san, achievements = [];
    function rebuild() {
      m = createEngine();
      san = [];
      d.moves.forEach(function (t) { var mv = moveOf(t); san.push(m.notation(findLegal(m, mv) || mv)); m.playMove(mv); });
    }
    function who(color) { return d.names[color === 'w' ? 0 : 1] || (color === 'w' ? 'White' : 'Black'); }
    function flipped() { return d.flip ? (m.status().turn === 'b' && !m.status().over) !== d.turnAround : d.turnAround; }
    function final() {
      var e = m.status();
      if (d.over) return d.over;
      return e.over ? { result: e.winner === 'w' ? 'white' : e.winner === 'b' ? 'black' : 'draw', reason: e.reason } : null;
    }
    var REASON = { mate: 'by checkmate', resignation: 'by resignation', stalemate: 'by stalemate', repetition: 'by repetition',
      fifty: 'by the 50-move rule', material: 'because nobody can give mate', agreement: 'by agreement', time: 'on time' };
    function repaint(lastAnimated) {
      if (!final()) achievements = [];
      var e = m.status(), f = final();
      if (!!d.isOver !== !!f) { d.isOver = !!f; saveTwo(d); }
      var u = d.moves.length ? moveOf(d.moves[d.moves.length - 1]) : null;
      loose.put(m.fen(), u, { mover: f ? null : e.turn, flipped: flipped() });
      if (f) {
        say(f.result === 'draw' ? 'Draw ' + (f.reason === 'time' ? 'on time: there are no pieces left to give mate' : REASON[f.reason] || 'agreement') + '.'
          : who(f.result === 'white' ? 'w' : 'b') + ' wins ' + (REASON[f.reason] || '') + '!');
      } else {
        say((e.check ? 'Check! ' : '') + 'Turn: ' + who(e.turn) + (d.names[e.turn === 'w' ? 0 : 1] ? (e.turn === 'w' ? ' (white)' : ' (black)') : '') + '.');
      }
      var list = element('p', 'two-scoresheet', '');
      list.textContent = san.map(function (s, i) { return (i % 2 ? '' : (i / 2 + 1) + '. ') + s; }).join(' ');
      buttons('play-extra', [achievements.length ? medalCard(achievements) : null, list]);
      var box = $('play-clocks');
      if (f) box.setAttribute('data-over', ''); else box.removeAttribute('data-over');
      if (twoClock) Array.prototype.forEach.call(box.children, function (b) { setDigits(b, twoClock); });
      footer();
    }
    function ask(text, proven) {
      say(text);
      buttons('play-buttons', [makeButton('Yes', proven), makeButton('No', function () { repaint(); }, 'primary')]);
    }
    function endGame() {
      var f = final();
      if (!f) return;
      if (twoClock) twoClock.pause();
      if (!d.archived) {
        d.archived = true;
        achievements = archive({ mode: 'two', level: null, human: null, result: f.result, reason: f.reason, moves: d.moves.slice(),
          seconds: Math.round((Date.now() - d.startedAt) / 1000), hints: 0, undone: d.undone });
      }
      saveTwo(d);
      repaint();
      if (f.result !== 'draw') celebrate(loose.frame);
    }
    function flipBox() {
      var l = element('label', 'home-tick flip-always', '');
      var c = document.createElement('input');
      c.type = 'checkbox';
      c.id = 'two-flip-always';
      c.checked = d.flip;
      c.addEventListener('change', function () { d.flip = c.checked; d.turnAround = false; saveTwo(d); repaint(); });
      l.appendChild(c);
      l.appendChild(document.createTextNode(' Flip after every move'));
      return l;
    }
    function footer() {
      var f = final();
      buttons('play-buttons', [
        d.over && d.over.reason === 'time' ? null : makeButton('Undo', function () {
          if (!d.over && !d.moves.length) return;
          if (!d.over) d.moves.pop();
          d.over = null;
          d.undone++;
          saveTwo(d);
          rebuild();
          clockTurn(twoClock, m.status().turn);
          repaint();
        }),
        makeButton('Flip board', function () { d.turnAround = !d.turnAround; saveTwo(d); repaint(); }),
        f ? null : makeButton('Offer a draw', function () {
          var t = m.status().turn;
          ask(who(t) + ' offers a draw. Does ' + who(t === 'w' ? 'b' : 'w') + ' accept?', function () {
            d.over = { result: 'draw', reason: 'agreement' };
            play('draw');
            repaint();
            endGame();
          });
        }),
        f ? null : makeButton('Resign', function () {
          var t = m.status().turn;
          ask('Does ' + who(t) + ' resign?', function () {
            d.over = { result: t === 'w' ? 'black' : 'white', reason: 'resignation' };
            play('win');
            repaint();
            endGame();
          });
        }),
        makeButton('New game', function () {
          if (final() || !d.moves.length) prepareTwo(d);
          else ask('Leave this game and start another one?', function () { prepareTwo(d); });
        }, f ? 'primary' : ''),
        flipBox()
      ]);
    }
    rebuild();
    loose = looseBoard($('play-board'), {
      fen: m.fen(), flipped: flipped(),
      onMove: function (j) {
        var mv = { from: j.from, to: j.to, promotion: j.promotion };
        if (outOfTime(twoClock, m.status().turn)) return;
        san.push(m.notation(findLegal(m, mv)));
        m.playMove(mv);
        d.moves.push(j.from + j.to + (j.promotion || ''));
        clockRuns(twoClock, m.status().over, false);
        saveTwo(d);
        soundOf(m, j);
        var mine = serial;
        /* A moment to see the move before flipping. */
        window.setTimeout(function () {
          if (mine !== serial) return;
          repaint();
          endGame();
        }, d.flip ? 450 : 0);
      }
    });
    repaint();
    /* If the page was closed right at the end, the game is archived now. */
    if (final() && !d.archived) endGame();
    var isMine = serial;
    twoClock = final() && !d.clock ? null : createClock(d.pace, d.clock, function (r) {
      if (isMine !== serial) return;
      Array.prototype.forEach.call($('play-clocks').children, function (b) { setDigits(b, r); });
      d.clock = r.status();
      saveTwo(d);
    }, function (r, c) {
      window.setTimeout(function () {
        if (isMine !== serial || final()) return;
        d.over = byTime(c, m);
        play(d.over.result === 'draw' ? 'draw' : 'win');
        closeDialog(promoteDlg);
        repaint();
        endGame();
      }, 0);
    });
    if (!twoClock) return;
    noteTwo = function () { d.clock = twoClock.status(); saveTwo(d); };
    ['w', 'b'].forEach(function (c) {
      var b = clockCard(c, who(c), function () { if (!final()) twoClock.carryOn(); });
      b.setAttribute('data-show', who(c));
      $('play-clocks').appendChild(b);
      setDigits(b, twoClock);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Review of a game saved in the archive                              */
  /* ------------------------------------------------------------------ */

  var inReview = null;

  var calculation = null, chart = null;   /* the review curve */

  function toLetters(j) { return j.from + j.to + (j.promotion || ''); }

  function openingName(list) {
    var a = window.Openings && window.Openings.fullName(list);
    return a ? a.fullName : '';
  }

  function releaseCurve() {
    if (calculation) calculation.halt();
    if (chart) chart.clear();
    calculation = chart = null;
    $('screen-play').classList.remove('in-review');
  }

  function showChart() {
    App.review({ mode: 'bot', level: game.level, human: game.human, moves: game.moves.map(toLetters), back: 'board' });
  }

  function showReview() {
    if (!inReview) { App.go('home'); return; }
    prepareGame('Review', inReview.back || (window.ProgressScreen ? 'progress' : 'home'));
    $('screen-play').classList.add('in-review');
    var fens = [], mvs = [], san = [], m = createEngine(), k = 0;
    fens.push(m.fen());
    (inReview.moves || []).forEach(function (t) {
      var mv = moveOf(t), legal = findLegal(m, mv);
      if (!legal) return;
      san.push(m.notation(legal));
      m.playMove(legal);
      mvs.push(legal);
      fens.push(m.fen());
    });
    var flipped = inReview.human === 'b';
    loose = looseBoard($('play-board'), { fen: fens[0], flipped: flipped });
    function go(n, animateMove) {
      k = Math.max(0, Math.min(mvs.length, n));
      loose.put(fens[k], mvs[k - 1], { animateMove: animateMove });
      /* Told as in the list and the chart: by number and side. */
      var total = Math.ceil(mvs.length / 2);
      say(k ? 'Move ' + Math.ceil(k / 2) + ', ' + (k % 2 ? 'white' : 'black') + ': ' + san[k - 1]
        : 'Starting position. ' + total + (total === 1 ? ' move.' : ' moves.'));
      if (chart) chart.mark(k);
      marks.forEach(function (b, i) { b.setAttribute('aria-current', i === k - 1 ? 'true' : 'false'); });
      var rank = k ? marks[k - 1].parentNode : sheets.firstChild;
      if (rank && (rank.offsetTop < sheets.scrollTop || rank.offsetTop + rank.offsetHeight > sheets.scrollTop + sheets.clientHeight)) {
        sheets.scrollTop = rank.offsetTop - sheets.clientHeight / 2;
      }
    }
    var letters = mvs.map(toLetters), marks = [];
    var fullName = openingName(letters);
    if (fullName) $('play-extra').appendChild(element('p', 'review-opening', fullName));
    var curve = element('div', 'review-curve');
    $('play-extra').appendChild(curve);
    var sheets = element('ol', 'review-list');
    sheets.setAttribute('aria-label', 'Move list');
    san.forEach(function (s, i) {
      if (i % 2 === 0) {
        var li = element('li');
        li.appendChild(element('span', 'num', (i / 2 + 1) + '.'));
        sheets.appendChild(li);
      }
      var b = makeButton(s, function () { go(i + 1); });
      sheets.lastChild.appendChild(b);
      marks.push(b);
    });
    if (san.length) $('play-extra').appendChild(sheets);
    buttons('play-buttons', [
      makeButton('Start', function () { go(0); }),
      makeButton('Previous', function () { go(k - 1); }),
      makeButton('Next', function () { go(k + 1, true); }, 'primary'),
      makeButton('End', function () { go(mvs.length); })
    ]);
    go(0);
    if (!window.Curve) return;
    curve.appendChild(element('p', 'review-wait', 'Working out who was ahead...'));
    var mine = serial;
    calculation = window.Curve.compute(letters, {
      onDone: function (info) {
        if (mine !== serial) return;
        curve.textContent = '';
        chart = window.Curve.render(curve, info, { human: inReview.human, current: k, onPress: function (i) { go(i); } });
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Addresses                                                          */
  /* ------------------------------------------------------------------ */

  var currentAddress = null;
  var openModule = null;

  function closeScreens() {
    releaseTwoClock();
    releaseCurve();
    serial++;
    if (loose) loose.clear();
    loose = null;
    if (openModule && openModule.shut) openModule.shut();
    openModule = null;
    ['puzzles', 'play', 'progress', 'learn'].forEach(function (n) { $('screen-' + n).hidden = true; });
    closeDialog(promoteDlg);
    document.body.classList.remove('in-screen');
  }

  function openScreen(n) {
    if (!onCover()) showCover();
    cover.hidden = true;
    $('screen-' + n).hidden = false;
    document.body.classList.add('in-cover', 'in-screen');
    window.scrollTo(0, 0);
  }

  /* The address is in charge: each screen has its own, and the back button works. */
  function followAddress() {
    var h = location.hash.slice(1);
    if (h === currentAddress) return;
    currentAddress = h;
    var onBoard = !document.body.classList.contains('in-cover');
    closeScreens();
    var modules = { progress: window.ProgressScreen, learn: window.LearnScreen };
    var puzzle = /^puzzle-(\d+)$/.exec(h);
    if (h === 'play') { if (!onBoard) showBoard(); }
    else if (h === 'puzzles' && window.Puzzles) { openScreen('puzzles'); paintPuzzles(); }
    else if (puzzle && window.Puzzles) { openScreen('play'); playPuzzle(Number(puzzle[1])); }
    else if (h === 'two') { openScreen('play'); var d = readTwo(); if (d) playTwo(d); else prepareTwo(); }
    else if (h === 'review' && inReview) { openScreen('play'); showReview(); }
    else if (modules[h]) { openScreen(h); openModule = modules[h]; openModule.openIn($('screen-' + h)); }
    else showCover();
  }

  var ADDRESS = { home: '', board: 'play' };

  var App = {
    go: function (fullName) {
      var h = ADDRESS[fullName] !== undefined ? ADDRESS[fullName] : fullName;
      if (location.hash.slice(1) !== h) location.hash = h;
      followAddress();
    },
    mini: mini,
    board: looseBoard,
    review: function (p) { inReview = p; currentAddress = null; App.go('review'); }
  };
  window.App = App;

  function paintSound() {
    var proven = !!(window.Sounds && window.Sounds.enabled());
    Array.prototype.forEach.call(document.querySelectorAll('.btn-sound'), function (b) {
      b.hidden = !window.Sounds;
      b.setAttribute('aria-pressed', proven ? 'true' : 'false');
      b.title = proven ? 'Sound on. Press to turn it off.' : 'Sound off. Press to turn it on.';
      b.setAttribute('aria-label', 'Sound');
      b.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9h4l5-4v14l-5-4H4z' +
        (proven ? 'M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12' : 'M16.5 9.5l5 5M21.5 9.5l-5 5') + '"/></svg>';
    });
    $('home-sound').checked = proven;
  }

  function paintEntries() {
    $('home-two').hidden = false;
    $('home-puzzles').hidden = !window.Puzzles;
    $('home-progress').hidden = !window.ProgressScreen;
    $('home-learn').hidden = !window.LearnScreen;
    var d = readTwo();
    $('two-sub').textContent = d && d.moves.length && !d.over && !d.isOver ? 'Continue your unfinished game' : 'On this same device';
    var h = window.Archive;
    if (h) {
      var medals = h.achievements();
      $('progress-sub').textContent = medals.filter(function (x) { return x.earned; }).length + ' of ' + medals.length + ' medals';
    }
    if (h && window.Lessons) $('learn-sub').textContent = h.lessons().length + ' of ' + window.Lessons.list.length + ' lessons';
    if (window.Puzzles) $('puzzles-sub').textContent = solvedCount() + ' of ' + window.Puzzles.list.length + ' mates solved';
  }

  /* ------------------------------------------------------------------ */
  /* Startup                                                            */
  /* ------------------------------------------------------------------ */

  clockPicker($('home-clock'), 'none');
  window.addEventListener('pagehide', function () {
    if (clock) save();
    if (noteTwo) noteTwo();
  });
  if (!recover()) {
    game.level = Number(levelSelect.value);
    var chosen = colorSelect.value;
    game.human = chosen === 'b' ? 'b' : 'w';
  }
  $('home-clock').value = game.pace || 'none';
  mountClock(game.savedClock);
  warningsChk.checked = readWarnings();
  readTheme();
  document.body.setAttribute('data-theme', theme);
  buildBoard();
  buildCover();
  paint();
  paintSound();
  if (location.hash === '#play') { currentAddress = 'play'; botTurn(); }
  else { showCover(); followAddress(); }
})();
