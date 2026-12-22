const E = require('../js/engine.js'), B = require('../js/bots.js'), assert = require('assert');
const C = s => s.split(' ').map(x => '23456789TJQKA'.indexOf(x[0]) * 4 + 'shdc'.indexOf(x[1]));
let ok = 0; const t = (n, f) => { f(); ok++; console.log('ok', n); };
const D = s => E.describe(E.evaluate(C(s)));
t('Handnamen', () => {
  assert.equal(D('As Ks Qs Js Ts 2h 3d'), 'Royal Flush');
  assert.equal(D('As 2s 3s 4s 5s Kh Kd'), 'Straight Flush, Five high');
  assert.equal(D('9s 9h 9d 9c 5s Kh Kd'), 'Four of a Kind, Nines');
  assert.equal(D('9s 9h 9d Kc 5s Kh 5d'), 'Full House, Nines over Kings');
  assert.equal(D('9s 9h 9d 5c 5s 5h Kd'), 'Full House, Nines over Fives');
  assert.equal(D('As 9s 7s 4s 2s Kh Kd'), 'Flush, Ace high');
  assert.equal(D('As 2h 3s 4s 5d Kh Kd'), 'Straight, Five high');
  assert.equal(D('9s 9h 5d 5c 2s 2h Kd'), 'Two Pair, Nines and Fives');
  assert.equal(D('As Kh 9d 7c 5s 3h 2d'), 'Ace high');
});
t('5-aus-52 Häufigkeiten stimmen exakt', () => {
  const n = new Array(9).fill(0), h = [];
  for (let a = 0; a < 48; a++) for (let b = a + 1; b < 49; b++) for (let c = b + 1; c < 50; c++) for (let d = c + 1; d < 51; d++) for (let e = d + 1; e < 52; e++) {
    h[0] = a; h[1] = b; h[2] = c; h[3] = d; h[4] = e; n[E.evaluate(h) >> 20]++; }
  assert.deepEqual(n, [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40]);
});
t('7 Karten = beste 5 aus 7', () => {
  for (let k = 0; k < 20000; k++) {
    const d = E.shuffled(n => Math.floor(Math.random() * n)).slice(0, 7); let m = 0;
    for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) m = Math.max(m, E.evaluate(d.filter((_, x) => x !== i && x !== j)));
    assert.equal(E.evaluate(d), m);
  }
});
const mk = (st, mode = 'cards', cfg = {}) => { const G = E.newGame(mode, Object.assign({ sb: 5, bb: 10 }, cfg), 'TEST'); st.forEach((s, i) => E.addSeat(G, { name: 'P' + i, stack: s, buyin: s })); return G; };
const sum = G => G.seats.reduce((n, s) => n + s.stack, 0) + E.potTotal(G);
t('Heads-up: Dealer ist Small Blind und beginnt', () => { const G = mk([100, 100]); E.startHand(G); assert.equal(G.turn, G.btn); assert.equal(G.seats[G.btn].bet, 5); });
t('Big Blind darf nach Limps noch erhöhen', () => {
  const G = mk([100, 100, 100]); E.startHand(G); E.act(G, 0, 'call'); E.act(G, 1, 'call');
  assert.equal(G.turn, 2); assert(E.legal(G, 2).check && E.legal(G, 2).raise);
});
t('Zu kleines All-in eröffnet nicht neu', () => {
  const G = mk([1000, 1000, 130]); E.startHand(G); // Dealer 0, SB 1, BB 2 (130)
  assert.equal(E.act(G, 0, 'raise', 100), null); assert.equal(E.act(G, 1, 'call'), null);
  assert.equal(E.act(G, 2, 'allin'), null); assert.equal(G.cb, 130); assert.equal(G.turn, 0);
  assert.equal(E.legal(G, 0).raise, false); assert.equal(E.legal(G, 0).call, 30);
});
t('Mindesterhöhung wird erzwungen', () => { const G = mk([1000, 1000, 1000]); E.startHand(G); assert(E.act(G, 0, 'raise', 15)); assert.equal(E.act(G, 0, 'raise', 40), null); assert.equal(E.legal(G, 1).min, 70); });
t('Side Pots', () => {
  const G = mk([50, 200, 500], 'chips'); E.startHand(G);
  E.act(G, 0, 'allin'); E.act(G, 1, 'allin'); E.act(G, 2, 'allin'); E.advance(G);
  assert.equal(G.pending, 'award'); assert.deepEqual(G.pots.map(p => p.a), [150, 300]); assert.equal(G.seats[2].stack, 300);
  assert.equal(E.award(G, [['s1'], ['s1']]), false); // darf Side Pot nicht gewinnen
  assert(E.award(G, [['s1'], ['s2', 's3']])); assert.deepEqual(G.seats.map(s => s.stack), [150, 150, 450]);
});
t('Beide Blinds verlassen den Tisch: der Letzte bekommt den Pot', () => { const G = mk([100, 100, 100]); E.startHand(G); E.removeSeat(G, 's2'); E.removeSeat(G, 's3'); while (E.live(G)) E.advance(G); assert.equal(G.seats[0].stack, 110); assert.equal(G.seats.reduce((n, s) => n + s.stack, 0), 300); });
t('Host entfernt Chips: sofort, vorgemerkt, und die Abrechnung stimmt', () => {
  const G = mk([100, 100]); assert.equal(E.cashout(G, 's1', 30), 30); assert.equal(E.cashout(G, 's1', 0), false); assert.equal(G.seats[0].stack, 70);
  E.startHand(G); assert.equal(E.cashout(G, 's2', 40), 'later'); const st = G.seats[1].stack; assert.equal(G.seats[1].stack, st);
  E.act(G, G.turn, 'fold'); E.advance(G); assert.equal(G.ph, 'done'); assert.equal(G.seats[1].cash, 40); assert.equal(G.seats[1].co, 0);
  assert.equal(G.seats.reduce((n, s) => n + s.stack + (s.cash || 0), 0), 200); const r = E.settle(G); assert(r.even); assert.equal(r.rows.reduce((n, x) => n + x.d, 0), 0);
  assert.equal(E.cashout(G, 's1', 9999), G.seats[0].cash - 30); assert.equal(G.seats[0].stack, 0); });
