/* Regeln von Blackjack und Liar's Table, dazu Zufallsspiele und ein Vergleich der Bot-Stufen. */
const assert = require('assert'), E = require('../js/engine.js'), B = require('../js/blackjack.js'), L = require('../js/liar.js');
let seed = +process.argv[2] || 7, n = 0; const rnd = () => { seed = seed * 1664525 + 1013904223 >>> 0; return seed / 4294967296; }, R = k => Math.floor(rnd() * k);
const t = (name, f) => { f(); n++; console.log('ok', name); };
const c = s => s.split(' ').map(x => ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'].indexOf(x) * 4);
const seats = (G, k, o) => { for (let i = 0; i < k; i++) E.addSeat(G, Object.assign({ name: 'P' + i, kind: 'bot', level: i % 3, client: 'c' + i }, o)); return G; };
/* Karten werden vom Ende des Schlittens gezogen: Spieler, Dealer, Spieler, Dealer, danach der Rest. */
const bj = (deal, k = 1, cfg) => { const G = seats(B.newGame(Object.assign({ min: 10 }, cfg), 'TEST'), k); B.start(G, R); G.shoe = c('2 '.repeat(90) + deal).slice(); const d = c(deal).reverse(); G.shoe.splice(-d.length, d.length, ...d); return G; };
const run = G => { for (let k = 0; G.ph === 'dealer' && k < 20; k++) B.step(G); };

t('Blackjack: Werte mit Assen', () => { assert.deepEqual(B.value(c('A K')), { t: 21, soft: true }); assert.deepEqual(B.value(c('A A 9')), { t: 21, soft: true }); assert.deepEqual(B.value(c('A 6 K')), { t: 17, soft: false }); assert.equal(B.value(c('K Q 2')).t, 22); });
t('Blackjack zahlt 3:2, Gleichstand gibt den Einsatz zurück', () => {
  let G = bj('A 9 K 9'); B.bet(G, 's1', 100); run(G); assert.equal(G.ph, 'done'); assert.equal(G.seats[0].stack, 1150); assert.equal(G.seats[0].hands[0].r, 'Blackjack');
  G = bj('A A K K'); B.bet(G, 's1', 100); run(G); assert.equal(G.seats[0].stack, 1000);
  G = bj('9 A K K'); B.bet(G, 's1', 100); assert.equal(G.ph, 'dealer'); run(G); assert.equal(G.seats[0].stack, 900); });
t('Hit, Bust, Double, Dealer zieht bis 17', () => {
  let G = bj('10 10 6 7 K'); B.bet(G, 's1', 50); assert.equal(B.act(G, 0, 'hit'), null); assert.equal(G.ph, 'dealer'); run(G); assert.equal(G.seats[0].stack, 950); assert.equal(G.dealer.length, 2);
  G = bj('6 10 5 6 10 10'); B.bet(G, 's1', 50); B.act(G, 0, 'double'); run(G); assert.equal(G.seats[0].stack, 1100); assert.equal(B.value(G.dealer).t, 26);
  G = bj('10 A 8 6 5'); B.bet(G, 's1', 50); B.act(G, 0, 'stand'); run(G); assert.equal(G.dealer.length, 2, 'Soft 17 bleibt stehen');
  G = bj('10 A 8 6 5', 1, { s17: false }); B.bet(G, 's1', 50); B.act(G, 0, 'stand'); run(G); assert(G.dealer.length > 2, 'Soft 17 zieht'); });
t('Split: zwei Hände, Asse bekommen je eine Karte und zählen nicht als Blackjack', () => {
  let G = bj('8 10 8 7 3 10 K'); B.bet(G, 's1', 100); assert(B.legal(G, 0).split); B.act(G, 0, 'split'); assert.equal(G.seats[0].hands.length, 2); assert.equal(G.seats[0].stack, 800);
  B.act(G, 0, 'stand'); assert.equal(G.seats[0].cur, 1); B.act(G, 0, 'stand'); run(G); assert.equal(G.ph, 'done');
  G = bj('A 10 A 7 K K'); B.bet(G, 's1', 100); B.act(G, 0, 'split'); assert.equal(G.ph, 'dealer'); run(G); assert.equal(G.seats[0].stack, 1200); });
t('Einsätze: Grenzen, Ändern, der Host kann austeilen', () => {
  const G = bj('9 9 9 9 9 9', 2); assert.equal(B.bet(G, 's1', 5), false); assert.equal(B.bet(G, 's1', 2000), false); B.bet(G, 's1', 100); B.bet(G, 's1', 60); assert.equal(G.seats[0].stack, 940); assert.equal(G.ph, 'bet'); B.force(G); assert.equal(G.ph, 'play'); assert.equal(G.seats[1].inHand, false); });
t('Verdeckte Dealer-Karte und Schlitten bleiben geheim', () => { const G = bj('9 10 9 7'); B.bet(G, 's1', 10); const p = B.pub(G); assert.equal(p.dl.length, 1); assert.equal(p.hid, 1); assert(!('shoe' in p)); });
t('2000 Zufallsrunden Blackjack: Chips stimmen immer', () => {
  const G = seats(B.newGame({ min: 10, stack: 500 }, 'TEST'), 5); let ev = [0, 0, 0], w = [0, 0, 0];
  for (let r = 0; r < 2000; r++) {
    assert(B.start(G, R)); if (G.seats.length < 5) seats(G, 1, { level: R(3) });
    const before = G.seats.reduce((k, s) => k + s.stack, 0); for (const s of G.seats.slice()) if (G.ph === 'bet') B.bet(G, s.id, B.wager(G, s, rnd));
    for (let k = 0; G.ph === 'play' && k < 300; k++) { const s = G.seats[G.turn]; if (R(400) === 0) { B.removeSeat(G, s.id); continue; } assert.equal(B.act(G, G.turn, B.decide(s.hands[s.cur], G.dealer[0], B.legal(G, G.turn), s.level, rnd)), null); }
    run(G); assert.equal(G.ph, 'done'); assert.equal(G.seats.reduce((k, s) => k + s.stack, 0), before + G.seats.reduce((k, s) => k + s.win, 0));
    for (const s of G.seats) { assert(s.stack >= 0 && Number.isInteger(s.stack)); if (s.inHand) { ev[s.level] += s.win / s.bet; w[s.level]++; } }
  }
  console.log('   Ergebnis je Einsatz: Easy', (ev[0] / w[0]).toFixed(3), 'Medium', (ev[1] / w[1]).toFixed(3), 'Hard', (ev[2] / w[2]).toFixed(3)); });

const liar = (cfg, k = 4) => { const G = seats(L.newGame(cfg, 'TEST'), k); L.start(G, R); return G; };
t('Liar Deck: Lüge und Wahrheit, wer schießt', () => {
  for (const [shoot, hand, who] of [['duel', 0, 1], ['duel', 1, 0], ['classic', 0, 0], ['classic', 1, 1]]) {
    const G = liar({ shoot }); G.turn = 0; G.rank = 1; G.seats[0].hole = [hand, 3, 0, 0, 0]; assert(L.play(G, 0, [])); assert(L.play(G, 0, [0, 0])); assert.equal(L.play(G, 0, [0, 1]), null); assert.equal(G.turn, 1);
    assert.equal(L.call(G, 1), null); assert.equal(G.rv.ok, hand); L.step(G); assert.equal(G.shooter, G.seats[who].id);
    if (shoot === 'classic') assert.equal(G.aim, G.shooter); else { assert.equal(G.aim, null); assert(L.fire(G, who, G.shooter), 'nicht auf sich selbst'); }
  } });
t('Trommel: Kugel in Kammer 3 trifft beim dritten Schuss, danach neu geladen', () => {
  const G = liar({ shoot: 'duel' }); G.seats[0].gun = { n: 0, b: 2 };
  for (let k = 1; k <= 3; k++) { G.ph = 'shoot'; G.shooter = 's1'; assert.equal(L.fire(G, 0, 's2', R), null); assert.equal(G.bang.hit, k === 3 ? 1 : 0); assert.equal(G.bang.ch, k); }
  assert.equal(G.seats[1].alive, false); assert.equal(G.seats[0].gun.n, 0); });
t('Wer als Letzter Karten hat, muss anzweifeln', () => { const G = liar({}, 2); G.turn = 0; G.seats[1].used = 31; G.seats[1].hole = [0, 0, 0, 0, 0]; G.lastPlay = { s: 's2', c: [0] }; const l = L.legal(G, 0); assert(l.call && !l.play); });
t('Liar Dice: Gebote steigen, Einsen zählen mit', () => {
  const G = liar({ play: 'dice' }, 2); G.turn = 0; G.seats[0].hole = [1, 4, 4, 2, 3]; G.seats[1].hole = [4, 6, 6, 5, 1]; assert(L.call(G, 0)); assert.equal(L.bid(G, 0, 3, 4), null); assert(L.bid(G, 1, 3, 4)); assert(L.bid(G, 1, 2, 6)); assert.equal(L.bid(G, 1, 5, 4), null); L.call(G, 0); assert.equal(G.rv.n, 5); assert.equal(G.rv.ok, 1); });
t('Fremde Hände, Kugel und gelegte Karten bleiben geheim', () => { const G = liar({}); G.turn = 0; L.play(G, 0, [0]); const s = JSON.stringify(L.pub(G)); assert(!/hole|gun|"b":|"c":\[/.test(s)); assert.deepEqual(L.pub(G).lp, { s: 's1', n: 1 }); assert.equal(Object.keys(L.priv(G)).length, 4); });
function game(G) {
  for (let k = 0; G.ph !== 'done'; k++) { assert(k < 5000, 'hängt in ' + G.ph);
    if (G.ph === 'play') { const s = G.seats[G.turn]; assert(s && s.alive); const e = L.doit(G, G.turn, L.decide(L.view(G, G.turn), s.level, rnd)); assert.equal(e, null, e + JSON.stringify(L.legal(G, G.turn))); }
    else if (G.ph === 'shoot') { const i = G.seats.findIndex(s => s.id === G.shooter), x = L.botTarget(G, G.seats[i].level, rnd); L.aim(G, i, x); assert.equal(L.fire(G, i, x, R), null); } else L.step(G, R); }
}
t('Zufallsspiele Liar mit 2 bis 9 Plätzen und Abgängen', () => {
  for (let g = 0; g < 400; g++) { const G = liar({ play: g & 1 ? 'dice' : 'deck', shoot: g & 2 ? 'duel' : 'classic', wild: !(g & 4) }, 2 + R(8)); if (G.seats.length > 3) { L.removeSeat(G, G.seats[R(G.seats.length)].id); } game(G); assert.equal(L.alive(G).length, 1); assert.equal(G.champ, L.alive(G)[0].id); assert(Buffer.byteLength(JSON.stringify(L.pub(G))) < 3000); } });
t('Bot-Stufen: Hard gewinnt öfter als Easy', () => {
  for (const play of ['deck', 'dice']) { const w = [0, 0, 0], N = 1500; for (let g = 0; g < N; g++) { const G = L.newGame({ play, shoot: 'classic' }, 'TEST'), d = g % 6; [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]][d].forEach(level => seats(G, 1, { level })); L.start(G, R); game(G); w[G.seats.find(s => s.id === G.champ).level]++; } console.log('   ' + play, w.map(x => (x / N * 100).toFixed(0) + ' %').join(' / ')); assert(w[2] > w[1] && w[1] > w[0]); } });
console.log(n, 'Tests bestanden');
