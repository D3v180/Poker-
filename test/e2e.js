/* Spielt die App im Browser durch: Direktverbindung, claude.ai-Verbindung (nachgebaut), Chip-Bank, Üben.
   Aufruf: node test/e2e.js [peer|relay|room|chips|solo] ; braucht playwright, für "peer"/"relay" auch die Pakete "peer", "aedes" und "ws".
   "relay": Bens Handy kann kein WebRTC (wie ein iPhone, das den Host nicht direkt findet). */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), out = process.env.SHOTS || '/tmp', which = process.argv[2] || 'peer';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split(/[?#]/)[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'text/plain' }); r.end(d); }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/index.html`;
  const br = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] }), errs = [];
  let ps, pport = 0, relayed = 0; const leaks = [];
  if (which === 'peer' || which === 'relay') { const { PeerServer } = require('peer'); pport = 9400 + process.pid % 400; ps = PeerServer({ host: '0.0.0.0', port: pport, path: '/' }); }
  let rport = 0;
  if (which === 'peer' || which === 'relay') { // eigener MQTT-Vermittler
    const broker = require('aedes')(), ws = require('ws'), hs = http.createServer(); await new Promise(r => hs.listen(0, '0.0.0.0', r)); rport = hs.address().port;
    new ws.WebSocketServer({ server: hs, handleProtocols: () => 'mqtt' }).on('connection', c => broker.handle(ws.createWebSocketStream(c)));
    broker.on('publish', p => { relayed += p.payload.length; if (p.topic.startsWith('pokerrunde/')) { const o = JSON.parse(p.payload); if (!Object.entries(o).every(([k, v]) => k === 'hi' && v === 1 || 'kp'.includes(k) && /^[\w+/]{87}=$/.test(v) || k === 'd' && /^[\w+/]{16}\.[\w+/]+=*$/.test(v))) leaks.push(o); } });
  }
  /* Nachbau von claude.use('room'): Präsenz aller Seiten läuft über diesen Prozess. */
  const pres = new Map(); let wire = '', big = 0;
  const cast = () => { const l = [...pres].map(([peer, x]) => ({ peer, by: x.by, presence: x.p, updatedAt: x.t })); wire += JSON.stringify(l); for (const [, x] of pres) x.page.evaluate(l => window.__peers && window.__peers(l), l).catch(() => { }); };
  async function page(opt, who) {
    const cx = await br.newContext(Object.assign({ locale: 'de-DE' }, opt)), p = await cx.newPage(); p.who = who;
    p.on('pageerror', e => errs.push(who + ': ' + e.message)); p.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && errs.push(who + ': ' + m.text()));
    await p.addInitScript(([r, no]) => { window.POKER_RELAYS = r ? ['ws://localhost:' + r] : []; if (no) { delete window.RTCPeerConnection; delete window.webkitRTCPeerConnection; } }, [which === 'relay' ? rport : 0, which === 'relay' && who === 'Ben']);
    await p.addInitScript(c => { window.POKER_PEER = c; window.POKER_SPEED = 4; }, { host: 'localhost', port: pport, path: '/', config: { iceServers: [] } });
    if (which === 'room') {
      await p.exposeFunction('__set', patch => { const x = pres.get(who) || { p: {}, by: 'u-' + who, page: p }; x.p = { ...x.p }; for (const k in patch) patch[k] === null ? delete x.p[k] : x.p[k] = patch[k]; x.t = Date.now(); big = Math.max(big, Buffer.byteLength(JSON.stringify(x.p))); assert(big < 4096, 'Präsenz über 4 KB'); pres.set(who, x); cast(); });
      await p.addInitScript(() => {
        const hs = new Set(); let l = []; window.__peers = x => { l = x; hs.forEach(h => h({ peers: l })); };
        const room = { presence: async o => { await window.__set(JSON.parse(JSON.stringify(o))); }, onPeers: h => { hs.add(h); setTimeout(() => h({ peers: l })); return () => hs.delete(h); }, onConnection: h => { setTimeout(() => h(true)); return () => { }; } };
        const docs = window.__docs = {}; const doc = p => ({ set: async d => { docs[p] = d; }, delete: async () => { delete docs[p]; } });
        const coll = c => { const q = { where: () => q, get: async () => ({ docs: Object.keys(docs).filter(k => k.startsWith(c + '/')).map(k => ({ id: k.split('/').pop(), data: () => docs[k] })) }) }; return q; };
        window.claude = { use: async n => ({ room, db: { doc, collection: coll }, user: { id: async () => 'u1' } })[n] || null };
      });
    }
    await p.goto(url); return p;
  }
  const ipad = { viewport: { width: 1180, height: 820 } }, ph = devices['iPhone 13'];
  const shot = (p, n) => p.screenshot({ path: `${out}/${which}-${n}.png` });
  const G = p => p.evaluate(() => { const g = POKER.H.G; return { ph: g.ph, hand: g.hand, turn: g.turn, pend: g.pending, sum: g.seats.reduce((n, s) => n + s.stack, 0) + Engine.potTotal(g), buy: g.seats.reduce((n, s) => n + s.buyin, 0), names: g.seats.map(s => s.name), holes: g.seats.map(s => s.hole) }; });
  if (which !== 'chips' && which !== 'solo') {
    const h = await page(ipad, 'ipad'); await wait(500); await shot(h, '1-start'); await h.click('text=Card Table');
    await h.waitForSelector('.link.on', { timeout: 15000 }); const code = await h.textContent('.bigcode');
    const A = await page(ph, 'Anna'), B = await page(ph, 'Ben');
    for (const p of [A, B]) { await p.fill('#jname', p.who); await p.fill('#jcode', code); if (p === A) await shot(p, '2-handy-start'); await p.click('text=Beitreten'); await p.waitForSelector('text=Du sitzt am Tisch', { timeout: 15000 }); }
    await h.click('text=+ Bot Easy'); await h.click('text=+ Bot Medium'); await h.click('text=+ Bot Hard'); await wait(300); await shot(h, '3-lobby');
    await h.click('#start'); const seen = new Set(); let reloaded = false, shots = 0;
    for (let k = 0; k < 400; k++) {
      const g = await G(h); assert.equal(g.sum, g.buy);
      for (const p of [A, B]) {
        const rb = await p.$('[data-do=rebuy]'); if (rb) { p.rb = 1; await rb.click({ timeout: 1000 }).catch(() => { }); }
        const m = await p.$('.phone.myturn .acts'); if (!m) continue;
        if (shots < 2) { shots++; await shot(p, '4-am-zug-' + shots); await shot(h, '5-tisch-' + shots); }
        const mine = await p.$$eval('.mine .card', c => c.map(x => x.getAttribute('aria-label'))); assert.equal(mine.length, 2); seen.add(p.who);
        const r = await p.$('[data-do="act:raise"]'), t = k % 3 === 0 && r ? r : await p.$('[data-do="act:check"],[data-do="act:call"]');
        if (t === r && r) await p.click('.sizes .btn:nth-child(3)', { timeout: 800 }).catch(() => { });
        await t.click({ timeout: 1500 }).catch(() => { });
      }
      if (g.ph === 'done' && !h.sd && await h.$('.hole.show')) { h.sd = 1; await shot(h, '6-showdown'); await shot(A, '6-showdown-handy'); }
      if (g.hand >= 3 && !reloaded && g.ph !== 'done') { reloaded = true; // beide Seiten neu laden: Spiel muss weitergehen
        await A.reload(); await A.fill('#jname', 'Anna'); await A.fill('#jcode', code); await A.click('text=Beitreten'); await A.waitForSelector('.phone', { timeout: 15000 });
        if (which === 'room') pres.delete('ipad'); await h.reload(); await h.click('text=fortsetzen'); await h.waitForSelector('.table'); const g2 = await G(h); assert.equal(g2.hand, g.hand);
        await B.waitForFunction(() => POKER.C.st === 'on', null, { timeout: 25000 }); console.log('Neu laden überstanden in Hand', g.hand); }
      if (g.hand >= 5) break; await wait(120);
    }
    const g = await G(h); if (g.hand < 5) { await shot(h, 'x-host'); await shot(A, 'x-anna'); await shot(B, 'x-ben'); console.log(JSON.stringify({ g, a: await A.evaluate(() => ({ st: POKER.C.st, q: POKER.C.q, tk: POKER.C.S.tk, turn: POKER.C.S.turn })), h: await h.evaluate(() => ({ tk: POKER.H.G.tk, on: POKER.H.on, cl: POKER.H.G.clients, due: POKER.H.due, now: Date.now() })) })); } assert(g.hand >= 5, 'nur Hand ' + g.hand); assert.equal(seen.size, 2);
    await h.click('[data-do=menu]'); await h.click('dialog [data-do=hist]'); await h.click('summary >> nth=0'); await wait(200); await shot(h, '7-verlauf'); await h.click('[data-do=close]');
    await h.click('[data-do=menu]'); await h.click('dialog [data-do=settle]'); await shot(h, '8-abrechnung');
    if (which === 'relay') { const via = async p => p.evaluate(() => POKER.C.via.join()); assert.equal(await via(B), '1'); assert.deepEqual(leaks, [], 'Unverschlüsseltes beim Vermittler'); assert(relayed > 0); console.log('Wege: Anna', await via(A), '/ Ben', await via(B), '; vermittelt', Math.round(relayed / 1024), 'KB, alles verschlüsselt'); }
    if (which === 'room') { assert(!/"hole"|"deck"/.test(wire)); console.log('größte Präsenz', big, 'Byte; gesichert:', (await h.evaluate(() => Object.keys(__docs))).join(' ')); }
  } else if (which === 'chips') {
    const h = await page({ viewport: { width: 820, height: 1180 } }, 'ipad'); await h.click('text=Chip Bank');
    for (const n of ['Anna', 'Ben', 'Cem', 'Dana', 'Eli', 'Finn', 'Gül', 'Hugo', '<b>Ida']) { await h.fill('#pname', n); await h.press('#pname', 'Enter'); }
    await wait(300); await shot(h, '1-lobby'); await h.click('#start'); let done = 0;
    for (let k = 0; k < 160 && done < 4; k++) {
      const g = await G(h); assert.equal(g.sum, g.buy); await h.setViewportSize([{ width: 820, height: 1180 }, { width: 390, height: 780 }, { width: 1180, height: 820 }][done % 3]);
      if (g.pend === 'award') { const n = await h.$$('.potpick .row:has([data-do^=pick])'); for (let i = 0; i < n.length; i++) { const x = `[data-do^="pick:${i}:"]`; if (!await h.$(x + '[aria-pressed=true]')) await h.click(x); } await shot(h, '3-gewinner-' + done); await h.click('[data-do=award]'); done++; await wait(150); await shot(h, '4-ergebnis-' + done); }
      else if (g.turn >= 0) { if (k % 9 === 8) await h.click('.sizes .btn:last-child'); await h.click(k % 9 === 8 && await h.$('[data-do="act:raise"]') ? '[data-do="act:raise"]' : k % 5 === 4 && await h.$('[data-do="act:fold"]') ? '[data-do="act:fold"]' : '[data-do="act:check"],[data-do="act:call"]'); if (k === 4) { await wait(100); await shot(h, '2-tisch'); const a = await h.evaluate(() => POKER.H.G.rec.acts.length); await h.click('[data-do=undo]'); assert.equal(await h.evaluate(() => POKER.H.G.rec.acts.length), a - 1); } }
      else if (g.ph === 'done') { if (await h.$('[data-do=next]')) await h.click('[data-do=next]'); else { console.log('Tisch zu Ende'); break; } }
      else await wait(200);
    }
    assert(done > 0); await h.click('[data-do=menu]'); await h.click('dialog [data-do=settle]'); await shot(h, '5-abrechnung');
    assert.equal(await h.evaluate(() => document.querySelectorAll('.nm b').length), 0); console.log(done, 'Pots ausgezahlt');
  } else {
    const p = await page(ph, 'solo'); await p.click('text=Allein gegen Bots'); await p.click('[data-do="solo:cards"]'); let n = 0;
    for (let k = 0; k < 160; k++) { const rb = await p.$('[data-do=rebuy]'); if (rb) await rb.click().catch(() => { }); const g = await G(p); if (g.hand >= 3) break; const c = await p.$('.myturn [data-do="act:check"],.myturn [data-do="act:call"]'); if (c) { if (!n++) await shot(p, '1-zug'); await c.click({ timeout: 1000 }).catch(() => { }); } await wait(150); }
    console.log(JSON.stringify(await G(p))); assert((await G(p)).hand >= 3); await p.click('[data-do=home], [data-do=solomenu]'); await shot(p, '2-menue');
  }
  assert.deepEqual(errs, []); console.log('ok', which); await br.close(); ps && ps.close && process.exit(0); process.exit(0);
})().catch(e => { console.error(which, 'FEHLER', e.message, e.stack.split('\n')[1]); process.exit(1); });
