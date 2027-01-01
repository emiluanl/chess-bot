/*
 * Chess engine: complete rules and bot.
 *
 * Everything lives inside createEngine() on purpose: the interface copies the
 * text of this function (createEngine.toString()) to build the Worker, so it
 * cannot use anything defined outside it.
 *
 * 0x88 board: square = rank * 16 + file (a1 = 0, h8 = 119).
 * Piece: type (1..6) + 8 if it is black.
 * Move: from | to << 7 | promotion << 14 | flags << 17.
 */
function createEngine() {
  'use strict';

  var START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  var PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  var LETTERS = ' pnbrqk';
  var SYMBOLS = ['', '', 'N', 'B', 'R', 'Q', 'K'];
  var M_CAPTURE = 1, M_EN_PASSANT = 2, M_CASTLE = 4, M_DOUBLE = 8;

  var KNIGHT_JUMPS = [-33, -31, -18, -14, 14, 18, 31, 33];
  var DIAGONALS = [-17, -15, 15, 17];
  var STRAIGHTS = [-16, -1, 1, 16];
  var ALL_DIRS = [-17, -16, -15, -1, 1, 15, 16, 17];

  var MATE_SCORE = 30000;
  var MATE_THRESHOLD = 29000;
  var INF = 32000;
  var MAX_PLY = 96;

  var VALUE_MG = [0, 90, 320, 335, 490, 960, 0];
  var VALUE_EG = [0, 115, 300, 320, 530, 980, 0];
  var PHASE_WEIGHT = [0, 0, 1, 1, 2, 4, 0];

  var SQUARES = [];
  (function () {
    for (var f = 0; f < 8; f++) {
      for (var c = 0; c < 8; c++) SQUARES.push(f * 16 + c);
    }
  })();

  /* ------------------------------------------------------------------ */
  /* Piece-square tables (original, computed from simple criteria).     */
  /* ------------------------------------------------------------------ */

  var TABLE_MG = new Int16Array(16 * 128);
  var TABLE_EG = new Int16Array(16 * 128);

  (function () {
    var pawnMG = [0, 0, 2, 6, 14, 28, 55, 0];
    var pawnEG = [0, 0, 2, 8, 18, 34, 60, 0];
    var pawnFile = [-4, 0, 2, 8, 8, 2, 0, -4];

    function extras(kind, f, c) {
      /* r = rank seen from its own side (0 = first), f = file */
      var dc = Math.abs(c - 3.5) - 0.5;
      var df = Math.abs(f - 3.5) - 0.5;
      var centre = 3 - (dc + df) / 2; /* 3 in the center, 0 in the corner */
      var mj = 0, over = 0;
      if (kind === PAWN) {
        mj = pawnMG[f] + pawnFile[c];
        over = pawnEG[f];
        if ((c === 3 || c === 4) && f === 3) mj += 16;
        if ((c === 3 || c === 4) && f === 2) mj += 6;
        if ((c === 3 || c === 4) && f === 1) mj -= 14;
        if ((c === 5 || c === 6 || c === 7 || c <= 2) && f === 1) mj += 6;
      } else if (kind === KNIGHT) {
        mj = Math.round(centre * 18 - 30);
        over = Math.round(centre * 14 - 22);
        if (f === 0) mj -= 14;
        if (c === 0 || c === 7) mj -= 10;
        if (f >= 3 && f <= 5 && c >= 2 && c <= 5) mj += 8;
      } else if (kind === BISHOP) {
        mj = Math.round(centre * 8 - 12);
        over = Math.round(centre * 8 - 12);
        if (f === 0) mj -= 14;
        if (f === 1 && (c === 1 || c === 6)) mj += 14;
        if (f === 2 && (c === 2 || c === 5)) mj += 6;
        if (f === 3 && (c === 2 || c === 5 || c === 1 || c === 6)) mj += 8;
      } else if (kind === ROOK) {
        mj = c === 3 || c === 4 ? 8 : (c === 2 || c === 5 ? 3 : -3);
        if (f === 6) { mj += 16; over += 12; }
        if (f === 0 && (c === 0 || c === 7)) mj -= 8;
        if (f > 0 && f < 6 && (c === 0 || c === 7)) mj -= 5;
      } else if (kind === QUEEN) {
        mj = Math.round(centre * 4 - 6);
        over = Math.round(centre * 12 - 18);
        if (f === 0 && c !== 3) mj -= 6;
      } else if (kind === KING) {
        var byFile = [20, 32, 12, -10, -4, -8, 34, 22];
        if (f === 0) mj = byFile[c];
        else if (f === 1) mj = c <= 1 || c >= 6 ? 4 : -18;
        else mj = -30 - Math.min(f - 2, 3) * 12;
        over = Math.round(centre * 24 - 36);
      }
      return [mj, over];
    }

    for (var kind = PAWN; kind <= KING; kind++) {
      for (var f = 0; f < 8; f++) {
        for (var c = 0; c < 8; c++) {
          var e = extras(kind, f, c);
          var mj = VALUE_MG[kind] + e[0];
          var over = VALUE_EG[kind] + e[1];
          var whitePiece = f * 16 + c;
          var isBlack = (7 - f) * 16 + c;
          TABLE_MG[kind * 128 + whitePiece] = mj;
          TABLE_EG[kind * 128 + whitePiece] = over;
          TABLE_MG[(kind + 8) * 128 + isBlack] = -mj;
          TABLE_EG[(kind + 8) * 128 + isBlack] = -over;
        }
      }
    }
  })();

  /* ------------------------------------------------------------------ */
  /* Zobrist keys (two of 32 bits)                                      */
  /* ------------------------------------------------------------------ */

  var seed = 0x2545f491;
  function random32() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed | 0;
  }
  /*
   * The second key uses another generator. With the same one, each B key could
   * be derived from A (xorshift is linear) and checking both was useless.
   */
  var seedB = 0x6a09e667;
  function randomB32() {
    seedB = (seedB + 0x6d2b79f5) | 0;
    var t = Math.imul(seedB ^ (seedB >>> 15), 1 | seedB);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) | 0;
  }
  function randomKeys(n, generator) {
    var a = new Int32Array(n);
    for (var i = 0; i < n; i++) a[i] = generator();
    return a;
  }
  var ZA = randomKeys(16 * 128, random32), ZB = randomKeys(16 * 128, randomB32);
  var ZCA = randomKeys(16, random32), ZCB = randomKeys(16, randomB32);
  var ZEPA = randomKeys(8, random32), ZEPB = randomKeys(8, randomB32);
  var ZSA = random32(), ZSB = randomB32();

  var CASTLE_MASK = new Int8Array(128);
  CASTLE_MASK.fill(15);
  CASTLE_MASK[0] = 15 & ~2;
  CASTLE_MASK[4] = 15 & ~3;
  CASTLE_MASK[7] = 15 & ~1;
  CASTLE_MASK[112] = 15 & ~8;
  CASTLE_MASK[116] = 15 & ~12;
  CASTLE_MASK[119] = 15 & ~4;

  /* ------------------------------------------------------------------ */
  /* Game state                                                         */
  /* ------------------------------------------------------------------ */

  var board = new Int8Array(128);
  var tell = new Int8Array(16);
  var king = [4, 116];
  var turn = 0, castling = 0, epSquare = -1, clock = 0, fullMove = 1;
  var keyA = 0, keyB = 0;
  var sumMG = 0, sumEG = 0, phase = 0;
  var fromStart = true;

  /* Undo stack; sKeyA/B also keep the earlier positions. */
  var sMove = [], sCaptured = [], sCastling = [], sEp = [], sClock = [];
  var sKeyA = [], sKeyB = [];
  var stackHeight = 0;

  function put(s, p) {
    var i = p * 128 + s;
    board[s] = p;
    tell[p]++;
    sumMG += TABLE_MG[i];
    sumEG += TABLE_EG[i];
    phase += PHASE_WEIGHT[p & 7];
    keyA ^= ZA[i];
    keyB ^= ZB[i];
  }

  function clear(s) {
    var p = board[s];
    var i = p * 128 + s;
    board[s] = 0;
    tell[p]--;
    sumMG -= TABLE_MG[i];
    sumEG -= TABLE_EG[i];
    phase -= PHASE_WEIGHT[p & 7];
    keyA ^= ZA[i];
    keyB ^= ZB[i];
  }

  function attacked(s, byColor) {
    var color = byColor << 3;
    var t, p, i, d;
    var back = byColor === 0 ? -16 : 16;
    t = s + back - 1;
    if (!(t & 0x88) && board[t] === (PAWN | color)) return true;
    t = s + back + 1;
    if (!(t & 0x88) && board[t] === (PAWN | color)) return true;
    for (i = 0; i < 8; i++) {
      t = s + KNIGHT_JUMPS[i];
      if (!(t & 0x88) && board[t] === (KNIGHT | color)) return true;
      t = s + ALL_DIRS[i];
      if (!(t & 0x88) && board[t] === (KING | color)) return true;
    }
    for (i = 0; i < 4; i++) {
      d = DIAGONALS[i];
      for (t = s + d; !(t & 0x88); t += d) {
        p = board[t];
        if (p) {
          if (p === (BISHOP | color) || p === (QUEEN | color)) return true;
          break;
        }
      }
      d = STRAIGHTS[i];
      for (t = s + d; !(t & 0x88); t += d) {
        p = board[t];
        if (p) {
          if (p === (ROOK | color) || p === (QUEEN | color)) return true;
          break;
        }
      }
    }
    return false;
  }

  function inCheck() {
    return attacked(king[turn], turn ^ 1);
  }

  /* Can the side to move capture en passant on that square without leaving its king in check? */
  function hasLegalEp(step) {
    var victim = step + (turn ? 16 : -16);
    var ownKing = PAWN | (turn << 3);
    var foe = PAWN | ((turn ^ 1) << 3);
    if (board[victim] !== foe || board[step]) return false;
    for (var offset = -1; offset <= 1; offset += 2) {
      var origin = victim + offset;
      if ((origin & 0x88) || board[origin] !== ownKing) continue;
      board[origin] = 0;
      board[victim] = 0;
      board[step] = ownKing;
      var bad = attacked(king[turn], turn ^ 1);
      board[origin] = ownKing;
      board[victim] = foe;
      board[step] = 0;
      if (!bad) return true;
    }
    return false;
  }

  function perform(m) {
    var src = m & 127, a = (m >> 7) & 127, promo = (m >> 14) & 7, marks = m >> 17;
    var p = board[src];
    var captured = 0;

    sMove[stackHeight] = m;
    sCastling[stackHeight] = castling;
    sEp[stackHeight] = epSquare;
    sClock[stackHeight] = clock;
    sKeyA[stackHeight] = keyA;
    sKeyB[stackHeight] = keyB;

    if (epSquare >= 0) {
      keyA ^= ZEPA[epSquare & 7];
      keyB ^= ZEPB[epSquare & 7];
      epSquare = -1;
    }
    if (marks & M_EN_PASSANT) {
      var v = a + (turn ? 16 : -16);
      captured = board[v];
      clear(v);
    } else if (marks & M_CAPTURE) {
      captured = board[a];
      clear(a);
    }
    sCaptured[stackHeight] = captured;
    stackHeight++;

    clear(src);
    put(a, promo ? promo | (turn << 3) : p);

    if ((p & 7) === KING) {
      king[turn] = a;
      if (marks & M_CASTLE) {
        var rook = ROOK | (turn << 3);
        if (a > src) { clear(src + 3); put(src + 1, rook); }
        else { clear(src - 4); put(src - 1, rook); }
      }
    }

    var brandNew = castling & CASTLE_MASK[src] & CASTLE_MASK[a];
    if (brandNew !== castling) {
      keyA ^= ZCA[castling] ^ ZCA[brandNew];
      keyB ^= ZCB[castling] ^ ZCB[brandNew];
      castling = brandNew;
    }

    clock = (p & 7) === PAWN || captured ? 0 : clock + 1;
    if (turn === 1) fullMove++;
    turn ^= 1;
    keyA ^= ZSA;
    keyB ^= ZSB;

    if (marks & M_DOUBLE) {
      var step = (src + a) >> 1;
      if (hasLegalEp(step)) {
        epSquare = step;
        keyA ^= ZEPA[step & 7];
        keyB ^= ZEPB[step & 7];
      }
    }
  }

  function unmake() {
    stackHeight--;
    var m = sMove[stackHeight];
    var src = m & 127, a = (m >> 7) & 127, promo = (m >> 14) & 7, marks = m >> 17;
    turn ^= 1;
    var p = board[a];
    clear(a);
    put(src, promo ? PAWN | (turn << 3) : p);
    if ((p & 7) === KING) {
      king[turn] = src;
      if (marks & M_CASTLE) {
        var rook = ROOK | (turn << 3);
        if (a > src) { clear(src + 1); put(src + 3, rook); }
        else { clear(src - 1); put(src - 4, rook); }
      }
    }
    var captured = sCaptured[stackHeight];
    if (captured) put(marks & M_EN_PASSANT ? a + (turn ? 16 : -16) : a, captured);
    castling = sCastling[stackHeight];
    epSquare = sEp[stackHeight];
    clock = sClock[stackHeight];
    keyA = sKeyA[stackHeight];
    keyB = sKeyB[stackHeight];
    if (turn === 1) fullMove--;
  }

  /* "Pass the turn": only used by the search. */
  function makeNull() {
    sMove[stackHeight] = 0;
    sEp[stackHeight] = epSquare;
    sClock[stackHeight] = clock;
    sKeyA[stackHeight] = keyA;
    sKeyB[stackHeight] = keyB;
    stackHeight++;
    if (epSquare >= 0) {
      keyA ^= ZEPA[epSquare & 7];
      keyB ^= ZEPB[epSquare & 7];
      epSquare = -1;
    }
    clock = 0;
    turn ^= 1;
    keyA ^= ZSA;
    keyB ^= ZSB;
  }

  function unmakeNull() {
    stackHeight--;
    turn ^= 1;
    epSquare = sEp[stackHeight];
    clock = sClock[stackHeight];
    keyA = sKeyA[stackHeight];
    keyB = sKeyB[stackHeight];
  }

  /* ------------------------------------------------------------------ */
  /* Move generation                                                    */
  /* ------------------------------------------------------------------ */

  function addPawn(list, src, a, marks, tacticalOnly) {
    var rank = a >> 4;
    var base = src | (a << 7) | (marks << 17);
    if (rank === 0 || rank === 7) {
      list.push(base | (QUEEN << 14));
      if (!tacticalOnly) {
        list.push(base | (ROOK << 14));
        list.push(base | (BISHOP << 14));
        list.push(base | (KNIGHT << 14));
      }
    } else {
      list.push(base);
    }
  }

  /* Pseudo-legal moves. With tacticalOnly: captures and queen promotions. */
  function generate(list, tacticalOnly) {
    var i, j, s, t, p, kind, d, dirs, q;
    for (i = 0; i < 64; i++) {
      s = SQUARES[i];
      p = board[s];
      if (!p || (p >> 3) !== turn) continue;
      kind = p & 7;
      if (kind === PAWN) {
        var forward = turn ? -16 : 16;
        t = s + forward;
        if (!(t & 0x88) && !board[t]) {
          var promo = (t >> 4) === 0 || (t >> 4) === 7;
          if (!tacticalOnly || promo) addPawn(list, s, t, 0, tacticalOnly);
          if (!tacticalOnly && (s >> 4) === (turn ? 6 : 1) && !board[t + forward]) {
            list.push(s | ((t + forward) << 7) | (M_DOUBLE << 17));
          }
        }
        for (j = -1; j <= 1; j += 2) {
          t = s + forward + j;
          if (t & 0x88) continue;
          q = board[t];
          if (q && (q >> 3) !== turn) addPawn(list, s, t, M_CAPTURE, tacticalOnly);
          else if (t === epSquare) list.push(s | (t << 7) | ((M_CAPTURE | M_EN_PASSANT) << 17));
        }
        continue;
      }
      if (kind === KNIGHT || kind === KING) {
        dirs = kind === KNIGHT ? KNIGHT_JUMPS : ALL_DIRS;
        for (j = 0; j < 8; j++) {
          t = s + dirs[j];
          if (t & 0x88) continue;
          q = board[t];
          if (!q) { if (!tacticalOnly) list.push(s | (t << 7)); }
          else if ((q >> 3) !== turn) list.push(s | (t << 7) | (M_CAPTURE << 17));
        }
        continue;
      }
      dirs = kind === BISHOP ? DIAGONALS : (kind === ROOK ? STRAIGHTS : ALL_DIRS);
      for (j = 0; j < dirs.length; j++) {
        d = dirs[j];
        for (t = s + d; !(t & 0x88); t += d) {
          q = board[t];
          if (!q) { if (!tacticalOnly) list.push(s | (t << 7)); continue; }
          if ((q >> 3) !== turn) list.push(s | (t << 7) | (M_CAPTURE << 17));
          break;
        }
      }
    }

    if (!tacticalOnly && castling) {
      var home = turn ? 116 : 4;
      var short = turn ? 4 : 1, long = turn ? 8 : 2;
      var opponent = turn ^ 1;
      var rook = ROOK | (turn << 3);
      if (board[home] === (KING | (turn << 3)) && (castling & (short | long)) && !attacked(home, opponent)) {
        if ((castling & short) && board[home + 3] === rook &&
            !board[home + 1] && !board[home + 2] &&
            !attacked(home + 1, opponent) && !attacked(home + 2, opponent)) {
          list.push(home | ((home + 2) << 7) | (M_CASTLE << 17));
        }
        if ((castling & long) && board[home - 4] === rook &&
            !board[home - 1] && !board[home - 2] && !board[home - 3] &&
            !attacked(home - 1, opponent) && !attacked(home - 2, opponent)) {
          list.push(home | ((home - 2) << 7) | (M_CASTLE << 17));
        }
      }
    }
    return list;
  }

  /* After make(), was the king of the side that moved left in check? */
  function leftKingInCheck() {
    return attacked(king[turn ^ 1], turn);
  }

  /* Direction from one square to another if they share a line (0 if not). */
  var LINE = new Int8Array(239);
  (function () {
    for (var i = 0; i < 8; i++) {
      for (var n = 1; n < 8; n++) LINE[ALL_DIRS[i] * n + 119] = ALL_DIRS[i];
    }
  })();

  /*
   * Same as leftKingInCheck(), much faster: if there was no check and it does
   * not move the king (and is not en passant), it can only fail by opening the
   * line that goes through the starting square.
   */
  function staysInCheck(m, wasInCheck) {
    var k = king[turn ^ 1];
    if (wasInCheck || ((m >> 7) & 127) === k || ((m >> 17) & M_EN_PASSANT)) return attacked(k, turn);
    var d = LINE[(m & 127) - k + 119];
    if (!d) return false;
    for (var t = k + d; !(t & 0x88); t += d) {
      var p = board[t];
      if (p) {
        if ((p >> 3) !== turn) return false;
        var kind = p & 7;
        return kind === QUEEN || kind === (d === 1 || d === -1 || d === 16 || d === -16 ? ROOK : BISHOP);
      }
    }
    return false;
  }

  function legalList() {
    var pseudo = generate([], false);
    var res = [];
    for (var i = 0; i < pseudo.length; i++) {
      perform(pseudo[i]);
      if (!leftKingInCheck()) res.push(pseudo[i]);
      unmake();
    }
    return res;
  }

  function hasLegalMove() {
    var pseudo = generate([], false);
    for (var i = 0; i < pseudo.length; i++) {
      perform(pseudo[i]);
      var good = !leftKingInCheck();
      unmake();
      if (good) return true;
    }
    return false;
  }

  /* ------------------------------------------------------------------ */
  /* Endings and draws                                                  */
  /* ------------------------------------------------------------------ */

  function insufficientMaterial() {
    if (tell[PAWN] || tell[PAWN + 8] || tell[ROOK] || tell[ROOK + 8] ||
        tell[QUEEN] || tell[QUEEN + 8]) return false;
    var knights = tell[KNIGHT] + tell[KNIGHT + 8];
    var bishops = tell[BISHOP] + tell[BISHOP + 8];
    if (knights + bishops <= 1) return true;
    if (knights) return false;
    var colors = 0;
    for (var i = 0; i < 64; i++) {
      var s = SQUARES[i];
      if ((board[s] & 7) === BISHOP) colors |= 1 << (((s >> 4) + (s & 7)) & 1);
    }
    return colors !== 3;
  }

  /* Times the current position had already appeared before. */
  function previousRepetitions() {
    var n = 0;
    var cap = Math.max(0, stackHeight - clock);
    for (var i = stackHeight - 2; i >= cap; i -= 2) {
      if (sKeyA[i] === keyA && sKeyB[i] === keyB) n++;
    }
    return n;
  }

  function status() {
    var check = inCheck();
    var reason = null, winner = null;
    if (!hasLegalMove()) {
      if (check) { reason = 'mate'; winner = turn ? 'w' : 'b'; }
      else reason = 'stalemate';
    } else if (insufficientMaterial()) reason = 'material';
    else if (previousRepetitions() >= 2) reason = 'repetition';
    else if (clock >= 100) reason = 'fifty';
    return {
      turn: turn ? 'b' : 'w',
      check: check,
      over: reason !== null,
      reason: reason,
      winner: winner
    };
  }

  /* ------------------------------------------------------------------ */
  /* FEN                                                                */
  /* ------------------------------------------------------------------ */

  function fullName(s) {
    return 'abcdefgh'.charAt(s & 7) + ((s >> 4) + 1);
  }

  function index(sanText) {
    if (typeof sanText !== 'string' || !/^[a-h][1-8]$/.test(sanText)) return -1;
    return (sanText.charCodeAt(1) - 49) * 16 + (sanText.charCodeAt(0) - 97);
  }

  /* Returns false (changing nothing) if the FEN does not describe a valid position. */
  function loadFEN(text) {
    if (typeof text !== 'string') return false;
    var fields = text.trim().split(/\s+/);
    if (fields.length < 2) return false;
    var rows = fields[0].split('/');
    if (rows.length !== 8) return false;
    var brandNew = new Int8Array(128);
    var kings = [-1, -1], kingCount = [0, 0];
    var f, c, i, ch;
    for (f = 0; f < 8; f++) {
      var rank = rows[7 - f];
      c = 0;
      for (i = 0; i < rank.length; i++) {
        ch = rank.charAt(i);
        if (ch >= '1' && ch <= '8') { c += Number(ch); continue; }
        var kind = LETTERS.indexOf(ch.toLowerCase());
        if (kind < 1 || c > 7) return false;
        var color = ch === ch.toLowerCase() ? 1 : 0;
        if (kind === PAWN && (f === 0 || f === 7)) return false;
        if (kind === KING) { kings[color] = f * 16 + c; kingCount[color]++; }
        brandNew[f * 16 + c] = kind | (color << 3);
        c++;
      }
      if (c !== 8) return false;
    }
    if (kingCount[0] !== 1 || kingCount[1] !== 1) return false;
    if (fields[1] !== 'w' && fields[1] !== 'b') return false;

    var clone = new Int8Array(board);
    var kingsBefore = [king[0], king[1]];
    board.set(brandNew);
    king[0] = kings[0];
    king[1] = kings[1];
    var colorCode = fields[1] === 'b' ? 1 : 0;
    if (attacked(king[colorCode ^ 1], colorCode)) {
      board.set(clone);
      king[0] = kingsBefore[0];
      king[1] = kingsBefore[1];
      return false;
    }

    turn = colorCode;
    castling = 0;
    var rights = fields[2] || '-';
    if (rights.indexOf('K') >= 0 && brandNew[4] === KING && brandNew[7] === ROOK) castling |= 1;
    if (rights.indexOf('Q') >= 0 && brandNew[4] === KING && brandNew[0] === ROOK) castling |= 2;
    if (rights.indexOf('k') >= 0 && brandNew[116] === KING + 8 && brandNew[119] === ROOK + 8) castling |= 4;
    if (rights.indexOf('q') >= 0 && brandNew[116] === KING + 8 && brandNew[112] === ROOK + 8) castling |= 8;
    clock = Math.max(0, parseInt(fields[4], 10) || 0);
    fullMove = Math.max(1, parseInt(fields[5], 10) || 1);

    tell.fill(0);
    sumMG = 0; sumEG = 0; phase = 0; keyA = 0; keyB = 0;
    for (i = 0; i < 64; i++) {
      var s = SQUARES[i];
      var p = board[s];
      if (p) put(s, p);
    }
    keyA ^= ZCA[castling];
    keyB ^= ZCB[castling];
    if (turn) { keyA ^= ZSA; keyB ^= ZSB; }

    epSquare = -1;
    var step = index(fields[3]);
    if (step >= 0 && (step >> 4) === (turn ? 2 : 5) && hasLegalEp(step)) {
      epSquare = step;
      keyA ^= ZEPA[step & 7];
      keyB ^= ZEPB[step & 7];
    }
    stackHeight = 0;
    fromStart = fen() === START_FEN;
    return true;
  }

  function fen() {
    var rows = [];
    for (var f = 7; f >= 0; f--) {
      var rank = '', blanks = 0;
      for (var c = 0; c < 8; c++) {
        var p = board[f * 16 + c];
        if (!p) { blanks++; continue; }
        if (blanks) { rank += blanks; blanks = 0; }
        var letter = LETTERS.charAt(p & 7);
        rank += (p >> 3) ? letter : letter.toUpperCase();
      }
      if (blanks) rank += blanks;
      rows.push(rank);
    }
    var rights = ((castling & 1) ? 'K' : '') + ((castling & 2) ? 'Q' : '') +
              ((castling & 4) ? 'k' : '') + ((castling & 8) ? 'q' : '');
    return rows.join('/') + ' ' + (turn ? 'b' : 'w') + ' ' + (rights || '-') + ' ' +
           (epSquare >= 0 ? fullName(epSquare) : '-') + ' ' + clock + ' ' + fullMove;
  }

  function reset() {
    loadFEN(START_FEN);
  }

  /* ------------------------------------------------------------------ */
  /* Public move interface                                              */
  /* ------------------------------------------------------------------ */

  function describeMove(m) {
    var src = m & 127, a = (m >> 7) & 127, promo = (m >> 14) & 7, marks = m >> 17;
    var p = board[src];
    var captured = null;
    if (marks & M_EN_PASSANT) captured = 'p';
    else if (marks & M_CAPTURE) captured = LETTERS.charAt(board[a] & 7);
    return {
      from: fullName(src),
      to: fullName(a),
      promotion: promo ? LETTERS.charAt(promo) : null,
      piece: LETTERS.charAt(p & 7),
      color: (p >> 3) ? 'b' : 'w',
      capture: captured
    };
  }

  function legalMoves() {
    return legalList().map(describeMove);
  }

  function findLegalMove(spec, list) {
    if (!spec) return -1;
    var src = index(spec.from), a = index(spec.to);
    if (src < 0 || a < 0) return -1;
    var promo = spec.promotion || null;
    var all = list || legalList();
    for (var i = 0; i < all.length; i++) {
      var m = all[i];
      var c = (m >> 14) & 7;
      if ((m & 127) === src && ((m >> 7) & 127) === a &&
          (c ? LETTERS.charAt(c) : null) === promo) return m;
    }
    return -1;
  }

  function playMove(spec) {
    var m = findLegalMove(spec);
    if (m < 0) return null;
    var isDone = describeMove(m);
    perform(m);
    return isDone;
  }

  function undo() {
    if (!stackHeight) return false;
    unmake();
    return true;
  }

  /* Standard algebraic notation of a move not made yet. */
  function notation(spec) {
    var all = legalList();
    var m = findLegalMove(spec, all);
    if (m < 0) return null;
    var src = m & 127, a = (m >> 7) & 127, promo = (m >> 14) & 7, marks = m >> 17;
    var kind = board[src] & 7;
    var sanText = '';
    if (marks & M_CASTLE) {
      sanText = a > src ? 'O-O' : 'O-O-O';
    } else {
      if (kind === PAWN) {
        if (marks & M_CAPTURE) sanText = fullName(src).charAt(0);
      } else {
        sanText = SYMBOLS[kind];
        var ambiguous = false, sameFile = false, sameRank = false;
        for (var i = 0; i < all.length; i++) {
          var o = all[i] & 127;
          if (o === src || ((all[i] >> 7) & 127) !== a || (board[o] & 7) !== kind) continue;
          ambiguous = true;
          if ((o & 7) === (src & 7)) sameFile = true;
          if ((o >> 4) === (src >> 4)) sameRank = true;
        }
        if (ambiguous) {
          if (!sameFile) sanText += fullName(src).charAt(0);
          else if (!sameRank) sanText += fullName(src).charAt(1);
          else sanText += fullName(src);
        }
      }
      if (marks & M_CAPTURE) sanText += 'x';
      sanText += fullName(a);
      if (promo) sanText += '=' + SYMBOLS[promo];
    }
    perform(m);
    if (inCheck()) sanText += hasLegalMove() ? '+' : '#';
    unmake();
    return sanText;
  }

  function perftInner(n) {
    var pseudo = generate([], false);
    var total = 0;
    for (var i = 0; i < pseudo.length; i++) {
      perform(pseudo[i]);
      if (!leftKingInCheck()) total += n === 1 ? 1 : perftInner(n - 1);
      unmake();
    }
    return total;
  }

  function perft(n) {
    return n > 0 ? perftInner(n) : 1;
  }

  /* ------------------------------------------------------------------ */
  /* Evaluation                                                         */
  /* ------------------------------------------------------------------ */

  var pawnFiles = [new Int8Array(10), new Int8Array(10)];
  var lowestPawn = [new Int8Array(10), new Int8Array(10)];
  var highestPawn = [new Int8Array(10), new Int8Array(10)];
  var PASSED_BONUS = [0, 8, 12, 22, 40, 70, 115, 0];

  function distance(a, b) {
    return Math.max(Math.abs((a >> 4) - (b >> 4)), Math.abs((a & 7) - (b & 7)));
  }

  /* NEAR[king * 128 + square]: the square touches the king (or is its own). */
  var NEAR = new Uint8Array(128 * 128);
  (function () {
    for (var i = 0; i < 64; i++) {
      for (var j = 0; j < 64; j++) {
        if (distance(SQUARES[i], SQUARES[j]) <= 1) NEAR[SQUARES[i] * 128 + SQUARES[j]] = 1;
      }
    }
  })();

  var pawnSqs = new Int32Array(64), pieceSqs = new Int32Array(64);
  /* Squares attacked by a pawn of each color: the ones with the current stamp count. */
  var pawnAttacks = new Int32Array(256), stamp = 0;

  /* The evaluation depends only on the position, so it can be remembered. */
  var EV_MASK = (1 << 16) - 1;
  var evKey = null, evValue = null;

  function evaluate() {
    var idx = keyA & EV_MASK;
    if (evKey[idx] === keyB && keyB !== 0) return evValue[idx];
    var v = computeEvaluation();
    evKey[idx] = keyB;
    evValue[idx] = v;
    return v;
  }

  function computeEvaluation() {
    var mj = sumMG, over = sumEG;
    var color, i, j, n, s, t, p, q, kind, f, c, d, dirs;
    var pawnCount = 0, pieceCount = 0;

    for (color = 0; color < 2; color++) {
      pawnFiles[color].fill(0);
      lowestPawn[color].fill(9);
      highestPawn[color].fill(-1);
    }
    stamp = (stamp + 1) | 0;
    for (i = 0; i < 64; i++) {
      s = SQUARES[i];
      p = board[s];
      if (!p) continue;
      kind = p & 7;
      if (kind === PAWN) {
        pawnSqs[pawnCount++] = s;
        color = p >> 3;
        f = s >> 4;
        c = (s & 7) + 1;
        pawnFiles[color][c]++;
        if (f < lowestPawn[color][c]) lowestPawn[color][c] = f;
        if (f > highestPawn[color][c]) highestPawn[color][c] = f;
        t = s + (color ? -16 : 16);
        if (!((t - 1) & 0x88)) pawnAttacks[color * 128 + t - 1] = stamp;
        if (!((t + 1) & 0x88)) pawnAttacks[color * 128 + t + 1] = stamp;
      } else if (kind !== KING) {
        pieceSqs[pieceCount++] = s;
      }
    }

    for (n = 0; n < pawnCount; n++) {
      s = pawnSqs[n];
      color = board[s] >> 3;
      var signOf = color ? -1 : 1;
      f = s >> 4;
      c = (s & 7) + 1;
      var ownPawns = pawnFiles[color];
      if (ownPawns[c] > 1) { mj -= signOf * 8; over -= signOf * 16; }
      if (!ownPawns[c - 1] && !ownPawns[c + 1]) { mj -= signOf * 14; over -= signOf * 14; }
      var passed = color
        ? lowestPawn[0][c - 1] >= f && lowestPawn[0][c] >= f && lowestPawn[0][c + 1] >= f
        : highestPawn[1][c - 1] <= f && highestPawn[1][c] <= f && highestPawn[1][c + 1] <= f;
      if (passed) {
        var progressLine = color ? 7 - f : f;
        var prize = PASSED_BONUS[progressLine];
        var ahead = s + (color ? -16 : 16);
        var blocked = board[ahead] !== 0;
        mj += signOf * (prize >> 1);
        over += signOf * (blocked ? prize >> 1 : prize);
        if (progressLine >= 3) {
          over += signOf * (distance(king[color ^ 1], ahead) * 5 - distance(king[color], ahead) * 3) * (progressLine - 2) / 2;
        }
      }
    }

    var attackers0 = 0, attackers1 = 0, force0 = 0, force1 = 0;

    for (n = 0; n < pieceCount; n++) {
      s = pieceSqs[n];
      p = board[s];
      kind = p & 7;
      color = p >> 3;
      var sg = color ? -1 : 1;
      var opponent = color ^ 1;
      var mobility = 0, hits = 0;
      var zone = king[opponent] * 128;
      var guarded = opponent * 128;

      if (kind === KNIGHT) {
        for (j = 0; j < 8; j++) {
          t = s + KNIGHT_JUMPS[j];
          if (t & 0x88) continue;
          q = board[t];
          hits += NEAR[zone + t];
          if ((!q || (q >> 3) !== color) && pawnAttacks[guarded + t] !== stamp) mobility++;
        }
      } else {
        dirs = kind === BISHOP ? DIAGONALS : (kind === ROOK ? STRAIGHTS : ALL_DIRS);
        for (j = 0; j < dirs.length; j++) {
          d = dirs[j];
          for (t = s + d; !(t & 0x88); t += d) {
            q = board[t];
            hits += NEAR[zone + t];
            if (q) {
              if ((q >> 3) !== color && pawnAttacks[guarded + t] !== stamp) mobility++;
              break;
            }
            if (pawnAttacks[guarded + t] !== stamp) mobility++;
          }
        }
      }
      if (hits) {
        var weight = hits * (kind === QUEEN ? 5 : kind === ROOK ? 3 : 2);
        if (color) { attackers1++; force1 += weight; }
        else { attackers0++; force0 += weight; }
      }
      if (kind === KNIGHT) { mj += sg * (mobility - 4) * 4; over += sg * (mobility - 4) * 4; }
      else if (kind === BISHOP) { mj += sg * (mobility - 6) * 4; over += sg * (mobility - 6) * 5; }
      else if (kind === ROOK) {
        mj += sg * (mobility - 7) * 2;
        over += sg * (mobility - 7) * 4;
        c = (s & 7) + 1;
        if (!pawnFiles[color][c]) {
          var openFile = pawnFiles[opponent][c] ? 13 : 26;
          mj += sg * openFile;
          over += sg * 6;
        }
      } else {
        mj += sg * (mobility - 13);
        over += sg * (mobility - 13) * 2;
      }
    }

    if (tell[BISHOP] >= 2) { mj += 28; over += 48; }
    if (tell[BISHOP + 8] >= 2) { mj -= 28; over -= 48; }

    /* King safety (middlegame only). */
    if (attackers0 >= 2 && tell[QUEEN]) mj += Math.min(350, (force0 * force0) >> 2);
    if (attackers1 >= 2 && tell[QUEEN + 8]) mj -= Math.min(350, (force1 * force1) >> 2);
    for (color = 0; color < 2; color++) {
      var k = king[color];
      var relRank = color ? 7 - (k >> 4) : k >> 4;
      if (relRank > 1) continue;
      var shield = 0;
      var step = color ? -16 : 16;
      var isMine = PAWN | (color << 3);
      for (j = -1; j <= 1; j++) {
        t = k + j;
        if (t & 0x88) continue;
        if (!((t + step) & 0x88) && board[t + step] === isMine) shield += 12;
        else if (!((t + 2 * step) & 0x88) && board[t + 2 * step] === isMine) shield += 5;
        else shield -= pawnFiles[color][(t & 7) + 1] ? 10 : 20;
      }
      mj += color ? -shield : shield;
    }

    var total = Math.min(phase, 24);
    var score = Math.round((mj * total + over * (24 - total)) / 24);

    /* Won endings: drive the enemy king to the edge. */
    var strong = score > 0 ? 0 : 1;
    var weak = strong ^ 1;
    var of = strong << 3, od = weak << 3;
    var strongPieces = tell[KNIGHT | of] * 320 + tell[BISHOP | of] * 330 +
                  tell[ROOK | of] * 500 + tell[QUEEN | of] * 950;
    var weakPieces = tell[KNIGHT | od] * 320 + tell[BISHOP | od] * 330 +
                  tell[ROOK | od] * 500 + tell[QUEEN | od] * 950;
    if (!tell[PAWN | of]) {
      if (strongPieces - weakPieces <= 350 && strongPieces < 1200) {
        score = Math.trunc(score / 6);
      } else if (strongPieces === 640 && tell[KNIGHT | of] === 2 && !weakPieces && !tell[PAWN | od]) {
        score = Math.trunc(score / 10);
      } else if (!tell[PAWN | od] && strongPieces - weakPieces >= 400) {
        var kd = king[weak], kf = king[strong];
        var rc = Math.abs((kd & 7) - 3.5), rf = Math.abs((kd >> 4) - 3.5);
        var bonus = (rc + rf - 1) * 22 + (14 - Math.abs((kd >> 4) - (kf >> 4)) - Math.abs((kd & 7) - (kf & 7))) * 10;
        if (tell[BISHOP | of] === 1 && tell[KNIGHT | of] === 1 && !tell[ROOK | of] && !tell[QUEEN | of]) {
          /* Bishop and knight mate: head for the corner of the bishop's color. */
          var isDark = 0;
          for (i = 0; i < 64; i++) {
            s = SQUARES[i];
            if (board[s] === (BISHOP | of)) isDark = (((s >> 4) + (s & 7)) & 1) === 0 ? 1 : 0;
          }
          var e1 = isDark ? distance(kd, 0) : distance(kd, 7);
          var e2 = isDark ? distance(kd, 119) : distance(kd, 112);
          bonus += (7 - Math.min(e1, e2)) * 40;
        }
        score += strong ? -bonus : bonus;
      }
    }

    return (turn ? -score : score) + 12;
  }

  /* ------------------------------------------------------------------ */
  /* Search                                                             */
  /* ------------------------------------------------------------------ */

  var TT_BITS = 19;
  var TT_MASK = (1 << TT_BITS) - 1;
  var ttKey = null, ttMove, ttScore, ttDepth, ttKind;
  var EXACT = 1, LOWER = 2, UPPER = 3;

  var historyTable = null;
  var killers = new Int32Array(MAX_PLY * 2);
  var lists = [], orders = [];
  var nodes = 0, deadline = 0, aborted = false;

  function nowValue() {
    return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  }

  function prepareSearch() {
    if (!ttKey) {
      ttKey = new Int32Array(1 << TT_BITS);
      ttMove = new Int32Array(1 << TT_BITS);
      ttScore = new Int16Array(1 << TT_BITS);
      ttDepth = new Int8Array(1 << TT_BITS);
      ttKind = new Int8Array(1 << TT_BITS);
      historyTable = new Int32Array(16 * 128);
      evKey = new Int32Array(EV_MASK + 1);
      evValue = new Int32Array(EV_MASK + 1);
      for (var i = 0; i < MAX_PLY; i++) { lists.push([]); orders.push([]); }
    }
    /* Every search starts from scratch: the table knows nothing about repetitions. */
    ttKind.fill(0);
    historyTable.fill(0);
    killers.fill(0);
    nodes = 0;
    aborted = false;
  }

  /* ------------------------------------------------------------------ */
  /* Static exchange: what is won or lost by capturing and then         */
  /* recapturing on the same square, always with the cheapest piece.    */
  /* ------------------------------------------------------------------ */

  var EXCHANGE_VALUE = [0, 100, 325, 325, 500, 975, 20000];
  var gains = new Int32Array(34);
  var removedAt = new Int32Array(34), removedPiece = new Int32Array(34);
  var usesExchange = false;
  var isHard = false;

  /* Is the piece on "s" pinned and unable to go to "a"? */
  function pinned(s, a, color) {
    var k = king[color];
    var d = LINE[s - k + 119];
    if (!d || LINE[a - k + 119] === d) return false;
    var t, p;
    for (t = k + d; t !== s; t += d) if (board[t]) return false;
    for (t = s + d; !(t & 0x88); t += d) {
      p = board[t];
      if (p) {
        if ((p >> 3) === color) return false;
        var kind = p & 7;
        return kind === QUEEN || kind === (d === 1 || d === -1 || d === 16 || d === -16 ? ROOK : BISHOP);
      }
    }
    return false;
  }

  /* Square of the cheapest attacker of "a" that can move, or -1. */
  function leastAttacker(a, color) {
    var c = color << 3;
    var i, s, t, p, d, kind;
    var back = color ? 16 : -16;
    for (i = -1; i <= 1; i += 2) {
      s = a + back + i;
      if (!(s & 0x88) && board[s] === (PAWN | c) && !pinned(s, a, color)) return s;
    }
    for (i = 0; i < 8; i++) {
      s = a + KNIGHT_JUMPS[i];
      if (!(s & 0x88) && board[s] === (KNIGHT | c) && !pinned(s, a, color)) return s;
    }
    var best = -1, bestKind = KING;
    for (i = 0; i < 8; i++) {
      d = ALL_DIRS[i];
      var straight = d === 1 || d === -1 || d === 16 || d === -16;
      for (t = a + d; !(t & 0x88); t += d) {
        p = board[t];
        if (!p) continue;
        kind = p & 7;
        if ((p >> 3) === color && kind < bestKind &&
            (kind === QUEEN || kind === (straight ? ROOK : BISHOP)) && !pinned(t, a, color)) {
          best = t;
          bestKind = kind;
        }
        break;
      }
    }
    if (best >= 0) return best;
    for (i = 0; i < 8; i++) {
      s = a + ALL_DIRS[i];
      if (!(s & 0x88) && board[s] === (KING | c)) return s;
    }
    return -1;
  }

  /* Balance in centipawns, for the side to move, of capture "m". */
  function exchange(m) {
    var src = m & 127, a = (m >> 7) & 127, promo = (m >> 14) & 7, epMove = (m >> 17) & M_EN_PASSANT;
    var origin = board[src], landing = board[a];
    var offset = turn ^ 1, n = 0, deep = 0, s, p, kind;
    var victim = epMove ? a + (turn ? 16 : -16) : -1;
    var victimPiece = epMove ? board[victim] : 0;
    gains[0] = EXCHANGE_VALUE[epMove ? PAWN : landing & 7];
    var onSquare = EXCHANGE_VALUE[origin & 7];
    if (promo) {
      gains[0] += EXCHANGE_VALUE[promo] - EXCHANGE_VALUE[PAWN];
      onSquare = EXCHANGE_VALUE[promo];
    }
    board[src] = 0;
    board[a] = origin;
    if (epMove) board[victim] = 0;

    while ((s = leastAttacker(a, offset)) >= 0) {
      p = board[s];
      kind = p & 7;
      board[s] = 0;
      /* The king can only recapture if nobody defends the square any more. */
      if (kind === KING && attacked(a, offset ^ 1)) { board[s] = p; break; }
      removedAt[n] = s;
      removedPiece[n++] = p;
      deep++;
      gains[deep] = onSquare - gains[deep - 1];
      onSquare = EXCHANGE_VALUE[kind];
      if (kind === PAWN && ((a >> 4) === 0 || (a >> 4) === 7)) {
        gains[deep] += EXCHANGE_VALUE[QUEEN] - EXCHANGE_VALUE[PAWN];
        onSquare = EXCHANGE_VALUE[QUEEN];
      }
      board[a] = p;
      offset ^= 1;
    }
    /* Either side can stop recapturing when it is not worth it. */
    for (; deep > 0; deep--) gains[deep - 1] = -Math.max(-gains[deep - 1], gains[deep]);

    while (n) { n--; board[removedAt[n]] = removedPiece[n]; }
    board[src] = origin;
    board[a] = landing;
    if (epMove) board[victim] = victimPiece;
    return gains[0];
  }

  /* A capture that loses material? Only possible if the piece is worth more than its prey. */
  function loses(m) {
    if ((m >> 14) & 7) return false;
    var victim = ((m >> 17) & M_EN_PASSANT) ? PAWN : board[(m >> 7) & 127] & 7;
    return EXCHANGE_VALUE[board[m & 127] & 7] > EXCHANGE_VALUE[victim] && exchange(m) < 0;
  }

  function countNode() {
    nodes++;
    if ((nodes & 511) === 0 && nowValue() >= deadline) aborted = true;
  }

  function scoreMove(m, ttHint, ply) {
    if (m === ttHint) return 2000000000;
    var src = m & 127, a = (m >> 7) & 127, promo = (m >> 14) & 7, marks = m >> 17;
    if (marks & M_CAPTURE) {
      var victim = (marks & M_EN_PASSANT) ? PAWN : board[a] & 7;
      return 1000000000 + victim * 100 - (board[src] & 7) + promo * 1000;
    }
    if (promo) return promo === QUEEN ? 990000000 : -1;
    if (m === killers[ply * 2]) return 900000000;
    if (m === killers[ply * 2 + 1]) return 800000000;
    return historyTable[board[src] * 128 + a];
  }

  /* Brings the best pending move to position i. */
  function choose(list, order, i) {
    var best = i;
    for (var j = i + 1; j < list.length; j++) if (order[j] > order[best]) best = j;
    if (best !== i) {
      var m = list[i]; list[i] = list[best]; list[best] = m;
      var o = order[i]; order[i] = order[best]; order[best] = o;
    }
    return list[i];
  }

  function quiescence(alpha, beta, ply, qLevel) {
    countNode();
    if (aborted) return 0;
    if (ply >= MAX_PLY - 1) return evaluate();
    if (insufficientMaterial()) return 0;

    var check = qLevel < 2 && inCheck();
    var fixed = 0, best = -INF;
    if (!check) {
      fixed = evaluate();
      if (fixed >= beta) return fixed;
      if (fixed > alpha) alpha = fixed;
      best = fixed;
    }

    var list = lists[ply], order = orders[ply];
    list.length = 0;
    generate(list, !check);
    var i, m;
    for (i = 0; i < list.length; i++) order[i] = scoreMove(list[i], 0, ply);

    var doneIds = 0;
    var wasInCheck = check || (qLevel >= 2 && inCheck());
    for (i = 0; i < list.length; i++) {
      m = choose(list, order, i);
      if (!check && !((m >> 14) & 7)) {
        var victim = ((m >> 17) & M_EN_PASSANT) ? PAWN : board[(m >> 7) & 127] & 7;
        if (fixed + VALUE_EG[victim] + 200 < alpha) continue;
        if (usesExchange && loses(m)) continue;
      }
      perform(m);
      if (staysInCheck(m, wasInCheck)) { unmake(); continue; }
      doneIds++;
      var v = -quiescence(-beta, -alpha, ply + 1, qLevel + 1);
      unmake();
      if (aborted) return 0;
      if (v > best) {
        best = v;
        if (v > alpha) {
          alpha = v;
          if (v >= beta) break;
        }
      }
    }
    if (check && !doneIds) return -MATE_SCORE + ply;
    return best;
  }

  function negamax(deep, alpha, beta, ply, allowNull) {
    if (insufficientMaterial()) return 0;
    if (clock >= 100) {
      if (inCheck() && !hasLegalMove()) return -MATE_SCORE + ply;
      return 0;
    }
    if (previousRepetitions() > 0) return 0;

    var check = inCheck();
    if (check && ply < MAX_PLY - 16) deep++;
    if (deep <= 0 || ply >= MAX_PLY - 8) return quiescence(alpha, beta, ply, 0);

    countNode();
    if (aborted) return 0;

    /* There cannot be a mate shorter than the one already known. */
    if (alpha < -MATE_SCORE + ply) alpha = -MATE_SCORE + ply;
    if (beta > MATE_SCORE - ply - 1) beta = MATE_SCORE - ply - 1;
    if (alpha >= beta) return alpha;

    var isPV = beta - alpha > 1;
    var idx = keyA & TT_MASK;
    var ttHint = 0;
    if (ttKind[idx] && ttKey[idx] === keyB) {
      ttHint = ttMove[idx];
      if (ttDepth[idx] >= deep && !isPV) {
        var g = ttScore[idx];
        if (g > MATE_THRESHOLD) g -= ply;
        else if (g < -MATE_THRESHOLD) g += ply;
        var tt = ttKind[idx];
        if (tt === EXACT || (tt === LOWER && g >= beta) || (tt === UPPER && g <= alpha)) return g;
      }
    }

    var fixed = -INF;
    if (!check && !isPV && beta < MATE_THRESHOLD && beta > -MATE_THRESHOLD) {
      fixed = evaluate();
      if (deep <= 3 && fixed - 130 * deep >= beta) return fixed;
      var o = turn << 3;
      if (allowNull && deep >= 3 && fixed >= beta &&
          (tell[KNIGHT | o] || tell[BISHOP | o] || tell[ROOK | o] || tell[QUEEN | o])) {
        makeNull();
        var vn = -negamax(deep - 3 - (deep >> 2), -beta, -beta + 1, ply + 1, false);
        unmakeNull();
        if (aborted) return 0;
        if (vn >= beta) return beta;
      }
    }

    var list = lists[ply], order = orders[ply];
    list.length = 0;
    generate(list, false);
    var i, m, v;
    for (i = 0; i < list.length; i++) {
      m = list[i];
      order[i] = scoreMove(m, ttHint, ply);
      /* Captures that lose material go after the quiet moves. */
      if (usesExchange && m !== ttHint && ((m >> 17) & M_CAPTURE) && loses(m)) order[i] -= 1100000000;
    }

    /*
     * Only at Hard, near the end of the branch, quiet moves are skipped: those
     * that come very late in the order, or all of them if the position is so bad
     * that a move without a capture is not going to fix it.
     */
    var prune = isHard && deep <= 3 && fixed !== -INF && alpha > -MATE_THRESHOLD;
    var hopeless = prune && fixed + 80 + 120 * deep <= alpha;

    var best = -INF, bestMove = 0, doneIds = 0, initialAlpha = alpha;
    for (i = 0; i < list.length; i++) {
      m = choose(list, order, i);
      var quiet = !((m >> 17) & M_CAPTURE) && !((m >> 14) & 7);
      var special = order[i] >= 800000000;
      perform(m);
      if (staysInCheck(m, check)) { unmake(); continue; }
      /*
       * Only with one legal move already searched that does not lead to mate, and
       * never if the move gives check: this way no mates or stalemates are invented.
       */
      if (prune && doneIds > 0 && quiet && !special && best > -MATE_THRESHOLD &&
          (hopeless || doneIds >= 6 + 2 * deep * deep) && !inCheck()) {
        unmake();
        continue;
      }
      doneIds++;
      if (doneIds === 1) {
        v = -negamax(deep - 1, -beta, -alpha, ply + 1, true);
      } else {
        var reduction = 0;
        if (deep >= 3 && doneIds > 3 && quiet && !special && !check && !inCheck()) {
          reduction = 1 + (doneIds > 10 && deep >= 5 ? 1 : 0);
        }
        v = -negamax(deep - 1 - reduction, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && reduction) v = -negamax(deep - 1, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && v < beta) v = -negamax(deep - 1, -beta, -alpha, ply + 1, true);
      }
      unmake();
      if (aborted) return 0;
      if (v > best) {
        best = v;
        bestMove = m;
        if (v > alpha) {
          alpha = v;
          if (v >= beta) {
            if (quiet) {
              if (killers[ply * 2] !== m) {
                killers[ply * 2 + 1] = killers[ply * 2];
                killers[ply * 2] = m;
              }
              var h = board[m & 127] * 128 + ((m >> 7) & 127);
              historyTable[h] = Math.min(700000000, historyTable[h] + deep * deep);
            }
            break;
          }
        }
      }
    }

    if (!doneIds) return check ? -MATE_SCORE + ply : 0;

    var save = best;
    if (save > MATE_THRESHOLD) save += ply;
    else if (save < -MATE_THRESHOLD) save -= ply;
    ttKey[idx] = keyB;
    ttMove[idx] = bestMove;
    ttScore[idx] = save;
    ttDepth[idx] = deep;
    ttKind[idx] = best >= beta ? LOWER : (best > initialAlpha ? EXACT : UPPER);
    return best;
  }

  /* Short opening repertoire, so that it does not always play the same. */
  var BOOK_LINES = [
    'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7',
    'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6',
    'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 e1g1 d7d6',
    'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 b1c3 f8b4',
    'e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4 d6d5',
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6',
    'e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5',
    'e2e4 c7c5 b1c3 b8c6 g2g3 g7g6 f1g2 f8g7',
    'e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7',
    'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5',
    'e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6',
    'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7',
    'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 e7e6',
    'd2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 c7c5',
    'd2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8',
    'd2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6',
    'c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5',
    'c2c4 g8f6 b1c3 e7e6 g1f3 d7d5 d2d4 f8e7',
    'g1f3 d7d5 g2g3 g8f6 f1g2 e7e6 e1g1 f8e7',
    'g1f3 g8f6 c2c4 g7g6 b1c3 f8g7 d2d4 e8g8'
  ];

  function moveText(m) {
    var c = (m >> 14) & 7;
    return fullName(m & 127) + fullName((m >> 7) & 127) + (c ? LETTERS.charAt(c) : '');
  }

  function bookMove(all, maxPlies) {
    if (!fromStart || stackHeight >= maxPlies) return 0;
    var options = [];
    for (var i = 0; i < BOOK_LINES.length; i++) {
      var bookLine = BOOK_LINES[i].split(' ');
      if (bookLine.length <= stackHeight) continue;
      var still = true;
      for (var j = 0; j < stackHeight; j++) {
        if (bookLine[j] !== moveText(sMove[j])) { still = false; break; }
      }
      if (still) options.push(bookLine[stackHeight]);
    }
    if (!options.length) return 0;
    var chosenOne = options[Math.floor(Math.random() * options.length)];
    for (var k = 0; k < all.length; k++) if (moveText(all[k]) === chosenOne) return all[k];
    return 0;
  }

  /* score: centipawns from the side to move; null if it was not calculated. */
  function response(m, depth, score) {
    var c = (m >> 14) & 7;
    return {
      from: fullName(m & 127),
      to: fullName((m >> 7) & 127),
      promotion: c ? LETTERS.charAt(c) : null,
      depth: depth,
      nodes: nodes,
      score: score === undefined ? null : score
    };
  }

  /*
   * Easy level: plays like a beginner. Usually it looks at its move and the
   * captures that can answer it, but on some turns it gets distracted and only
   * looks at its own: it misses the threat or leaves a piece hanging. Even so,
   * it does not give the queen away.
   */
  var BLUNDER_PROB = 0.4;

  function thinkEasy(all) {
    var attentive = [], careless = [], i;
    for (i = 0; i < all.length; i++) {
      perform(all[i]);
      var blind = -evaluate();
      var v = -negamax(0, -INF, INF, 1, false);
      unmake();
      if (aborted) break;
      attentive.push(v);
      careless.push(blind);
    }
    if (!attentive.length) return response(all[0], 0);
    var best = -INF;
    for (i = 0; i < attentive.length; i++) best = Math.max(best, attentive[i]);

    var blunder = Math.random() < BLUNDER_PROB;
    var chosenOne = 0, cap = -Infinity;
    for (i = 0; i < attentive.length; i++) {
      /* At most it loses a rook: never the queen, nor a mate it already sees. */
      if (blunder && attentive[i] < best - 600) continue;
      var withNoise = (blunder ? careless[i] : attentive[i]) + Math.random() * 130 - 65;
      if (withNoise > cap) { cap = withNoise; chosenOne = i; }
    }
    return response(all[chosenOne], 1, attentive[chosenOne]);
  }

  /*
   * Novice (1.25), Apprentice (1.5) and Amateur (1.75): they look at each of
   * their moves and a few beyond. What changes between them is in this table:
   *   deep     moves they look at after their own (0: only piece exchanges)
   *   blunder  probability of missing the opponent's reply on that turn
   *   noise    how much they misjudge, in centipawns
   *   another  probability of preferring the second or third best
   * None of them picks as second or third a move much worse than the best.
   */
  var HUMAN_LEVELS = {
    1.25: { deep: 0, blunder: 0.08, noise: 70, another: 0.15 },
    1.5: { deep: 1, blunder: 0.05, noise: 50, another: 0.1 },
    1.75: { deep: 2, blunder: 0.01, noise: 25, another: 0.03 }
  };
  var OTHER_MARGIN = 150, BLUNDER_MARGIN = 350;

  function thinkHuman(all, how) {
    var seenBoard = [], i;
    var blunder = Math.random() < how.blunder;
    for (i = 0; i < all.length; i++) {
      perform(all[i]);
      var blind = -evaluate();
      var v = -negamax(how.deep, -INF, INF, 1, false);
      unmake();
      if (aborted) break;
      seenBoard.push({
        m: all[i],
        trueScore: v,
        note: (blunder ? blind : v) + Math.random() * 2 * how.noise - how.noise
      });
    }
    if (!seenBoard.length) return response(all[0], 0);
    var best = -INF;
    for (i = 0; i < seenBoard.length; i++) best = Math.max(best, seenBoard[i].trueScore);
    /* Even when distracted it does not lose more than a minor piece, and never the queen. */
    var margin = blunder ? BLUNDER_MARGIN : Infinity;
    var possible = seenBoard.filter(function (x) { return x.trueScore >= best - margin; });
    possible.sort(function (a, b) { return b.note - a.note; });
    var chosenOne = possible[0];
    if (Math.random() < how.another) {
      var another = possible[Math.random() < 0.65 ? 1 : 2];
      if (another && another.trueScore >= chosenOne.trueScore - OTHER_MARGIN) chosenOne = another;
    }
    return response(chosenOne.m, how.deep + 1, chosenOne.trueScore);
  }

  var ADVANCED_DEPTH = 5;

  function think(options) {
    options = options || {};
    /*
     * 1 Easy, 1.25 Novice, 1.5 Apprentice, 1.75 Amateur, 2 Medium,
     * 2.5 Advanced, 3 Hard; anything else, Medium.
     */
    var level = [1, 1.25, 1.5, 1.75, 2.5, 3].indexOf(options.level) >= 0 ? options.level : 2;
    var time = Number(options.timeMs);
    if (!(time >= 0)) time = { 1: 300, 1.25: 400, 1.5: 400, 1.75: 400, 2: 500, 2.5: 1000, 3: 2000 }[level];
    var startedAt = nowValue();

    if (status().over) return null;
    prepareSearch();
    /* Only at Advanced and Hard: the lower levels search without it. */
    usesExchange = level >= 2.5;
    /* Pruning of quiet moves, only at Hard. */
    isHard = level === 3;
    deadline = startedAt + Math.max(0, time - 5);

    var all = legalList();
    var i, m;

    /* Mate in one is never missed at any level. */
    for (i = 0; i < all.length; i++) {
      perform(all[i]);
      var isMate = inCheck() && !hasLegalMove();
      unmake();
      if (isMate) return response(all[i], 1, MATE_SCORE - 1);
    }

    var book = bookMove(all, level === 1 ? 4 : (level < 2 ? 6 : 10));
    if (book) return response(book, 0);

    /* Initial order: random to break ties, and captures first. */
    for (i = all.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      m = all[i]; all[i] = all[j]; all[j] = m;
    }
    var priority = new Map();
    for (i = 0; i < all.length; i++) priority.set(all[i], scoreMove(all[i], 0, 0));
    all.sort(function (a, b) { return priority.get(b) - priority.get(a); });

    if (level === 1) return thinkEasy(all);
    if (HUMAN_LEVELS[level]) return thinkHuman(all, HUMAN_LEVELS[level]);
    if (all.length === 1) return response(all[0], 0);

    /* Medium and Advanced stop by depth: time is only a cap. */
    var maxDepth = level === 2 ? 4 : (level === 2.5 ? ADVANCED_DEPTH : 48);
    var bestMove = all[0];
    var completed = 0;
    var score = null;
    for (var deep = 1; deep <= maxDepth; deep++) {
      var alpha = -INF, bestHere = 0;
      for (i = 0; i < all.length; i++) {
        perform(all[i]);
        var v;
        if (i === 0) v = -negamax(deep - 1, -INF, -alpha, 1, true);
        else {
          v = -negamax(deep - 1, -alpha - 1, -alpha, 1, true);
          if (v > alpha && !aborted) v = -negamax(deep - 1, -INF, -alpha, 1, true);
        }
        unmake();
        if (aborted) break;
        if (v > alpha) { alpha = v; bestHere = all[i]; }
      }
      if (bestHere) {
        bestMove = bestHere;
        score = alpha;
        all.splice(all.indexOf(bestHere), 1);
        all.unshift(bestHere);
      }
      if (aborted) break;
      completed = deep;
      if (alpha > MATE_THRESHOLD && deep >= MATE_SCORE - alpha) break;
      /* Another round would not fit in the time left. Advanced uses up its cap. */
      if (level !== 2.5 && nowValue() - startedAt > time * 0.55) break;
    }
    return response(bestMove, completed, score);
  }

  reset();

  return {
    loadFEN: loadFEN,
    fen: fen,
    reset: reset,
    legalMoves: legalMoves,
    playMove: playMove,
    undo: undo,
    status: status,
    perft: perft,
    notation: notation,
    think: think
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createEngine: createEngine };
}
