/* Zielen mit dem Handy: Kompassrichtung aus den Bewegungssensoren, dazu Ton und Vibration.
   Alle sitzen rund um das iPad in der Reihenfolge, die der Bildschirm zeigt. Einmal auf das iPad zeigen
   genügt, dann ergibt sich aus der Sitzordnung, in welcher Richtung jeder Gegner sitzt. */
(function () {
  const D = Math.PI / 180, wrap = a => ((a + 180) % 360 + 360) % 360 - 180;
  /* Zeigerichtung in Grad im Uhrzeigersinn. Liegt das Handy flach, zählt die Oberkante, steht es aufrecht, die Rückseite. */
  function heading(alpha, beta, gamma) {
    const a = alpha * D, b = beta * D, g = gamma * D, w = Math.sin(b) ** 2;
    const yx = -Math.sin(a) * Math.cos(b), yy = Math.cos(a) * Math.cos(b);
    const zx = Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g), zy = Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g);
    return Math.atan2(yx - w * zx, yy - w * zy) / D;
  }
  /* Richtung von Platz i zu Platz j, 0 = Mitte des Tischs, negativ = links. Der nächste Platz sitzt links. */
  function bearing(i, j, n) { const d = ((j - i) % n + n) % n * 360 / n; return d === 180 ? 0 : d < 180 ? -(90 - d / 2) : 90 - (360 - d) / 2; }
  /* Ziel in Blickrichtung oder null, wenn dort niemand sitzt. */
  function pick(list, dir) { let b = null, m = 24; for (const t of list) { const d = Math.abs(wrap(t.a - dir)); if (d < m) { m = d; b = t; } } return b; }

  /* Das nächstliegende Ziel, egal wie weit weg. */
  const near = (l, dir) => l.reduce((b, t) => Math.abs(wrap(t.a - dir)) < Math.abs(wrap(b.a - dir)) ? t : b, l[0]);

  const Aim = { h: null, zero: null, b: 0, b0: 0, near, get tilt() { return Math.max(-30, Math.min(30, (Aim.b - Aim.b0) * .7)); }, cb: null, heading, bearing, pick, wrap, get ready() { return Aim.h !== null && Aim.zero !== null; }, get dir() { return wrap(Aim.h - Aim.zero); },
    async enable() { // muss direkt aus einem Tippen kommen, sonst fragt iOS nicht
      const X = window.DeviceOrientationEvent; if (!X) return false;
      if (X.requestPermission) try { if (await X.requestPermission() !== 'granted') return false; } catch { return false; }
      if (!Aim.on) { Aim.on = true; addEventListener('deviceorientation', e => { if (e.alpha == null) return; const n = heading(e.alpha, e.beta, e.gamma); Aim.b += (e.beta - Aim.b) * .3; Aim.h = Aim.h === null ? n : wrap(Aim.h + wrap(n - Aim.h) * .4); if (Aim.cb) Aim.cb(); }); }
      for (let k = 0; k < 15 && Aim.h === null; k++) await new Promise(r => setTimeout(r, 100));
      return Aim.h !== null;
    },
    center() { Aim.zero = Aim.h; Aim.b0 = Aim.b; }
  };

  let ac; const muted = () => Store.get('mute', false);
  document.addEventListener('click', () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { } }, true);
  function burst(len, freq, vol, type) {
    if (!ac || muted()) return; const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = type; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start();
  }
  function tone(f0, f1, len, vol, type = 'sine') { if (!ac || muted()) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.03, len / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02); }
  function sweep(f0, f1, len, vol) { if (!ac || muted()) return; const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0), t = ac.currentTime; for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (i / n) ** 1.6; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start(); }
  window.Aim = Aim;
  window.Sound = { whiz() { const l = 1.15 / (window.POKER_SPEED || 1); sweep(260, 2100, l, 1.1); tone(70, 46, l, .35); }, hit() { burst(.35, 420, 1, 'lowpass'); burst(.08, 1900, .7, 'bandpass'); tone(150, 40, .4, .8); }, thud() { burst(.3, 190, 1, 'lowpass'); tone(90, 36, .28, .8); }, soul() { tone(392, 784, 1.1, .1); tone(494, 988, 1.3, .07); }, click() { burst(.05, 2600, .5, 'bandpass'); }, spin() { for (let k = 0; k < 8; k++) setTimeout(() => burst(.025, 3200, .22, 'bandpass'), k * k * 13); }, bang() { burst(.9, 700, 1, 'lowpass'); burst(.12, 3000, .6, 'highpass'); }, buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch { } } };
})();
