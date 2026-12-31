/*
 * Engine tests. Run them with:  node tests/test.js
 * Nothing needs to be installed.
 */
'use strict';

const path = require('path');
const { createEngine } = require(path.join(__dirname, '..', 'engine.js'));

let passedCount = 0;
let failedCount = 0;
const startedMs = Date.now();

function trial(fullName, fn) {
  const t = Date.now();
  try {
    fn();
    passedCount++;
    console.log('  ok    ' + fullName + ' (' + (Date.now() - t) + ' ms)');
  } catch (e) {
    failedCount++;
    console.log('  FAIL  ' + fullName + '\n        ' + e.message);
  }
}

function section(t) { console.log('\n' + t); }

function equal(trueScore, expected, what) {
  const a = JSON.stringify(trueScore);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error((what ? what + ': ' : '') + 'expected ' + b + ' and got ' + a);
}

function truthy(v, what) { if (!v) throw new Error(what || 'expected a truthy value'); }

function engineAt(fen) {
  const m = createEngine();
  if (fen) truthy(m.loadFEN(fen) !== false, 'could not load ' + fen);
  return m;
}

/* "e2e4", "e7e8q" */
function j(t) {
  return { from: t.slice(0, 2), to: t.slice(2, 4), promotion: t[4] || null };
}

function playLine(m, text) {
  for (const t of text.split(' ')) truthy(m.playMove(j(t)), 'illegal move ' + t);
}

function isLegal(m, r) {
  return m.legalMoves().some(x => x.from === r.from && x.to === r.to && x.promotion === r.promotion);
}

/* Brute-force mate finder, independent from the bot, to check it. */
function matesIn(m, spec, moves) {
  truthy(m.playMove(spec), 'illegal move in the checker');
  const e = m.status();
  let ok;
  if (e.reason === 'mate') ok = true;
  else if (moves <= 1 || e.over) ok = false;
  else {
    ok = m.legalMoves().every(resp => {
      m.playMove(resp);
      const exists = m.legalMoves().some(another => matesIn(m, another, moves - 1));
      m.undo();
      return exists;
    });
  }
  m.undo();
  return ok;
}

const INITIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const KIWIPETE = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';

section('Rules: counting positions (perft)');

trial('starting position, depths 1 to 4', () => {
  const m = engineAt();
  equal([m.perft(1), m.perft(2), m.perft(3), m.perft(4)], [20, 400, 8902, 197281]);
  equal(m.fen(), INITIAL, 'perft must not change the position');
});

trial('Kiwipete, depths 1 to 3', () => {
  const m = engineAt(KIWIPETE);
  equal([m.perft(1), m.perft(2), m.perft(3)], [48, 2039, 97862]);
  equal(m.fen(), KIWIPETE);
});

