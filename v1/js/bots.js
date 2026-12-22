/* Bot-Spieler. Entscheidet nur aus Engine.seatView: eigene Karten und das, was offen auf dem Tisch liegt. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js'));
  else root.Bots = make(root.Engine);
})(typeof self !== 'undefined' ? self : this, function (E) {
  const LEVELS = ['Easy', 'Medium', 'Hard'];
  const NAMES = ['Rosi', 'Kalle', 'Frieda', 'Bruno', 'Hilde', 'Otto', 'Gerda', 'Willi', 'Elfi', 'Horst', 'Trudi', 'Egon'];

  /* Starthand-Stärke nach Chen, umgerechnet in "gehört zu den besten x %" (0 = beste Hand). */
  function chen(a, b) {
    let h = a >> 2, l = b >> 2; if (h < l) [h, l] = [l, h];
    const pt = r => r === 12 ? 10 : r === 11 ? 8 : r === 10 ? 7 : r === 9 ? 6 : (r + 2) / 2;
    if (h === l) return Math.max(5, pt(h) * 2);
    let v = pt(h) + ((a & 3) === (b & 3) ? 2 : 0);
    const g = h - l - 1;
    v -= g === 0 ? 0 : g === 1 ? 1 : g === 2 ? 2 : g === 3 ? 4 : 5;
    if (g <= 1 && h < 10) v += 1;
    return v + h * .02 + l * .01;
  }
  const PCT = new Float32Array(52 * 52);
  {
    const all = [];
    for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) all.push([chen(a, b), a, b]);
    all.sort((x, y) => y[0] - x[0]);
    all.forEach(([, a, b], i) => { PCT[a * 52 + b] = PCT[b * 52 + a] = i / all.length; });
  }
  const pct = h => PCT[h[0] * 52 + h[1]];

  /* Gewinnchance per Zufallsspiel. opps: [{top, strong}] schätzt die Hände der Gegner ein. */
  function equity(hole, board, opps, n, rnd) {
    const deck = [];
    for (let c = 0; c < 52; c++) if (!hole.includes(c) && !board.includes(c)) deck.push(c);
    const need = 5 - board.length, me = new Array(7), ot = new Array(7), now = board.slice();
    let win = 0;
    const draw = k => { const j = k + Math.floor(rnd() * (deck.length - k)); const t = deck[k]; deck[k] = deck[j]; deck[j] = t; return deck[k]; };
    const base = board.length ? E.evaluate(board) >> 20 : 0;
    for (let it = 0; it < n; it++) {
      let k = 0; const hands = [];
      for (const o of opps) {
        const strong = o.strong && board.length && rnd() < o.strong;
        for (let tries = 0; ; tries++) {
          const a = draw(k), b = draw(k + 1);
          if (tries < 14 && PCT[a * 52 + b] > o.top) continue;
          if (tries < 14 && strong) {
            now.length = board.length; now.push(a, b);
            if (E.evaluate(now) >> 20 <= base) continue;
          }
          hands.push(a, b); break;
        }
        k += 2;
      }
      for (let i = 0; i < board.length; i++) me[i] = ot[i] = board[i];
      for (let i = 0; i < need; i++) me[board.length + i] = ot[board.length + i] = draw(k++);
      me[5] = hole[0]; me[6] = hole[1];
      const mine = E.evaluate(me); let tie = 1, lost = false;
      for (let i = 0; i < hands.length; i += 2) {
        ot[5] = hands[i]; ot[6] = hands[i + 1];
        const v = E.evaluate(ot);
        if (v > mine) { lost = true; break; }
        if (v === mine) tie++;
      }
      if (!lost) win += 1 / tie;
    }
    return win / n;
  }

  /* Schätzt aus dem bisherigen Verhalten, welche Hände ein Gegner hält (nur Stufe Schwer). */
  function read(o, street) {
    const st = o.stat, vpip = (st.v + 6) / (st.h + 16), pfr = (st.r + 3) / (st.h + 16);
    let top = 1, strong = 0;
    const pre = o.acts.filter(a => a[0] === 'preflop').map(a => a[1]);
    const r = pre.filter(a => a === 'raise' || a === 'allin').length;
    if (r >= 2) top = Math.min(.12, pfr); else if (r === 1) top = Math.min(.8, Math.max(.08, pfr * 1.15));
    else if (pre.includes('call') || pre.includes('callall')) top = Math.min(1, vpip * 1.25);
    const passive = (st.ag + 3) / (st.ag + st.ps + 8);
    for (const [s, a] of o.acts) if (s !== 'preflop') {
      if (a === 'bet' || a === 'raise' || a === 'allin') strong = Math.max(strong, s === street ? .9 - passive * .6 : .5);
      else if (a === 'call') strong = Math.max(strong, .45);
    }
    return { top, strong };
  }

  function decide(V, level, rnd) {
    rnd = rnd || Math.random;
    const L = V.L, pre = V.street === 'preflop', bb = V.bb;
    const fold = () => L.check ? { a: 'check' } : { a: 'fold' };
    const call = () => L.check ? { a: 'check' } : { a: 'call' };
    const raiseTo = to => {
      if (!L.raise) return call();
      to = Math.round(to / Math.max(1, bb / 2)) * Math.max(1, bb / 2);
      to = Math.max(L.min, Math.min(L.max, Math.round(to)));
      if (to - V.bet > .7 * V.stack) to = L.max; // fast alles drin: dann gleich All-in
      return { a: 'raise', n: to };
    };
    const betPot = f => raiseTo(V.cb + (V.pot + L.call) * f);
    const odds = L.call / (V.pot + L.call), nOpp = V.opps.length, p = pct(V.hole);

    if (level === 0) { // spielt fast alles, geht zu oft mit, verschätzt sich
      if (pre) {
        if (L.check) return p < .06 && rnd() < .5 ? raiseTo(V.cb * 3) : call();
        const price = L.call / bb, lim = price <= 1 ? .7 : price <= 4 ? .45 : price <= 12 ? .22 : .1;
        if (p < .05 && rnd() < .5) return raiseTo(V.cb * 3);
        return p < lim * (.7 + rnd() * .6) ? call() : fold();
      }
      const e = equity(V.hole, V.board, V.opps.map(() => ({ top: 1 })), 80, rnd) + (rnd() - .5) * .3;
      if (L.check) return e > .72 && rnd() < .55 || rnd() < .05 ? betPot(.35 + rnd() * .4) : call();
      if (e > .85 && rnd() < .4) return betPot(.6);
      return e > odds - .02 ? call() : fold();
    }

    const hard = level === 2;
    const opps = V.opps.map(o => hard ? read(o, V.street) : { top: L.call > bb * 3 ? .6 : 1 });
    if (pre) {
      const eff = Math.min(V.stack + V.bet, Math.max(...V.opps.map(o => o.stack + o.bet))) / bb;
      const late = V.behind <= 1, seats = V.table;
      const jam = V.raises > 0 && (L.call >= V.stack * .4 || V.opps.some(o => o.allin) && L.call > bb * 4);
      if (jam) { // großer Einsatz vor dem Flop: gegen die vermutete Handauswahl rechnen
        const e = equity(V.hole, [], opps, hard ? 700 : 200, rnd);
        return e > odds + (hard ? .03 : .07) ? (e > .62 && L.raise ? raiseTo(L.max) : call()) : fold();
      }
      if (V.raises === 0) {
        let open = seats === 2 ? .75 : late ? .42 : V.behind <= 3 ? .27 : .17;
        if (!hard) open *= .8;
        if (hard && eff < 10) return p < open ? raiseTo(L.max) : fold();
        const limp = V.opps.filter(o => o.acts.some(a => a[1] === 'call')).length;
        if (p < (limp ? open * .6 : open)) return raiseTo(bb * ((hard ? 2.5 : 3) + limp));
        if (!hard && p < .5 && L.call <= bb) return call();
        if (hard && limp && p < open * 1.3) return call();
        return fold();
      }
      const wide = hard ? Math.min(1.6, Math.max(.6, opps.reduce((n, o) => n + (o.top < 1 ? o.top : 0), 0) / .22 || 1)) : 1;
      if (V.raises === 1) {
        if (p < .05 * wide) return raiseTo(V.cb * 3 + V.pot * .15);
        if (hard && p > .16 && p < .24 && rnd() < .22 && nOpp <= 2) return raiseTo(V.cb * 3);
        let lim = (seats === 2 ? .5 : V.bet > 0 ? .36 : .2) * (hard ? Math.sqrt(wide) : 1);
        lim *= Math.min(1.3, .26 / Math.max(.08, odds)); // je teurer, desto wählerischer
        return p < lim ? call() : fold();
      }
      if (p < .025 * wide) return raiseTo(V.cb * 2.4);
      return p < .075 * wide ? call() : fold();
    }

    let e = equity(V.hole, V.board, opps, hard ? 700 : 220, rnd);
    if (!hard) e += (rnd() - .5) * .1;
    const fair = 1 / (nOpp + 1), river = V.street === 'river';
    const cls = E.evaluate(V.hole.concat(V.board)) >> 20;
    const draw = !river && cls <= 1 && e > fair * .7 && e < .55 && isDraw(V.hole, V.board);
    const spr = V.stack / Math.max(1, V.pot);
    const lead = V.mine.some(a => a[0] === 'preflop' && a[1] === 'raise');
    if (L.check) {
      const val = nOpp === 1 ? .58 : nOpp === 2 ? .48 : .42;
      if (e > val) {
        if (hard && e > .9 && !river && rnd() < .2) return call(); // stark, lauert
        return betPot(hard ? (e > .8 ? .75 : .5) + rnd() * .2 : .5 + rnd() * .2);
      }
      const station = hard && V.opps.some(o => o.stat.h > 15 && o.stat.ps > 2.2 * (o.stat.ag + 2)); // geht immer mit: nicht bluffen
      let bluff = hard ? (draw ? .5 : lead && V.street === 'flop' && nOpp <= 2 ? .45 : nOpp === 1 ? .16 : .03) : (draw ? .2 : .06);
      if (station) bluff *= .25;
      return rnd() < bluff ? betPot(.4 + rnd() * .25) : call();
    }
    const raiseAt = (nOpp === 1 ? .76 : .68) + (V.raises > 2 ? .06 : 0);
    if (e > raiseAt) return spr < 1.2 ? raiseTo(L.max) : rnd() < (hard ? .85 : .6) ? betPot(.7 + rnd() * .25) : call();
    if (hard && draw && nOpp === 1 && rnd() < .14 && spr > 1.5) return betPot(.7);
    const implied = draw && spr > 2 ? .05 : 0;
    return e + implied > odds + (hard ? .015 : .03) ? call() : fold();
  }
  function isDraw(h, b) {
    const all = h.concat(b);
    for (let s = 0; s < 4; s++) if (all.filter(c => (c & 3) === s).length === 4 && h.some(c => (c & 3) === s)) return true;
    let m = 0; for (const c of all) m |= 1 << (c >> 2);
    for (let l = 0; l <= 9; l++) { const w = m >> l & 15; if (w === 15) return true; }
    return false;
  }
  return { LEVELS, NAMES, decide, equity, pct };
});
