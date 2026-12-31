/*
 * Wood and board sounds, synthesized with WebAudio. No files.
 * Each hit is a click of filtered noise plus a few resonances that fade
 * quickly, like those of a piece against the board.
 */
(function () {
  'use strict';

  var KEY = 'chessbot.sound.v1';
  var isOn = true;
  try { isOn = window.localStorage.getItem(KEY) !== 'off'; } catch (e) { /* no storage */ }

  var ctx = null, exit = null, savedNoise = null;

  /* Repeatable noise: every hit sounds the same and can be measured. */
  function noise(c) {
    if (savedNoise && savedNoise.sampleRate === c.sampleRate) return savedNoise;
    var b = c.createBuffer(1, Math.round(c.sampleRate * 0.12), c.sampleRate);
    var d = b.getChannelData(0), s = 22695477;
    for (var i = 0; i < d.length; i++) {
      s = (s * 1103515245 + 12345) % 2147483648;
      d[i] = s / 1073741824 - 1;
    }
    savedNoise = b;
    return b;
  }

  function envelope(c, t, peak, lasts, attack) {
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + (attack || 0.002));
    g.gain.exponentialRampToValueAtTime(0.0001, t + lasts);
    return g;
  }

  function mode(c, dest, t, freq, peak, lasts, kind, attack) {
    var o = c.createOscillator(), g = envelope(c, t, peak, lasts, attack);
    o.type = kind || 'sine';
    o.frequency.setValueAtTime(freq, t);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + lasts + 0.01);
  }

  function click(c, dest, t, freq, peak, lasts) {
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = envelope(c, t, peak, lasts, 0.001);
    s.buffer = noise(c);
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 0.9;
    s.connect(f);
    f.connect(g);
    g.connect(dest);
    s.start(t);
    s.stop(t + lasts + 0.01);
  }

  /* A piece hit. tone < 1 sounds lower; strength scales the volume. */
  function thud(c, dest, t, tone, strength) {
    click(c, dest, t, 2100 * tone, 0.55 * strength, 0.028);
    mode(c, dest, t, 185 * tone, 0.34 * strength, 0.14);
    mode(c, dest, t, 430 * tone, 0.20 * strength, 0.08);
    mode(c, dest, t, 1120 * tone, 0.09 * strength, 0.032);
  }

  /* Wooden bar note, for the notices and the endings. */
  function sheet(c, dest, t, freq, strength, lasts) {
    click(c, dest, t, 1800, 0.10 * strength, 0.015);
    mode(c, dest, t, freq, 0.30 * strength, lasts, 'sine', 0.004);
    mode(c, dest, t, freq * 3.93, 0.045 * strength, lasts * 0.3);
  }

  var RECIPES = {
    move: function (c, d, t) { thud(c, d, t, 1, 1); },
    take: function (c, d, t) { thud(c, d, t, 1.35, 0.7); thud(c, d, t + 0.07, 0.82, 1.05); },
    castling: function (c, d, t) { thud(c, d, t, 1.05, 0.9); thud(c, d, t + 0.15, 0.93, 0.95); },
    check: function (c, d, t) { thud(c, d, t, 1, 0.7); sheet(c, d, t + 0.06, 659.3, 1.15, 0.22); },
    promote: function (c, d, t) {
      thud(c, d, t, 1, 0.8);
      sheet(c, d, t + 0.09, 523.3, 0.95, 0.18);
      sheet(c, d, t + 0.18, 784, 0.95, 0.3);
    },
    win: function (c, d, t) {
      sheet(c, d, t, 392, 1.1, 0.25);
      sheet(c, d, t + 0.13, 523.3, 1.1, 0.25);
      sheet(c, d, t + 0.26, 659.3, 1.1, 0.5);
    },
    lose: function (c, d, t) {
      sheet(c, d, t, 329.6, 1.15, 0.3);
      sheet(c, d, t + 0.18, 261.6, 1.15, 0.3);
      sheet(c, d, t + 0.36, 196, 1.2, 0.5);
    },
    draw: function (c, d, t) { sheet(c, d, t, 392, 1.15, 0.28); sheet(c, d, t + 0.2, 392, 1.05, 0.42); },
    notAllowed: function (c, d, t) { thud(c, d, t, 0.55, 0.65); thud(c, d, t + 0.09, 0.5, 0.5); },
    button: function (c, d, t) {
      click(c, d, t, 2600, 0.45, 0.018);
      mode(c, d, t, 620, 0.17, 0.04);
    }
  };

  /* Own volume of each sound, adjusted by measuring so that they sound even. */
  var VOLUME = {
    move: 0.65, take: 0.62, castling: 0.68, check: 0.53, promote: 0.55,
    win: 0.41, lose: 0.375, draw: 0.45, notAllowed: 0.87, button: 1
  };

  function paint(c, fullName, t) {
    var g = c.createGain();
    g.gain.value = VOLUME[fullName];
    g.connect(c.destination);
    RECIPES[fullName](c, g, t);
    return g;
  }

  /* The browser only allows sound after a gesture: it is created or resumed then. */
  function prepare() {
    try {
      if (!ctx) {
        var A = window.AudioContext || window.webkitAudioContext;
        if (!A) return null;
        ctx = new A();
      }
      if (ctx.state === 'suspended' && ctx.resume) {
        var p = ctx.resume();
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) { return null; }
    return ctx;
  }

  function ring(fullName) {
    if (!isOn) return;
    var gesture = window.navigator && window.navigator.userActivation;
    if (!ctx && gesture && !gesture.hasBeenActive) return;
    var c = prepare();
    if (!c) return;
    try { exit = paint(c, fullName, c.currentTime + 0.005); } catch (e) { /* no sound */ }
  }

  try {
    var onGesture = function () {
      if (isOn) prepare();
    };
    window.addEventListener('pointerdown', onGesture, true);
    window.addEventListener('keydown', onGesture, true);
  } catch (e) { /* no window with events */ }

  var api = {
    activate: function (on) {
      isOn = !!on;
      try { window.localStorage.setItem(KEY, isOn ? 'on' : 'off'); } catch (e) { /* no storage */ }
      if (!isOn && exit) { try { exit.disconnect(); } catch (e) { /* already released */ } }
    },
    enabled: function () { return isOn; }
  };
  Object.keys(RECIPES).forEach(function (n) { api[n] = function () { ring(n); }; });
  /* For measuring: draws a sound in another context (for example, one without speakers). */
  Object.defineProperty(api, 'measure', { value: function (c, n) { paint(c, n, 0); } });

  window.Sounds = api;
})();
