/* Blackjack und Liar's Table im Browser: iPad, zwei Handys, Bots, über einen eigenen verschlüsselten Vermittler.
   Aufruf: node test/games.e2e.js [bj|deck|dice] ; braucht playwright, aedes und ws. Bei "deck" zielt Anna durch Bewegen, Ben durch Wischen. */
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), ws = require('ws');
const root = path.join(__dirname, '..'), which = process.argv[2] || 'bj', out = process.env.SHOTS, T = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2' };
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = http.createServer((q, r) => fs.readFile(root + q.url.split(/[?#]/)[0], (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[q.url.split('.').pop()] || 'text/plain' }); r.end(d); })); await new Promise(r => srv.listen(0, r));
  const broker = require('aedes')(), hs = http.createServer(), leaks = []; await new Promise(r => hs.listen(0, r));
  new ws.WebSocketServer({ server: hs, handleProtocols: () => 'mqtt' }).on('connection', c => broker.handle(ws.createWebSocketStream(c)));
  broker.on('publish', p => { if (p.topic.startsWith('pokerrunde/')) { const o = JSON.parse(p.payload); if (o.s || o.q || o.c || o.n) leaks.push(o); } });
  const url = `http://localhost:${srv.address().port}/index.html`, br = await chromium.launch(), errs = [];
  async function page(opt, who) {
    const p = await (await br.newContext(Object.assign({ locale: 'de-DE' }, opt))).newPage(); p.who = who; p.on('pageerror', e => errs.push(who + ': ' + e.message));
    await p.addInitScript(r => {
      window.POKER_RELAYS = ['ws://localhost:' + r]; window.POKER_SPEED = 7; delete window.RTCPeerConnection; delete window.webkitRTCPeerConnection; window.__asked = 0;
      if (window.DeviceOrientationEvent) DeviceOrientationEvent.requestPermission = async () => { window.__asked++; return 'granted'; };
    }, hs.address().port);
    p.point = deg => p.evaluate(d => { for (let k = 0; k < 14; k++) dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: ((-d % 360) + 360) % 360, beta: 25, gamma: 0 })); }, deg);
    await p.goto(url); return p;
  }
  const shot = (p, n) => out && p.screenshot({ path: `${out}/${which}-${n}.png` });
  const h = await page({ viewport: { width: 1180, height: 820 } }, 'ipad');
  await h.click(`.mode:has-text("${which === 'bj' ? 'Blackjack' : "Liar's Table"}")`); await h.waitForSelector('.link.on', { timeout: 15000 }); const code = await h.textContent('.bigcode');
  if (which === 'dice') { await h.selectOption('#c_play', 'dice'); await h.selectOption('#c_shoot', 'classic'); }
  const A = await page(devices['iPhone 13'], 'Anna'), B = await page(devices['iPhone 13'], 'Ben'), ph = [A, B];
  for (const p of ph) { await p.fill('#jname', p.who); await p.fill('#jcode', code); await p.click('text=Beitreten'); await p.waitForSelector('text=Du sitzt am Tisch', { timeout: 15000 }); }
  await h.click('text=+ Bot Medium'); if (which !== 'bj') await h.click('text=+ Bot Hard');
  if (which === 'deck') { // Platz tauschen, dann richtet Anna das Zielen ein: 200 Grad ist ihre Richtung zum iPad
    const names = () => h.evaluate(() => POKER.H.G.seats.map(s => s.name)), a = await names();
    await h.click('[data-do^="up:"] >> nth=1'); const b = await names(); assert.deepEqual(b, [a[0], a[2], a[1], a[3]]);
    await A.click('text=Zielen durch Bewegen einrichten'); await A.click('text=Bewegung einschalten');
    for (let k = 0; k < 4; k++) { await A.point(200); await wait(100); }
    await A.waitForSelector('[data-do=aimzero]'); await shot(A, 'einrichten'); await A.click('[data-do=aimzero]'); assert.equal(await A.evaluate(() => window.__asked), 1);
  }
  await wait(200); await shot(h, 'lobby'); await h.click('#start');
  let reloaded = 0, aimed = 0, swiped = 0, warned = 0, acts = 0, last = 0, stamp = 0; const t0 = Date.now(), seen = {};
  while (Date.now() - t0 < 60000) {
    const g = await h.evaluate(() => { const G = POKER.H.G; return { ph: G.ph, hand: G.hand, games: G.games, tk: G.tk }; }); if (g.tk !== last) { last = g.tk; stamp = Date.now(); } if (Date.now() - stamp > 12000) throw Error('hängt seit 12 s in ' + g.ph);
    if (out && !seen[g.ph]) { seen[g.ph] = 1; await wait(150); await shot(h, 'tisch-' + g.ph); }
    if (which === 'bj' ? g.hand >= 5 : g.games >= 2) break; // ein Spiel bis zum Sieg, das nächste läuft an
    if (g.ph === 'done' && which !== 'bj') { await shot(A, 'sieg'); await h.click('[data-do=next]').catch(() => { }); await wait(200); continue; }
    for (const p of ph) {
      if (await p.$('.phone.alarm')) { if (!warned++) await shot(p, 'bedroht'); }
      if (!await p.$('.phone.myturn')) continue;
      const c = async s => { const e = await p.$(s); if (!e || await e.isDisabled().catch(() => true)) return false; return e.click({ timeout: 1500 }).then(() => true, () => false); };
      if (out && !seen[p.who + g.ph]) { seen[p.who + g.ph] = 1; await shot(p, p.who + '-' + g.ph); }
      if (which === 'bj') {
        if (await p.$('[data-do=bet]')) { await c('[data-do^=chip] >> nth=1'); await c('[data-do=bet]'); acts++; }
        else if (await c(acts++ % 4 === 1 ? '[data-do="g:double"]' : '[data-do="g:stand"]')) continue; else await c('[data-do="g:hit"]');
      } else if (await p.$('#aim')) {
        if (p === A) {
          const ids = await p.$$eval('.tg', l => l.map(b => [b.dataset.id, +b.dataset.a])); if (!ids.length) continue; const [id, a] = ids[aimed % ids.length];
          await p.point(200 + a); await p.waitForFunction(id => POKER.C.S.aim === id || !document.querySelector('#aim'), id, { timeout: 5000 }); if (!aimed++) await shot(p, 'zielt');
          await p.point(200 + 180); assert(await p.evaluate(() => !document.querySelector('#fire') || document.querySelector('#fire').disabled), 'hinter mir sitzt niemand'); await p.point(200 + a);
        } else { const l = await p.$$('.tg'); if (l.length) await l[l.length - 1].click({ timeout: 1000 }).catch(() => { }); await wait(500); swiped++; }
        await c('#fire'); acts++;
      } else if (await c('[data-do=fire]')) acts++;
      else if (acts % 3 === 2 && await c('[data-do="g:call"]')) acts++;
      else if (await c('.pickc:not(.on)')) { await c('[data-do=lay]'); acts++; } else if (await c('[data-do=bid]')) acts++; else if (await c('[data-do="g:call"]')) acts++;
    }
    if (which !== 'bj' && acts >= 4 && !reloaded) { // Handy und iPad mitten im Spiel neu laden
      reloaded = 1; await h.reload(); await h.click('text=fortsetzen'); await h.waitForSelector('.table');
      await B.reload(); await B.waitForSelector('.phone.g, #jcode'); if (await B.$('#jcode')) { await B.fill('#jname', 'Ben'); await B.fill('#jcode', code); await B.click('text=Beitreten'); }
      await B.waitForSelector('.phone.g', { timeout: 15000 }); console.log(which, 'Neu laden überstanden');
    }
    await wait(40);
  }
  const G = await h.evaluate(() => POKER.H.G); console.log(which, 'Runden', G.hand, 'Spiele', G.games || '-', 'Züge', acts, 'gezielt', aimed, 'gewischt', swiped, 'gewarnt', warned);
  assert(which === 'bj' ? G.hand >= 5 : G.games >= 2, 'kein Sieger, zuletzt ' + G.ph); if (which === 'deck') assert(aimed > 0, 'nie durch Bewegen gezielt');
  await h.click('[data-do=menu]'); await h.click('dialog [data-do=hist]'); await h.click('summary >> nth=0'); await shot(h, 'verlauf'); await h.click('[data-do=close]');
  await h.click('[data-do=menu]'); await h.click('dialog [data-do=settle]'); await shot(h, 'abrechnung');
  assert.deepEqual(errs, []); assert.deepEqual(leaks, []); console.log('ok', which); process.exit(0);
})().catch(e => { console.error(which, 'FEHLER', e.message.slice(0, 500), e.stack.split('\n').find(l => /games.e2e.js:/.test(l))); process.exit(1); });
