/* Lässt Bot-Stufen gegeneinander spielen. Ergebnis in Big Blinds je 100 Hände. */
const E = require('../js/engine.js'), B = require('../js/bots.js');
function run(levels, hands) {
  const w = {}, sq = {}, G = E.newGame('cards', { sb: 5, bb: 10, stack: 1000 }, 'SIM'); let ms = 0, n = 0;
  levels.forEach((l, i) => { E.addSeat(G, { name: 'B' + i, kind: 'bot', level: l }); w[l] = 0; sq[l] = 0; });
  for (let h = 0; h < hands; h++) {
    G.seats.forEach(s => s.stack = 1000);
    E.startHand(G);
    while (E.live(G)) {
      if (G.pending) { E.advance(G); continue; }
      const t = performance.now(), d = B.decide(E.seatView(G, G.turn), G.seats[G.turn].level); ms = Math.max(ms, h > 50 ? performance.now() - t : 0); n++;
      const err = E.act(G, G.turn, d.a, d.n); if (err) throw new Error(err + JSON.stringify(d));
    }
    const per = {}; G.seats.forEach(s => per[s.level] = (per[s.level] || 0) + (s.stack - 1000) / 10);
    for (const l in per) { const x = per[l] / levels.filter(y => y == l).length; w[l] += x; sq[l] += x * x; }
  }
  console.log(levels.map(l => B.LEVELS[l]).join(' / '), '=>', Object.keys(w).map(l => `${B.LEVELS[l]} ${(w[l] / hands * 100).toFixed(0)} ±${(196 * Math.sqrt(sq[l] / hands / hands)).toFixed(0)}`).join('   '), ' max', ms.toFixed(0), 'ms');
}
const n = +process.argv[2] || 3000;
run([0, 1], n); run([1, 2], n); run([0, 2], n); run([0, 0, 1, 1, 2, 2], n); run([1, 1, 2], n);
