/* "My progress" screen. Reads from Archive and draws with the theme variables. */
(function () {
  'use strict';

  var LEVELS = [[1, 'Easy'], [1.25, 'Novice'], [1.5, 'Apprentice'], [1.75, 'Amateur'], [2, 'Medium'],
    [2.5, 'Advanced'], [3, 'Hard']];
  var REASON = { mate: 'by checkmate', resignation: 'by resignation', time: 'on time', stalemate: 'by stalemate',
    repetition: 'by repetition', fifty: 'by the 50-move rule', material: 'because nobody could give mate',
    agreement: 'by agreement' };
  var NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
    'November', 'December'];

  /* Drawing of each medal, in a centered 24 x 24 box. */
  var DRAWINGS = {
    firstwin: 'M5 21V3h2v1h12l-3 4 3 4H7v9z',
    easy: 'M12 3a4 4 0 0 1 2.3 7.3L16 12h-2l1.5 6H18v3H6v-3h2.500L10 12H8l1.700-1.700A4 4 0 0 1 12 3z',
    apprentice: 'M7 21v-3h1c0-3 2-5 4-6l-5 1-2-3 6-5V3l3 2c4 1 5 6 3 13h1v3z',
    middle: 'M12 2a1.800 1.800 0 0 1 1.200 3.100c3 2.400 4.800 5 3 8.400l-1.200 1.800 1 2.700H18v3H6v-3h2l1-2.700C6.500 12 7.500 8 10.800 5.100A1.800 1.800 0 0 1 12 2zm-.800 7v2H9v1.800h2.200V15h1.600v-2.200H15V11h-2.200V9z',
    advanced: 'M5 3h3v3h2.500V3h3v3H16V3h3v7l-2 2v6h2v3H5v-3h2v-6l-2-2z',
    hard: 'M3 7l5 4 4-8 4 8 5-4-2 11H5zM5 19h14v2.500H5z',
    streak3: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.500-5 3-6 0 2 .500 3 1.500 3.500C10 8 11 4 12 2z',
    streak5: 'M12 2l2.9 6.300 6.900.700-5.200 4.600 1.500 6.800L12 17l-6.100 3.400 1.500-6.800L2.200 9l6.900-.700z',
    nonet: 'M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5zm-1.200 13.500l6-6-1.600-1.600-4.400 4.400-2-2-1.600 1.600z',
    nocheatsheet: 'M5 2h10l4 4v16H5zm3.300 8l2.3 2.300L8.300 14.600l1.700 1.700 2.300-2.300 2.300 2.300 1.700-1.700-2.3-2.3 2.3-2.300-1.700-1.700-2.3 2.300L10 8.300z',
    lightning: 'M13.500 2L5 13.500h5.500L9 22l10-12.500h-6z',
    pawnmate: 'M12 6a3 3 0 0 1 1.7 5.500L15 13h-1.500l1 4H17v2.500H7V17h2.500l1-4H9l1.300-1.500A3 3 0 0 1 12 6zM11 1h2v3h-2zM3 10h4v2H3zm14 0h4v2h-4z',
    knightmate: 'M12 3c6 0 8.500 4.500 8 9.500L18.500 21H14l1.800-9c.300-3-1-5-3.800-5s-4.100 2-3.800 5l1.800 9H5.500L4 12.500C3.500 7.500 6 3 12 3z',
    promo: 'M12 1.500l6 6.500h-3.500v5h-5V8H6zM5 14l3.500 2.500L12 13.500l3.500 3L19 14l-1 7H6z',
    puzzle1: 'M12 5c5 0 8.500 4 10 7-1.500 3-5 7-10 7S3.500 15 2 12c1.500-3 5-7 10-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2.200a1.800 1.800 0 1 1 0 3.600 1.800 1.800 0 0 1 0-3.600z',
    puzzles10: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    mate3: 'M3 15h5v6H3zM9.500 10h5v11h-5zM16 4h5v17h-5z',
    clean10: 'M9.500 20L2 12.500l3-3 4.500 4.500L19 4.500l3 3z',
    allpuzzles: 'M6 3h12v2h4v3c0 3-2 5-4.500 5.200A6 6 0 0 1 13.500 16v2H17v3H7v-3h3.500v-2a6 6 0 0 1-4-2.800C4 13 2 11 2 8V5h4zM4 7v1c0 1.500.800 2.600 2 3V7zm14 0v4c1.200-.400 2-1.500 2-3V7z',
    lessons: 'M12 3l11 5-11 5L1 8zM5 11.500l7 3.200 7-3.200V17c-2 2-4.500 3-7 3s-5-1-7-3z',
    days3: 'M4 4h3V2h2v2h6V2h2v2h3v17H4zm2 6v9h12v-9zm1.500 2h2.500v2.500H7.500zm3.300 0h2.500v2.500h-2.500zm3.300 0h2.500v2.500h-2.500z',
    days7: 'M12 2l10 9h-3v11h-5v-7h-4v7H5V11H2z'
  };
  var HEXAGON = ['puzzle1', 'puzzles10', 'mate3', 'clean10', 'allpuzzles'];
  var SHIELD = ['streak3', 'streak5', 'nonet', 'nocheatsheet', 'lightning', 'pawnmate', 'knightmate', 'promo'];
  var STAMP = ['firstwin', 'lessons', 'days3', 'days7'];

  var root = null, visibleCount = 8;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function makeButton(text, onPress, cls) {
    var b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', onPress);
    return b;
  }
  function go(fullName) { return function () { window.App.go(fullName); }; }
  function levelName(n) {
    var x = LEVELS.filter(function (v) { return v[0] === Number(n); })[0];
    return x ? x[1] : 'level ' + n;
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  function when(date) {
    var f = new Date(date), h = new Date();
    if (isNaN(f.getTime())) return '';
    var days = Math.round((new Date(h.getFullYear(), h.getMonth(), h.getDate()) -
      new Date(f.getFullYear(), f.getMonth(), f.getDate())) / 86400000);
    if (days <= 0) return 'today';
    if (days === 1) return 'yesterday';
    if (days < 7) return NUMBER_WORDS[days] + ' days ago';
    if (days < 14) return 'a week ago';
    if (days < 56) return NUMBER_WORDS[Math.floor(days / 7)] + ' weeks ago';
    return 'on ' + MONTHS[f.getMonth()] + ' ' + f.getDate() + (f.getFullYear() === h.getFullYear() ? '' : ', ' + f.getFullYear());
  }

  function result(p) {
    var r = REASON[p.reason] || '';
    if (p.result === 'draw') return 'Draw ' + r;
    if (p.mode !== 'bot') return (p.result === 'white' ? 'White' : 'Black') + ' won ' + r;
    var wins = p.result === (p.human === 'b' ? 'black' : 'white');
    if (p.reason === 'resignation') return wins ? 'You won by resignation' : 'You lost: you resigned';
    return (wins ? 'You won ' : 'You lost ') + r;
  }

  function medal(l) {
    var shape = HEXAGON.indexOf(l.id) >= 0 ? '<path class="m-disc" d="M32 8l21 12v25L32 57 11 45V20z"/>'
      : SHIELD.indexOf(l.id) >= 0 ? '<path class="m-disc" d="M11 11h42v23c0 12-9 20-21 25-12-5-21-13-21-25z"/>'
        : STAMP.indexOf(l.id) >= 0 ? '<rect class="m-disc" x="11" y="11" width="42" height="44" rx="12"/>'
          : '<circle class="m-disc" cx="32" cy="33" r="24"/>';
    var s = el('span', 'progress-medal');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<svg viewBox="0 0 64 64"><path class="m-ribbon" d="M17 2h11l8 18H25zM47 2H36l-8 18h11z"/>' + shape +
      '<path class="m-figure" fill-rule="evenodd" transform="translate(17.6 18.6) scale(1.2)" d="' + (DRAWINGS[l.id] || DRAWINGS.streak5) + '"/></svg>';
    return s;
  }

  function header() {
    var c = el('div', 'screen-head');
    c.appendChild(el('h2', '', 'My progress'));
    c.appendChild(makeButton('Back', go('home'), 'mod-button'));
    return c;
  }

  function section(heading, note) {
    var s = el('section', 'progress-block'), h = el('h3', 'mod-title', heading);
    if (note) h.appendChild(el('small', '', note));
    s.appendChild(h);
    return s;
  }

  function figure(caption, big, footer, cls) {
    var d = el('div', 'progress-figure' + (cls ? ' ' + cls : ''));
    d.appendChild(el('span', 'caption', caption));
    d.appendChild(el('b', '', big));
    d.appendChild(el('span', 'detail', footer));
    return d;
  }

  function summary(r) {
    var box = el('div', 'progress-summary');
    var high = r.highestLevel;
    var following = LEVELS.filter(function (n) { return n[0] > (high || 0); })[0];
    var c = figure('Highest level beaten', high ? levelName(high) : 'None yet',
      following ? 'Next up: ' + following[1] : 'You have beaten them all', 'featured');
    if (following) c.appendChild(makeButton('Go and play', go('home'), 'primary mod-button'));
    box.appendChild(c);
    box.appendChild(figure('Streak', String(r.streak.current),
      (r.streak.current === 1 ? 'win in a row' : 'wins in a row') + '. Your best: ' + r.streak.best));
    box.appendChild(figure('Wins against the bot', String(r.won),
      'of ' + plural(r.vsBot, 'game', 'games') + (r.fastestWin ? '. Fastest mate: ' +
        plural(r.fastestWin, 'move', 'moves') : '')));
    var days = el('div', 'progress-figure'), activeOnes = 0, gridEl = el('div', 'progress-days');
    r.byDay.forEach(function (d) {
      var i = el('i', d.games > 2 ? 'lots' : d.games ? 'some' : '');
      if (d.games) activeOnes++;
      gridEl.appendChild(i);
    });
    gridEl.setAttribute('role', 'img');
    gridEl.setAttribute('aria-label', 'You played on ' + plural(activeOnes, 'day', 'days') + ' in the last eight weeks.');
    days.appendChild(el('span', 'caption', 'Last eight weeks'));
    days.appendChild(gridEl);
    days.appendChild(el('span', 'detail', plural(activeOnes, 'day', 'days') + ' with games'));
    box.appendChild(days);
    return box;
  }

  function ladder(r) {
    var s = section('The ladder'), ol = el('ol', 'progress-ladder');
    var following = LEVELS.filter(function (n) { return n[0] > (r.highestLevel || 0); })[0];
    LEVELS.forEach(function (n, i) {
      var d = r.byLevel[n[0]] || { games: 0, won: 0 };
      var upNext = following && following[0] === n[0];
      var li = el('li', (d.won ? 'beaten' : '') + (upNext ? ' upnext' : ''));
      li.style.setProperty('--step', i);
      li.appendChild(el('b', '', n[1]));
      li.appendChild(el('span', '', d.won ? plural(d.won, 'win', 'wins') : upNext ? 'Next up' : 'Not beaten'));
      li.appendChild(el('small', '', d.games ? 'of ' + plural(d.games, 'game', 'games') : 'not played'));
      ol.appendChild(li);
    });
    s.appendChild(ol);
    return s;
  }

  function achievements(allpuzzles) {
    var earnedNow = allpuzzles.filter(function (l) { return l.earned; }).length;
    var s = section('Medals', earnedNow + ' of ' + allpuzzles.length), ul = el('ul', 'progress-achievements');
    /* First the earned ones; then the ones that are closest. */
    allpuzzles.slice().sort(function (a, b) {
      return (b.earned - a.earned) || (b.progressLine / b.meta - a.progressLine / a.meta);
    }).forEach(function (l) {
      var li = el('li', l.earned ? 'earned' : 'missing'), t = el('div', 'text');
      li.appendChild(medal(l));
      t.appendChild(el('b', '', l.fullName));
      t.appendChild(el('span', '', l.how));
      if (l.earned) t.appendChild(el('small', '', 'Earned ' + when(l.date)));
      else if (l.meta > 1) {
        var bar = el('i', 'progress-bar');
        bar.style.setProperty('--part', Math.round(100 * l.progressLine / l.meta) + '%');
        bar.setAttribute('aria-hidden', 'true');
        t.appendChild(bar);
        t.appendChild(el('small', '', 'You have ' + l.progressLine + ' of ' + l.meta));
      } else t.appendChild(el('small', '', 'Still to earn'));
      li.appendChild(t);
      ul.appendChild(li);
    });
    s.appendChild(ul);
    return s;
  }

  function endingOf(p) {
    var m = window.createEngine(), lastMove = null;
    for (var i = 0; i < p.moves.length; i++) {
      var t = p.moves[i];
      var v = m.playMove({ from: t.slice(0, 2), to: t.slice(2, 4), promotion: t.charAt(4) || null });
      if (!v) break;
      lastMove = v;
    }
    return { fen: m.fen(), lastMove: lastMove };
  }

  function rank(p) {
    var li = el('li', 'progress-game');
    var opponent = p.mode === 'bot' ? 'Bot ' + levelName(p.level) + ', playing ' + (p.human === 'b' ? 'black' : 'white') : 'Two players';
    var res = result(p), date = when(p.date), moves = plural(Math.ceil(p.moves.length / 2), 'move', 'moves');
    var openIn = makeButton('', function () { window.App.review(p); }, 'progress-open');
    openIn.setAttribute('aria-label', 'Review game. ' + res + '. ' + opponent + '. ' + date + ', ' + moves + '.');
    var frame = el('span', 'progress-mini'), over = endingOf(p);
    frame.appendChild(window.App.mini(over.fen, { flipped: p.human === 'b', lastMove: over.lastMove }));
    openIn.appendChild(frame);
    var t = el('span', 'text');
    t.appendChild(el('b', '', res));
    t.appendChild(el('span', '', opponent));
    t.appendChild(el('small', '', date + ' · ' + moves));
    openIn.appendChild(t);
    li.appendChild(openIn);
    var safe = false;
    var erase = makeButton('Delete', function () {
      if (!safe) { safe = true; erase.textContent = 'Sure?'; erase.classList.add('sure'); return; }
      window.Archive.erase(p.id);
      paint();
      var next = root.querySelector('.progress-open') || root.querySelector('button');
      if (next) next.focus();
    }, 'mod-button progress-erase');
    erase.addEventListener('blur', function () { safe = false; erase.textContent = 'Delete'; erase.classList.remove('sure'); });
    erase.setAttribute('aria-label', 'Delete the game from ' + date + ': ' + res);
    li.appendChild(erase);
    return li;
  }

  function games(list) {
    var s = section('Saved games', String(list.length)), ul = el('ul', 'progress-games');
    list.slice(0, visibleCount).forEach(function (p) { ul.appendChild(rank(p)); });
    s.appendChild(ul);
    var footer = el('div', 'progress-footer');
    if (list.length > visibleCount) footer.appendChild(makeButton('Show more games', function () { visibleCount += 16; paint(); }, 'mod-button'));
    footer.appendChild(makeButton('Delete everything', function () {
      footer.textContent = '';
      var notice = el('div', 'progress-notice');
      notice.setAttribute('role', 'alertdialog');
      var text = el('p', '', 'This will delete ' + plural(list.length, 'saved game', 'saved games') +
        ', every medal, the lessons you finished and the puzzle count for the medals. This cannot be undone.');
      text.id = 'progress-notice-text';
      notice.setAttribute('aria-labelledby', text.id);
      notice.appendChild(text);
      var cannot = makeButton('No, keep it', function () { paint(); }, 'primary mod-button');
      notice.appendChild(cannot);
      notice.appendChild(makeButton('Yes, delete everything', function () { window.Archive.eraseAll(); paint(); }, 'mod-button'));
      footer.appendChild(notice);
      cannot.focus();
    }, 'mod-button'));
    s.appendChild(footer);
    return s;
  }

  function invitation() {
    var d = el('div', 'progress-empty');
    d.appendChild(medal({ id: 'easy' }));
    d.appendChild(el('h3', 'mod-title', 'Your first game is waiting'));
    d.appendChild(el('p', '', 'Play one, and your wins, your medals and your games to review will show up here.'));
    var b = el('div', 'progress-footer');
    b.appendChild(makeButton('Play now', go('home'), 'primary mod-button'));
    if (window.LearnScreen) b.appendChild(makeButton('Learn first', go('learn'), 'mod-button'));
    d.appendChild(b);
    return d;
  }

  function paint() {
    if (!root) return;
    var y = window.scrollY;
    root.textContent = '';
    root.appendChild(header());
    if (!window.Archive) { root.appendChild(el('p', '', 'The history is not available.')); return; }
    var list = window.Archive.list(), r = window.Archive.summary(), allpuzzles = window.Archive.achievements();
    if (!list.length) {
      root.appendChild(invitation());
      if (allpuzzles.some(function (l) { return l.progressLine > 0; })) root.appendChild(achievements(allpuzzles));
    } else {
      root.appendChild(summary(r));
      root.appendChild(ladder(r));
      root.appendChild(achievements(allpuzzles));
      root.appendChild(games(list));
    }
    window.scrollTo(0, y);
  }

  window.ProgressScreen = {
    openIn: function (container) { root = container; visibleCount = 8; paint(); window.scrollTo(0, 0); },
    shut: function () { if (root) root.textContent = ''; root = null; }
  };
})();
