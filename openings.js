/*
 * Opening names. Each row: moves (from and to squares) and the name.
 * They are recognized by position, so other move orders work too.
 */
(function () {
  'use strict';

  var TABLE = [
    /* First move */
    ['e2e4', "King's Pawn Opening"],
    ['d2d4', "Queen's Pawn Opening"],
    ['c2c4', 'English Opening'],
    ['f2f4', 'Bird Opening'],
    ['b2b3', 'Larsen Opening'],
    ['g1f3 d7d5 c2c4', 'Réti Opening'],
    ['c2c4 e7e5', 'English Opening, Reversed Sicilian'],
    ['c2c4 c7c5', 'English Opening, Symmetrical Variation'],

    /* 1.e4 e5 */
    ['e2e4 e7e5', 'Open Game'],
    ['e2e4 e7e5 g1f3', "King's Knight Opening"],
    ['e2e4 e7e5 g1f3 b8c6 f1b5', 'Ruy Lopez'],
    ['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6', 'Ruy Lopez, Morphy Defense'],
    ['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5c6', 'Ruy Lopez, Exchange Variation'],
    ['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7', 'Ruy Lopez, Closed'],
    ['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f6e4', 'Ruy Lopez, Open'],
    ['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 e8g8 c2c3 d7d5', 'Ruy Lopez, Marshall Attack'],
    ['e2e4 e7e5 g1f3 b8c6 f1b5 g8f6', 'Ruy Lopez, Berlin Defense'],
    ['e2e4 e7e5 g1f3 b8c6 f1b5 f7f5', 'Ruy Lopez, Schliemann Defense'],
    ['e2e4 e7e5 g1f3 b8c6 f1b5 f8c5', 'Ruy Lopez, Classical Defense'],
    ['e2e4 e7e5 g1f3 b8c6 f1c4', 'Italian Game'],
    ['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5', 'Italian Game, Giuoco Piano'],
    ['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 d2d3', 'Italian Game, Giuoco Pianissimo'],
    ['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 b2b4', 'Evans Gambit'],
    ['e2e4 e7e5 g1f3 b8c6 f1c4 g8f6', 'Two Knights Defense'],
    ['e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5 d7d5 e4d5 f6d5 g5f7', 'Two Knights Defense, Fried Liver Attack'],
    ['e2e4 e7e5 g1f3 b8c6 f1c4 f8e7', 'Hungarian Defense'],
    ['e2e4 e7e5 g1f3 b8c6 d2d4', 'Scotch Game'],
    ['e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f1c4', 'Scotch Gambit'],
    ['e2e4 e7e5 g1f3 b8c6 c2c3', 'Ponziani Opening'],
    ['e2e4 e7e5 g1f3 b8c6 b1c3', 'Three Knights Opening'],
    ['e2e4 e7e5 g1f3 b8c6 b1c3 g8f6', 'Four Knights Game'],
    ['e2e4 e7e5 g1f3 g8f6', 'Petrov Defense'],
    ['e2e4 e7e5 g1f3 d7d6', 'Philidor Defense'],
    ['e2e4 e7e5 g1f3 f7f5', 'Latvian Gambit'],
    ['e2e4 e7e5 f2f4', "King's Gambit"],
    ['e2e4 e7e5 f2f4 e5f4', "King's Gambit Accepted"],
    ['e2e4 e7e5 f2f4 f8c5', "King's Gambit Declined"],
    ['e2e4 e7e5 b1c3', 'Vienna Game'],
    ['e2e4 e7e5 f1c4', "Bishop's Opening"],
    ['e2e4 e7e5 d2d4 e5d4 d1d4', 'Center Game'],

    /* Sicilian */
    ['e2e4 c7c5', 'Sicilian Defense'],
    ['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6', 'Sicilian Defense, Najdorf Variation'],
    ['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6', 'Sicilian Defense, Dragon Variation'],
    ['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e6', 'Sicilian Defense, Scheveningen Variation'],
    ['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 b8c6', 'Sicilian Defense, Classical Variation'],
    ['e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g7g6', 'Sicilian Defense, Accelerated Dragon'],
    ['e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5', 'Sicilian Defense, Sveshnikov Variation'],
    ['e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 e7e5 d4b5 d7d6', 'Sicilian Defense, Kalashnikov Variation'],
    ['e2e4 c7c5 g1f3 e7e6 d2d4 c5d4 f3d4 a7a6', 'Sicilian Defense, Kan Variation'],
    ['e2e4 c7c5 g1f3 e7e6 d2d4 c5d4 f3d4 b8c6', 'Sicilian Defense, Taimanov Variation'],
    ['e2e4 c7c5 g1f3 b8c6 f1b5', 'Sicilian Defense, Rossolimo Attack'],
    ['e2e4 c7c5 g1f3 d7d6 f1b5', 'Sicilian Defense, Moscow Variation'],
    ['e2e4 c7c5 c2c3', 'Sicilian Defense, Alapin Variation'],
    ['e2e4 c7c5 b1c3', 'Sicilian Defense, Closed'],
    ['e2e4 c7c5 d2d4 c5d4 c2c3', 'Sicilian Defense, Smith-Morra Gambit'],

    /* French and Caro-Kann */
    ['e2e4 e7e6', 'French Defense'],
    ['e2e4 e7e6 d2d4 d7d5 b1c3 f8b4', 'French Defense, Winawer Variation'],
    ['e2e4 e7e6 d2d4 d7d5 b1c3 g8f6', 'French Defense, Classical Variation'],
    ['e2e4 e7e6 d2d4 d7d5 b1c3 d5e4', 'French Defense, Rubinstein Variation'],
    ['e2e4 e7e6 d2d4 d7d5 b1d2', 'French Defense, Tarrasch Variation'],
    ['e2e4 e7e6 d2d4 d7d5 e4e5', 'French Defense, Advance Variation'],
    ['e2e4 e7e6 d2d4 d7d5 e4d5 e6d5', 'French Defense, Exchange Variation'],
    ['e2e4 c7c6', 'Caro-Kann Defense'],
    ['e2e4 c7c6 d2d4 d7d5 e4e5', 'Caro-Kann Defense, Advance Variation'],
    ['e2e4 c7c6 d2d4 d7d5 e4d5 c6d5', 'Caro-Kann Defense, Exchange Variation'],
    ['e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 c2c4', 'Caro-Kann Defense, Panov Attack'],
    ['e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5', 'Caro-Kann Defense, Classical Variation'],
    ['e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 b8d7', 'Caro-Kann Defense, Karpov Variation'],

    /* Other replies to 1.e4 */
    ['e2e4 d7d5', 'Scandinavian Defense'],
    ['e2e4 g8f6', 'Alekhine Defense'],
    ['e2e4 d7d6 d2d4 g8f6', 'Pirc Defense'],
    ['e2e4 g7g6', 'Modern Defense'],
    ['e2e4 b8c6', 'Nimzowitsch Defense'],
    ['e2e4 b7b6', 'Owen Defense'],

    /* 1.d4 d5 */
    ['d2d4 d7d5 c2c4', "Queen's Gambit"],
    ['d2d4 d7d5 c2c4 d5c4', "Queen's Gambit Accepted"],
    ['d2d4 d7d5 c2c4 e7e6', "Queen's Gambit Declined"],
    ['d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c4d5 e6d5', "Queen's Gambit Declined, Exchange Variation"],
    ['d2d4 d7d5 c2c4 e7e6 b1c3 c7c5', 'Tarrasch Defense'],
    ['d2d4 d7d5 c2c4 c7c6', 'Slav Defense'],
    ['d2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 e7e6', 'Semi-Slav Defense'],
    ['d2d4 d7d5 c2c4 b8c6', 'Chigorin Defense'],
    ['d2d4 d7d5 c2c4 e7e5', 'Albin Countergambit'],
    ['d2d4 d7d5 c1f4', 'London System'],
    ['d2d4 d7d5 g1f3 g8f6 c1f4', 'London System'],
    ['d2d4 d7d5 g1f3 g8f6 e2e3 e7e6 f1d3', 'Colle System'],
    ['d2d4 d7d5 e2e4 d5e4 b1c3', 'Blackmar-Diemer Gambit'],

    /* 1.d4 with other replies */
    ['d2d4 g8f6 c1f4', 'London System'],
    ['d2d4 g8f6 g1f3 e7e6 c1f4', 'London System'],
    ['d2d4 g8f6 c1g5', 'Trompowsky Attack'],
    ['d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6', "King's Indian Defense"],
    ['d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8 f1e2 e7e5', "King's Indian Defense, Classical Variation"],
    ['d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 f2f3', "King's Indian Defense, Sämisch Variation"],
    ['d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 f2f4', "King's Indian Defense, Four Pawns Attack"],
    ['d2d4 g8f6 c2c4 g7g6 b1c3 d7d5', 'Grünfeld Defense'],
    ['d2d4 g8f6 c2c4 e7e6 b1c3 f8b4', 'Nimzo-Indian Defense'],
    ['d2d4 g8f6 c2c4 e7e6 g1f3 b7b6', "Queen's Indian Defense"],
    ['d2d4 g8f6 c2c4 e7e6 g1f3 f8b4', 'Bogo-Indian Defense'],
    ['d2d4 g8f6 c2c4 e7e6 g2g3 d7d5', 'Catalan Opening'],
    ['d2d4 g8f6 c2c4 c7c5 d4d5', 'Benoni Defense'],
    ['d2d4 g8f6 c2c4 c7c5 d4d5 b7b5', 'Benko Gambit'],
    ['d2d4 g8f6 c2c4 e7e5', 'Budapest Gambit'],
    ['d2d4 f7f5', 'Dutch Defense']
  ];

  var index = null;

  /* The position without the counters; the en passant square only counts if a capture is really possible. */
  function posKey(m) {
    var c = m.fen().split(' ');
    if (c[3] !== '-' && !m.legalMoves().some(function (j) { return j.piece === 'p' && j.to === c[3] && j.capture; })) c[3] = '-';
    return c.slice(0, 4).join(' ');
  }
  function playMove(m, t) {
    return typeof t === 'string' && !!m.playMove({ from: t.slice(0, 2), to: t.slice(2, 4), promotion: t.charAt(4) || null });
  }
  function prepare() {
    var m = window.createEngine();
    index = {};
    TABLE.forEach(function (rank) {
      m.reset();
      if (rank[0].split(' ').every(function (t) { return playMove(m, t); })) index[posKey(m)] = rank[1];
    });
  }

  function fullName(moves) {
    if (!Array.isArray(moves) || !window.createEngine) return null;
    if (!index) prepare();
    var m = window.createEngine(), found = null;
    for (var i = 0; i < moves.length && i < 30; i++) {
      if (!playMove(m, moves[i])) break;
      var n = index[posKey(m)];
      if (n) found = { fullName: n, to: i + 1 };
    }
    return found;
  }

  window.Openings = { fullName: fullName, table: TABLE };
})();
