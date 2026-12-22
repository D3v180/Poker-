/* Blackjack gegen das iPad: sechs Decks, Blackjack zahlt 3:2, Double auf zwei Karten, Split bis vier Hände.
   Zustand ist reines JSON wie beim Poker. Phasen: bet, play, dealer, done. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js'));
  else root.Blackjack = make(root.Engine);
})(typeof self !== 'undefined' ? self : this, function (E) {
  const pt = c => { const r = c >> 2; return r === 12 ? 11 : r >= 8 ? 10 : r + 2; };
  function value(cs) {
    let t = 0, a = 0; for (const c of cs) { t += pt(c); if (c >> 2 === 12) a++; }
    while (t > 21 && a) { t -= 10; a--; }
    return { t, soft: a > 0 };
  }
  const natural = h => h.c.length === 2 && !h.sp && value(h.c).t === 21;
  const newGame = (cfg, code) => Object.assign(E.newGame('bj', Object.assign({ min: 10, s17: true }, cfg), code), { shoe: [], dealer: [], open: false });
  const clean = s => Object.assign(s, { hands: [], cur: 0, bet: 0, total: 0, win: 0, inHand: false });
  const seat = (G, id) => G.seats.find(s => s.id === id);
  const note = (G, t) => G.rec.txt.push(t);

  const canBet = (G, s) => !s.out && !s.leaving && s.stack + (s.bet || 0) >= G.cfg.min;
  const canGo = G => G.seats.some(s => !s.out && !s.leaving && (s.stack >= G.cfg.min || s.kind === 'bot' && G.cfg.rebuy));
  function start(G, rnd) {
    for (let i = G.seats.length - 1; i >= 0; i--) if (G.seats[i].leaving) E.dropSeat(G, i);
    if (G.cfg.rebuy) for (const s of G.seats) if (s.kind === 'bot' && s.stack < G.cfg.min) { s.stack += G.cfg.stack; s.buyin += G.cfg.stack; }
    if (!canGo(G)) return false;
    if (G.shoe.length < 78) { // Mischkarte: ein Viertel bleibt übrig
      const d = Array.from({ length: 312 }, (_, i) => i % 52), R = rnd || E.cryptoInt;
      for (let i = 311; i > 0; i--) { const j = R(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
      G.shoe = d;
    }
    G.seats.forEach(clean); G.dealer = []; G.open = false; G.started = true; G.hand++; G.ph = 'bet'; G.turn = -1; G.tk++;
    G.rec = { no: G.hand, t: Date.now(), mode: 'bj', txt: [], wins: [], players: [], board: [] };
    return true;
  }
  function bet(G, id, n) {
    const s = seat(G, id); n = Math.round(+n);
    if (G.ph !== 'bet' || !s || s.out || s.leaving || !(n >= G.cfg.min) || n > s.stack + s.bet) return false;
    s.stack += s.bet - n; s.bet = s.total = n; s.inHand = true; s.last = n; G.tk++;
    if (G.seats.every(x => x.inHand || !canBet(G, x))) deal(G);
    return true;
  }
  function deal(G) {
    const p = G.seats.filter(s => s.inHand); if (G.ph !== 'bet' || !p.length) return false;
    const c = () => G.shoe.pop();
    for (const s of p) s.hands = [{ c: [c()], b: s.bet }];
    G.dealer = [c()]; for (const s of p) s.hands[0].c.push(c()); G.dealer.push(c());
    G.ph = 'play'; G.turn = -1; G.tk++;
    if (value(G.dealer).t === 21) G.ph = 'dealer'; else next(G, 0);
    return true;
  }
  const over = h => h.d || h.st || value(h.c).t >= 21 || h.sp && h.c[0] >> 2 === 12;
  /* Nächste Hand, die noch etwas entscheiden kann, sonst ist der Dealer dran. */
  function next(G, i) {
    for (; i < G.seats.length; i++) {
      const s = G.seats[i]; if (!s.inHand) continue;
      for (let k = 0; k < s.hands.length; k++) if (!over(s.hands[k])) { s.cur = k; G.turn = i; G.tk++; return; }
    }
    G.turn = -1; G.ph = 'dealer'; G.tk++;
  }
  function legal(G, i) {
    const s = G.seats[i]; if (G.ph !== 'play' || G.turn !== i || !s) return null;
    const h = s.hands[s.cur], two = h.c.length === 2, pay = s.stack >= h.b;
    return { hit: true, stand: true, double: two && pay, split: two && pay && s.hands.length < 4 && pt(h.c[0]) === pt(h.c[1]) };
  }
  function act(G, i, t) {
    const L = legal(G, i); if (!L || !L[t]) return 'Das geht gerade nicht.';
    const s = G.seats[i], h = s.hands[s.cur];
    if (t === 'stand') h.st = 1;
    else if (t === 'hit') h.c.push(G.shoe.pop());
    else if (t === 'double') { s.stack -= h.b; s.total += h.b; h.b *= 2; h.d = 1; h.c.push(G.shoe.pop()); }
    else { s.stack -= h.b; s.total += h.b; const n = { c: [h.c.pop(), G.shoe.pop()], b: h.b, sp: 1 }; h.sp = 1; h.c.push(G.shoe.pop()); s.hands.splice(s.cur + 1, 0, n); }
    G.tk++; if (over(h)) next(G, i);
    return null;
  }
  /* Ein Schritt des Dealers: aufdecken, ziehen oder abrechnen. */
  function step(G) {
    if (G.ph !== 'dealer') return; G.tk++;
    if (!G.open) { G.open = true; return; }
    const need = G.seats.some(s => s.inHand && s.hands.some(h => value(h.c).t <= 21 && !natural(h))), v = value(G.dealer);
    if (need && (v.t < 17 || v.t === 17 && v.soft && !G.cfg.s17)) { G.dealer.push(G.shoe.pop()); return; }
    const D = v.t, dn = natural({ c: G.dealer });
    for (const s of G.seats) if (s.inHand) {
      let back = 0;
      for (const h of s.hands) {
        const t = value(h.c).t;
        if (t > 21) h.r = 'Bust'; else if (natural(h)) { h.r = dn ? 'Push' : 'Blackjack'; back += dn ? h.b : h.b + Math.floor(h.b * 1.5); }
        else if (dn) h.r = 'Lose'; else if (D > 21 || t > D) { h.r = 'Win'; back += 2 * h.b; } else if (t === D) { h.r = 'Push'; back += h.b; } else h.r = 'Lose';
        note(G, `${s.name}: ${h.r} mit ${t}, Einsatz ${h.b}`);
      }
      s.stack += back; s.win = back - s.total; if (s.win > 0) G.rec.wins.push({ id: s.id, name: s.name, n: s.win });
    }
    note(G, `Dealer: ${D > 21 ? 'Bust mit ' + D : dn ? 'Blackjack' : D}`);
    G.ph = 'done'; E.flush(G);
  }
  function removeSeat(G, id) {
    const i = G.seats.findIndex(s => s.id === id), s = G.seats[i]; if (!s) return;
    if (G.ph === 'play' || G.ph === 'dealer') {
      s.leaving = true; s.client = null;
      if (s.inHand && G.ph === 'play') { s.hands.forEach(h => { h.st = 1; }); if (G.turn === i) next(G, i); }
      if (s.inHand) return;
      if (G.turn > i) G.turn--; E.dropSeat(G, i); return;
    }
    if (G.ph === 'bet' && s.bet) { s.stack += s.bet; s.bet = 0; }
    if (G.started) E.dropSeat(G, i); else G.seats.splice(i, 1);
    if (G.ph === 'bet') { G.tk++; if (!G.seats.some(x => canBet(G, x))) G.ph = 'done'; else if (G.seats.every(x => x.inHand || !canBet(G, x))) deal(G); }
  }
  function pub(G, on) {
    const L = G.turn >= 0 ? legal(G, G.turn) : null;
    return {
      id: G.id, code: G.code, m: 'bj', ph: G.ph, h: G.hand, tk: G.tk, turn: G.turn, on: G.started ? 1 : 0, end: G.ended ? 1 : 0,
      min: G.cfg.min, rb: G.cfg.rebuy ? G.cfg.stack : 0, tm: G.cfg.timer || undefined, L: L || undefined,
      dl: G.open ? G.dealer : G.dealer.slice(0, 1), hid: G.dealer.length && !G.open ? 1 : undefined,
      s: G.seats.map(s => Object.assign(E.pubSeat(G, s, on), {
        b: s.bet || undefined, lb: s.last || undefined, cur: G.ph === 'play' ? s.cur : undefined, w: G.ph === 'done' && s.inHand ? s.win : undefined,
        hs: s.hands && s.hands.length ? s.hands.map(h => [h.c, h.b, h.r || 0]) : undefined
      }))
    };
  }

  /* ---- Bots: Hard spielt die Basisstrategie, Medium vereinfacht, Easy aus dem Bauch ---- */
  function decide(h, up, L, level, rnd) {
    rnd = rnd || Math.random; const { t, soft } = value(h.c), d = pt(up), pair = L.split ? pt(h.c[0]) : 0;
    if (level === 0) { if (rnd() < .06 && L.double) return 'double'; if (pair === 11 && rnd() < .6) return 'split'; return t < 12 + rnd() * 6 ? 'hit' : 'stand'; }
    if (level === 1) {
      if (pair === 11 || pair === 8) return 'split'; if (L.double && !soft && (t === 11 || t === 10 && d < 10)) return 'double';
      if (soft) return t < 18 ? 'hit' : 'stand'; return t < 12 || t < 17 && d > 6 ? 'hit' : 'stand';
    }
    if (pair && (pair === 11 || pair === 8 || pair === 9 && d < 10 && d !== 7 || pair === 7 && d < 8 || pair === 6 && d < 7 || (pair === 2 || pair === 3) && d < 8 || pair === 4 && (d === 5 || d === 6))) return 'split';
    if (soft) {
      if (L.double && (t === 18 && d >= 3 && d <= 6 || t === 17 && d >= 3 && d <= 6 || (t === 15 || t === 16) && d >= 4 && d <= 6 || (t === 13 || t === 14) && (d === 5 || d === 6))) return 'double';
      return t < 18 || t === 18 && d >= 9 ? 'hit' : 'stand';
    }
    if (L.double && (t === 11 && d < 11 || t === 10 && d < 10 || t === 9 && d >= 3 && d <= 6)) return 'double';
    return t < 12 || t === 12 && (d < 4 || d > 6) || t < 17 && d > 6 ? 'hit' : 'stand';
  }
  const wager = (G, s, rnd) => { const m = G.cfg.min, max = s.stack + s.bet; return Math.min(max, m * (1 + Math.floor((rnd || Math.random)() * (s.level === 0 ? 6 : 3)))); };

  /* Was als Nächstes von selbst passiert. */
  function tick(G, host) {
    if (G.ph === 'bet') {
      const b = G.seats.find(s => s.kind === 'bot' && !s.inHand && canBet(G, s));
      if (b) return { ms: 350 + Math.random() * 500, fn: () => bet(G, b.id, wager(G, b)) };
      if (G.cfg.timer && G.seats.some(s => s.inHand)) return { ms: G.cfg.timer * 1000, fn: () => deal(G) };
    } else if (G.ph === 'play') {
      const i = G.turn, s = G.seats[i];
      if (s.kind === 'bot') return { ms: 900 + Math.random() * 700, fn: () => act(G, i, decide(s.hands[s.cur], G.dealer[0], legal(G, i), s.level)) };
      if (G.cfg.timer) return { ms: G.cfg.timer * 1000 + 1500, fn: () => act(G, i, 'stand') };
    } else if (G.ph === 'dealer') return { ms: 1000, fn: () => step(G) };
    else if (G.ph === 'done' && G.cfg.auto && canGo(G) && host.someone(s => s.stack >= G.cfg.min)) return { ms: 6000, fn: () => host.next() };
    return null;
  }
  function msg(G, i, m) {
    if (m.a === 'bet') { if (m.h === G.hand) bet(G, G.seats[i].id, m.n); }
    else if (m.a === 'act') { if (m.tk === G.tk && G.turn === i) act(G, i, m.t); }
  }
  /* Der Host springt für ein getrenntes Handy ein. */
  const force = G => { if (G.ph === 'play') act(G, G.turn, 'stand'); else if (G.ph === 'bet') deal(G); };
  return { value, natural, newGame, start, bet, deal, legal, act, step, canGo, canBet, removeSeat, pub, priv: () => ({}), decide, wager, tick, msg, force };
});
