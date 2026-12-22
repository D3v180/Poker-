/* Verbindung zwischen Host-iPad und Handys. Zwei Wege mit derselben Schnittstelle:
   - "room": die Seite läuft auf claude.ai. Alle sehen dieselben Nachrichten, deshalb sind die
     verdeckten Karten Ende-zu-Ende verschlüsselt (ECDH + AES-GCM) und nur auf dem eigenen Handy lesbar.
   - eigener Webspace: "peer" (Geräte reden direkt miteinander, WebRTC) und "relay" (über einen
     Vermittlungsserver, MQTT über WebSocket) laufen gleichzeitig. Safari auf iPhone und iPad findet andere
     Geräte oft nicht direkt; dann trägt "relay" das Spiel. Dort ist alles Ende-zu-Ende verschlüsselt.
   Host ruft publish(state, {cid: karten}); Handys schicken ihre Warteschlange q, bis der Host sie quittiert. */
(function () {
  const ON_CLAUDE = !!(window.claude && window.claude.use);
  const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rnd = n => { const A = 'abcdefghijkmnpqrstuvwxyz23456789', a = crypto.getRandomValues(new Uint8Array(n)); return [...a].map(x => A[x & 31]).join(''); };
  const EC = { name: 'ECDH', namedCurve: 'P-256' };

  let keyP; const keys = () => keyP || (keyP = loadKeys());
  async function loadKeys() {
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
    const me = ident();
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
      if (Date.now() - t > (conn && conn.open ? 10000 : 25000)) { C.status('lost'); t = Date.now(); start(); } // Aufbau darf auf iOS dauern
    }, 3500);
    const wake = () => { if (!document.hidden && Date.now() - t > 5000) { C.status('lost'); start(); } };
    document.addEventListener('visibilitychange', wake);
    return { cid: me.cid, push(o) { last = o; hello(); }, close() { closed = true; clearInterval(beat); clearTimeout(retry); document.removeEventListener('visibilitychange', wake); peer && peer.destroy(); } };
  }

  /* ---------- Vermittlungsserver: kleiner MQTT-3.1.1-Client ---------- */
  const RELAYS = window.POKER_RELAYS || ['wss://public:public@public.cloud.shiftr.io', 'wss://broker.emqx.io:8084/mqtt'];
  const enc = new TextEncoder(), dec = new TextDecoder();
  const ident = () => { let me = Store.get('peerid'); if (!me) Store.set('peerid', me = { cid: rnd(10), sec: rnd(24) }); return me; };
  function mqtt(url, topics, onMsg, onUp) {
    const [, user, pass] = /^wss?:\/\/([^:@/]+):([^@/]+)@/.exec(url) || []; url = url.replace(/\/\/[^@/]+@/, '//');
    let ws, up = false, closed = false, seen = 0, fails = 0, timer, buf = new Uint8Array(0);
    const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
    const packet = (type, body) => { let n = body.length; const len = []; do { let b = n & 127; n >>= 7; if (n) b |= 128; len.push(b); } while (n); return Uint8Array.from([type, ...len, ...body]); };
    const set = v => { if (v !== up) { up = v; onUp(v); } };
    function open() {
      if (closed) return; clearTimeout(timer); buf = new Uint8Array(0); seen = Date.now();
      let w; try { w = ws = new WebSocket(url, 'mqtt'); } catch { timer = setTimeout(open, 15000); return; }
      w.binaryType = 'arraybuffer';
      w.onopen = () => w.send(packet(0x10, [...str('MQTT'), 4, user ? 0xC2 : 2, 0, 40, ...str('pkr' + rnd(16)), ...(user ? [...str(user), ...str(pass)] : [])]));
      w.onmessage = e => { if (w !== ws) return; seen = Date.now(); const a = new Uint8Array(e.data), b = new Uint8Array(buf.length + a.length); b.set(buf); b.set(a, buf.length); buf = b; read(); };
      w.onclose = () => { if (w !== ws || closed) return; set(false); timer = setTimeout(open, Math.min(15000, 800 * 2 ** fails++)); };
    }
    function read() {
      for (;;) {
        let n = 0, i = 1, m = 0; if (buf.length < 2) return;
        for (; ;) { if (i >= buf.length) return; const b = buf[i++]; n |= (b & 127) << m; m += 7; if (!(b & 128)) break; if (m > 21) { ws.close(); return; } }
        if (n > 65536) { ws.close(); return; }
        if (buf.length < i + n) return;
        const type = buf[0] >> 4, d = buf.slice(i, i + n); buf = buf.slice(i + n);
        if (type === 2) { if (d[1]) { ws.close(); return; } ws.send(packet(0x82, [0, 1, ...topics.flatMap(t => [...str(t), 0])])); }
        else if (type === 9) { fails = 0; set(true); }
        else if (type === 3) { const l = d[0] << 8 | d[1]; try { onMsg(dec.decode(d.slice(2, 2 + l)), JSON.parse(dec.decode(d.slice(2 + l)))); } catch { } }
      }
    }
    const beat = setInterval(() => { if (closed) return; if (up && ws.readyState === 1) ws.send(packet(0xC0, [])); if (Date.now() - seen > 25000) kick(); }, 9000);
    const kick = () => { const o = ws; ws = null; try { o && o.close(); } catch { } set(false); open(); };
    const wake = () => { if (!document.hidden && Date.now() - seen > 6000) kick(); };
    document.addEventListener('visibilitychange', wake); open();
    return {
      send(topic, o) { if (up && ws && ws.readyState === 1) ws.send(packet(0x30, [...str(topic), ...enc.encode(JSON.stringify(o))])); },
      close() { closed = true; clearInterval(beat); clearTimeout(timer); document.removeEventListener('visibilitychange', wake); try { ws && ws.close(); } catch { } }
    };
  }
  const base = code => 'pokerrunde/v1/' + code.toUpperCase();
  const seal = async (key, o) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + '.' + b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(o)))); };
  const unseal = async (key, x) => { const [iv, d] = x.split('.'); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv) }, key, un64(d)))); };

  const relayHost = url => async (code, H) => {
    if (!crypto.subtle) { H.status('off'); return null; }
    const K = await keys(), T = base(code), known = new Map(), sec = {}; let last = null;
    const online = () => { const on = {}, now = Date.now(); for (const [c, x] of known) if (now - x.t > 13000) known.delete(c); else on[c] = 1; H.online(on); };
    const push = async (cid, x) => { const l = last; if (l) link.send(T + '/c/' + cid, { d: await seal(x.key, { s: l.s, c: l.priv[cid] || null }) }); };
    const link = mqtt(url, [T + '/h'], async (t, m) => {
      if (m.hi) { link.send(T + '/k', { k: K.pub }); return; }
      if (typeof m.p !== 'string' || m.p.length > 100 || typeof m.d !== 'string') return;
      try {
        const key = sec[m.p] = sec[m.p] || await shared(K.priv, m.p), o = await unseal(key, m.d);
        if (typeof o.cid !== 'string' || !/^\w{6,12}$/.test(o.cid) || typeof o.sec !== 'string' || !H.auth(o.cid, o.sec)) return;
        const x = { t: Date.now(), key }, fresh = !known.has(o.cid); known.set(o.cid, x); if (fresh) online();
        H.recv(o.cid, text(o.n, 40), o.q);
        if (last && o.v === last.s.v) link.send(T + '/c/' + o.cid, { d: await seal(key, { ok: 1 }) }); else push(o.cid, x);
      } catch { }
    }, up => { H.status(up ? 'on' : 'wait'); if (up) link.send(T + '/k', { k: K.pub }); });
    const iv = setInterval(online, 4000);
    return { publish(s, priv) { last = { s, priv }; for (const [cid, x] of known) push(cid, x); }, close() { clearInterval(iv); link.close(); } };
  };
  const relayClient = url => async (code, C) => {
    if (!crypto.subtle) { C.status('off'); return null; }
    const me = ident(), K = await keys(), T = base(code); let key = null, hostPub = '', t = 0, v = 0, last = { n: '', q: [] }, tries = 0;
    const hello = async () => { if (key) { const k = key; link.send(T + '/h', { p: K.pub, d: await seal(k, Object.assign({ cid: me.cid, sec: me.sec, v }, last)) }); } };
    const link = mqtt(url, [T + '/k', T + '/c/' + me.cid], async (topic, m) => {
      try {
        if (typeof m.k === 'string') { if (m.k !== hostPub || !key) { key = await shared(K.priv, m.k); hostPub = m.k; v = 0; } t = Date.now(); hello(); return; }
        if (!key || typeof m.d !== 'string') return;
        const o = await unseal(key, m.d); t = Date.now(); tries = 0; C.status('on');
        if (o.s) { v = o.s.v; C.state(o.s, o.c); }
      } catch { }
    }, up => { if (up) { tries = 0; link.send(T + '/h', { hi: 1 }); } else C.status('lost'); });
    const beat = setInterval(() => {
      if (key && Date.now() - t > 13000) { key = null; C.status('lost'); }
      if (key) hello(); else { link.send(T + '/h', { hi: 1 }); if (++tries > 2) C.status('nohost'); }
    }, 3500);
    return { cid: me.cid, push(o) { last = o; hello(); }, close() { clearInterval(beat); link.close(); } };
  };

  /* Mehrere Wege gleichzeitig: jeder darf ausfallen, solange einer trägt. Doppelte Züge erkennt der Host an ihrer Nummer. */
  const allHosts = list => async (code, H) => {
    const st = list.map(() => 'wait'), on = list.map(() => ({})), nets = []; let closed = false, last = null, ver = 0;
    list.forEach((open, i) => open(code, {
      status: s => { st[i] = s; H.status(st.includes('on') ? 'on' : st.every(x => x === 'off') ? 'off' : 'wait'); },
      auth: H.auth, recv: H.recv, online: o => { on[i] = o; H.online(Object.assign({}, ...on)); }
    }).then(n => { if (!n) return; if (closed) n.close(); else { nets[i] = n; if (last) n.publish(last.s, last.priv); } }).catch(() => { }));
    return {
      publish(s, priv) { s.v = ver = Math.max(Date.now(), ver + 1); last = { s, priv }; nets.forEach(n => n.publish(s, priv)); },
      close() { closed = true; nets.forEach(n => n.close()); }
    };
  };
  const allClients = list => async (code, C) => {
    const st = list.map(() => 'connecting'), nets = []; let closed = false, last = null, v = 0;
    list.forEach((open, i) => open(code, {
      status: s => { if (closed) return; st[i] = s; C.status(st.includes('on') ? 'on' : st.every(x => x === 'off') ? 'off' : st.includes('nohost') && !st.includes('connecting') ? 'nohost' : 'lost', st.map((x, k) => x === 'on' ? k : -1).filter(k => k >= 0)); },
      state: (s, c) => { if (closed || !(s.v >= v)) return; v = s.v; C.state(s, c); }
    }).then(n => { if (!n) return; if (closed) n.close(); else { nets[i] = n; if (last) n.push(last); } }).catch(() => { }));
    return { cid: ident().cid, push(o) { last = o; nets.forEach(n => n.push(o)); }, close() { closed = true; nets.forEach(n => n.close()); } };
  };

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
  window.Net = { ON_CLAUDE, host: ON_CLAUDE ? roomHost : allHosts([peerHost, ...RELAYS.map(relayHost)]), client: ON_CLAUDE ? roomClient : allClients([peerClient, ...RELAYS.map(relayClient)]), loop, watchTables };
})();
