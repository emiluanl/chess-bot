/* rivals.js: a rival with a name, a face and a character for each bot level.
   window.Rivals = { list, of(level), portrait(level), phrase(level, moment) }
   Moments, always from the rival's side: 'starts' | 'capture' (it captures) | 'check' (it gives check)
   | 'wins' (it wins) | 'loses' (you win) | 'draw'. */
(function () {
  'use strict';

  // Three tones: background and features (dark), faces and figures (light) and clothes. Each theme adjusts them in screens.css.
  var F = 'var(--rival-bg,var(--brass))', A = 'var(--rival-light,var(--accent-ink))',
    M = 'var(--rival-clothes,color-mix(in srgb,var(--accent-ink) 52%,var(--brass)))';

  function shape(d, c) { return '<path d="' + d + '" style="fill:' + c + '"/>'; }
  function ball(x, y, r, c) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" style="fill:' + c + '"/>'; }
  function box(x, y, w, h, c) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" style="fill:' + c + '"/>'; }
  function stroke(d, c) { return '<path d="' + d + '" style="fill:none;stroke:' + c + ';stroke-width:3.5;stroke-linecap:round;stroke-linejoin:round"/>'; }

  // Common build: disc and shoulders. The shoulders end right at the edge of the disc.
  var DISC = ball(48, 48, 48, F);
  var SHOULDERS = shape('M13.6 81.5C18 68 31 63 48 63S78 68 82.4 81.5A48 48 0 0 1 13.6 81.5Z', M);

  var FACES = {
    // Absent-minded pawn with a long floppy hat.
    '1': SHOULDERS + ball(45, 50, 20, A) +
      shape('M22 43C23 25 37 15 50 17C68 19 80 36 83 61L73 63C72 51 70 45 65 43Z', M) +
      box(22, 39, 46, 8, M) + ball(78, 66, 8.5, A) +
      ball(37, 55, 3.6, F) + ball(53, 53, 3.6, F) + stroke('M39 62Q46 68 53 61', F),
    // Hedgehog.
    '1.25': SHOULDERS +
      shape('M18 70L23 60L10 55L22 47L12 36L27 35L22 20L37 25L40 9L50 22L62 10L63 27L78 22L72 37L86 39L74 49L85 58L72 61L78 70Z', M) +
      ball(32, 38, 5, A) + ball(64, 38, 5, A) +
      shape('M27 47C27 35 40 36 48 41C56 36 69 35 69 47C69 57 58 60 53 70Q48 76 43 70C38 60 27 57 27 47Z', A) +
      ball(39, 50, 3.6, F) + ball(57, 50, 3.6, F) +
      '<ellipse cx="48" cy="67" rx="5.5" ry="4.2" style="fill:' + F + '"/>',
    // Attentive cat.
    '1.5': SHOULDERS + shape('M26 19L41 32Q48 30 55 32L70 19L69 45C73 61 61 70 48 70S23 61 27 45Z', A) +
      shape('M30 27L38 33L30.5 39Z', M) + shape('M66 27L58 33L65.5 39Z', M) +
      ball(39, 47, 6, F) + ball(57, 47, 6, F) + box(37.5, 42.5, 3, 9, A) + box(55.5, 42.5, 3, 9, A) +
      shape('M44 57H52L48 62Z', F) + stroke('M29 57L12 54M29 63L14 66M67 57L84 54M67 63L82 66', A),
    // Gentleman with beret, moustache and bow tie.
    '1.75': SHOULDERS + ball(48, 47, 19, A) +
      shape('M19 34C19 20 40 15 58 18S80 30 76 35C73 39 66 37 60 37L32 39C24 40 19 39 19 34Z', M) +
      box(45.5, 12, 6, 7, M) +
      ball(40, 45, 3.4, F) + ball(56, 45, 3.4, F) +
      shape('M48 51C42 46 33 50 29 59C37 62 45 60 48 55C51 60 59 62 67 59C63 50 54 46 48 51Z', F) +
      shape('M34 68L48 73L62 68V82L48 77L34 82Z', A),
    // Teacher with a hair bun and round glasses.
    '2': SHOULDERS + ball(48, 14, 10.5, M) + box(40, 22, 16, 5.5, A) +
      shape('M20 60C14 41 27 27 48 27S82 41 76 60Q70 66 63 60H33Q26 66 20 60Z', M) +
      ball(48, 51, 20, A) + shape('M27 48C28 34 38 30 50 30S69 37 70 48C61 47 55 43 53 38C47 44 38 47 27 48Z', M) +
      '<circle cx="39" cy="54" r="7.5" style="fill:none;stroke:' + F + ';stroke-width:3.5"/>' +
      '<circle cx="57" cy="54" r="7.5" style="fill:none;stroke:' + F + ';stroke-width:3.5"/>' +
      stroke('M46.5 54H49.5', F) + ball(39, 54, 2.6, F) + ball(57, 54, 2.6, F) + stroke('M43 65Q48 68.5 53 65', F),
    // Horse.
    '2.5': SHOULDERS +
      shape('M32 74C32 63 41 59 45 52C39 53 36 60 28 61C20 61 16 53 20 48L35 30C37 25 41 22 45 21L47 8L56 20C71 24 78 40 76 55C75 64 71 69 71 74Z', A) +
      shape('M55 22C70 25 79 40 78 56L68 53L73 47L65 43L69 36L60 34L63 28Z', M) +
      ball(44, 34, 4, F) + ball(25, 52, 2.6, F) + box(29, 72, 45, 8, A),
    // Serene rook.
    '3': SHOULDERS + shape('M24 15H36V24H42V15H54V24H60V15H72V36L65 43V70H31V43L24 36Z', A) +
      box(27, 68, 42, 8, A) +
      ball(40.5, 48, 3.8, F) + ball(55.5, 48, 3.8, F) +
      stroke('M35 41Q40.5 37.5 46 41M50 41Q55.5 37.5 61 41', F) + stroke('M39 58Q48 65 57 58', F)
  };

  var RIVALS = [
    {
      level: 1, difficulty: 'Easy', fullName: 'Tito Pompom', motto: 'I play happily, with my head in the clouds',
      pieceSet: 'Often gets distracted and sometimes misses that you can capture a piece.',
      phrases: {
        starts: ["Hi! Shall we play? I'm almost ready.", "Oh, have we started? Let's go!"],
        capture: ['Look what I found!', "Oops! I'll take it."],
        check: ['Check! I always wanted to say that.', 'Check... is that how you say it?'],
        wins: ['Did I win? I won! Another?', 'It was my day. Rematch?'],
        loses: ['You played so well! I was in the clouds.', 'You won. That was fun!'],
        draw: ["A tie. We're both happy!", 'A draw. Shall we break the tie?']
      }
    },
    {
      level: 1.25, difficulty: 'Novice', fullName: 'Lola Quills', motto: 'My pieces, safely tucked away',
      pieceSet: 'Looks after her pieces in exchanges, but does not look much further.',
      phrases: {
        starts: ['Hello. I guard my pieces, be warned.', 'Calm and careful. Shall we start?'],
        capture: ["I'll keep this one.", "If you don't mind, I'll have it."],
        check: ['Check, with all due respect.', "Check! Careful, I'm prickly."],
        wins: ['I did it! Thanks for playing.', 'This one was mine. Another?'],
        loses: ['You beat me. Very good!', "Good game. I'll practice more."],
        draw: ['A draw. Nobody got pricked.', 'A fair tie. Another?']
      }
    },
    {
      level: 1.5, difficulty: 'Apprentice', fullName: 'Nina Whiskers', motto: 'I watch you before I move',
      pieceSet: 'Looks at how you can answer her move, and sometimes misses something.',
      phrases: {
        starts: ["Meow. I'll be watching you.", "Take your time, I'm watching."],
        capture: ['Swipe!', 'I saw it and I caught it.'],
        check: ['Check. Which way now?', 'Check! With my claws in.'],
        wins: ['A victory purr. Another?', 'I won this one. You owe me a rematch.'],
        loses: ["Well done. I didn't see you coming.", "You won. I'll think about it on my cushion."],
        draw: ['A draw. Time for a nap.', 'Neither you nor me. Meow!']
      }
    },
    {
      level: 1.75, difficulty: 'Amateur', fullName: 'Don Fermín', motto: 'Few gifts around here',
      pieceSet: 'Looks at his move, your reply and what comes next. Rarely distracted.',
      phrases: {
        starts: ['Have a seat, the board is ready.', 'Good day. A nice little game, no rush.'],
        capture: ['This one comes to my side, if I may.', "Thank you kindly, I'll take it."],
        check: ['Check, my dear opponent.', 'Check! Put that head to work.'],
        wins: ['Good game. Shall we have another?', "I'll put this one down as mine. Come back anytime."],
        loses: ['Goodness! Very well played.', 'You beat me. I take my beret off to you.'],
        draw: ['A draw, as between good friends.', "A tie. Let's do it again some day."]
      }
    },
    {
      level: 2, difficulty: 'Medium', fullName: 'Professor Celeste', motto: 'First I think, then I move',
      pieceSet: 'Calculates up to two moves for each side and then follows the captures.',
      phrases: {
        starts: ["Pencil ready. Let's begin.", 'Hello! Take your time to think.'],
        capture: ['Noted: one piece for me.', "I'll collect this one."],
        check: ['Check. Breathe and find the way out.', 'Check! Go over your options.'],
        wins: ['I won, and you can learn from this one.', 'Good class. Shall we repeat it?'],
        loses: ['Excellent! You earned top marks.', 'You beat me. What a joy to see.'],
        draw: ['A draw. We both did our homework.', 'A hard-earned tie.']
      }
    },
    {
      level: 2.5, difficulty: 'Advanced', fullName: 'Balthazar Leap', motto: 'Every trade gets counted',
      pieceSet: 'Calculates further than Medium and does the sums on every exchange.',
      phrases: {
        starts: ["Giddy up! I'll meet you in the center.", 'I come with the sums already done.'],
        capture: ["I did the sums and I'm taking it.", "I leap and it's mine!"],
        check: ['Check! At full gallop.', 'Check. Jump if you can.'],
        wins: ['Good race! Another lap?', 'I got there first this time. I want to see you again.'],
        loses: ['Great game! You left me breathless.', 'You won. I salute you with my mane.'],
        draw: ['A draw. We finished neck and neck.', 'A close tie. Shall we go on?']
      }
    },
    {
      level: 3, difficulty: 'Hard', fullName: 'Lady Rampart', motto: 'I put everything I know on the board',
      pieceSet: 'Thinks for up to two seconds and uses everything the bot can do.',
      phrases: {
        starts: ['Welcome. I will give you my best.', "I was expecting you. Let's play."],
        capture: ['This one stays behind my walls.', "I'm taking it. Stay sharp."],
        check: ['Check. Easy now, think it through.', 'Check.'],
        wins: ['It was an honor. Try again.', 'The wall held today. Another?'],
        loses: ['You defeated me. A great achievement.', 'My respects. You played very well.'],
        draw: ['A draw. You held out very well.', 'A tie worth remembering.']
      }
    }
  ];

  var list = RIVALS.map(function (r) {
    return { level: r.level, difficulty: r.difficulty, fullName: r.fullName, motto: r.motto, pieceSet: r.pieceSet };
  });

  function applied(level) {
    for (var i = 0; i < RIVALS.length; i++) if (RIVALS[i].level === Number(level)) return i;
    return -1;
  }

  function rivalFor(level) {
    var i = applied(level);
    return i < 0 ? null : list[i];
  }

  function portrait(level) {
    if (applied(level) < 0) return '';
    return '<svg class="rival-face" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" aria-hidden="true" focusable="false">' +
      DISC + FACES[String(Number(level))] + '</svg>';
  }

  var lastMove = {};
  // Returns one of the variants, without repeating the last one.
  function phrase(level, moment) {
    var i = applied(level);
    if (i < 0 || !Object.prototype.hasOwnProperty.call(RIVALS[i].phrases, moment)) return '';
    var several = RIVALS[i].phrases[moment], posKey = i + moment;
    var k = Math.floor(Math.random() * several.length);
    if (k === lastMove[posKey]) k = (k + 1) % several.length;
    lastMove[posKey] = k;
    return several[k];
  }

  window.Rivals = { list: list, of: rivalFor, portrait: portrait, phrase: phrase };
})();
