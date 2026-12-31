/*
 * Chess clock. It works with timestamps, so it does not fall behind even if the
 * tab is left in the background. Times are in seconds.
 */
(function () {
  'use strict';

  var PACES = [
    { id: 'none', fullName: 'No clock', detail: 'Think as long as you like', white: 0, black: 0, increment: 0 },
    { id: '3+2', fullName: 'In a hurry', detail: '3 minutes plus 2 seconds per move', white: 180, black: 180, increment: 2 },
    { id: '5+3', fullName: 'Brisk', detail: '5 minutes plus 3 seconds per move', white: 300, black: 300, increment: 3 },
    { id: '10+0', fullName: 'Relaxed', detail: '10 minutes for the whole game', white: 600, black: 600, increment: 0 },
    { id: '15+10', fullName: 'Slow and steady', detail: '15 minutes plus 10 seconds per move', white: 900, black: 900, increment: 10 }
  ];

  function color(c) { return c === 'b' || c === 'black' ? 'b' : 'w'; }

  function create(options) {
    var o = options || {};
    var initial = { w: ms(o.white), b: ms(o.black) };
    var sum = ms(o.increment) || 0;
    var leftOver = { w: initial.w, b: initial.b };
    var turn = null, paused = false, ranOut = null, from = 0, appointment = null;

    /* null: that side plays without a clock. */
    function ms(s) { return Number(s) > 0 ? Math.round(Number(s) * 1000) : null; }
    function ticking() { return turn !== null && !paused && !ranOut; }
    function rest(c) {
      if (leftOver[c] === null) return null;
      return Math.max(0, ticking() && c === turn ? leftOver[c] - (Date.now() - from) : leftOver[c]);
    }
    function status() {
      var w = rest('w'), b = rest('b');
      return {
        white: w === null ? null : w / 1000, black: b === null ? null : b / 1000,
        turn: turn, paused: paused, ranOut: ranOut
      };
    }
    function warn(f, fact) {
      if (typeof f === 'function') {
        try { f(fact); } catch (e) { setTimeout(function () { throw e; }, 0); }
      }
    }
    function halt() { if (appointment !== null) clearTimeout(appointment); appointment = null; }

    /* Moves to the account what was spent since the last timestamp. */
    function jot() {
      if (ticking() && leftOver[turn] !== null) {
        leftOver[turn] = rest(turn);
        from = Date.now();
      }
    }
    function ranDry() {
      if (!ticking() || rest(turn) !== 0) return false;
      leftOver[turn] = 0;
      ranOut = turn;
      halt();
      warn(o.onChange, status());
      warn(o.onRunOut, ranOut);
      return true;
    }
    /* Wakes up again right when the digits change: every second, or every tenth near the end. */
    function schedule() {
      halt();
      if (!ticking() || leftOver[turn] === null) return;
      var r = rest(turn), step = r > 10000 ? 1000 : 100;
      appointment = setTimeout(function () {
        appointment = null;
        if (ranDry()) return;
        warn(o.onChange, status());
        schedule();
      }, Math.max(1, r - (Math.ceil(r / step) - 1) * step));
    }
    function changed() {
      if (ranDry()) return;
      warn(o.onChange, status());
      schedule();
    }

    return {
      begin: function (c) {
        halt();
        leftOver = { w: initial.w, b: initial.b };
        turn = color(c || 'w');
        paused = false;
        ranOut = null;
        from = Date.now();
        changed();
      },
      /* The side to move has finished: add the increment and run the other clock. */
      press: function () {
        if (!ticking() || ranDry()) return;
        jot();
        if (leftOver[turn] !== null) leftOver[turn] += sum;
        turn = turn === 'w' ? 'b' : 'w';
        from = Date.now();
        changed();
      },
      pause: function () {
        if (!ticking() || ranDry()) return;
        jot();
        paused = true;
        halt();
        warn(o.onChange, status());
      },
      carryOn: function () {
        if (!paused || turn === null || ranOut) return;
        paused = false;
        from = Date.now();
        changed();
      },
      status: status,
      restore: function (e) {
        if (!e || typeof e !== 'object') return;
        halt();
        [['w', 'white'], ['b', 'black']].forEach(function (p) {
          var v = e[p[1]];
          if (initial[p[0]] !== null && typeof v === 'number' && v >= 0) leftOver[p[0]] = Math.round(v * 1000);
        });
        turn = e.turn === 'w' || e.turn === 'b' ? e.turn : null;
        paused = !!e.paused;
        ranOut = e.ranOut === 'w' || e.ranOut === 'b' ? e.ranOut : null;
        from = Date.now();
        changed();
      },
      turn: function () { return turn; }
    };
  }

  window.Clock = { create: create, paces: PACES };
})();
