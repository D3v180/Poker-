/* Liar's Table: lügen, anzweifeln, abdrücken. Zwei Varianten:
   "deck" (Karten: Ace, King, Queen, Joker) und "dice" (Würfel). Strafe "duel": wer recht hatte, zielt auf
   einen Gegner. Strafe "classic": wer falsch lag, drückt bei sich selbst ab. Jede Trommel hat sechs Kammern
   und eine Kugel. Phasen: play, reveal, shoot, bang, done. Karten: 0 Queen, 1 King, 2 Ace, 3 Joker. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js'));
  else root.Liar = make(root.Engine);
})(typeof self !== 'undefined' ? self : this, function (E) {
  const N = 5, RANK = ['Queen', 'King', 'Ace', 'Joker'], PL = ['Queens', 'Kings', 'Aces'];
  const newGame = (cfg, code) => Object.assign(E.newGame('liar', Object.assign({ play: 'deck', shoot: 'duel', wild: true }, cfg), code), { rank: 0, bid: null, lastPlay: null, rv: null, aim: null, shooter: null, bang: null, champ: null, begin: null });
  const bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };
  const left = s => s.hole ? N - bits(s.used) : 0;
  const alive = G => G.seats.filter(s => s.alive);
  const seat = (G, id) => G.seats.find(s => s.id === id), idx = (G, id) => G.seats.findIndex(s => s.id === id);
  const reload = (s, R) => { s.gun = { n: 0, b: R(6) }; };
  const canGo = G => G.seats.filter(s => !s.out && !s.leaving).length >= 2;
  const rng = (G, r) => r || E.cryptoInt;
  const note = (G, t) => { if (G.rec) G.rec.txt.push(t); };
  function after(G, i, ok) { const n = G.seats.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (ok(G.seats[j])) return j; } return -1; }

  /* Neues Spiel: alle leben wieder. */
  function start(G, rnd) {
    const R = rng(G, rnd);
    for (let i = G.seats.length - 1; i >= 0; i--) if (G.seats[i].leaving) E.dropSeat(G, i);
    if (!canGo(G)) return false;
    for (const s of G.seats) { s.alive = !s.out; s.wins = s.wins || 0; s.hole = null; s.used = 0; reload(s, R); }
    G.started = true; G.games = (G.games || 0) + 1; G.begin = null; G.champ = null;
    round(G, R); return true;
  }
  function round(G, rnd) {
    const R = rng(G, rnd), a = alive(G);
    G.hand++; G.tk++; G.ph = 'play'; G.lastPlay = G.bid = G.rv = G.aim = G.shooter = G.bang = null;
    G.rec = { no: G.hand, t: Date.now(), mode: 'liar', txt: [], wins: [], players: [], board: [] };
    for (const s of G.seats) { s.hole = null; s.used = 0; s.said = null; s.inHand = false; }
    if (G.cfg.play === 'dice') for (const s of a) s.hole = Array.from({ length: N }, () => 1 + R(6));
    else {
      const d = []; for (let k = 0; k < Math.ceil(a.length / 4); k++) d.push(...Array(6).fill(0), ...Array(6).fill(1), ...Array(6).fill(2), 3, 3);
      for (let i = d.length - 1; i > 0; i--) { const j = R(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
      for (const s of a) s.hole = d.splice(0, N);
      G.rank = R(3); note(G, 'Gefragt sind ' + PL[G.rank]);
    }
    const b = G.begin == null ? G.seats.indexOf(a[R(a.length)]) : idx(G, G.begin);
    G.turn = G.seats[b] && G.seats[b].alive ? b : after(G, b < 0 ? 0 : b, s => s.alive);
  }
  const total = G => alive(G).length * N;
  function legal(G, i) {
    const s = G.seats[i]; if (G.ph !== 'play' || G.turn !== i || !s) return null;
    if (G.cfg.play === 'dice') return { call: !!G.bid, bid: !G.bid || G.bid.n < total(G) || G.bid.f < 6, max: total(G) };
    const others = G.seats.some((x, j) => j !== i && x.alive && left(x) > 0);
    return { call: !!G.lastPlay, play: left(s) > 0 && (others || !G.lastPlay) };
  }
  function play(G, i, c) {
    const L = legal(G, i), s = G.seats[i];
    if (!L || !L.play || !Array.isArray(c) || c.length < 1 || c.length > 3 || new Set(c).size !== c.length || !c.every(k => Number.isInteger(k) && k >= 0 && k < N && !(s.used >> k & 1))) return 'Wähle 1 bis 3 Karten.';
    for (const k of c) s.used |= 1 << k;
    G.lastPlay = { s: s.id, c: c.map(k => s.hole[k]) }; s.said = c.length; s.claimed = (s.claimed || 0) + c.length;
    note(G, `${s.name} legt ${c.length}`); G.turn = after(G, i, x => x !== s && x.alive && left(x) > 0); G.tk++;
    return null;
  }
  const higher = (b, n, f) => !b || n > b.n || n === b.n && f > b.f;
  function bid(G, i, n, f) {
    const L = legal(G, i), s = G.seats[i];
    if (!L || !L.bid || !Number.isInteger(n) || !Number.isInteger(f) || n < 1 || n > L.max || f < 1 || f > 6 || !higher(G.bid, n, f)) return 'Du musst höher bieten.';
    G.bid = { s: s.id, n, f }; s.said = [n, f]; note(G, `${s.name} bietet ${n} × ${f}`);
    G.turn = after(G, i, x => x !== s && x.alive); G.tk++; return null;
  }
  const hits = (G, h, f) => h.filter(d => d === f || G.cfg.wild && d === 1).length;
  function call(G, i) {
    const L = legal(G, i); if (!L || !L.call) return 'Es gibt noch nichts anzuzweifeln.';
    const me = G.seats[i], dice = G.cfg.play === 'dice', by = seat(G, dice ? G.bid.s : G.lastPlay.s); let ok, rv;
    if (dice) { const n = alive(G).reduce((k, s) => k + hits(G, s.hole, G.bid.f), 0); ok = n >= G.bid.n; rv = { n }; }
    else { ok = G.lastPlay.c.every(c => c === G.rank || c === 3); rv = { c: G.lastPlay.c }; }
    G.rv = Object.assign(rv, { by: by.id, call: me.id, ok: ok ? 1 : 0 }); G.turn = -1; G.ph = 'reveal'; G.tk++;
    note(G, `${me.name} ruft Liar: ${by.name} hat ${ok ? 'die Wahrheit gesagt' : 'gelogen'}`);
    return null;
  }
  const targets = G => G.cfg.shoot === 'classic' ? [G.shooter] : alive(G).map(s => s.id).filter(id => id !== G.shooter);
  function aim(G, i, id) { if (G.ph !== 'shoot' || G.cfg.shoot === 'classic' || !G.seats[i] || G.seats[i].id !== G.shooter) return false; const t = targets(G).includes(id) ? id : null; if (t === G.aim) return false; G.aim = t; return true; }
  function fire(G, i, id, rnd) {
    const s = G.seats[i]; if (G.ph !== 'shoot' || !s || s.id !== G.shooter) return 'Du bist nicht dran.';
    if (G.cfg.shoot === 'classic') id = s.id; if (!targets(G).includes(id)) return 'Wähle zuerst ein Ziel.';
    const t = seat(G, id), hit = s.gun.n === s.gun.b, ch = ++s.gun.n;
    G.aim = id; G.bang = { s: s.id, t: id, hit: hit ? 1 : 0, ch }; if (hit) { t.alive = false; reload(s, rng(G, rnd)); }
    note(G, s === t ? `${s.name} drückt ab: ${hit ? 'getroffen' : 'Klick'}` : `${s.name} schießt auf ${t.name}: ${hit ? 'getroffen' : 'Klick'}`);
    G.begin = t.id; G.ph = 'bang'; G.tk++; return null;
  }
  function finish(G) {
    const w = alive(G)[0]; G.ph = 'done'; G.turn = -1; G.tk++; G.champ = w ? w.id : null;
    if (w) { w.wins++; G.rec.wins.push({ id: w.id, name: w.name, n: 0 }); note(G, `${w.name} gewinnt das Spiel`); }
  }
  function step(G, rnd) {
    if (G.ph === 'reveal') { G.shooter = G.rv.ok === (G.cfg.shoot === 'classic' ? 1 : 0) ? G.rv.call : G.rv.by; G.ph = 'shoot'; G.tk++; const t = targets(G); G.aim = t.length === 1 ? t[0] : null; }
    else if (G.ph === 'bang') { if (alive(G).length < 2) finish(G); else round(G, rnd); }
  }
  function removeSeat(G, id) {
    const i = idx(G, id), s = G.seats[i]; if (!s) return;
    if (!G.started) { G.seats.splice(i, 1); return; }
    const was = s.alive && G.ph !== 'done'; if (G.begin === id) G.begin = null; E.dropSeat(G, i); if (G.turn > i) G.turn--;
    if (!was) { if (G.ph !== 'done') G.tk++; return; }
    if (alive(G).length < 2) finish(G); else round(G); // die laufende Runde ist hinfällig, neu austeilen
  }
  function pub(G, on) {
    const L = G.turn >= 0 ? legal(G, G.turn) : null, open = G.cfg.play === 'dice' && !!G.rv;
    return {
      id: G.id, code: G.code, m: 'liar', ph: G.ph, h: G.hand, tk: G.tk, turn: G.turn, on: G.started ? 1 : 0, end: G.ended ? 1 : 0, tm: G.cfg.timer || undefined,
      v2: G.cfg.play, sh: G.cfg.shoot, wi: G.cfg.wild ? 1 : 0, r: G.rank, L: L || undefined, bid: G.bid || undefined, lp: G.lastPlay ? { s: G.lastPlay.s, n: G.lastPlay.c.length } : undefined,
      rv: G.rv || undefined, sr: G.shooter || undefined, aim: G.aim || undefined, bang: G.bang || undefined, ch: G.champ || undefined,
      s: G.seats.map(s => Object.assign(E.pubSeat(G, s, on), { s: undefined, y: undefined, p: s.alive ? 1 : undefined, u: s.used || undefined, l: s.said || undefined, g: s.gun ? s.gun.n : 0, wn: s.wins || undefined, sk: s.skin, dc: open && s.hole && (s.alive || G.bang && G.bang.t === s.id) ? s.hole : undefined }))
    };
  }
  const priv = G => { const o = {}; for (const s of G.seats) if (s.client && s.hole) o[s.client] = s.hole; return o; };

  /* ---- Bots sehen nur die eigene Hand und das, was offen liegt ---- */
  function view(G, i) {
    const s = G.seats[i];
    return { dice: G.cfg.play === 'dice', wild: G.cfg.wild, rank: G.rank, hand: s.hole.slice(), free: [0, 1, 2, 3, 4].filter(k => !(s.used >> k & 1)), bid: G.bid, last: G.lastPlay && { n: G.lastPlay.c.length }, alive: alive(G).length, risk: 1 / (6 - s.gun.n), classic: G.cfg.shoot === 'classic', L: legal(G, i),
      claimed: G.seats.filter(x => x.alive && x !== s).reduce((n, x) => n + N - left(x), 0), others: G.seats.filter(x => x.alive && x !== s).map(x => left(x)) };
  }
  const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
  const atLeast = (n, k, p) => { if (k <= 0) return 1; let r = 0; for (let i = k; i <= n; i++) r += C(n, i) * p ** i * (1 - p) ** (n - i); return r; };
  function decide(V, level, rnd) {
    rnd = rnd || Math.random; const noise = [.28, .1, 0][level];
    if (V.dice) {
      const noise = [.3, .24, 0][level];
      const un = (V.alive - 1) * N, p = f => V.wild && f !== 1 ? 1 / 3 : 1 / 6, own = f => V.hand.filter(d => d === f || V.wild && d === 1).length;
      const ok = (n, f, lift) => atLeast(un, n - own(f), Math.min(.6, p(f) + (lift || 0)));
      const best = []; for (let f = 1; f <= 6; f++) { const n = !V.bid ? Math.max(1, own(f) + Math.floor(un * p(f) * (level ? .6 : .7))) : f > V.bid.f ? V.bid.n : V.bid.n + 1; if (n <= V.L.max) best.push({ n, f, q: ok(n, f) + (rnd() - .5) * noise * 2 }); }
      best.sort((a, b) => b.q - a.q); const pick = best[0];
      if (V.bid) { const q = ok(V.bid.n, V.bid.f, level === 2 ? .08 : 0) + (rnd() - .5) * noise * 2; if (!pick) return { t: 'call' };
        // Anzweifeln lohnt, wenn das sicherer ist als ein eigenes Gebot, das vielleicht niemand anzweifelt.
        if (level === 0 ? rnd() < .1 || q < .15 : 1 - q > pick.q + (1 - pick.q) * (level === 2 ? .6 : .55)) return { t: 'call' }; }
      return { t: 'bid', n: pick.n, f: pick.f };
    }
    const good = k => V.hand[k] === V.rank || V.hand[k] === 3, g = V.free.filter(good), b = V.free.filter(k => !good(k));
    if (V.L.call) {
      const decks = Math.ceil(V.alive / 4), pool = decks * 20 - N, K = decks * 8 - V.hand.filter((_, k) => good(k)).length;
      let lie = .3 + .13 * (V.last.n - 1); // Grundverdacht, mehr Karten wirken verdächtiger
      if (level) { const share = K / pool; let have = 0; for (let k = V.last.n; k <= N; k++) have += C(K, k) * C(pool - K, N - k) / C(pool, N); lie = 1 - have * (level === 2 ? .82 : V.classic ? .6 : .67); if (level === 2) lie += Math.max(0, V.claimed - K) * .22 + (.4 - share) * .3; }
      lie += (rnd() - .5) * noise * 2; if (!level) lie = rnd() * .72; // Easy ruft nach Gefühl
      const cost = V.classic ? V.risk * .25 : 0, sure = g.length ? .06 : -.08; // ohne passende Karte lieber anzweifeln
      if (!V.L.play || lie > .5 + cost + sure) return { t: 'call' };
    }
    const sh = a => a.map(x => [rnd(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
    if (g.length && rnd() > [.5, .2, .12][level]) return { t: 'play', c: sh(g).slice(0, level === 2 ? (rnd() < .7 ? 1 : 2) : 1 + Math.floor(rnd() * Math.min(3, g.length))) };
    if (b.length) return { t: 'play', c: sh(b).slice(0, rnd() < [.4, .75, .92][level] ? 1 : 2) };
    return { t: 'play', c: sh(g).slice(0, 1) };
  }
  function doit(G, i, d) { return d.t === 'call' ? call(G, i) : d.t === 'bid' ? bid(G, i, d.n, d.f) : play(G, i, d.c); }
  function botTarget(G, level, rnd) { const t = targets(G); rnd = rnd || Math.random; if (level === 2) t.sort((a, b) => (seat(G, b).wins - seat(G, a).wins) || seat(G, b).gun.n - seat(G, a).gun.n); return t[level === 2 && rnd() < .5 ? 0 : Math.floor(rnd() * t.length)]; }
  const botMove = (G, i, level) => { if (doit(G, i, decide(view(G, i), level))) { const L = legal(G, i); if (L.call) call(G, i); else play(G, i, [view(G, i).free[0]]); } };

  function tick(G, host) {
    if (G.ph === 'play') {
      const i = G.turn, s = G.seats[i];
      if (s.kind === 'bot') return { ms: 1500 + Math.random() * 1800, fn: () => botMove(G, i, s.level) };
      if (G.cfg.timer) return { ms: G.cfg.timer * 1000 + 1500, fn: () => botMove(G, i, 0) };
    } else if (G.ph === 'reveal') return { ms: G.cfg.play === 'dice' ? 5500 : 4200, fn: () => step(G) };
    else if (G.ph === 'bang') return { ms: G.bang.hit ? 6400 : 4000, fn: () => step(G) };
    else if (G.ph === 'shoot') {
      const i = idx(G, G.shooter), s = G.seats[i];
      if (s.kind === 'bot') return G.aim ? { ms: 2200, key: 'fire', fn: () => fire(G, i, G.aim) } : { ms: 900, fn: () => aim(G, i, botTarget(G, s.level)) };
      if (G.cfg.timer) return { ms: G.cfg.timer * 1000 + 1500, fn: () => force(G) };
    }
    return null;
  }
  function msg(G, i, m) {
    if (m.a === 'aim') { aim(G, i, m.t); return; }
    if (m.a !== 'act' || m.tk !== G.tk) return;
    if (m.t === 'fire') fire(G, i, m.n); else if (G.turn === i) doit(G, i, m);
  }
  const force = G => { if (G.ph === 'play') botMove(G, G.turn, 0); else if (G.ph === 'shoot') { const i = idx(G, G.shooter); fire(G, i, G.aim || botTarget(G, 0)); } };
  return { N, RANK, PL, newGame, start, round, legal, play, bid, call, aim, fire, step, targets, alive, left, higher, hits, canGo, removeSeat, pub, priv, view, decide, doit, botTarget, tick, msg, force };
});