t('Host gibt Chips dazu: sofort und vorgemerkt', () => {
  const G = mk([100, 100]); assert.equal(E.addChips(G, 's1', 50), 50); assert.deepEqual([G.seats[0].stack, G.seats[0].buyin], [150, 150]);
  E.startHand(G); assert.equal(E.addChips(G, 's1', 25), 'later'); assert.equal(G.seats[0].buyin, 150); E.act(G, G.turn, 'fold'); E.advance(G);
  assert.equal(G.seats[0].buyin, 175); assert.equal(sum(G), 275); assert(E.settle(G).even); });
t('Abrechnung geht auf', () => { const G = mk([100, 100, 100]); [250, 0, 50].forEach((n, i) => G.seats[i].stack = n); const r = E.settle(G); assert(r.even); assert.deepEqual(r.pays, [{ from: 'P1', to: 'P0', n: 100 }, { from: 'P2', to: 'P0', n: 50 }]); });
t('Zufallsspiel: 30000 Hände, Chips bleiben erhalten, nichts hängt', () => {
  let sd = +process.argv[2] || 1; const R = n => { sd = (sd * 48271) % 2147483647; return Math.floor(sd / 2147483647 * n); };
  for (let g = 0; g < 3000; g++) {
    const mode = g % 2 ? 'cards' : 'chips', G = mk(Array.from({ length: 2 + R(8) }, () => 1 + R(400)), mode, { up: 3 });
    const tot = sum(G); let out = 0;
    for (let h = 0; h < 10 && E.startHand(G); h++) {
      for (let k = 0; E.live(G); k++) {
        assert(k < 400, 'hängt');
        if (R(150) === 0) { const s = G.seats[R(G.seats.length)]; E.removeSeat(G, s.id); }
        else if (R(60) === 0) E.cashout(G, G.seats[R(G.seats.length)].id, 1 + R(80));
        else if (G.pending === 'award') assert(E.award(G, G.pots.map(p => [p.e[R(p.e.length)]].concat(R(5) ? [] : p.e.slice(0)).filter((x, i, a) => a.indexOf(x) === i))));
        else if (G.pending) assert(E.advance(G));
        else { const L = E.legal(G, G.turn), x = R(10); const err = x < 2 && !L.check ? E.act(G, G.turn, 'fold') : x < 7 || !L.raise ? E.act(G, G.turn, L.check ? 'check' : 'call') : E.act(G, G.turn, 'raise', L.min + R(L.max - L.min + 1)); assert.equal(err, null); }
        assert.equal(sum(G) + G.seats.reduce((n, s) => n + (s.cash || 0), 0) + G.gone.reduce((n, s) => n + s.stack + s.cash, 0), tot);
        G.seats.forEach(s => assert(s.stack >= 0 && Number.isInteger(s.stack)));
      }
      if (mode === 'cards') { const seen = G.board.concat(...G.seats.filter(s => s.hole).map(s => s.hole)); assert.equal(new Set(seen).size, seen.length); }
    }
  }
});
t('Öffentlicher Zustand: unter 3,2 KB, verrät keine verdeckten Karten', () => {
  const G = mk([]); for (let i = 0; i < 9; i++) { E.addSeat(G, { name: 'ÄÖÜäöüßÄÖÜäö', client: 'abcdefgh' + i, stack: 1e6 }); G.clients['abcdefgh' + i] = { i: Date.now() }; }
  E.startHand(G); const s = JSON.stringify(E.pub(G, {})); assert(!s.includes('"hc"') && !s.includes('deck'));
  for (let i = 0; E.live(G); i++) G.pending ? E.advance(G) : E.act(G, G.turn, 'allin');
  const n = Buffer.byteLength(JSON.stringify(E.pub(G, {}))); console.log('   größter Stand:', n, 'Byte'); assert(n < 3200);
});
t('Gewinnchance: Asse gegen eine Zufallshand ca. 85 %', () => { const e = B.equity(C('As Ah'), [], [{ top: 1 }], 20000, Math.random); assert(Math.abs(e - .852) < .015, e); });
console.log(ok, 'Tests bestanden');
