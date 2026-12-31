/* Game curve: who was better at each moment, based on a quick calculation by engine.js. */
(function () {
  'use strict';

  var CAP_MS = 90;      /* maximum time for each call to the engine */
  var MATE_THRESHOLD = 29000;
  var JUMP = 1.5;       /* pawns: below this it is not a key moment */
  var NS = 'http://www.w3.org/2000/svg';

  function uci(m, t) {
    return m.playMove({ from: t.slice(0, 2), to: t.slice(2, 4), promotion: t.charAt(4) || null });
  }
  function side(i) { return i % 2 ? 'white' : 'black'; }
  function move(i) { return 'Move ' + Math.ceil(i / 2) + ', ' + side(i); }

  function keyMoments(score, mates, finalMate) {
    var list = [];
    for (var i = 1; i < score.length; i++) {
      var before = score[i - 1], nowValue = score[i];
      var own = (i % 2 ? 1 : -1) * (nowValue - before);
      var kind = null, text = '', weight = Math.abs(nowValue - before);
      var opponent = i % 2 ? 'black' : 'white';
      if (finalMate && i === score.length - 1) {
        kind = 'good'; text = 'checkmate.'; weight = 100;
      } else if (own <= -JUMP) {
        kind = own <= -3 ? 'serious' : 'mistake';
        if (mates[i] && (mates[i] > 0) === (i % 2 === 0)) text = 'the engine sees a mate for ' + opponent + '.';
        else if (before * nowValue < 0 && Math.abs(before) >= 1 && Math.abs(nowValue) >= 1) text = 'the lead changes hands.';
        else text = 'the position gets ' + (kind === 'serious' ? 'much ' : '') + 'worse for ' + side(i) + '.';
      }
      if (kind) list.push({ index: i, kind: kind, text: move(i) + ': ' + text, weight: weight });
    }
    list.sort(function (a, b) { return b.weight - a.weight || a.index - b.index; });
    return list.slice(0, 5).sort(function (a, b) { return a.index - b.index; })
      .map(function (x) { return { index: x.index, kind: x.kind, text: x.text }; });
  }

  function compute(moves, callbacks) {
    callbacks = callbacks || {};
    var game = window.createEngine(), judge = window.createEngine();
    var initial = game.fen();
    var fens = [initial], endings = [null];
    var list = Array.isArray(moves) ? moves : [];
    var score = [], mates = [], i = 0, k = 0, clock = null, stopped = false, ready = false;

    function prepare() {
      /* Replaying the game is cheap: it does not call the search. */
      for (; k < list.length; k++) {
        if (typeof list[k] !== 'string' || !uci(game, list[k])) break;
        var e = game.status();
        fens.push(game.fen());
        endings.push(e.over ? e : null);
      }
      ready = true;
    }

    function evaluate(n) {
      var over = endings[n];
      if (over) return over.reason === 'mate' ? (over.winner === 'w' ? WHITE_MATES : -WHITE_MATES) : 0;
      if (fens[n] === initial) return 0;
      judge.loadFEN(fens[n]);
      var signOf = fens[n].split(' ')[1] === 'w' ? 1 : -1;
      var r = judge.think({ level: 2, timeMs: CAP_MS });
      /* With a single legal move the engine does not calculate: look at the next position instead. */
      for (var hops = 0; r && r.score === null && hops < 6; hops++) {
        judge.playMove(r);
        signOf = -signOf;
        var e = judge.status();
        if (e.over) return e.reason === 'mate' ? (e.winner === 'w' ? WHITE_MATES : -WHITE_MATES) : 0;
        r = judge.think({ level: 2, timeMs: CAP_MS });
      }
      return r && r.score !== null ? signOf * r.score : 0;
    }

    function step() {
      clock = null;
      if (stopped) return;
      if (!ready) prepare();
      var v = evaluate(i);
      mates.push(Math.abs(v) > MATE_THRESHOLD ? (v > 0 ? 1 : -1) : 0);
      score.push(Math.max(-10, Math.min(10, Math.round(v) / 100)));
      i++;
      if (callbacks.onProgress) callbacks.onProgress(i, fens.length);
      if (stopped) return;
      if (i < fens.length) { clock = window.setTimeout(step, 0); return; }
      var last = endings[endings.length - 1];
      if (callbacks.onDone) callbacks.onDone({ score: score, keyMoments: keyMoments(score, mates, !!last && last.reason === 'mate') });
    }

    clock = window.setTimeout(step, 0);
    return {
      halt: function () {
        stopped = true;
        if (clock !== null) window.clearTimeout(clock);
        clock = null;
      }
    };
  }
  var WHITE_MATES = 30000;

  function describe(score, i) {
    var v = score[i] || 0, where = i ? move(i) : 'Starting position';
    if (Math.abs(v) < 0.5) return where + ': level.';
    var who = v > 0 ? 'white' : 'black';
    if (Math.abs(v) >= 10) return where + ': very large lead for ' + who + '.';
    return where + ': lead for ' + who + ' of ' + Math.abs(v).toFixed(1) + ' pawns.';
  }

  function svg(parent, kind, attributes) {
    var e = document.createElementNS(NS, kind);
    Object.keys(attributes).forEach(function (k) { e.setAttribute(k, attributes[k]); });
    parent.appendChild(e);
    return e;
  }

  function render(container, info, op) {
    op = op || {};
    var score = info && info.score && info.score.length ? info.score : [0];
    var last = score.length - 1, current = 0;
    /* Margin so that the dots at both ends are not cut off. */
    var x = function (i) { return last ? 2 + 96 * i / last : 50; };
    var y = function (v) { return 50 - 4.3 * v; };

    var root = document.createElement('div');
    root.className = 'curve-box';
    var frame = document.createElement('div');
    frame.className = 'curve-chart';
    frame.tabIndex = 0;
    frame.setAttribute('role', 'slider');
    frame.setAttribute('aria-label', 'Lead throughout the game. White at the bottom, black at the top.');
    frame.setAttribute('aria-valuemin', '0');
    frame.setAttribute('aria-valuemax', String(last));
    root.appendChild(frame);

    var canvas = svg(frame, 'svg', { width: '100%', height: '100%', 'aria-hidden': 'true', focusable: 'false' });
    var area = svg(canvas, 'svg', { width: '100%', height: '100%', viewBox: '0 0 100 100', preserveAspectRatio: 'none' });
    svg(area, 'rect', { 'class': 'curve-black', width: 100, height: 100 });
    var stroke = last ? score.map(function (v, i) { return x(i).toFixed(2) + ' ' + y(v).toFixed(2); }).join(' L')
      : x(0) + ' ' + y(score[0]);
    svg(area, 'path', { 'class': 'curve-white', d: 'M0 100 L0 ' + y(score[0]) + ' L' + stroke + ' L100 ' + y(score[last]) + ' L100 100 Z' });
    svg(canvas, 'line', { 'class': 'curve-zero', x1: '0', x2: '100%', y1: '50%', y2: '50%' });
    var marker = svg(canvas, 'line', { 'class': 'curve-mark', y1: '0', y2: '100%' });
    ((info && info.keyMoments) || []).forEach(function (m) {
      svg(canvas, 'circle', { 'class': 'curve-dot curve-' + m.kind, cx: x(m.index) + '%', cy: y(score[m.index]) + '%', r: 5 });
    });

    var buttons = [];
    var momentList = (info && info.keyMoments) || [];
    if (momentList.length) {
      var ul = document.createElement('ul');
      ul.className = 'curve-moments';
      momentList.forEach(function (m) {
        var li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button';
        b.className = 'curve-moment curve-' + m.kind;
        b.textContent = m.text;
        b.addEventListener('click', function () { choose(m.index); });
        li.appendChild(b);
        ul.appendChild(li);
        buttons.push([m.index, b]);
      });
      root.appendChild(ul);
    }
    var note = document.createElement('p');
    note.className = 'curve-note';
    note.textContent = (last && !momentList.length ? 'The engine sees no big swings in the game. ' : '') +
      'Quick calculation: it can be wrong.';
    root.appendChild(note);

    function mark(i) {
      current = Math.max(0, Math.min(last, Math.round(Number(i) || 0)));
      marker.setAttribute('x1', x(current) + '%');
      marker.setAttribute('x2', x(current) + '%');
      frame.setAttribute('aria-valuenow', String(current));
      frame.setAttribute('aria-valuetext', describe(score, current));
      buttons.forEach(function (b) { b[1].setAttribute('aria-current', b[0] === current ? 'true' : 'false'); });
    }
    function choose(i) {
      mark(i);
      if (op.onPress) op.onPress(current);
    }
    function fromMouse(e) {
      var r = frame.getBoundingClientRect();
      var i = Math.max(0, Math.min(last, Math.round(((e.clientX - r.left) / (r.width || 1) - 0.02) / 0.96 * last)));
      if (i !== current) choose(i);
    }
    var pressed = false;
    frame.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      pressed = true;
      try { frame.setPointerCapture(e.pointerId); } catch (x2) { /* no capture */ }
      fromMouse(e);
    });
    frame.addEventListener('pointermove', function (e) { if (pressed) fromMouse(e); });
    frame.addEventListener('pointerup', function () { pressed = false; });
    frame.addEventListener('pointercancel', function () { pressed = false; });
    frame.addEventListener('keydown', function (e) {
      var a = { ArrowLeft: current - 1, ArrowDown: current - 1, ArrowRight: current + 1, ArrowUp: current + 1, Home: 0, End: last }[e.key];
      if (a === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      choose(a);
    });

    container.appendChild(root);
    mark(op.current || 0);
    return {
      mark: mark,
      clear: function () { if (root.parentNode) root.parentNode.removeChild(root); }
    };
  }

  window.Curve = { compute: compute, render: render };
})();
