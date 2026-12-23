/* Rendert das Titelbild aus der 3D-Bar: node tools/raum/titelbild.js [breite] [höhe] -> bilder/bar.png oder bar-hoch.png (danach als webp speichern). Braucht playwright. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..'), W = +process.argv[2] || 1400, H = +process.argv[3] || 1400;
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', woff2: 'font/woff2' };

/* Skaper-Karten genau so, wie die App sie zeichnet */
function drawCards() {
  const sym = document.querySelector('svg').outerHTML, logo = document.querySelector('.brand .logo').outerHTML, list = [['A', 0], ['K', 1], ['Q', 2], ['J', 3]].map(([r, s]) => `<span class="card ${s === 1 || s === 2 ? 'r' : ''}"><b>${r}</b><svg><use href="#s${s}"/></svg>${logo}</span>`).join('');
  document.body.innerHTML = sym + '<div class="scene" style="background:none;container-type:normal;position:static;display:flex;gap:10px;padding:10px">' + list + '</div>';
  document.querySelectorAll('.card').forEach(c => { c.style.cssText = '--w:150px;position:relative;left:0;top:0;box-shadow:none;border-radius:0'; });
}

async function buildScene(cards) {
  window.POKER_STEP = 1; await Table3D.load();
  document.body.innerHTML = '<div id="v3" style="position:fixed;inset:0"></div>';
  const T = THREE, P = { id: 't', h: 1, tk: 1, ph: 'play', turn: -1, v2: 'deck', sh: 'duel', wi: 1, r: 0, s: [6, 8, 3, 4, 7, 5].map((k, i) => ({ i: 's' + i, n: '', sk: k, p: 1, u: 0, g: 0 })) };
  const V = Table3D.View(document.querySelector('#v3'), { tag: () => ({ cls: '', html: '' }), targets: () => [] });
  V.sync(P); V.skip(3); const sc = V.st.sc, c = V.st.cam;
  document.querySelector('.tags3').style.display = 'none';
  window.V = V; window.shoot = (x, y, z, ax, ay, az, f) => { c.fov = f; c.position.set(x, y, z); c.lookAt(ax, ay, az); c.updateProjectionMatrix(); c.updateMatrixWorld(); V.st.render(); };
  const F = [...V.figs.values()]; for (const i of [0, 1, 5]) { F[i].root.position.y = -9; }
  /* Kartenfächer */
  const g = new T.Group(); g.position.set(0, .815, .66); sc.add(g);
  for (let i = 0; i < cards.length; i++) {
    const im = new Image(); im.src = cards[i]; await im.decode();
    const t = new T.CanvasTexture(im); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16;
    const m = new T.Mesh(new T.PlaneGeometry(.2, .28), new T.MeshStandardMaterial({ map: t, color: '#9c9c9c', roughness: .8, envMapIntensity: .35 })), pv = new T.Group();
    m.castShadow = m.receiveShadow = true; m.position.y = .3; pv.rotation.set(-Math.PI / 2, 0, (1.5 - i) * .3); pv.position.set(0, i * .004, .26); pv.add(m); g.add(pv);
  }
  /* Chips */
  const canvas = draw => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; draw(cv.getContext('2d')); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t; };
  const top = col => canvas(x => { x.fillStyle = '#fff6e2'; x.fillRect(0, 0, 256, 256); x.fillStyle = col; for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(128, 128); x.arc(128, 128, 128, i * .785, i * .785 + .45); x.fill(); } x.beginPath(); x.arc(128, 128, 88, 0, 7); x.fill(); x.strokeStyle = '#fff6e2'; x.lineWidth = 7; x.beginPath(); x.arc(128, 128, 66, 0, 7); x.stroke(); });
  const side = col => canvas(x => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#fff6e2' : col; x.fillRect(i * 16, 0, 16, 256); } });
  const M = {}, geo = new T.CylinderGeometry(.052, .052, .0125, 40);
  for (const k of ['#ca693f', '#1d5c6b', '#d79a3c']) { const o = { color: '#a8a8a8', roughness: .55, envMapIntensity: .5 }, t = top(k); M[k] = [new T.MeshStandardMaterial({ map: side(k), ...o }), new T.MeshStandardMaterial({ map: t, ...o }), new T.MeshStandardMaterial({ map: t, ...o })]; }
  for (const [x, z, n, k] of [[-.44, .42, 7, '#ca693f'], [-.33, .53, 4, '#1d5c6b'], [-.5, .56, 3, '#d79a3c'], [.36, .5, 6, '#1d5c6b'], [.47, .44, 9, '#ca693f'], [.42, .6, 2, '#d79a3c']])
    for (let i = 0; i < n; i++) { const m = new T.Mesh(geo, M[k]); m.castShadow = m.receiveShadow = true; m.position.set(x + Math.sin(i * 5) * .003, .8075 + i * .0132, z + Math.cos(i * 3) * .003); m.rotation.y = i * 1.3; sc.add(m); }
}

function finish() {
  V.skip(.02); for (const i of [0, 1, 5]) [...V.figs.values()][i].root.position.y = -9;
  V.figs.forEach(f => { f.face.lid = .12; f.mimic(1, 1); }); // Augen auf
  V.st.sc.traverse(o => { if (o.name === 'raum') o.visible = true; });
  const asp = innerWidth / innerHeight, tall = asp < 1;
  if (tall) shoot(0, 1.8, 2.75, 0, 1.14, -.4, 2 * Math.atan(Math.tan(.475) / asp) * 57.296); else shoot(0, 1.66, 2.3, 0, 1.03, -.4, 2 * Math.atan(Math.tan(.56) / asp) * 57.296);
}

(async () => {
  const srv = http.createServer((q, r) => fs.readFile(root + q.url.split(/[?#]/)[0], (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[q.url.split('.').pop()] || 'application/octet-stream' }); r.end(d); }));
  await new Promise(r => srv.listen(0, r));
  const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), url = `http://localhost:${srv.address().port}/index.html`;
  const q = await br.newPage({ viewport: { width: 700, height: 500 }, deviceScaleFactor: 2 }); await q.goto(url); await q.evaluate(drawCards); await q.waitForTimeout(500);
  const cards = []; for (const c of await q.$$('.card')) cards.push('data:image/png;base64,' + (await c.screenshot()).toString('base64'));
  const p = await br.newPage({ viewport: { width: 240, height: 240 } }); p.on('pageerror', e => console.log('Fehler', e.message)); await p.goto(url);
  await p.evaluate(buildScene, cards); await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(400); await p.evaluate(finish); await p.screenshot({ path: root + '/bilder/' + (W < H ? 'bar-hoch' : 'bar') + '.png' }); process.exit(0);
})().catch(e => { console.log(e.message.slice(0, 500)); process.exit(1); });
