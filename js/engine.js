/* Spiel-Logik für No-Limit Texas Hold'em. Reiner Zustand (JSON), keine Oberfläche, kein Netz.
   Karten sind Zahlen 0..51: Rang = c >> 2 (0 = Zwei ... 12 = Ass), Farbe = c & 3 (0 Pik, 1 Herz, 2 Karo, 3 Kreuz). */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Engine = make();
})(typeof self !== 'undefined' ? self : this, function () {
  const MAX_SEATS = 9;
  const FACTORS = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 100];
  const STREETS = ['preflop', 'flop', 'turn', 'river'];
  const STREET_NAME = { preflop: 'Preflop', flop: 'Flop', turn: 'Turn', river: 'River' };

  function cryptoInt(n) { // gleichverteilt in 0..n-1
    const c = globalThis.crypto, lim = Math.floor(4294967296 / n) * n, a = new Uint32Array(1);
    do c.getRandomValues(a); while (a[0] >= lim);
    return a[0] % n;
  }
  function shuffled(randInt) {
    const d = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = randInt(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  }

  /* ---- Handbewertung: höher ist besser ---- */
  const cnt = new Int8Array(13), smask = new Int32Array(4), scnt = new Int8Array(4);
  function straightHigh(m) {
    for (let h = 12; h >= 4; h--) if (((m >> (h - 4)) & 31) === 31) return h;
    return (m & 0x100F) === 0x100F ? 3 : -1; // A-2-3-4-5
  }
  function topBits(m, n) {
    let v = 0;
    for (let r = 12; r >= 0 && n > 0; r--) if (m >> r & 1) { v = v << 4 | r; n--; }
    return v;
  }
  function evaluate(cards) {
    cnt.fill(0); smask.fill(0); scnt.fill(0);
    let mask = 0;
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i], r = c >> 2, s = c & 3;
      cnt[r]++; smask[s] |= 1 << r; scnt[s]++; mask |= 1 << r;
    }
    let fl = -1;
    for (let s = 0; s < 4; s++) if (scnt[s] >= 5) fl = s;
    if (fl >= 0) { const h = straightHigh(smask[fl]); if (h >= 0) return 8 << 20 | h; }
    let q = -1, t1 = -1, t2 = -1, p1 = -1, p2 = -1;
    for (let r = 12; r >= 0; r--) {
      if (cnt[r] === 4 && q < 0) q = r;
      else if (cnt[r] === 3) { if (t1 < 0) t1 = r; else if (t2 < 0) t2 = r; }
      else if (cnt[r] === 2) { if (p1 < 0) p1 = r; else if (p2 < 0) p2 = r; }
    }
    if (q >= 0) return 7 << 20 | q << 4 | topBits(mask & ~(1 << q), 1);
    if (t1 >= 0 && (t2 >= 0 || p1 >= 0)) return 6 << 20 | t1 << 4 | Math.max(t2, p1);
    if (fl >= 0) return 5 << 20 | topBits(smask[fl], 5);
    const st = straightHigh(mask);
    if (st >= 0) return 4 << 20 | st;
    if (t1 >= 0) return 3 << 20 | t1 << 8 | topBits(mask & ~(1 << t1), 2);
    if (p2 >= 0) return 2 << 20 | p1 << 8 | p2 << 4 | topBits(mask & ~(1 << p1 | 1 << p2), 1);
    if (p1 >= 0) return 1 << 20 | p1 << 12 | topBits(mask & ~(1 << p1), 3);
    return topBits(mask, 5);
  }
  const PL = ['Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Sevens', 'Eights', 'Nines', 'Tens', 'Jacks', 'Queens', 'Kings', 'Aces'];
  const SG = ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace'];
  function describe(v) {
    const k = v >> 20, a = v & 0xFFFFF;
    switch (k) {
      case 8: return a === 12 ? 'Royal Flush' : 'Straight Flush, ' + SG[a] + ' high';
      case 7: return 'Four of a Kind, ' + PL[a >> 4];
      case 6: return 'Full House, ' + PL[a >> 4] + ' over ' + PL[a & 15];
      case 5: return 'Flush, ' + SG[a >> 16] + ' high';
      case 4: return 'Straight, ' + SG[a] + ' high';
      case 3: return 'Three of a Kind, ' + PL[a >> 8];
      case 2: return 'Two Pair, ' + PL[a >> 8] + ' and ' + PL[a >> 4 & 15];
      case 1: return 'Pair of ' + PL[a >> 12];
      default: return SG[a >> 16] + ' high';
    }
  }

  /* ---- Tisch ---- */
  function newGame(mode, cfg, code) {
    return {
      id: Date.now().toString(36), code, mode, t0: Date.now(), started: false, ended: false,
      cfg: Object.assign({ stack: 1000, sb: 5, bb: 10, up: 0, timer: 0, rebuy: true, auto: true, value: 0 }, cfg),
      seats: [], gone: [], clients: {}, stats: {}, nextId: 1,
      btn: -1, hand: 0, ph: 'idle', pending: null, board: [], deck: [], turn: -1, tk: 0,
      cb: 0, mr: 0, sb: 0, bb: 0, raises: 0, pots: null, rec: null
    };
  }
  function addSeat(G, o) {
    if (G.seats.length >= MAX_SEATS) return null;
    const s = Object.assign({
      id: 's' + G.nextId++, name: 'Spieler', kind: 'human', level: 1, client: null,
      stack: G.cfg.stack, buyin: G.cfg.stack, out: false, leaving: false,
      bet: 0, total: 0, inHand: false, folded: false, allin: false, acted: false,
      hole: null, last: null, win: 0, shown: false, hd: ''
    }, o);
    G.seats.push(s);
    return s;
  }
  const live = G => G.ph !== 'idle' && G.ph !== 'done';
  function dropSeat(G, i) {
    const s = G.seats[i];
    G.gone.push({ name: s.name, kind: s.kind, buyin: s.buyin, stack: s.stack, cash: s.cash || 0 });
    G.seats.splice(i, 1);
    if (G.btn >= i) G.btn--;
  }
  function removeSeat(G, id) {
    const i = G.seats.findIndex(s => s.id === id);
    if (i < 0) return;
    const s = G.seats[i];
    if (!G.started) { G.seats.splice(i, 1); return; }
    if (live(G) && s.inHand) {
      s.leaving = true; s.client = null;
      if (!s.folded) forceFold(G, i);
    } else if (live(G)) { s.leaving = true; s.client = null; }
    else dropSeat(G, i);
  }
  function rebuy(G, id, amount) {
    const s = G.seats.find(x => x.id === id);
    if (!s || !(amount > 0) || (live(G) && s.inHand)) return false;
    s.stack += amount; s.buyin += amount; s.out = false;
    return true;
  }
  /* Der Host gibt Chips dazu (zählt als Buy-in). Läuft die Hand noch, wird es vorgemerkt. */
  function addChips(G, id, amount) {
    const s = G.seats.find(x => x.id === id); amount = Math.round(+amount);
    if (!s || !(amount > 0)) return false;
    if (live(G) && s.inHand) { s.ci = (s.ci || 0) + amount; return 'later'; }
    s.stack += amount; s.buyin += amount;
    return amount;
  }
  /* Vorgemerkte Änderungen nach der Hand ausführen. */
  function flush(G) { for (const s of G.seats) { const { ci, co } = s; s.ci = s.co = 0; if (ci) addChips(G, s.id, ci); if (co) cashout(G, s.id, co); } }
  /* Der Host nimmt Chips vom Tisch (Cash-out). In der Abrechnung bleiben sie dem Spieler gutgeschrieben.
     Läuft seine Hand noch, wird es vorgemerkt und direkt danach ausgeführt. */
  function cashout(G, id, amount) {
    const s = G.seats.find(x => x.id === id); amount = Math.round(+amount);
    if (!s || !(amount > 0)) return false;
    if (live(G) && s.inHand) { s.co = (s.co || 0) + amount; return 'later'; }
    const n = Math.min(amount, s.stack);
    s.stack -= n; s.cash = (s.cash || 0) + n;
    return n;
  }
  const eligible = G => G.seats.filter(s => s.stack > 0 && !s.out && !s.leaving);
  function nextIdx(G, from, ok) {
    const n = G.seats.length;
    for (let k = 1; k <= n; k++) { const i = (from + k + n) % n; if (ok(G.seats[i])) return i; }
    return -1;
  }
  const alive = G => G.seats.filter(s => s.inHand && !s.folded);
  const canAct = s => s.inHand && !s.folded && !s.allin;

  function put(s, n) {
    n = Math.min(n, s.stack);
    s.stack -= n; s.bet += n; s.total += n;
    if (s.stack === 0) s.allin = true;
    return n;
  }
  function log(G, s, a, n) { G.rec.acts.push({ s: s.id, st: G.ph, a, n: n || 0 }); }
  function blinds(G) {
    const f = G.cfg.up > 0 ? FACTORS[Math.min(FACTORS.length - 1, Math.floor((G.hand - 1) / G.cfg.up))] : 1;
    return { sb: G.cfg.sb * f, bb: G.cfg.bb * f };
  }

  function startHand(G, randInt) {
    if (live(G)) return false;
    for (let i = G.seats.length - 1; i >= 0; i--) if (G.seats[i].leaving) dropSeat(G, i);
    if (eligible(G).length < 2) return false;
    G.started = true; G.hand++;
    Object.assign(G, blinds(G));
    for (const s of G.seats) {
      s.inHand = s.stack > 0 && !s.out;
      Object.assign(s, { bet: 0, total: 0, folded: false, allin: false, acted: false, hole: null, last: null, win: 0, shown: false, hd: '' });
    }
    const inn = s => s.inHand;
    G.btn = nextIdx(G, G.btn, inn);
    G.board = []; G.pots = null; G.pending = null; G.raises = 0; G.ph = 'preflop';
    const n = G.seats.filter(inn).length;
    const sbi = n === 2 ? G.btn : nextIdx(G, G.btn, inn), bbi = nextIdx(G, sbi, inn);
    G.rec = {
      no: G.hand, t: Date.now(), mode: G.mode, sb: G.sb, bb: G.bb, btn: G.seats[G.btn].id,
      players: G.seats.filter(inn).map(s => ({ id: s.id, name: s.name, kind: s.kind, start: s.stack, hole: null })),
      acts: [], board: [], wins: []
    };
    if (G.mode === 'cards') {
      G.deck = shuffled(randInt || cryptoInt);
      for (const s of G.seats) if (s.inHand) s.hole = [G.deck.pop(), G.deck.pop()];
      for (const p of G.rec.players) p.hole = G.seats.find(s => s.id === p.id).hole;
    } else G.deck = [];
    const S = G.seats[sbi], B = G.seats[bbi];
    log(G, S, 'sb', put(S, G.sb)); S.last = { a: 'sb', n: S.bet };
    log(G, B, 'bb', put(B, G.bb)); B.last = { a: 'bb', n: B.bet };
    G.cb = G.bb; G.mr = G.bb;
    for (const s of G.seats) if (s.inHand) { const st = stat(G, s.id); st.h++; }
    toNext(G, bbi);
    return true;
  }
  const stat = (G, id) => G.stats[id] || (G.stats[id] = { h: 0, v: 0, r: 0, ag: 0, ps: 0 });

  /* Sucht, wer als Nächstes handeln muss. Niemand: Runde ist fertig. */
  function toNext(G, from) {
    G.tk++;
    const al = alive(G);
    if (al.length === 1) { refund(G); G.turn = -1; G.pending = 'fold'; return; }
    const act = al.filter(canAct);
    let i = -1;
    const only = act.length === 1 && act[0].bet >= Math.max(...al.filter(s => s !== act[0]).map(s => s.bet));
    if (act.length && !only) i = nextIdx(G, from, s => canAct(s) && (!s.acted || s.bet < G.cb));
    G.turn = i;
    if (i < 0) {
      refund(G); G.pending = 'street';
      if (G.mode === 'cards' && alive(G).filter(canAct).length <= 1) alive(G).forEach(show);
    }
  }
  function show(s) { s.shown = true; }
  /* Der Teil eines Einsatzes, den niemand mitgegangen ist, geht zurück. */
  function refund(G) {
    const b = G.seats.filter(s => s.bet > 0).sort((x, y) => y.bet - x.bet);
    if (!b.length) return;
    const d = b[0].bet - (b[1] ? b[1].bet : 0);
    if (d > 0) { const s = b[0]; s.bet -= d; s.total -= d; s.stack += d; s.allin = false; log(G, s, 'back', d); }
  }

  function legal(G, i) {
    const s = G.seats[i];
    if (!s || G.turn !== i) return null;
    const call = Math.min(G.cb - s.bet, s.stack), max = s.bet + s.stack;
    const others = G.seats.some((x, j) => j !== i && canAct(x));
    // Nach einem zu kleinen All-in ist die Runde nicht neu eröffnet (TDA-Regel).
    const open = !s.acted || G.cb - s.bet >= G.mr;
    const raise = others && open && max > G.cb;
    return { call: Math.max(0, call), check: G.cb <= s.bet, raise, min: Math.min(max, G.cb + G.mr), max, bet: G.cb === 0 };
  }
  function act(G, i, type, to) {
    const L = legal(G, i);
    if (!L) return 'Nicht an der Reihe';
    const s = G.seats[i], st = stat(G, s.id), pre = G.ph === 'preflop';
    if (type === 'allin') { if (L.raise) { type = 'raise'; to = L.max; } else type = L.check ? 'check' : 'call'; }
    if (type === 'fold') {
      s.folded = true; s.last = { a: 'fold' }; log(G, s, 'fold');
    } else if (type === 'check') {
      if (!L.check) return 'Check geht hier nicht';
      s.last = { a: 'check' }; log(G, s, 'check');
    } else if (type === 'call') {
      if (L.check) return 'Kein Einsatz zum Callen';
      const n = put(s, L.call);
      s.last = { a: s.allin ? 'allin' : 'call', n: s.bet }; log(G, s, s.allin ? 'callall' : 'call', n);
      if (pre && s.vp !== G.hand) st.v++, s.vp = G.hand;
      if (!pre) st.ps++;
    } else if (type === 'raise') {
      to = Math.round(+to);
      if (!L.raise) return 'Raise geht hier nicht';
      if (!(to >= L.min && to <= L.max)) return 'Betrag ist nicht erlaubt';
      const first = G.cb === 0, step = to - G.cb;
      put(s, to - s.bet);
      if (step >= G.mr) G.mr = step;
      G.cb = to; G.raises++;
      s.last = { a: s.allin ? 'allin' : first ? 'bet' : 'raise', n: to };
      log(G, s, s.allin ? 'allin' : first ? 'bet' : 'raise', to);
      if (pre) st.r++; else st.ag++;
      if (pre && s.vp !== G.hand) st.v++, s.vp = G.hand;
    } else return 'Unbekannte Aktion';
    s.acted = true;
    toNext(G, i);
    return null;
  }
  /* Aussteigen außer der Reihe, z. B. wenn jemand geht. */
  function forceFold(G, i) {
    const s = G.seats[i];
    if (alive(G).length === 1) return; // bekommt den Pot noch und geht danach
    if (G.turn === i) { act(G, i, 'fold'); return; }
    s.folded = true; s.last = { a: 'fold' }; log(G, s, 'fold');
    if (G.turn < 0 && G.pending !== 'award') return;
    if (alive(G).length === 1) { refund(G); G.turn = -1; G.pending = 'fold'; G.tk++; }
    else if (G.pending === 'award') G.pots = calcPots(G);
    else if (G.turn >= 0) toNext(G, (G.turn - 1 + G.seats.length) % G.seats.length);
  }

  function calcPots(G) {
    const lv = [...new Set(alive(G).map(s => s.total))].filter(x => x > 0).sort((a, b) => a - b);
    const pots = []; let prev = 0;
    for (const l of lv) {
      let a = 0;
      for (const s of G.seats) a += Math.min(s.total, l) - Math.min(s.total, prev);
      if (a > 0) pots.push({ a, e: alive(G).filter(s => s.total >= l).map(s => s.id) });
      prev = l;
    }
    const rest = G.seats.reduce((n, s) => n + Math.max(0, s.total - prev), 0);
    if (rest && pots.length) pots[pots.length - 1].a += rest;
    else if (rest) pots.push({ a: rest, e: alive(G).map(s => s.id) }); // beide Blinds gegangen, Rest hat noch nichts gesetzt
    return pots;
  }
  const potTotal = G => live(G) ? G.seats.reduce((n, s) => n + s.total, 0) : 0;

  /* Nächster Schritt nach einer fertigen Setzrunde. */
  function advance(G) {
    const p = G.pending;
    if (p === 'fold') { if (alive(G).length !== 1) return false; G.pots = calcPots(G); pay(G, G.pots.map(() => [alive(G)[0].id])); return true; }
    if (p !== 'street') return false;
    // Alle bis auf einen können während der Pause gegangen sein.
    if (alive(G).length === 1) { G.pending = 'fold'; return advance(G); }
    G.pending = null;
    for (const s of G.seats) { s.bet = 0; s.acted = false; if (!s.folded && !s.allin) s.last = null; }
    G.cb = 0; G.mr = G.bb;
    const k = STREETS.indexOf(G.ph), few = alive(G).filter(canAct).length <= 1;
    if (G.mode === 'chips' && (few || k === 3)) { G.pots = calcPots(G); G.pending = 'award'; G.turn = -1; G.runout = k < 3; return true; }
    if (k === 3) { showdown(G); return true; }
    G.ph = STREETS[k + 1];
    if (G.mode === 'cards') {
      G.deck.pop();
      for (let j = 0; j < (k === 0 ? 3 : 1); j++) G.board.push(G.deck.pop());
      G.rec.board = G.board.slice();
    }
    if (few) { G.turn = -1; G.pending = 'street'; G.tk++; } else toNext(G, G.btn);
    return true;
  }
  function showdown(G) {
    G.pots = calcPots(G);
    const sc = {};
    for (const s of alive(G)) { s.shown = true; sc[s.id] = evaluate(s.hole.concat(G.board)); s.hd = describe(sc[s.id]); }
    pay(G, G.pots.map(p => { const m = Math.max(...p.e.map(i => sc[i])); return p.e.filter(i => sc[i] === m); }));
  }
  /* winners: je Pot eine Liste von Platz-IDs. */
  function award(G, winners) {
    if (G.pending !== 'award' || winners.length !== G.pots.length) return false;
    if (!winners.every((w, i) => w.length && w.every(id => G.pots[i].e.includes(id)))) return false;
    pay(G, winners);
    return true;
  }
  function pay(G, winners) {
    G.pots.forEach((p, k) => {
      const w = []; // Reihenfolge ab links vom Dealer: überzählige Chips gehen an den Ersten
      for (let j = 1; j <= G.seats.length; j++) { const s = G.seats[(G.btn + j) % G.seats.length]; if (winners[k].includes(s.id)) w.push(s); }
      const each = Math.floor(p.a / w.length); let odd = p.a - each * w.length;
      for (const s of w) { const n = each + (odd-- > 0 ? 1 : 0); s.stack += n; s.win += n; }
    });
    for (const s of G.seats) {
      if (s.win) G.rec.wins.push({ id: s.id, n: s.win, hd: s.hd });
      s.bet = 0;
    }
    G.rec.shown = G.seats.filter(s => s.shown).map(s => s.id);
    G.rec.end = G.seats.filter(s => s.inHand).map(s => [s.id, s.stack]);
    G.ph = 'done'; G.pending = null; G.turn = -1; G.tk++; G.runout = false;
    flush(G);
  }

  /* Was alle sehen dürfen. Klein gehalten: die Live-Verbindung erlaubt höchstens 4 KB. */
  /* Angaben zu einem Platz, die alle Spiele gemeinsam haben. */
  const pubSeat = (G, s, online) => ({
    i: s.id, n: s.name, k: s.kind[0], s: s.stack, c: s.client || undefined, a: s.client ? (G.clients[s.client] || {}).i : undefined,
    x: s.client && !(online && online[s.client]) ? 1 : undefined, y: s.buyin, y2: s.cash || undefined, o: s.out ? 1 : undefined, p: s.inHand ? 1 : undefined
  });
  function pub(G, online) {
    const L = G.turn >= 0 ? legal(G, G.turn) : null;
    const o = {
      id: G.id, code: G.code, m: G.mode, ph: G.ph, h: G.hand, tk: G.tk, b: G.board, pot: potTotal(G),
      sb: G.sb || G.cfg.sb, bb: G.bb || G.cfg.bb, btn: G.btn, turn: G.turn, cb: G.cb, on: G.started ? 1 : 0, end: G.ended ? 1 : 0,
      pe: G.pending || undefined, rb: G.cfg.rebuy ? G.cfg.stack : 0, tm: G.cfg.timer || undefined,
      L: L || undefined,
      s: G.seats.map(s => ({
        i: s.id, n: s.name, k: s.kind[0], s: s.stack, c: s.client || undefined, a: s.client ? (G.clients[s.client] || {}).i : undefined,
        x: s.client && !(online && online[s.client]) ? 1 : undefined,
        t: s.total || undefined, y: s.buyin, y2: s.cash || undefined, // Einsatz in dieser Hand, Buy-in, Cash-out
        b: s.bet || undefined, f: s.folded ? 1 : undefined, z: s.allin ? 1 : undefined, p: s.inHand ? 1 : undefined,
        o: s.out ? 1 : undefined, l: s.last ? [s.last.a, s.last.n || 0] : undefined,
        hc: s.shown && s.hole ? s.hole : undefined, w: s.win || undefined, d: s.hd || undefined
      }))
    };
    if (G.pots && G.pots.length > 1) o.ps = G.pots.map(p => p.a);
    return o;
  }

  /* Sieht nur, was ein Mensch auf diesem Platz auch sähe. Grundlage für Bots. */
  function seatView(G, i) {
    const s = G.seats[i], L = legal(G, i), n = G.seats.length;
    let behind = 0;
    for (let k = 1; k < n; k++) { const j = (i + k) % n; if (canAct(G.seats[j])) behind++; if (j === G.btn) break; }
    if (i === G.btn) behind = 0;
    return {
      street: G.ph, hole: s.hole.slice(), board: G.board.slice(), pot: potTotal(G), bb: G.bb, cb: G.cb,
      bet: s.bet, stack: s.stack, L, raises: G.raises, behind, table: G.seats.filter(x => x.inHand).length,
      mine: G.rec.acts.filter(a => a.s === s.id).map(a => [a.st, a.a]),
      opps: G.seats.filter((x, j) => j !== i && x.inHand && !x.folded).map(x => ({
        stack: x.stack, bet: x.bet, allin: x.allin, stat: G.stats[x.id] || { h: 0, v: 0, r: 0, ag: 0, ps: 0 },
        acts: G.rec.acts.filter(a => a.s === x.id).map(a => [a.st, a.a])
      }))
    };
  }

  /* Wer zahlt wem: möglichst wenige Überweisungen. */
  function settle(G) {
    const rows = G.seats.filter(s => s.kind !== 'bot').map(s => ({ name: s.name, buyin: s.buyin, cash: s.cash || 0, stack: s.stack + (live(G) ? s.total : 0) }))
      .concat(G.gone.filter(s => s.kind !== 'bot'));
    rows.forEach(r => r.d = r.stack + (r.cash || 0) - r.buyin);
    const plus = rows.filter(r => r.d > 0).map(r => [r.name, r.d]).sort((a, b) => b[1] - a[1]);
    const minus = rows.filter(r => r.d < 0).map(r => [r.name, -r.d]).sort((a, b) => b[1] - a[1]);
    const pays = [];
    while (plus.length && minus.length) {
      const n = Math.min(plus[0][1], minus[0][1]);
      pays.push({ from: minus[0][0], to: plus[0][0], n });
      plus[0][1] -= n; minus[0][1] -= n;
      if (!plus[0][1]) plus.shift(); if (!minus[0][1]) minus.shift();
    }
    return { rows, pays, even: !plus.length && !minus.length };
  }

  return { MAX_SEATS, STREET_NAME, cryptoInt, shuffled, evaluate, describe, newGame, addSeat, removeSeat, rebuy, addChips, cashout, flush, dropSeat, pubSeat, eligible, live, startHand, legal, act, advance, award, calcPots, potTotal, pub, seatView, settle, alive, show };
});
