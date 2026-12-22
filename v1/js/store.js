/* Speichert Spiele und Hände auf diesem Gerät. Läuft die App auf claude.ai, geht zusätzlich eine
   private Kopie in die Datenbank der Seite, weil Safari lokalen Speicher nach einiger Zeit löschen kann. */
(function () {
  const mem = {};
  const get = (k, d) => { try { const v = localStorage.getItem('pokerv1.' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch { return k in mem ? mem[k] : d; } };
  const set = (k, v) => {
    const s = JSON.stringify(v);
    for (let t = 0; t < 4; t++) try { localStorage.setItem('pokerv1.' + k, s); delete mem[k]; return; } catch { if (!prune()) break; }
    mem[k] = JSON.parse(s);
  };
  const del = k => { delete mem[k]; try { localStorage.removeItem('pokerv1.' + k); } catch { } };
  function prune() { // Speicher voll: Hände des ältesten Abends weg
    try {
      const l = get('sessions', []); if (l.length < 2) return false;
      const o = l.pop(); del('g.' + o.id); del('h.' + o.id);
      localStorage.setItem('pokerv1.sessions', JSON.stringify(l)); return true;
    } catch { return false; }
  }

  let base = null, busy = {}, next = {};
  function push(path, data) { // je Dokument immer nur ein Schreibvorgang, der letzte Stand gewinnt
    if (!base) return;
    if (busy[path]) { next[path] = data; return; }
    busy[path] = true;
    base.db.doc(base.p + path).set(data).catch(() => { }).then(() => {
      busy[path] = false;
      if (next[path]) { const d = next[path]; delete next[path]; push(path, d); }
    });
  }
  const meta = G => ({ id: G.id, t: G.t0, mode: G.mode, hands: G.hand, ended: G.ended, solo: G.solo, names: G.seats.concat(G.gone).filter(s => s.kind !== 'bot').map(s => s.name) });
  const CH = 25;
  const Store = {
    get, set, del, cloud: () => !!base,
    async connect() { // nur auf claude.ai
      try {
        const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
        const id = db && user && await user.id(); if (!id) return false;
        const b = { db, p: 'data/users/' + id + '/lists/' };
        const q = await b.db.collection(b.p + 'sessions').get(); base = b;
        const l = get('sessions', []), have = new Set(l.map(x => x.id));
        for (const d of q.docs) if (!have.has(d.id)) try { const v = d.data(); set('g.' + d.id, JSON.parse(v.g)); l.push(JSON.parse(v.m)); } catch { }
        l.sort((a, b) => b.t - a.t); set('sessions', l);
        return true;
      } catch { return false; }
    },
    saveGame(G, cloud) {
      set('g.' + G.id, G);
      const l = get('sessions', []), m = meta(G), i = l.findIndex(x => x.id === G.id);
      if (i < 0) l.unshift(m); else l[i] = m;
      set('sessions', l);
      if (cloud) push('sessions/' + G.id, { g: JSON.stringify(G), m: JSON.stringify(m) });
    },
    saveHand(G) {
      const h = get('h.' + G.id, []).filter(x => x.no < G.rec.no); h.push(G.rec); set('h.' + G.id, h);
      this._chunk(G.id, h, G.rec.no);
    },
    trimHands(id, max) { const h = get('h.' + id, []); if (h.some(x => x.no > max)) { const k = h.filter(x => x.no <= max); set('h.' + id, k); this._chunk(id, k, max + 1); } },
    _chunk(id, h, no) { const c = Math.floor(no / CH); push('hands/' + id + '-' + c, { sid: id, h: JSON.stringify(h.filter(x => Math.floor(x.no / CH) === c)) }); },
    async hands(id) {
      let h = get('h.' + id, []);
      if (!h.length && base) try {
        const q = await base.db.collection(base.p + 'hands').where('sid', '==', id).get();
        h = q.docs.flatMap(d => JSON.parse(d.data().h)).sort((a, b) => a.no - b.no); set('h.' + id, h);
      } catch { }
      return h;
    },
    async remove(id) {
      del('g.' + id); del('h.' + id); set('sessions', get('sessions', []).filter(x => x.id !== id));
      if (base) try {
        const q = await base.db.collection(base.p + 'hands').where('sid', '==', id).get();
        for (const d of q.docs) await base.db.doc(base.p + 'hands/' + d.id).delete();
        await base.db.doc(base.p + 'sessions/' + id).delete();
      } catch { }
    }
  };
  window.Store = Store;
})();
