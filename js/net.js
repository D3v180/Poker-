/* Verbindung zwischen Host-iPad und Handys. Zwei Wege mit derselben Schnittstelle:
   - "room": die Seite läuft auf claude.ai. Alle sehen dieselben Nachrichten, deshalb sind die
     verdeckten Karten Ende-zu-Ende verschlüsselt (ECDH + AES-GCM) und nur auf dem eigenen Handy lesbar.
   - "peer": die Seite liegt auf eigenem Webspace. Geräte reden direkt miteinander (WebRTC).
   Host ruft publish(state, {cid: karten}); Handys schicken ihre Warteschlange q, bis der Host sie quittiert. */
(function () {
  const ON_CLAUDE = !!(window.claude && window.claude.use);
  const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rnd = n => { const A = 'abcdefghijkmnpqrstuvwxyz23456789', a = crypto.getRandomValues(new Uint8Array(n)); return [...a].map(x => A[x & 31]).join(''); };
  const EC = { name: 'ECDH', namedCurve: 'P-256' };

  async function keys() {
    let k = Store.get('keys');
    if (!k) {
      const p = await crypto.subtle.generateKey(EC, true, ['deriveKey']);
      k = { priv: await crypto.subtle.exportKey('jwk', p.privateKey), pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)) };
      Store.set('keys', k);
    }
    return { priv: await crypto.subtle.importKey('jwk', k.priv, EC, false, ['deriveKey']), pub: k.pub };
  }
  const shared = async (priv, pub) => crypto.subtle.deriveKey({ name: 'ECDH', public: await crypto.subtle.importKey('raw', un64(pub), EC, false, []) }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const cidOf = pub => pub.replace(/[^A-Za-z0-9]/g, '').slice(-10);
  const aad = (id, h) => new TextEncoder().encode(id + ':' + h);
  const text = (s, n) => typeof s === 'string' ? s.slice(0, n) : '';

  let roomP; const room = () => roomP || (roomP = ON_CLAUDE ? claude.use('room').catch(() => null) : Promise.resolve(null));
  let libP; const lib = () => window.Peer ? Promise.resolve() : libP || (libP = new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => { libP = null; no(); }; document.head.append(s);
  }));

  /* ---------- Host ---------- */
  async function roomHost(code, H) {
    const R = await room(); if (!R) { H.status('off'); return null; }
    const K = await keys(), pubs = {}, sec = {}, cache = {}; let ver = 0, stop = [];
    const dead = () => H.status('off');
    stop.push(R.onConnection(c => H.status(c ? 'on' : 'wait'), dead));
    stop.push(R.onPeers(({ peers }) => {
      const on = {};
      for (const p of peers) {
        const m = p.presence;
        if (!m || m.k !== 'p' || m.t !== code || typeof m.pub !== 'string' || m.pub.length > 100) continue;
        const cid = cidOf(m.pub);
        if (!H.auth(cid, p.by, m.pub)) continue;
        on[cid] = 1; pubs[cid] = m.pub;
      }
      H.online(on);
      for (const p of peers) { const m = p.presence; if (m && m.k === 'p' && m.t === code && typeof m.pub === 'string' && on[cidOf(m.pub)]) H.recv(cidOf(m.pub), text(m.n, 40), m.q); }
    }, dead));
    return {
      async publish(s, priv) {
        const v = ++ver, c = {};
        for (const cid in priv) if (pubs[cid]) {
          const tag = s.id + ':' + s.h + ':' + pubs[cid];
          if (!cache[cid] || cache[cid].tag !== tag) {
            sec[pubs[cid]] = sec[pubs[cid]] || await shared(K.priv, pubs[cid]);
            const iv = crypto.getRandomValues(new Uint8Array(12));
            const e = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(s.id, s.h) }, sec[pubs[cid]], new Uint8Array(priv[cid]));
            cache[cid] = { tag, x: b64(iv) + '.' + b64(e) };
          }
          c[cid] = cache[cid].x;
        }
        if (v === ver) R.presence({ k: 'host', t: code, pub: K.pub, s, c }).catch(e => { if (e.code === 'invalid_argument') console.error(e); });
      },
      close() { stop.forEach(f => f()); ver++; R.presence({ k: null, t: null, s: null, c: null, pub: null }).catch(() => { }); }
    };
  }

  const peerOpts = () => Object.assign({ debug: 0 }, window.POKER_PEER || {});
  async function peerHost(code, H) {
    try { await lib(); } catch { H.status('off'); return null; }
    let peer, closed = false, last = null; const conns = new Map();
    const online = () => { const on = {}, now = Date.now(); for (const [c, x] of conns) { if (now - x.t > 13000) { conns.delete(c); c.close(); } else if (x.cid) on[x.cid] = 1; } H.online(on); };
    const push = (c, x) => { if (c.open && last && x.cid) c.send({ s: last.s, c: last.priv[x.cid] || null }); };
    function open() {
      if (closed) return;
      peer = new Peer('jpkr-' + code.toLowerCase(), peerOpts());
      peer.on('open', () => H.status('on'));
      peer.on('disconnected', () => { if (!closed && !peer.destroyed) { H.status('wait'); setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 1500); } });
      peer.on('error', e => {
        if (['unavailable-id', 'network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
          H.status('wait'); if (conns.size) return; // laufende Direktverbindungen brauchen den Vermittler nicht
          peer.destroy(); setTimeout(open, 2500);
        }
      });
      peer.on('connection', c => {
        const x = { t: Date.now(), cid: null }; conns.set(c, x);
        c.on('data', m => {
          x.t = Date.now(); if (!m || typeof m !== 'object') return;
          if (m.ping) { c.send({ pong: 1 }); return; }
          if (typeof m.cid !== 'string' || !/^\w{6,12}$/.test(m.cid) || typeof m.sec !== 'string') return;
          if (!H.auth(m.cid, m.sec)) { c.close(); return; }
          const fresh = x.cid !== m.cid; x.cid = m.cid;
          if (fresh) online();
          H.recv(m.cid, text(m.n, 40), m.q); if (fresh) push(c, x);
        });
        c.on('close', () => { conns.delete(c); online(); });
      });
    }
    open(); const iv = setInterval(online, 4000);
    return {
      publish(s, priv) { last = { s, priv }; for (const [c, x] of conns) push(c, x); },
      close() { closed = true; clearInterval(iv); peer && peer.destroy(); }
    };
  }

  /* ---------- Handy ---------- */
  async function roomClient(code, C) {
    const R = await room(); if (!R) { C.status('off'); return null; }
    const K = await keys(); let alive = true, stop = [], seen = null, sec = {}, wait = setTimeout(() => C.status('nohost'), 6000);
    const cid = cidOf(K.pub), dead = () => { alive = false; C.status('off'); };
    stop.push(R.onConnection(c => { if (!c) C.status('lost'); else if (seen) C.status('on'); }, dead));
    stop.push(R.onPeers(async ({ peers }) => {
      const h = peers.filter(p => p.presence.k === 'host' && p.presence.t === code && p.presence.s).sort((a, b) => b.updatedAt - a.updatedAt)[0];
      if (!h) { if (seen) { seen = null; C.status('lost'); } return; }
      if (seen === h) return; seen = h; clearTimeout(wait);
      const m = h.presence, s = m.s; let cards = null;
      if (m.c && m.c[cid]) try {
        const [iv, d] = m.c[cid].split('.'); sec[m.pub] = sec[m.pub] || await shared(K.priv, m.pub);
        cards = [...new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv), additionalData: aad(s.id, s.h) }, sec[m.pub], un64(d)))];
      } catch { }
      if (alive && seen === h) { C.status('on'); C.state(s, cards); }
    }, dead));
    return {
      cid,
      push(o) { R.presence({ k: 'p', t: code, pub: K.pub, n: o.n, q: o.q }).catch(() => { }); },
      close() { alive = false; clearTimeout(wait); stop.forEach(f => f()); R.presence({ k: null, t: null, pub: null, n: null, q: null }).catch(() => { }); }
    };
  }
  async function peerClient(code, C) {
    let me = Store.get('peerid'); if (!me) Store.set('peerid', me = { cid: rnd(10), sec: rnd(24) });
    try { await lib(); } catch { C.status('off'); return null; }
    let peer, conn, closed = false, t = 0, last = { n: '', q: [] }, retry;
    const hello = () => { if (conn && conn.open) conn.send(Object.assign({ cid: me.cid, sec: me.sec }, last)); };
    const again = ms => { clearTimeout(retry); if (!closed) retry = setTimeout(start, ms); };
    function start() {
      if (closed) return;
      if (peer) peer.destroy();
      t = Date.now(); const p = peer = new Peer(peerOpts());
      p.on('open', () => {
        const c = conn = p.connect('jpkr-' + code.toLowerCase(), { reliable: true, serialization: 'json' });
        c.on('open', () => { t = Date.now(); hello(); });
        c.on('data', m => { if (c !== conn) return; t = Date.now(); if (m && m.s) { C.status('on'); C.state(m.s, m.c); } });
        c.on('close', () => { if (c === conn && !closed) { C.status('lost'); again(800); } });
      });
      p.on('error', e => { if (p !== peer) return; C.status(e.type === 'peer-unavailable' ? 'nohost' : 'lost'); again(2500); });
    }
    start();
    const beat = setInterval(() => {
      if (conn && conn.open) conn.send({ ping: 1 });
      if (Date.now() - t > 10000) { C.status('lost'); t = Date.now(); start(); }
    }, 3500);
    const wake = () => { if (!document.hidden && Date.now() - t > 5000) { C.status('lost'); start(); } };
    document.addEventListener('visibilitychange', wake);
    return { cid: me.cid, push(o) { last = o; hello(); }, close() { closed = true; clearInterval(beat); clearTimeout(retry); document.removeEventListener('visibilitychange', wake); peer && peer.destroy(); } };
  }

  /* Host und Spieler im selben Fenster (Üben gegen Bots). */
  function loop() {
    let H, C, last;
    const flush = () => { if (C && last) { C.status('on'); C.state(last.s, last.priv.solo || null); } };
    return {
      host: (code, h) => { H = h; H.status('on'); return { publish(s, priv) { last = JSON.parse(JSON.stringify({ s, priv })); setTimeout(flush); }, close() { H = null; } }; },
      client: (code, c) => { C = c; return { cid: 'solo', push(o) { setTimeout(() => { if (H && H.auth('solo', 'solo')) { H.online({ solo: 1 }); H.recv('solo', o.n, o.q); flush(); } }); }, close() { C = null; } }; }
    };
  }
  /* Offene Tische in der Nähe (nur auf claude.ai möglich). */
  async function watchTables(fn) {
    const R = await room(); if (!R) { fn(null); return () => { }; }
    return R.onPeers(({ peers }) => fn(peers.filter(p => p.presence.k === 'host' && p.presence.s && !p.presence.s.end).map(p => ({ code: String(p.presence.t), m: p.presence.s.m, n: (p.presence.s.s || []).length }))), () => fn(null));
  }
  window.Net = { ON_CLAUDE, host: ON_CLAUDE ? roomHost : peerHost, client: ON_CLAUDE ? roomClient : peerClient, loop, watchTables };
})();