trial('endgame with pins and en passant captures', () => {
  const m = engineAt('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
  equal([m.perft(1), m.perft(2), m.perft(3), m.perft(4)], [14, 191, 2812, 43238]);
});

trial('promotions and castling', () => {
  const m = engineAt('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1');
  equal([m.perft(1), m.perft(2), m.perft(3)], [6, 264, 9467]);
});

trial('promotion position with captures', () => {
  const m = engineAt('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8');
  equal([m.perft(1), m.perft(2), m.perft(3)], [44, 1486, 62379]);
});

section('FEN, move and undo');

trial('the en passant square only appears if there is a legal capture', () => {
  const m = engineAt();
  playLine(m, 'e2e4');
  equal(m.fen(), 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
  playLine(m, 'a7a6 e4e5 d7d5');
  equal(m.fen(), 'rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3');
});

trial('pinned en passant capture: not announced', () => {
  const m = engineAt('4r2k/3p4/8/4P3/8/8/8/4K3 b - - 0 1');
  playLine(m, 'd7d5');
  equal(m.fen().split(' ')[3], '-');
  equal(m.playMove(j('e5d6')), null);
});

trial('an illegal move returns null and changes nothing', () => {
  const m = engineAt();
  equal(m.playMove(j('e2e5')), null);
  equal(m.playMove({ from: 'z9', to: 'e4' }), null);
  equal(m.playMove(null), null);
  equal(m.playMove(j('e2e4q')), null);
  equal(m.fen(), INITIAL);
  equal(m.undo(), false);
});

trial('shape of the returned move', () => {
  const m = engineAt();
  equal(m.playMove({ from: 'g1', to: 'f3' }),
    { from: 'g1', to: 'f3', promotion: null, piece: 'n', color: 'w', capture: null });
});

trial('the four promotions are four moves', () => {
  const m = engineAt('8/P6k/8/8/8/8/7K/8 w - - 0 1');
  equal(m.legalMoves().filter(x => x.from === 'a7').map(x => x.promotion).sort(), ['b', 'n', 'q', 'r']);
  equal(m.playMove(j('a7a8')), null, 'without choosing a piece there is no promotion');
  truthy(m.playMove(j('a7a8n')));
  equal(m.fen().split(' ')[0], 'N7/7k/8/8/8/8/7K/8');
});

trial('undo restores the exact FEN (castling, en passant, promotion)', () => {
  for (const fen of [KIWIPETE, 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8']) {
    const m = engineAt(fen);
    for (const x of m.legalMoves()) {
      truthy(m.playMove(x));
      for (const y of m.legalMoves()) {
        const before = m.fen();
        truthy(m.playMove(y));
        truthy(m.undo());
        equal(m.fen(), before);
      }
      truthy(m.undo());
      equal(m.fen(), fen);
    }
  }
});

trial('random games: going there and back leaves everything the same', () => {
  let s = 7;
  const rnd = n => { s = (s * 48271) % 2147483647; return s % n; };
  for (let p = 0; p < 20; p++) {
    const m = engineAt();
    const fens = [m.fen()];
    for (let i = 0; i < 200 && !m.status().over; i++) {
      const l = m.legalMoves();
      m.playMove(l[rnd(l.length)]);
      const clone = engineAt(m.fen());
      equal(clone.fen(), m.fen());
      fens.push(m.fen());
    }
    while (fens.length > 1) {
      fens.pop();
      truthy(m.undo());
      equal(m.fen(), fens[fens.length - 1]);
    }
  }
});

trial('an impossible FEN is rejected without changing the position', () => {
  const m = engineAt();
  for (const wrong of ['', 'hello', '8/8/8/8/8/8/8/8 w - - 0 1', '4k3/8/8/8/8/8/8/4R2K w - - 0 1']) {
    equal(m.loadFEN(wrong), false, wrong);
  }
  equal(m.fen(), INITIAL);
});

section('Game endings');

trial("fool's mate", () => {
  const m = engineAt();
  playLine(m, 'f2f3 e7e5 g2g4 d8h4');
  equal(m.status(), { turn: 'w', check: true, over: true, reason: 'mate', winner: 'b' });
  equal(m.legalMoves(), []);
  equal(m.think({ level: 3 }), null);
});

trial('stalemate', () => {
  const m = engineAt('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  equal(m.status(), { turn: 'b', check: false, over: true, reason: 'stalemate', winner: null });
});

trial('repetition on the third time, and it is cancelled by undo', () => {
  const m = engineAt();
  playLine(m, 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1');
  equal(m.status().over, false);
  playLine(m, 'f6g8');
  equal(m.status().reason, 'repetition');
  equal(m.think({ level: 2 }), null);
  m.undo();
  equal(m.status().over, false);
});

trial('losing the right to castle changes the position', () => {
  const m = engineAt('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  playLine(m, 'h1g1 h8g8 g1h1 g8h8 h1g1 h8g8 g1h1 g8h8');
  equal(m.status().over, false, 'the first time it came up all castling was available');
  playLine(m, 'h1g1 h8g8 g1h1 g8h8');
  equal(m.status().reason, 'repetition');
});

trial('fifty-move rule', () => {
  const m = engineAt('4k3/8/8/8/8/8/8/R3K3 w - - 99 80');
  equal(m.status().over, false);
  playLine(m, 'a1a2');
  equal(m.status().reason, 'fifty');
  const n = engineAt('4k3/8/8/8/8/8/4P3/R3K3 w - - 99 80');
  playLine(n, 'e2e3');
  equal(n.status().over, false, 'moving a pawn resets the count');
});

trial('mate has priority over the fifty moves', () => {
  const m = engineAt('7k/8/6K1/8/8/8/8/R7 w - - 99 80');
  playLine(m, 'a1a8');
  equal(m.status().reason, 'mate');
  equal(m.status().winner, 'w');
});

trial('insufficient material', () => {
  const proven = [
    '4k3/8/8/8/8/8/8/4K3 w - - 0 1',
    '4k3/8/8/8/8/8/8/2B1K3 w - - 0 1',
    '4k3/8/8/8/8/8/8/1N2K3 w - - 0 1',
    '4kb2/8/8/8/8/8/8/2B1K3 w - - 0 1',
    '4k3/8/8/8/8/B7/8/2B1K3 w - - 0 1'
  ];
  const cannot = [
    '2b1k3/8/8/8/8/8/8/2B1K3 w - - 0 1',
    '4k3/8/8/8/8/8/8/1NN1K3 w - - 0 1',
    '4k3/8/8/8/8/8/8/2BBK3 w - - 0 1',
    '1n2k3/8/8/8/8/8/8/1N2K3 w - - 0 1',
    '4k3/8/8/8/8/8/P7/4K3 w - - 0 1'
  ];
  for (const f of proven) equal(engineAt(f).status().reason, 'material', f);
  for (const f of cannot) equal(engineAt(f).status().reason, null, f);
});

section('English algebraic notation');

function san(fen, spec) { return engineAt(fen).notation(j(spec)); }

trial('pieces, pawns and captures', () => {
  const m = engineAt();
  equal([m.notation(j('e2e4')), m.notation(j('g1f3'))], ['e4', 'Nf3']);
  equal(m.notation(j('e2e5')), null);
  playLine(m, 'e2e4 d7d5');
  equal(m.notation(j('e4d5')), 'exd5');
  equal(m.notation(j('f1b5')), 'Bb5+');
  equal(san('4k3/8/8/8/8/8/8/R2QK3 w - - 0 1', 'd1d4'), 'Qd4');
  equal(san('4k3/8/8/8/8/8/8/R2QK3 w - - 0 1', 'a1a2'), 'Ra2');
  equal(san('4k3/8/8/8/8/8/8/R2QK3 w - - 0 1', 'e1f2'), 'Kf2');
});

trial('castling', () => {
  const f = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
  equal([san(f, 'e1g1'), san(f, 'e1c1')], ['O-O', 'O-O-O']);
  equal(san('5k2/8/8/8/8/8/8/4K2R w K - 0 1', 'e1g1'), 'O-O+');
});

trial('promotion, check, mate and en passant', () => {
  equal(san('8/P6k/8/8/8/8/7K/8 w - - 0 1', 'a7a8q'), 'a8=Q');
  equal(san('8/P6k/8/8/8/8/7K/8 w - - 0 1', 'a7a8n'), 'a8=N');
  equal(san('1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1', 'a7b8r'), 'axb8=R+');
  equal(san('7k/8/6K1/8/8/8/8/R7 w - - 0 1', 'a1a8'), 'Ra8#');
  equal(san('rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3', 'e5d6'), 'exd6');
});

trial('disambiguation by file, rank or both', () => {
  equal(san('4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1', 'b1d2'), 'Nbd2');
  equal(san('4k3/8/8/R7/8/8/8/R3K3 w - - 0 1', 'a1a3'), 'R1a3');
  equal(san('8/k7/8/8/4Q2Q/8/K7/7Q w - - 0 1', 'h4e1'), 'Qh4e1');
  equal(san('8/k7/8/8/4Q2Q/8/K7/7Q w - - 0 1', 'e4e1'), 'Qee1');
  equal(san('8/k7/8/8/4Q2Q/8/K7/7Q w - - 0 1', 'h1e1'), 'Q1e1');
});

trial('a pinned piece does not force disambiguation', () => {
  equal(san('4r2k/8/8/8/8/8/4N3/1N2K3 w - - 0 1', 'b1c3'), 'Nc3');
});

section('The bot: mates');

const MATE_IN_1 = [
  '7k/8/6K1/8/8/8/8/R7 w - - 0 1',
  '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
  'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
  'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2',
  '7k/P5pp/8/8/8/8/8/K7 w - - 0 1'
];

trial('mate in 1 at all three levels', () => {
  for (const f of MATE_IN_1) {
    for (const level of [1, 2, 3]) {
      const m = engineAt(f);
      const r = m.think({ level });
      m.playMove(r);
      equal(m.status().reason, 'mate', 'level ' + level + ' on ' + f);
    }
  }
});

const MATE_IN_2 = [
  'r2qkb1r/pp2nppp/3p4/2pNN1B1/2BnP3/3P4/PPP2PPP/R2bK2R w KQkq - 1 1',
  '6k1/pp3ppp/8/8/8/2Q5/4RPPP/r3r1K1 w - - 0 1',
  '7k/8/5K2/8/8/8/8/6R1 w - - 0 1',
  '2bqkbn1/2pppp2/np2N3/r3P1p1/p2N2B1/5Q2/PPPPPP1P/RNB1K2r w Q - 0 1',
  'kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1',
  '1r5k/6pp/7N/8/2Q5/8/5PPP/6K1 w - - 0 1'
];

trial('mate in 2 at the hard level', () => {
  let checkedCount = 0;
  for (const f of MATE_IN_2) {
    const m = engineAt(f);
    if (!m.legalMoves().some(x => matesIn(m, x, 2))) continue;
    checkedCount++;
    const r = m.think({ level: 3, timeMs: 2000 });
    truthy(matesIn(m, r, 2), 'did not find the mate in ' + f + ' (played ' + r.from + r.to + ')');
  }
  truthy(checkedCount >= 4, 'only ' + checkedCount + ' positions had a mate in 2');
});

section('The bot: legality, time and untouched position');

const POSITIONS = [
  INITIAL, KIWIPETE,
  '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',
  'r1bq1rk1/pp2bppp/2n2n2/3p4/3P4/2NB1N2/PP3PPP/R1BQ1RK1 w - - 0 10',
  'R6R/3Q4/1Q4Q1/4Q3/2Q4Q/Q4Q2/pp1Q4/kBNN1KB1 w - - 0 1'
];

trial('respects the time (150 ms margin) and leaves the position alone', () => {
  const worse = {};
  for (const f of POSITIONS) {
    for (const [level, timeMs] of [[1, 100], [2, 500], [3, 50], [3, 1000], [3, 0], [2, 1]]) {
      const m = engineAt(f);
      if (m.status().over) continue;
      const before = m.fen();
      const t = Date.now();
      const r = m.think({ level, timeMs });
      const tookMs = Date.now() - t;
      truthy(r && isLegal(m, r), 'illegal move at ' + f);
      equal(m.fen(), before);
      truthy(tookMs <= timeMs + 150, 'level ' + level + ' took ' + tookMs + ' ms with ' + timeMs);
      worse[level] = Math.max(worse[level] || 0, tookMs - timeMs);
    }
  }
});

trial('without timeMs: level 2 takes about 0.5 s and level 3 stays under 2 s', () => {
  for (const [level, cap] of [[1, 450], [2, 650], [3, 2150]]) {
    const m = engineAt('r1bq1rk1/pp2bppp/2n2n2/3p4/3P4/2NB1N2/PP3PPP/R1BQ1RK1 w - - 0 10');
    const t = Date.now();
    const r = m.think({ level });
    const tookMs = Date.now() - t;
    console.log('        level ' + level + ': ' + tookMs + ' ms, depth ' + r.depth + ', ' + r.nodes + ' nodes');
    truthy(tookMs <= cap, 'level ' + level + ' took ' + tookMs);
  }
});

trial('think keeps the repetition history', () => {
  const m = engineAt();
  playLine(m, 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1');
  m.think({ level: 3, timeMs: 100 });
  playLine(m, 'f6g8');
  equal(m.status().reason, 'repetition');
  let n = 0;
  while (m.undo()) n++;
  equal(n, 8);
  equal(m.fen(), INITIAL);
});

trial('variety on the first move', () => {
  for (const level of [1, 2, 3]) {
    const seenBoard = new Set();
    for (let i = 0; i < 30; i++) {
      const r = engineAt().think({ level, timeMs: 100 });
      seenBoard.add(r.from + r.to);
    }
    truthy(seenBoard.size >= 2, 'level ' + level + ' always plays ' + [...seenBoard]);
  }
});

trial('does not give the queen away and takes it if offered', () => {
  for (const level of [2, 3]) {
    const m = engineAt('4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1');
    const r = m.think({ level, timeMs: 300 });
    equal(r.from + r.to, 'c3d5', 'level ' + level);
  }
});

function playToTheEnd(m, levelW, levelB, timeMs, maxPlies) {
  let i = 0;
  while (!m.status().over && i < maxPlies) {
    const level = m.status().turn === 'w' ? levelW : levelB;
    const r = m.think({ level, timeMs });
    truthy(r && isLegal(m, r), 'illegal move at ' + m.fen());
    m.playMove(r);
    i++;
  }
  return i;
}

trial('can finish king and queen against king', () => {
  const m = engineAt('8/8/8/4k3/8/8/8/3QK3 w - - 0 1');
  const n = playToTheEnd(m, 3, 3, 60, 100);
  equal(m.status().reason, 'mate', 'after ' + n + ' plies, ' + m.fen());
});

trial('can finish king and rook against king', () => {
  const m = engineAt('8/8/8/4k3/8/8/8/R3K3 w - - 0 1');
  const n = playToTheEnd(m, 3, 3, 100, 100);
  equal(m.status().reason, 'mate', 'after ' + n + ' plies, ' + m.fen());
});

trial('the hard level beats the easy one', () => {
  const m = engineAt();
  playToTheEnd(m, 3, 1, 80, 200);
  const e = m.status();
  console.log('        result: ' + e.reason + ', winner ' + e.winner);
  equal(e.winner, 'w', m.fen());
});

trial('the function can be copied as text (what the Worker does)', () => {
  const clone = new Function('return (' + createEngine.toString() + ')')();
  const m = clone();
  equal(m.perft(3), 8902);
  truthy(m.think({ level: 3, timeMs: 100 }));
});

section('The bot: score');

trial('score: from the side to move, mate near 30000 and null without calculation', () => {
  for (const level of [1, 2, 3]) {
    equal(engineAt().think({ level, timeMs: 100 }).score, null, 'book, level ' + level);
    truthy(engineAt('7k/8/6K1/8/8/8/8/R7 w - - 0 1').think({ level }).score > 29000, 'mate in 1');
  }
  for (const level of [2, 3]) {
    truthy(engineAt('4k3/8/8/8/8/8/8/3QK3 w - - 0 1').think({ level, timeMs: 300 }).score > 500, 'a queen up');
    truthy(engineAt('4k3/8/8/8/8/8/8/3QK3 b - - 0 1').think({ level, timeMs: 300 }).score < -500, 'a queen down');
  }
});

trial('the pruning at Hard does not invent mates or stalemates', () => {
  /* No mate in sight: it must never give a mate score or a stalemate draw. */
  for (const f of [KIWIPETE, '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1']) {
    const r = engineAt(f).think({ level: 3, timeMs: 300 });
    truthy(Math.abs(r.score) < 29000, 'score ' + r.score + ' on ' + f);
  }
  const m = engineAt('4k3/8/8/8/8/8/PPPPPPPP/4K3 w - - 0 1');
  const r = m.think({ level: 3, timeMs: 300 });
  truthy(r.score > 300, 'eight pawns up and score ' + r.score);
  m.playMove(r);
  truthy(m.status().reason !== 'stalemate', 'stalemated its opponent');
});

section('The bot: in-between levels');

/* Runs with fixed randomness, to compare two searches. */
function withFixedRandom(fn) {
  const original = Math.random;
  let s = 12345;
  Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  try { return fn(); } finally { Math.random = original; }
}

trial('Novice, Apprentice, Amateur and Advanced: legal move, position untouched and within time', () => {
  for (const level of [1.25, 1.5, 1.75, 2.5]) {
    for (const [timeMs, cap] of [[undefined, level < 2 ? 550 : 1150], [50, 200], [0, 150]]) {
      const m = engineAt(KIWIPETE);
      const t = Date.now();
      const r = m.think({ level, timeMs });
      const tookMs = Date.now() - t;
      truthy(isLegal(m, r), 'level ' + level + ' played an illegal move');
      equal(m.fen(), KIWIPETE);
      truthy(tookMs <= cap, 'level ' + level + ' took ' + tookMs + ' ms with ' + timeMs);
    }
  }
});

trial('Novice, Apprentice, Amateur and Advanced see mate in 1', () => {
  for (const level of [1.25, 1.5, 1.75, 2.5]) {
    for (const f of ['7k/8/6K1/8/8/8/8/R7 w - - 0 1', 'r7/8/8/8/8/6k1/8/7K b - - 0 1']) {
      const m = engineAt(f);
      m.playMove(m.think({ level }));
      equal(m.status().reason, 'mate', 'level ' + level + ' on ' + f);
    }
  }
});

trial('Novice, Apprentice and Amateur take the free queen', () => {
  for (const level of [1.25, 1.5, 1.75]) {
    let times = 0;
    for (let i = 0; i < 20; i++) {
      const r = engineAt('4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1').think({ level });
      if (r.from + r.to === 'c3d5') times++;
    }
    truthy(times >= 15, 'level ' + level + ': took it only ' + times + ' out of 20 times');
  }
});

trial('Advanced stops by depth: with more time it searches the same', () => {
  const once = timeMs => withFixedRandom(() => engineAt(KIWIPETE).think({ level: 2.5, timeMs }));
  const a = once(5000);
  equal(once(20000), a);
  equal(a.depth, 5);
});

trial('an unknown level plays as Medium', () => {
  const once = level => withFixedRandom(() => engineAt(KIWIPETE).think({ level, timeMs: 5000 }));
  const middle = once(2);
  for (const level of [undefined, 0, 4, 1.2, 1.7, '2.5', '1.25', '1.75']) equal(once(level), middle, 'level ' + level);
});

const seconds = ((Date.now() - startedMs) / 1000).toFixed(1);
console.log('\n' + passedCount + ' tests passed, ' + failedCount + ' failed, in ' + seconds + ' s');
process.exitCode = failedCount ? 1 : 0;
