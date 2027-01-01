/* "Learn" screen: the path of lessons, and each lesson on a board. */
(function () {
  'use strict';

  var root = null, board = null, wait = null, doneUnsaved = {};

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function makeButton(text, onPress, cls) {
    var b = el('button', 'mod-button' + (cls ? ' ' + cls : ''), text);
    b.type = 'button';
    b.addEventListener('click', onPress);
    return b;
  }
  function play(fullName) { if (window.Sounds && window.Sounds[fullName]) window.Sounds[fullName](); }
  function list() { return window.Lessons ? window.Lessons.list : []; }
  function doneIds() {
    var h = {};
    Object.keys(doneUnsaved).forEach(function (k) { h[k] = true; });
    if (window.Archive) window.Archive.lessons().forEach(function (k) { h[k] = true; });
    return h;
  }
  function firstPending(from) {
    var h = doneIds(), l = list();
    for (var i = 0; i < l.length; i++) { var k = ((from || 0) + i) % l.length; if (!h[l[k].id]) return k; }
    return -1;
  }

  function release() {
    if (wait !== null) window.clearTimeout(wait);
    wait = null;
    if (board) board.clear();
    board = null;
  }

  function header(heading, text, back) {
    var c = el('div', 'screen-head');
    var h = el('h2', '', heading);
    h.tabIndex = -1;
    c.appendChild(h);
    c.appendChild(makeButton(text, back));
    return c;
  }

  function trail(focusOn) {
    release();
    if (!root) return;
    root.textContent = '';
    root.classList.remove('in-lesson');
    root.appendChild(header('Learn', 'Back', function () { window.App.go('home'); }));
    var l = list(), h = doneIds(), next = firstPending(0);
    var count = l.filter(function (x) { return h[x.id]; }).length;
    var progressLine = el('p', 'learn-progress', count === l.length ? 'You finished all ' + l.length + ' lessons. Go back to any of them whenever you like.'
      : count + ' of ' + l.length + ' lessons done');
    var bar = el('i', 'progress-bar');
    bar.style.setProperty('--part', (l.length ? 100 * count / l.length : 0) + '%');
    bar.setAttribute('aria-hidden', 'true');
    root.appendChild(progressLine);
    root.appendChild(bar);
    var ol = el('ol', 'learn-path'), landing = null;
    l.forEach(function (x, i) {
      var li = el('li', (h[x.id] ? 'completed' : '') + (i === next ? ' next' : ''));
      var b = el('button', 'learn-stop');
      b.type = 'button';
      b.addEventListener('click', function () { lesson(i, 0); });
      var n = el('span', 'learn-num', h[x.id] ? '✓' : String(i + 1));
      n.setAttribute('aria-hidden', 'true');
      b.appendChild(n);
      var t = el('span', 'text');
      t.appendChild(el('b', '', x.heading));
      t.appendChild(el('span', '', x.summary));
      if (h[x.id]) t.appendChild(el('small', '', 'Done'));
      else if (i === next) t.appendChild(el('small', '', count ? 'Next' : 'Start here'));
      b.appendChild(t);
      li.appendChild(b);
      ol.appendChild(li);
      if (i === next) landing = b;
    });
    root.appendChild(ol);
    window.scrollTo(0, 0);
    if (focusOn && landing) landing.focus();
  }

  function lesson(i, from) {
    release();
    if (!root) return;
    var les = list()[i];
    if (!les) { trail(); return; }
    root.textContent = '';
    root.classList.add('in-lesson');
    var head = header(les.heading, 'Lessons', function () { trail(true); });
    root.appendChild(head);
    var script = el('div', 'learn-script');
    var tell = el('p', 'learn-count'), text = el('p', 'learn-text'), speech = el('p', 'learn-speech');
    text.setAttribute('aria-live', 'polite');
    speech.setAttribute('role', 'status');
    script.appendChild(tell);
    script.appendChild(text);
    script.appendChild(speech);
    var box = el('div', 'learn-board'), footer = el('div', 'learn-buttons');
    root.appendChild(script);
    root.appendChild(box);
    root.appendChild(footer);
    var k = from || 0, misses = 0;

    function step() { return les.steps[k]; }
    function turn() { return step().fen.split(' ')[1] === 'b' ? 'b' : 'w'; }
    function pairs(f) { return (f || []).map(function (x) { return [x.from, x.to]; }); }
    function place() {
      var p = step();
      board.put(p.fen, null, { mover: p.asks ? turn() : null });
      board.mark(p.marks || [], 'learn-mark');
      board.arrows(pairs(p.arrows));
    }
    function say(t, cls) { speech.textContent = t; speech.className = 'learn-speech' + (cls ? ' ' + cls : ''); }
    function buttons(solved) {
      footer.textContent = '';
      var p = step(), last = k === les.steps.length - 1;
      if (k > 0) footer.appendChild(makeButton('Previous', function () { k--; show(); }));
      if (p.asks && !solved && misses >= 2) {
        footer.appendChild(makeButton('Show me', function () {
          var j = p.asks.moves[0], a = j.slice(0, 2), z = j.slice(2, 4);
          if (wait !== null) window.clearTimeout(wait);
          wait = null;
          place();
          board.mark([a, z], 'learn-mark');
          board.arrows([[a, z]]);
          say('Follow the arrow: move from ' + a + ' to ' + z + '.', 'help');
        }));
      }
      var advance = makeButton(last ? 'Finish' : 'Next', function () {
        if (last) { finish(i); return; }
        k++;
        show();
      }, !p.asks || solved ? 'primary' : '');
      if (p.asks && !solved) advance.textContent = 'Skip';
      footer.appendChild(advance);
      return advance;
    }
    function show() {
      if (wait !== null) window.clearTimeout(wait);
      wait = null;
      misses = 0;
      var p = step(), withFocus = footer.contains(document.activeElement);
      tell.textContent = 'Step ' + (k + 1) + ' of ' + les.steps.length;
      text.textContent = p.text;
      say(p.asks ? 'Your turn: play on the board.' : 'Look at the board and continue.');
      place();
      var advance = buttons(false);
      /* With the keyboard, focus is not lost between steps: it goes to the board or to the button. */
      if (withFocus) (p.asks ? box.querySelector('[data-square][tabindex="0"]') || advance : advance).focus();
    }
    function onMove(j) {
      var p = step();
      if (!p.asks) return;
      if (p.asks.moves.indexOf(j.from + j.to + (j.promotion || '')) >= 0) {
        play('move');
        board.put(j.fen, { from: j.from, to: j.to }, { mover: null });
        say(p.asks.good, 'good');
        buttons(true).focus();
        return;
      }
      play('notAllowed');
      misses++;
      say(p.asks.bad, 'bad');
      buttons(false);
      wait = window.setTimeout(function () { wait = null; if (board) place(); }, 800);
    }

    board = window.App.board(box, { fen: step().fen, flipped: false, mover: null, onMove: onMove });
    show();
    window.scrollTo(0, 0);
    head.firstChild.focus();
  }

  function finish(i) {
    var les = list()[i], fresh = [];
    release();
    doneUnsaved[les.id] = true;
    if (window.Archive) fresh = window.Archive.lessonDone(les.id) || [];
    play('win');
    root.textContent = '';
    root.classList.remove('in-lesson');
    var d = el('div', 'learn-party');
    var drawing = el('div', 'learn-star');
    drawing.setAttribute('aria-hidden', 'true');
    var rays = '';
    for (var a = 0; a < 12; a++) rays += '<path d="M62 4h6l-1 18h-4z" transform="rotate(' + a * 30 + ' 65 65)"/>';
    drawing.innerHTML = '<svg viewBox="0 0 130 130"><g class="rays">' + rays + '</g><circle cx="65" cy="65" r="34"/>' +
      '<path class="mark" d="M49 66l11 11 22-24"/></svg>';
    d.appendChild(drawing);
    var h = el('h2', 'mod-title', 'Lesson complete!');
    h.tabIndex = -1;
    d.appendChild(h);
    var next = firstPending(i + 1);
    d.appendChild(el('p', '', 'You have mastered “' + les.heading + '”.' + (next < 0 ? ' You have completed the whole path.' : '')));
    fresh.forEach(function (n) { d.appendChild(el('p', 'learn-medal', 'New medal: ' + n.fullName)); });
    var footer = el('div', 'learn-buttons');
    if (next >= 0) footer.appendChild(makeButton('Next: ' + list()[next].heading, function () { lesson(next, 0); }, 'primary'));
    else footer.appendChild(makeButton('Try it in the puzzles', function () { window.App.go('puzzles'); }, 'primary'));
    footer.appendChild(makeButton('Back to the path', function () { trail(true); }));
    d.appendChild(footer);
    root.appendChild(d);
    window.scrollTo(0, 0);
    h.focus();
  }

  window.LearnScreen = {
    openIn: function (container) { root = container; trail(); },
    shut: function () {
      release();
      if (root) { root.textContent = ''; root.classList.remove('in-lesson'); }
      root = null;
    }
  };
})();
