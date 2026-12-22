/* Der Host führt das Spiel: nimmt Züge an, lässt Bots spielen, speichert und verteilt den Stand. */
(function () {
  const E = Engine, SPEED = window.POKER_SPEED || 1; // nur für Tests schneller
  class Host {
    constructor(G, render) {
      this.G = G; this.render = render; this.on = {}; this.net = null; this.link = 'wait';
      this.paused = false; this.undo = []; this.due = null; this.T = 0;
    }
    async open(transport) {
      const H = {
        status: s => { if (this.closed) return; this.link = s; this.render(); },
        auth: (cid, cred, pub) => {
          const c = this.G.clients[cid];
          if (!c) { this.G.clients[cid] = { i: 0, cred: cred || null, pub }; return true; }
          if (c.pub && pub && c.pub !== pub) return false;
          if (c.cred && cred && c.cred !== cred) return false;
          return true;
        },
        online: on => { const a = Object.keys(on).sort().join(), b = Object.keys(this.on).sort().join(); this.on = on; if (a !== b) this.changed(); },
        recv: (cid, name, q) => {
          if (!Array.isArray(q)) return;
          const c = this.G.clients[cid]; let hit = false;
          for (const m of q.slice(0, 8)) if (m && Number.isFinite(m.i) && m.i > c.i && m.i < Date.now() + 864e5) { c.i = m.i; hit = true; try { this.msg(cid, name, m); } catch (e) { console.error(e); } }
          if (hit) this.changed();
        }
      };
      this.net = await transport(this.G.code, H);
      if (this.closed && this.net) this.net.close(); else this.changed();
    }
    get R() { return E; }
    pub() { const o = E.pub(this.G, this.on); if (this.paused) o.pa = 1; return o; }
    priv() { const o = {}; if (this.G.mode === 'cards') for (const s of this.G.seats) if (s.client && s.hole) o[s.client] = s.hole; return o; }
    close() { this.closed = true; clearTimeout(this.T); if (this.net) this.net.close(); }

    msg(cid, name, m) {
      const G = this.G, i = G.seats.findIndex(s => s.client === cid), s = G.seats[i];
      if (m.a === 'join') {
        if (s || G.ended) return;
        const free = m.seat && G.seats.find(x => x.id === m.seat && x.kind === 'human' && !x.client && !x.leaving);
        if (free) free.client = cid; else if (!m.seat) E.addSeat(G, { name: this.uniq(name), client: cid });
        return;
      }
      if (!s) return;
      if (m.a === 'act') { if (m.tk === G.tk && G.turn === i && !this.paused) this.act(m.t, m.n); }
      else if (m.a === 'rebuy') { if (G.cfg.rebuy && s.stack === 0) E.rebuy(G, s.id, G.cfg.stack); }
      else if (m.a === 'out') s.out = !!m.v;
      else if (m.a === 'show') { if (G.ph === 'done' && s.hole) { E.show(s); G.rec.shown = G.seats.filter(x => x.shown).map(x => x.id); Store.saveHand(G); } }
      else if (m.a === 'leave') E.removeSeat(G, s.id);
    }
    uniq(n) {
      n = (n || '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Gast'; let k = 2, r = n;
      while (this.G.seats.some(s => s.name.toLowerCase() === r.toLowerCase())) r = n.slice(0, 10) + ' ' + k++;
      return r;
    }
    addPlayer(name) { this.snap(); const s = E.addSeat(this.G, { name: this.uniq(name) }); this.changed(); return s; }
    addBot(level) {
      const used = this.G.seats.map(s => s.name), free = Bots.NAMES.filter(n => !used.includes(n));
      E.addSeat(this.G, { name: free[E.cryptoInt(free.length)] || this.uniq('Bot'), kind: 'bot', level }); this.changed();
    }

    /* Rückgängig gibt es nur in der Chip-Bank; bei Karten würde es verdeckte Karten verraten. */
    snap() { if (this.G.mode === 'chips') { this.undo.push(JSON.stringify(this.G)); if (this.undo.length > 60) this.undo.shift(); } }
    back() {
      const o = this.undo.pop(); if (!o) return;
      const { clients, tk } = this.G; this.G = JSON.parse(o); this.G.clients = clients; this.G.tk = tk + 1;
      Store.trimHands(this.G.id, this.G.ph === 'done' ? this.G.hand : this.G.hand - 1); this.saved = null; this.changed();
    }
    act(type, n) { this.snap(); const err = E.act(this.G, this.G.turn, type, n); if (err) { if (this.G.mode === 'chips') this.undo.pop(); return err; } this.changed(); return null; }
    award(w) { this.snap(); if (!E.award(this.G, w)) { this.undo.pop(); return false; } this.changed(); return true; }
    next() {
      const G = this.G; this.snap();
      if (G.cfg.rebuy) for (const s of G.seats) if (s.kind === 'bot' && s.stack === 0) E.rebuy(G, s.id, G.cfg.stack);
      if (!E.startHand(G)) { if (G.mode === 'chips') this.undo.pop(); return false; }
      this.changed(); return true;
    }
    edit(fn) { this.snap(); fn(this.G); this.changed(); }

    canGo() {
      const G = this.G, e = G.seats.filter(s => !s.out && !s.leaving && (s.stack > 0 || (s.kind === 'bot' && G.cfg.rebuy)));
      return e.length >= 2;
    }
    changed() {
      if (this.closed) return;
      const G = this.G, done = G.ph === 'done', key = G.id + G.hand;
      if (done && this.saved !== key) { this.saved = key; Store.saveHand(G); Store.saveGame(G, true); } else Store.saveGame(G, !G.started || G.ended);
      if (this.net) this.net.publish(this.pub(), this.priv());
      this.schedule(); this.render();
    }
    /* Ein einziger Zeitgeber. Die Fälligkeit hängt am Zugzähler, damit Nebensachen sie nicht verschieben. */
    schedule() {
      clearTimeout(this.T); const G = this.G; let ms = 0, fn = null;
      if (this.paused || G.ended) { this.due = null; return; }
      if (G.pending === 'fold') { ms = 900; fn = () => { E.advance(this.G); }; }
      else if (G.pending === 'street') { ms = G.mode === 'chips' ? 500 : G.seats.some(s => s.inHand && !s.folded && s.shown) ? 1900 : 900; fn = () => { E.advance(this.G); }; }
      else if (G.turn >= 0) {
        const s = G.seats[G.turn];
        if (s.kind === 'bot') { ms = 900 + Math.random() * 1500; fn = () => { const d = Bots.decide(E.seatView(this.G, this.G.turn), s.level); if (E.act(this.G, this.G.turn, d.a, d.n)) E.act(this.G, this.G.turn, E.legal(this.G, this.G.turn).check ? 'check' : 'fold'); }; }
        else if (G.cfg.timer && G.mode === 'cards') { ms = G.cfg.timer * 1000 + 1500; fn = () => { E.act(this.G, this.G.turn, E.legal(this.G, this.G.turn).check ? 'check' : 'fold'); }; }
      } else if (G.ph === 'done' && G.mode === 'cards' && G.cfg.auto && this.canGo() && G.seats.some(s => s.kind === 'human' && s.stack > 0 && !s.out && this.on[s.client])) {
        ms = G.seats.some(s => s.shown) ? 9000 : 5000; fn = () => { this.next(); };
      }
      if (!fn) { this.due = null; return; }
      ms /= SPEED;
      if (!this.due || this.due.tk !== G.tk) this.due = { tk: G.tk, at: Date.now() + ms, ms };
      this.T = setTimeout(() => { fn(); this.changed(); }, Math.max(0, this.due.at - Date.now()));
    }
  }
  /* Blackjack und Liar's Table: die Regeln stecken im jeweiligen Modul, der Host führt nur aus. */
  const RULES = { bj: window.Blackjack, liar: window.Liar };
  class GameHost extends Host {
    get R() { return RULES[this.G.mode]; }
    pub() { const o = this.R.pub(this.G, this.on); if (this.paused) o.pa = 1; return o; }
    priv() { return this.R.priv(this.G); }
    canGo() { return this.R.canGo(this.G); }
    someone(ok) { return this.G.seats.some(s => s.kind === 'human' && !s.out && this.on[s.client] && ok(s)); }
    next() { if (!this.R.start(this.G)) return false; this.changed(); return true; }
    force() { this.R.force(this.G); this.changed(); }
    msg(cid, name, m) {
      const G = this.G, i = G.seats.findIndex(s => s.client === cid), s = G.seats[i];
      if (m.a === 'join') return super.msg(cid, name, m);
      if (!s) return;
      if (m.a === 'out') s.out = !!m.v;
      else if (m.a === 'skin') this.skin(s, m.v);
      else if (m.a === 'leave') this.R.removeSeat(G, s.id);
      else if (m.a === 'rebuy') { if (G.mode === 'bj' && G.cfg.rebuy && !s.inHand && s.stack < G.cfg.min) E.rebuy(G, s.id, G.cfg.stack); }
      else if (!this.paused) this.R.msg(G, i, m);
    }
    /* Jede Figur gibt es einmal. Hat sie ein Bot, wird getauscht, einem Menschen wird sie nicht weggenommen. */
    skin(s, v) {
      v = v | 0; if (v < 0 || v > 8 || s.skin === v) return; const o = this.G.seats.find(x => x !== s && x.skin === v);
      if (o && o.kind === 'human' && o.client) return; if (o) o.skin = s.skin; s.skin = v;
    }
    changed() {
      if (this.closed) return;
      if (this.G.mode === 'liar') for (const s of this.G.seats) if (s.skin === undefined) { const free = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(k => !this.G.seats.some(x => x.skin === k)); s.skin = free[E.cryptoInt(free.length)] || 0; }
      const G = this.G, end = G.ph === 'done' || G.ph === 'bang', key = G.id + G.hand + G.ph;
      if (end && this.saved !== key) { this.saved = key; Store.saveHand(G); Store.saveGame(G, true); } else Store.saveGame(G, !G.started || G.ended);
      if (this.net) this.net.publish(this.pub(), this.priv());
      this.schedule(); this.render();
    }
    schedule() {
      clearTimeout(this.T); const G = this.G, t = this.paused || G.ended || !G.started ? null : this.R.tick(G, this);
      if (!t) { this.due = null; return; }
      const tk = G.tk + (t.key || ''), ms = t.ms / SPEED;
      if (!this.due || this.due.tk !== tk) this.due = { tk, at: Date.now() + ms, ms };
      this.T = setTimeout(() => { this.due = null; t.fn(); this.changed(); }, Math.max(0, this.due.at - Date.now()));
    }
  }
  window.Host = Host; window.GameHost = GameHost;
})();
