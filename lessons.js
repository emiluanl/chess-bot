/*
 * Ten short lessons to start from zero.
 * arrows: [{ from, to }]; marks: ['e4']; asks.moves: every accepted move.
 */
(function () {
  'use strict';

  function step(text, fen, extra) {
    var p = { text: text, fen: fen };
    for (var k in extra) p[k] = extra[k];
    return p;
  }
  function asks(moves, good, bad) { return { moves: moves, good: good, bad: bad }; }
  function arrows() {
    return [].map.call(arguments, function (s) { return { from: s.slice(0, 2), to: s.slice(2, 4) }; });
  }

  var START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  var LIST = [
    { id: 'pieces', heading: 'How each piece moves', summary: 'Pawn, rook, bishop, queen, knight and king.', steps: [
      step('A pawn moves forward one square. On its first step it can move two.',
        '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1',
        { arrows: arrows('e2e4'), asks: asks(['e2e4'], "That's it, two squares at once.", 'Move the pawn two squares, to e4.') }),
      step('A pawn does not capture straight ahead, but diagonally. Capture the knight with your pawn.',
        '4k3/8/8/3np3/4P3/8/8/4K3 w - - 0 1',
        { marks: ['d5'], asks: asks(['e4d5'], 'Very good, pawns capture sideways.', 'The knight is diagonally in front of your pawn.') }),
      step('A rook moves in a straight line, as far as it likes, without jumping over pieces. Take it all the way up.',
        '4k3/8/8/8/8/8/P7/4K2R w - - 0 1',
        { arrows: arrows('h1h8'), asks: asks(['h1h8'], 'Perfect. And you give check too.', 'Move the rook up its file to h8.') }),
      step('A bishop moves diagonally and never changes the color of its squares. Capture the pawn with it.',
        '4k3/8/7p/8/8/8/1P6/2B1K3 w - - 0 1',
        { marks: ['h6'], asks: asks(['c1h6'], 'Well spotted, from one end to the other.', "Follow the bishop's diagonal to the pawn.") }),
      step('The queen is the strongest piece: she moves like a rook and like a bishop. Capture the pawn.',
        '4k3/8/8/7p/8/8/P7/3QK3 w - - 0 1',
        { marks: ['h5'], asks: asks(['d1h5'], "That's it.", 'The queen reaches the pawn diagonally.') }),
      step('A knight jumps in an L shape and is the only piece that can pass over others. Take it to c3.',
        '4k3/8/8/8/8/8/PPPPPPPP/1N2K3 w - - 0 1',
        { marks: ['a3', 'c3'], asks: asks(['b1c3'], 'Nice jump.', 'Two squares up and one to the side, to c3.') }),
      step('A king moves just one square in any direction. Capture the rook with it.',
        '4k3/8/8/8/8/8/3r4/4K3 w - - 0 1',
        { marks: ['d2'], asks: asks(['e1d2'], 'The king can defend itself too.', 'The rook is right next to your king.') })
    ] },
    { id: 'mate', heading: 'Check and checkmate', summary: 'Attacking the king, and knowing how to escape.', steps: [
      step('Check is an attack on the king, and it must be answered at once: by moving away, blocking or capturing. Block this check with the bishop.',
        '4r1k1/8/8/8/8/8/3P1P2/4KB2 w - - 0 1',
        { arrows: arrows('e8e1'), asks: asks(['f1e2'], 'Check blocked.', 'Put the bishop between the rook and your king.') }),
      step('Checkmate is a check with no escape, and it wins the game. Give mate with the queen.',
        '5rk1/5ppp/8/6N1/8/8/PPQ5/6K1 w - - 0 1',
        { asks: asks(['c2h7'], 'Mate. The knight protects the queen.', 'Look for a square next to the king that your knight defends.') })
    ] },
    { id: 'stalemate', heading: 'Stalemate', summary: 'A draw that can cost you the win.', steps: [
      step('Black is to move here: not in check, but with nothing to move. That is stalemate, and the game is a draw.',
        '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', { marks: ['g8', 'g7', 'h7'] }),
      step('You are a queen up. Give mate without stalemating the king.',
        '7k/8/6K1/8/8/8/5Q2/8 w - - 0 1',
        { asks: asks(['f2f8'], 'Mate, no draw this time.', 'That move is not mate. Be careful not to take away every square without giving check.') }),
      step('Once more: you have to give mate, not just lock the king in.',
        'k7/8/1K6/8/8/8/7Q/8 w - - 0 1',
        { asks: asks(['h2h8'], 'Exactly.', 'Look for a check the king cannot escape.') })
    ] },
    { id: 'castling', heading: 'Castling', summary: 'The king under cover and the rook in play.', steps: [
      step('When you castle, the king moves two squares towards a rook and the rook jumps to the other side. Castle kingside.',
        '4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1',
        { arrows: arrows('e1g1', 'h1f1'), asks: asks(['e1g1'], 'King tucked away.', 'Move the king two squares towards the rook.') }),
      step('You cannot castle if the king or that rook has moved, while in check, or through an attacked square. Castle queenside.',
        '4k3/8/8/8/8/8/PPP5/R3K3 w Q - 0 1',
        { arrows: arrows('e1c1', 'a1d1'), asks: asks(['e1c1'], 'That is castling queenside.', 'Move the king two squares towards the rook.') })
    ] },
    { id: 'special', heading: 'En passant and promotion', summary: 'Two special powers of the pawn.', steps: [
      step('If an enemy pawn moves two squares and lands beside yours, you can capture it as if it had moved one, but only right away. Do it.',
        '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
        { arrows: arrows('d7d5'), asks: asks(['e5d6'], 'That is capturing en passant.', 'Move your pawn diagonally to d6.') }),
      step('A pawn that reaches the far end turns into another piece, almost always a queen. Promote yours to a queen.',
        '8/1P3k2/8/8/8/8/8/4K3 w - - 0 1',
        { arrows: arrows('b7b8'), asks: asks(['b7b8q'], 'You have a new queen.', 'Push the pawn and choose the queen.') })
    ] },
    { id: 'values', heading: 'What each piece is worth', summary: 'So you know if a trade is good for you.', steps: [
      step('As a guide: pawn 1, knight and bishop 3, rook 5 and queen 9. You can capture two pieces: choose the more valuable one.',
        '4k3/8/5r2/2b5/4N3/8/6P1/4K3 w - - 0 1',
        { marks: ['f6', 'c5'], asks: asks(['e4f6'], 'The rook is worth 5, more than the bishop.', 'The rook is worth more than the bishop.') }),
      step('Before you capture, check if the piece is defended. Choose the capture that costs you nothing.',
        '4k3/8/2p5/3p3n/8/8/P7/3QK3 w - - 0 1',
        { asks: asks(['d1h5'], 'A free knight.', 'The pawn on d5 is defended: you would lose the queen. Look for another piece.') })
    ] },
    { id: 'fork', heading: 'The double attack', summary: 'Attacking two things at once.', steps: [
      step('Your opponent can save only one thing per move. With the knight, give check and attack the queen at the same time.',
        '2q3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1',
        { asks: asks(['d5e7'], 'The king has to move and the queen falls.', 'Look for a jump that hits both the king and the queen.') }),
      step('A pawn can attack two pieces too. Attack both knights at once.',
        '4k3/8/8/2n1n3/8/2P5/3P4/7K w - - 0 1',
        { marks: ['c5', 'e5'], asks: asks(['d2d4'], 'One of the two knights is lost.', 'Bring a pawn between the two knights, one rank below.') })
    ] },
    { id: 'pin', heading: 'The pin', summary: 'A piece that cannot step aside.', steps: [
      step('A piece is pinned when stepping aside would expose something more valuable. Pin the knight to its king with the bishop.',
        '4k3/8/2n5/8/8/8/P4P2/4KB2 w - - 0 1',
        { marks: ['c6', 'e8'], asks: asks(['f1b5'], 'The knight can no longer move.', 'Put the bishop on the diagonal of the knight and the king.') }),
      step('It pays to attack a pinned piece, because it cannot run away. Attack it with your pawn.',
        '4k3/8/2n5/1B6/3P4/8/5P2/4K3 w - - 0 1',
        { arrows: arrows('b5e8'), asks: asks(['d4d5'], 'That knight is lost.', 'Push the d4 pawn.') })
    ] },
    { id: 'backrank', heading: 'The back-rank mate', summary: 'When its own pawns lock the king in.', steps: [
      step('The black king is locked in by its three pawns. Give mate on the last rank.',
        '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        { asks: asks(['d1d8'], 'Back-rank mate.', "Take the rook to the king's rank.") }),
      step('Sometimes you have to remove the guard first. Capture the rook on watch and give mate.',
        '3r2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1',
        { asks: asks(['d2d8'], 'Mate: your rook protects the queen.', 'The queen can capture the black rook.') }),
      step('So that it does not happen to you, open an escape for your king. Move one of its pawns.',
        '3r2k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1',
        { asks: asks(['f2f3', 'f2f4', 'g2g3', 'g2g4', 'h2h3', 'h2h4'], 'Your king now has a way out.',
          'That one opens no escape. Move a pawn in front of the king.') })
    ] },
    { id: 'opening', heading: 'How to start the game', summary: 'Center, pieces out and king under cover.', steps: [
      step("Start by putting a pawn in the center, which also opens the way for your pieces. Move the king's pawn or the queen's pawn two squares.",
        START,
        { marks: ['d4', 'e4', 'd5', 'e5'], asks: asks(['e2e4', 'd2d4'], 'Good start.', 'Try the pawn in front of the king or the queen.') }),
      step('Then bring out knights and bishops before the queen. Take a knight to c3 or f3.',
        'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
        { marks: ['c3', 'f3'], asks: asks(['b1c3', 'g1f3'], 'That knight is already at work.', 'Take a knight to c3 or f3.') }),
      step('With the way clear, get the king safe early. Castle.',
        'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
        { arrows: arrows('e1g1'), asks: asks(['e1g1'], 'Done: king safe and rook in play.', 'Move the king two squares towards its rook.') })
    ] }
  ];

  window.Lessons = { list: LIST };
})();
