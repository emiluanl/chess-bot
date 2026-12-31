/*
 * Mate puzzles: list of positions and exact checking of the moves.
 * It does not depend on the bot: it has its own mate finder.
 * Moves: { from: 'e2', to: 'e4', promotion: null | 'q' | 'r' | 'b' | 'n' }.
 */
(function (root) {
  'use strict';

  var PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  var LETTERS = ' pnbrqk';
  var JUMPS = [-33, -31, -18, -14, 14, 18, 31, 33];
  var ALL_DIRS = [-17, -15, 15, 17, -16, -1, 1, 16]; /* diagonals and straight lines */

  var t = new Int8Array(128), turn = 0, castling = 0, epSquare = -1, king = [4, 116];

  function load(fen) {
    var c = String(fen).trim().split(/\s+/), rows = c[0].split('/');
    var f, i, x, ch, kind;
    t.fill(0);
    for (f = 0; f < 8; f++) {
      x = 0;
      for (i = 0; i < rows[7 - f].length; i++) {
        ch = rows[7 - f].charAt(i);
        if (ch >= '1' && ch <= '8') { x += Number(ch); continue; }
        kind = LETTERS.indexOf(ch.toLowerCase());
        var color = ch === ch.toLowerCase() ? 1 : 0;
        t[f * 16 + x] = kind | (color << 3);
        if (kind === KING) king[color] = f * 16 + x;
        x++;
      }
    }
    turn = c[1] === 'b' ? 1 : 0;
    var d = c[2] || '-';
    castling = (d.indexOf('K') >= 0 ? 1 : 0) | (d.indexOf('Q') >= 0 ? 2 : 0) |
              (d.indexOf('k') >= 0 ? 4 : 0) | (d.indexOf('q') >= 0 ? 8 : 0);
    epSquare = /^[a-h][36]$/.test(c[3] || '') ? square(c[3]) : -1;
  }

  function square(n) { return (n.charCodeAt(1) - 49) * 16 + n.charCodeAt(0) - 97; }
  function fullName(s) { return 'abcdefgh'.charAt(s & 7) + ((s >> 4) + 1); }

  function attacked(s, byColor) {
    var c = byColor << 3, a = byColor ? 16 : -16, i, x, p, d;
    x = s + a - 1; if (!(x & 0x88) && t[x] === (PAWN | c)) return true;
    x = s + a + 1; if (!(x & 0x88) && t[x] === (PAWN | c)) return true;
    for (i = 0; i < 8; i++) {
      x = s + JUMPS[i]; if (!(x & 0x88) && t[x] === (KNIGHT | c)) return true;
      d = ALL_DIRS[i];
      x = s + d;
      if (!(x & 0x88) && t[x] === (KING | c)) return true;
      for (; !(x & 0x88); x += d) {
        p = t[x];
        if (p) {
          if (p === (QUEEN | c) || p === ((i < 4 ? BISHOP : ROOK) | c)) return true;
          break;
        }
      }
    }
    return false;
  }

  function inCheck() { return attacked(king[turn], turn ^ 1); }

  /* Move: from | to<<7 | promotion<<14 | flag<<17 (1 en passant, 2 castling, 3 double step). */
  function generate() {
    var l = [], s, p, kind, i, x, d, q, over;
    for (s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      p = t[s];
      if (!p || (p >> 3) !== turn) continue;
      kind = p & 7;
      if (kind === PAWN) {
        var ad = turn ? -16 : 16;
        x = s + ad;
        if (!t[x]) {
          pawn(l, s, x);
          if ((s >> 4) === (turn ? 6 : 1) && !t[x + ad]) l.push(s | ((x + ad) << 7) | (3 << 17));
        }
        for (i = -1; i <= 1; i += 2) {
          x = s + ad + i;
          if (x & 0x88) continue;
          q = t[x];
          if (q && (q >> 3) !== turn) pawn(l, s, x);
          else if (x === epSquare) l.push(s | (x << 7) | (1 << 17));
        }
      } else if (kind === KNIGHT || kind === KING) {
        for (i = 0; i < 8; i++) {
          x = s + (kind === KNIGHT ? JUMPS[i] : ALL_DIRS[i]);
          if (!(x & 0x88) && (!t[x] || (t[x] >> 3) !== turn)) l.push(s | (x << 7));
        }
      } else {
        i = kind === ROOK ? 4 : 0;
        over = kind === BISHOP ? 4 : 8;
        for (; i < over; i++) {
          d = ALL_DIRS[i];
          for (x = s + d; !(x & 0x88); x += d) {
            q = t[x];
            if (q && (q >> 3) === turn) break;
            l.push(s | (x << 7));
            if (q) break;
          }
        }
      }
    }
    if (castling) {
      var home = turn ? 116 : 4, rook = ROOK | (turn << 3), opponent = turn ^ 1;
      if (t[home] === (KING | (turn << 3)) && !attacked(home, opponent)) {
        if ((castling & (turn ? 4 : 1)) && t[home + 3] === rook && !t[home + 1] && !t[home + 2] &&
            !attacked(home + 1, opponent)) l.push(home | ((home + 2) << 7) | (2 << 17));
        if ((castling & (turn ? 8 : 2)) && t[home - 4] === rook && !t[home - 1] && !t[home - 2] &&
            !t[home - 3] && !attacked(home - 1, opponent)) l.push(home | ((home - 2) << 7) | (2 << 17));
      }
    }
    return l;
  }

  function pawn(l, src, a) {
    var f = a >> 4;
    if (f === 0 || f === 7) {
      for (var c = QUEEN; c >= KNIGHT; c--) l.push(src | (a << 7) | (c << 14));
    } else l.push(src | (a << 7));
  }

  var REMOVES = new Int8Array(128);
  REMOVES.fill(15);
  REMOVES[0] = 13; REMOVES[4] = 12; REMOVES[7] = 14; REMOVES[112] = 7; REMOVES[116] = 3; REMOVES[119] = 11;

  var stack = [], high = 0;

  /* Makes the move; returns false (and undoes it) if it leaves its own king in check. */
  function perform(m) {
    var src = m & 127, a = (m >> 7) & 127, promo = (m >> 14) & 7, marker = m >> 17;
    var p = t[src], u = stack[high] || (stack[high] = {});
    u.m = m; u.capt = t[a]; u.castling = castling; u.epSquare = epSquare;
    high++;
    t[src] = 0;
    t[a] = promo ? promo | (turn << 3) : p;
    if (marker === 1) { u.capt = t[a + (turn ? 16 : -16)]; t[a + (turn ? 16 : -16)] = 0; }
    if ((p & 7) === KING) {
      king[turn] = a;
      if (marker === 2) {
        if (a > src) { t[src + 1] = t[src + 3]; t[src + 3] = 0; }
        else { t[src - 1] = t[src - 4]; t[src - 4] = 0; }
      }
    }
    castling &= REMOVES[src] & REMOVES[a];
    epSquare = marker === 3 ? (src + a) >> 1 : -1;
    turn ^= 1;
    if (attacked(king[turn ^ 1], turn)) { undo(); return false; }
    return true;
  }

  function undo() {
    var u = stack[--high], m = u.m;
    var src = m & 127, a = (m >> 7) & 127, promo = (m >> 14) & 7, marker = m >> 17;
    turn ^= 1;
    var p = t[a];
    t[src] = promo ? PAWN | (turn << 3) : p;
    t[a] = u.capt;
    if (marker === 1) { t[a] = 0; t[a + (turn ? 16 : -16)] = u.capt; }
    if ((p & 7) === KING) {
      king[turn] = src;
      if (marker === 2) {
        if (a > src) { t[src + 3] = t[src + 1]; t[src + 1] = 0; }
        else { t[src - 4] = t[src - 1]; t[src - 1] = 0; }
      }
    }
    castling = u.castling;
    epSquare = u.epSquare;
  }

  function hasLegal() {
    var l = generate();
    for (var i = 0; i < l.length; i++) if (perform(l[i])) { undo(); return true; }
    return false;
  }

  /* The defense that has refuted most often at each depth, to try it first. */
  var refutes = [0, 0, 0, 0];

  /* Can the side to move give mate in "n" of its own moves or fewer? */
  function hasMate(n) {
    var l = generate(), quietMoves = [], i;
    for (i = 0; i < l.length; i++) {
      if (!perform(l[i])) continue;
      var good = false;
      if (inCheck()) good = noEscape(n - 1);
      else if (n > 1) quietMoves.push(l[i]);
      undo();
      if (good) return true;
    }
    for (i = 0; i < quietMoves.length; i++) {
      perform(quietMoves[i]);
      var works = noEscape(n - 1);
      undo();
      if (works) return true;
    }
    return false;
  }

  /* The defender moves: is it already mate, or is there mate in "n" whatever the reply? */
  function noEscape(n) {
    if (n <= 0) return inCheck() && !hasLegal();
    var l = generate(), anyGame = false, i, m;
    var r = l.indexOf(refutes[n]);
    if (r > 0) { l[r] = l[0]; l[0] = refutes[n]; }
    for (i = 0; i < l.length; i++) {
      m = l[i];
      if (!perform(m)) continue;
      anyGame = true;
      var still = hasMate(n);
      undo();
      if (!still) { refutes[n] = m; return false; }
    }
    return anyGame || inCheck();
  }

  function legalList() {
    return generate().filter(function (m) {
      if (!perform(m)) return false;
      undo();
      return true;
    });
  }

  function move(m) {
    var c = (m >> 14) & 7;
    return { from: fullName(m & 127), to: fullName((m >> 7) & 127), promotion: c ? LETTERS.charAt(c) : null };
  }

  function probe(fen, spec, remaining) {
    var cannot = { works: false, ended: false };
    load(fen);
    high = 0;
    var l = legalList();
    for (var i = 0; i < l.length; i++) {
      var j = move(l[i]);
      if (!spec || j.from !== spec.from || j.to !== spec.to ||
          j.promotion !== (spec.promotion || null)) continue;
      perform(l[i]);
      var mate = inCheck() && !hasLegal();
      var works = mate || (remaining > 1 && noEscape(Math.min(remaining, 3) - 1));
      undo();
      return { works: works, ended: mate };
    }
    return cannot;
  }

  /*
   * The opponent moves in "fen"; "remaining" is the number of moves the player has left.
   * Picks the reply that delays mate the most; if equal, the one that leaves
   * fewer moves that achieve it.
   */
  function defend(fen, remaining) {
    load(fen);
    high = 0;
    var cap = Math.max(1, Math.min(3, remaining || 1));
    var l = legalList(), best = null, bestNote = -1;
    for (var i = 0; i < l.length; i++) {
      perform(l[i]);
      var n = 1;
      while (n <= cap && !hasMate(n)) n++;
      var ways = 0;
      if (n === 1) {
        var r = legalList();
        for (var j = 0; j < r.length; j++) {
          perform(r[j]);
          if (inCheck() && !hasLegal()) ways++;
          undo();
        }
      }
      undo();
      var note = n * 1000 - ways;
      if (note > bestNote) { bestNote = note; best = l[i]; }
    }
    return best === null ? null : move(best);
  }

  var LIST = /*LIST*/[
    { id: 'm1-01', fen: '7r/1p2kp1p/1p2p2b/2p1B3/1P1PK1p1/r4P2/P1P3PP/R3R3 b - - 0 1', mate: 1 },
    { id: 'm1-02', fen: '3r1rk1/pq3p1p/1p3QP1/2p1p1N1/8/BP1P2P1/2n2P2/1R3KR1 w - - 0 1', mate: 1 },
    { id: 'm1-03', fen: '7r/p2k2pp/p2b1n2/P4K2/8/8/1PP4P/RNBr3R b - - 0 1', mate: 1 },
    { id: 'm1-04', fen: '3r3r/1p1nb1pp/2pk2p1/B7/p1BP1n2/P5N1/1PP2PPP/R5K1 w - - 0 1', mate: 1 },
    { id: 'm1-05', fen: 'r1bqkb1r/ppQ2ppp/4pn2/8/3n1B2/2N5/PP2PPPP/R3KBNR b KQkq - 0 1', mate: 1 },
    { id: 'm1-06', fen: 'rn3b1r/pp1n2pp/q7/2P5/kP2QB2/4PP2/2P3PP/2R1KB1R w K - 0 1', mate: 1 },
    { id: 'm1-07', fen: 'rn2k3/5ppp/1pp5/p2PNbq1/3Pn3/Q5P1/PP2PP1P/R3KB1R b - - 0 1', mate: 1 },
    { id: 'm1-08', fen: '3r2k1/p1p2ppN/1p6/3Q1b2/3P4/3nP1P1/Pq3PBP/5K1R b - - 0 1', mate: 1 },
    { id: 'm1-09', fen: '2r2r2/p2qk1pp/3p4/1p1p3B/1P5b/1QP1B3/1P3PP1/4R1K1 w - - 0 1', mate: 1 },
    { id: 'm1-10', fen: 'r2qkbr1/pppbp1p1/n7/3Pp2p/4B3/2P1B1P1/PP2PP1P/R2Q1RK1 w q - 0 1', mate: 1 },
    { id: 'm1-11', fen: 'r3k1nr/ppp2pQp/2np4/2b1p3/4P3/2N2qP1/PPPP3P/R1B1KB1R b - - 0 1', mate: 1 },
    { id: 'm1-12', fen: 'r2qk1r1/pp1n1p2/3Q2pp/8/4Np2/8/PPP2PPP/R3R1K1 w q - 0 1', mate: 1 },
    { id: 'm2-01', fen: '6B1/5P2/4k2n/2Bp2K1/4b3/7P/5P2/8 w - - 0 1', mate: 2 },
    { id: 'm2-02', fen: '5n2/2bk4/1p1pp3/8/1P4p1/8/Kpr5/1RQ3R1 b - - 0 1', mate: 2 },
    { id: 'm2-03', fen: '4r1k1/pp1b1ppp/2N5/3Q4/B5n1/2P3b1/PP3PP1/R1B2K2 b - - 0 1', mate: 2 },
    { id: 'm2-04', fen: '2b2bkr/1pp3pp/8/4pN1Q/6P1/2N2q2/PPP4P/R5K1 b - - 0 1', mate: 2 },
    { id: 'm2-05', fen: '5kr1/p3R2p/1p3p2/2p2N2/1nB2B2/6P1/PqP3KP/8 w - - 0 1', mate: 2 },
    { id: 'm2-06', fen: '1q4k1/r1p4r/p1nbPBNp/8/6Q1/4P3/PP3PPP/1R4K1 w - - 0 1', mate: 2 },
    { id: 'm2-07', fen: '1r4k1/r4ppp/3R4/1p6/2q1p3/8/PP3PPP/3R2K1 w - - 0 1', mate: 2 },
    { id: 'm2-08', fen: 'r2q1k2/1bppn2Q/p1p2pp1/8/3p4/8/PPP2PPP/R1B1R1K1 w - - 0 1', mate: 2 },
    { id: 'm2-09', fen: '3q1kr1/1p4p1/3rb2p/2p5/Q7/2P1P3/PP3PPP/1RB3K1 b - - 0 1', mate: 2 },
    { id: 'm2-10', fen: '6k1/p5p1/1pp4p/1q3pQN/8/6n1/2P2PPP/R5KR b - - 0 1', mate: 2 },
    { id: 'm2-11', fen: '2R2r2/p5Qp/3pk3/2p3b1/4p3/P7/5qPP/2R4K b - - 0 1', mate: 2 },
    { id: 'm2-12', fen: '2rr2k1/pp3ppp/5q1P/2n1p3/P3P3/R3BP2/1Pp3P1/3Q2KR b - - 0 1', mate: 2 },
    { id: 'm2-13', fen: '6rk/1n4pp/1p4q1/1Q4N1/8/3PP2R/PP4PP/6K1 w - - 0 1', mate: 2 },
    { id: 'm2-14', fen: '5b2/P4k2/1P6/4P3/R7/4PpPN/2q1pK1p/B7 b - - 0 1', mate: 2 },
    { id: 'm2-15', fen: '3r2r1/1b3kpQ/2p5/pp2p3/3q3P/1Pn2NPB/P3PP2/R3K1R1 b - - 0 1', mate: 2 },
    { id: 'm2-16', fen: '8/pr3p2/1pN5/q1pNR3/P5kP/1P4P1/2P2P2/6K1 w - - 0 1', mate: 2 },
    { id: 'm2-17', fen: 'r6r/pp6/2p3Rp/5R2/2kPp3/2P5/1P1K3P/8 w - - 0 1', mate: 2 },
    { id: 'm2-18', fen: 'r1bqkr2/p3ppQp/1pp3pB/2Pp4/4n3/2N2N2/1P3PPP/R3KB1R w - - 0 1', mate: 2 },
    { id: 'm3-01', fen: '3R4/1Pk5/2P1r3/4Pp2/5P1p/4K1p1/6PP/8 w - - 0 1', mate: 3 },
    { id: 'm3-02', fen: 'r1k3r1/pppN3p/8/q1b2Q2/8/2N5/PPP2PPP/R4RK1 w - - 0 1', mate: 3 },
    { id: 'm3-03', fen: '3r4/2q2p1k/bp2p1p1/4p2p/PR2p2P/2P1P1P1/5P1R/6K1 b - - 0 1', mate: 3 },
    { id: 'm3-04', fen: '4B3/1p5p/2p2k2/5b1K/3r4/8/8/2R5 b - - 0 1', mate: 3 },
    { id: 'm3-05', fen: 'r5kr/p1Q3p1/1p6/3q2Bp/3n4/4R3/PP3PPP/6K1 b - - 0 1', mate: 3 },
    { id: 'm3-06', fen: '2b2rk1/1pp2ppp/2n2q2/1Q1p4/4n1PP/P4N2/P1p2P2/R3KB1R b - - 0 1', mate: 3 },
    { id: 'm3-07', fen: 'r2k2r1/1pp3pp/3bQ3/p7/2B5/P6P/1P3P1P/2KR3R w - - 0 1', mate: 3 },
    { id: 'm3-08', fen: 'rq3r1k/pp1b1p2/n1p2N2/2P5/2PQ2p1/P2P2P1/6BP/5R1K w - - 0 1', mate: 3 },
    { id: 'm3-09', fen: '7k/6pp/p4p2/1p5P/4BP2/8/P2K2P1/4R3 w - - 0 1', mate: 3 },
    { id: 'm3-10', fen: 'r7/2p3k1/2p2pp1/7p/6P1/5P1P/1p1r4/5R1K b - - 0 1', mate: 3 }
  ];

  var api = { list: LIST, probe: probe, defend: defend };
  if (typeof module !== 'undefined' && module.exports) {
    /* Only for the tools that search and check puzzles in node. */
    api.inner = {
      load: function (f) { load(f); high = 0; }, legalList: legalList, perform: perform,
      undo: undo, inCheck: inCheck, hasLegal: hasLegal, hasMate: hasMate,
      noEscape: noEscape, move: move, attacked: attacked,
      status: function () { return { t: t, turn: turn, king: king }; }
    };
    module.exports = api;
  }
  if (root) root.Puzzles = api;
})(typeof window !== 'undefined' ? window : null);
