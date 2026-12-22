/* Liar's Table in 3D: ein Raum für iPad (Blick von außen) und Handy (Blick vom eigenen Platz).
   Die Ansicht spielt nur den öffentlichen Stand nach, Regeln und Treffer entscheidet allein der Host. */
(function () {
  const TR = 1.12, SR = 1.72, TY = .8, EYE = 1.5, D = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const SPEED = () => window.POKER_SPEED || 1, calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  let T, ready, tex, able;

  /* ---- Laden: three.js erst, wenn es gebraucht wird ---- */
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  function can() { if (able === undefined) { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); able = !!g; const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch { able = false; } } return able; }
  const wanted = () => Store.get('3d', true) && can();
  const load = () => ready = ready || (async () => { if (!window.THREE) await script('vendor/three.min.js'); T = THREE; await textures(); return true; })().catch(() => { able = false; return false; });

  async function textures() {
    const sym = document.querySelector('#logo'), svg = (ow, disc, star) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-500 -500 1000 1000">${sym.innerHTML.replace(/var\(--ow,\d+\)/g, ow).replace(/var\(--disc,[^)]+\)/g, disc).replace(/var\(--star,[^)]+\)/g, star)}</svg>`;
    const img = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'data:image/svg+xml,' + encodeURIComponent(s); });
    const [dark, light] = await Promise.all([img(svg(30, 'none', '#0b1f26')), img(svg(26, '#1d4a55', '#fff5dc')), Promise.all(['700 40px "Barlow Condensed"', '700 40px "Space Grotesk"'].map(f => document.fonts.load(f))).catch(() => { })]);
    const make = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
    const star = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = i % 4 === 0 ? r : i % 4 === 2 ? r * .46 : r * .2; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } g.fill(); };
    tex = {
      back: make(256, 358, (g, w, h) => { g.fillStyle = '#fff8e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#0e2932'; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 16); g.fill(); if (light) g.drawImage(light, 24, (h - 208) / 2, 208, 208); }),
      face: [0, 1, 2, 3].map(c => make(256, 358, (g, w, h) => { g.fillStyle = '#fff8e8'; g.fillRect(0, 0, w, h); g.fillStyle = c === 3 ? '#b8401c' : '#0b1f26'; if (dark) g.drawImage(dark, 44, 92, 190, 190); if (c === 3) star(g, 46, 54, 36); else { g.font = '700 100px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.fillText('QKA'[c], 44, 92); } g.font = '700 44px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.fillText(Liar.RANK[c], w / 2, h - 24); })),
      pip: [0, 1, 2, 3, 4, 5, 6].map(d => make(96, 96, (g, w) => { g.fillStyle = '#fff8e8'; g.fillRect(0, 0, w, w); g.fillStyle = '#0b1f26'; if (d === 0) return star(g, 48, 48, 40); const P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[d]; P.forEach(i => { g.beginPath(); g.arc(24 + i % 3 * 24, 24 + (i / 3 | 0) * 24, 10, 0, 7); g.fill(); }); })),
      star: make(64, 64, (g) => { g.fillStyle = '#fff'; star(g, 32, 32, 31); }),
      glow: make(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }),
      felt: make(1024, 1024, (g) => { const r = g.createRadialGradient(512, 512, 60, 512, 512, 512); r.addColorStop(0, '#1f6170'); r.addColorStop(1, '#123f4a'); g.fillStyle = r; g.fillRect(0, 0, 1024, 1024); g.globalAlpha = .3; const l = light; if (l) g.drawImage(l, 212, 212, 600, 600); g.globalAlpha = 1; g.strokeStyle = '#e8b04b'; g.lineWidth = 5; g.beginPath(); g.arc(512, 512, 452, 0, 7); g.stroke(); }),
      shot: make(256, 256, (g) => { g.fillStyle = '#ffe9b0'; star(g, 128, 128, 126); g.rotate(0); g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 30, 0, 7); g.fill(); })
    };
  }

  /* ---- gemeinsame Teile ---- */
  const std = (c, r = .7, m = 0, x) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m, envMapIntensity: .6 }, x));
  const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  let cardGeo;
  function card(face) { // liegt in der xy-Ebene, Bild nach +z, Rückseite nach -z
    if (!cardGeo) { const w = .15, h = .21, r = .012, s = new T.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); cardGeo = new T.ShapeGeometry(s, 4); const p = cardGeo.attributes.position, u = cardGeo.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); cardGeo.shared = true; }
    const g = new T.Group(), f = new T.Mesh(cardGeo, new T.MeshStandardMaterial({ map: tex.face[face || 0], emissiveMap: tex.face[face || 0], emissive: '#fff', emissiveIntensity: .32, roughness: .6, envMapIntensity: .4 })), b = new T.Mesh(cardGeo, new T.MeshStandardMaterial({ map: tex.back, roughness: .6, envMapIntensity: .4 }));
    b.rotation.y = Math.PI; b.position.z = -.002; f.castShadow = b.castShadow = true; g.add(f, b); g.face = v => { f.material.map = f.material.emissiveMap = tex.face[v]; }; return g;
  }
  function gunModel() { // Lauf zeigt nach +z, Griff nach unten
    const g = new T.Group(), gold = std('#e8b04b', .28, .9), dark = std('#1c3d47', .35, .7), hole = std('#050c0f', .9), wood = std('#8a4526', .5);
    const cy = (a, b, h, m, x, y, z) => { const o = add(g, new T.CylinderGeometry(a, b, h, 20), m, x, y, z); o.rotation.x = Math.PI / 2; return o; };
    cy(.02, .023, .23, gold, 0, .035, .2); cy(.029, .029, .03, dark, 0, .035, .315); cy(.013, .013, .006, hole, 0, .035, .332); add(g, new T.RoundedBoxGeometry(.036, .03, .2, 3, .01), dark, 0, .008, .17); add(g, new T.RoundedBoxGeometry(.034, .085, .16, 3, .012), dark, 0, .02, .02); add(g, new T.ConeGeometry(.01, .022, 4), gold, 0, .066, .3);
    const drum = new T.Group(); drum.position.set(0, .028, .035); g.add(drum); const d = add(drum, new T.CylinderGeometry(.05, .05, .1, 24), gold); d.rotation.x = Math.PI / 2; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, h = add(drum, new T.CylinderGeometry(.0115, .0115, .104, 12), hole, Math.sin(a) * .031, Math.cos(a) * .031, 0); h.rotation.x = Math.PI / 2; }
    const gr = add(g, new T.RoundedBoxGeometry(.036, .13, .058, 4, .016), wood, 0, -.055, -.055); gr.rotation.x = .38; const tr = add(g, new T.TorusGeometry(.026, .005, 8, 20), gold, 0, -.02, .035); tr.rotation.y = Math.PI / 2; const hm = add(g, new T.RoundedBoxGeometry(.012, .04, .022, 2, .004), gold, 0, .07, -.055); hm.rotation.x = -.5;
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.drum = drum; g.hammer = hm; return g;
  }
  let handMat, dieGeo; const dieMat = {};
  function die(d, wild) { // d liegt oben
    if (!dieGeo) { dieGeo = new T.RoundedBoxGeometry(.075, .075, .075, 3, .014); dieGeo.shared = true; }
    const m = (n, hit) => { const k = n + (hit ? 'h' : ''); return dieMat[k] = dieMat[k] || new T.MeshStandardMaterial({ map: tex.pip[n], roughness: .45, envMapIntensity: .5, color: hit ? '#ffc95e' : '#fff', emissive: hit ? '#5a3a00' : '#000' }); };
    const o = new T.Mesh(dieGeo); o.castShadow = true; o.set = (d, w, hit) => { const s = [1, 2, 3, 4, 5, 6].filter(x => x !== d && x !== 7 - d), f = n => m(n === 1 && w ? 0 : n, hit); o.material = [f(s[0]), f(s[3]), f(d), f(7 - d), f(s[1]), f(s[2])]; }; o.set(d, wild); return o;
  }

  /* ---- Bühne: Licht, Raum, Tisch ---- */
  function stage(el, small) {
    const cv = document.createElement('canvas'); cv.className = 'cv3'; cv.setAttribute('aria-hidden', 'true'); el.prepend(cv);
    const R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = !window.POKER_LOW; R.shadowMap.type = T.PCFShadowMap;
    const q = { ratio: window.POKER_LOW ? .4 : Math.min(devicePixelRatio || 1, small ? 2 : 1.75) }; R.setPixelRatio(q.ratio);
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .05, 60); sc.background = new T.Color('#071820'); sc.add(cam);
    { const p = new T.PMREMGenerator(R), e = new T.Scene(); e.background = new T.Color('#12323c'); const b = (c, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); }; b(new T.Color('#fff0cf').multiplyScalar(6), 0, 5, 0, 3, 3); b(new T.Color('#e8b04b').multiplyScalar(2), 5, 1, 2, 2, 4); b(new T.Color('#4fb2c4').multiplyScalar(2), -5, 1, -2, 2, 4); sc.environment = p.fromScene(e, .03).texture; p.dispose(); }
    sc.add(new T.HemisphereLight('#9fd3de', '#3a2216', .75));
    const sp = new T.SpotLight('#ffe2ad', 60, 14, .82, .55, 1.7); sp.position.set(.3, 4.6, .4); sp.target.position.set(0, .8, 0); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -.0006; sp.shadow.normalBias = .02; sp.shadow.radius = 4; sp.shadow.camera.near = 1; sc.add(sp, sp.target);
    const rim = new T.DirectionalLight('#59b9cb', .9); rim.position.set(-4, 3, -5); const rim2 = new T.DirectionalLight('#ca693f', .7); rim2.position.set(5, 2, 4); sc.add(rim, rim2);
    const size = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }; const ro = new ResizeObserver(size); ro.observe(el); size();
    /* Läuft das Gerät langsam, wird zuerst die Auflösung und dann der Schatten zurückgenommen. */
    let slow = 0, n = 0; const pace = dt => { slow += dt; if (++n < 45) return; const a = slow / n; slow = n = 0; if (a > .036 && !window.POKER_LOW) { if (q.ratio > 1) { q.ratio = Math.max(1, q.ratio - .4); R.setPixelRatio(q.ratio); size(); } else if (R.shadowMap.enabled && a > .05) { R.shadowMap.enabled = false; sp.castShadow = false; sc.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); } } };
    return { el, cv, R, sc, cam, sp, pace, free() { ro.disconnect(); sc.traverse(o => { if (o.geometry && !o.geometry.shared) o.geometry.dispose(); }); R.dispose(); R.forceContextLoss && R.forceContextLoss(); cv.remove(); } };
  }
  function sky(sc) { // Sternenhimmel mit goldener Umlaufbahn wie im Banner
    const n = 700, p = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, y = Math.random() * 1.15 - .15, r = Math.sqrt(1 - Math.min(1, y * y)), b = .25 + Math.random() ** 3 * .75; p.set([Math.cos(a) * r * 26, y * 26, Math.sin(a) * r * 26], i * 3); c.set([b, b * .98, b * .9], i * 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); sc.add(new T.Points(g, new T.PointsMaterial({ size: .32, map: tex.star, vertexColors: true, transparent: true, depthWrite: false, fog: false })));
    const o = new T.Group(); o.rotation.set(.32, 0, .16); o.position.y = 3.2; sc.add(o); const ring = add(o, new T.TorusGeometry(13, .05, 8, 160), new T.MeshBasicMaterial({ color: '#e8b04b', fog: false })); ring.rotation.x = Math.PI / 2;
    const pl = add(o, new T.SphereGeometry(.42, 24, 16), new T.MeshBasicMaterial({ color: '#fff5dc', fog: false })), gl = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: '#e8b04b', transparent: true, depthWrite: false, fog: false })); gl.scale.setScalar(4.4); pl.add(gl);
    return t => { const a = t * .05 + 2.4; pl.position.set(Math.cos(a) * 13, 0, Math.sin(a) * 13); };
  }
  function room(sc) {
    const fl = add(sc, new T.CircleGeometry(6.2, 72), std('#17333c', .5, .15)); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
    const gold = std('#e8b04b', .3, .85), flat = (r, w, y = .004) => { const m = add(sc, new T.RingGeometry(r, r + w, 96), gold, 0, y, 0); m.rotation.x = -Math.PI / 2; return m; }; flat(2.45, .03); flat(5.2, .05);
    /* Theke rundum mit Flaschen */
    const wall = add(sc, new T.CylinderGeometry(6, 6, 1.15, 72, 1, true), std('#123944', .75, 0, { side: T.DoubleSide }), 0, .575, 0); wall.receiveShadow = true; const top = add(sc, new T.TorusGeometry(6, .07, 10, 120), gold, 0, 1.17, 0); top.rotation.x = Math.PI / 2;
    const N = 54, bt = new T.InstancedMesh(new T.LatheGeometry([[0, 0], [.09, 0], [.095, .02], [.095, .26], [.03, .36], [.028, .47], [.036, .475], [.036, .5], [0, .5]].map(p => new T.Vector2(...p)), 14), std('#fff', .16, .1, { envMapIntensity: 1.1 }), N), o = new T.Object3D(), cs = ['#ca693f', '#e8b04b', '#2a7180', '#6e8f4f', '#7a2f2a', '#d9cfb4'];
    for (let i = 0; i < N; i++) { const a = (i + Math.floor(i / 6) * 1.6) / (N + 14) * 6.283; o.position.set(Math.sin(a) * 5.95, 1.19, Math.cos(a) * 5.95); o.scale.set(1, .8 + (i * 7 % 5) * .1, 1); o.updateMatrix(); bt.setMatrixAt(i, o.matrix); bt.setColorAt(i, new T.Color(cs[i * 5 % 6])); } sc.add(bt);
    /* Tisch */
    const t = add(sc, new T.CylinderGeometry(TR - .05, TR - .05, .05, 72), std('#fff', .95, 0, { map: tex.felt }), 0, TY - .025, 0); t.material = [std('#123f4a'), std('#fff', .95, 0, { map: tex.felt }), std('#123f4a')]; t.receiveShadow = true; const e = add(sc, new T.TorusGeometry(TR, .06, 14, 96), std('#6b3620', .42), 0, TY - .025, 0); e.rotation.x = Math.PI / 2; e.castShadow = e.receiveShadow = true; const g2 = add(sc, new T.TorusGeometry(TR - .062, .009, 8, 96), gold, 0, TY + .012, 0); g2.rotation.x = Math.PI / 2; const leg = add(sc, new T.CylinderGeometry(.17, .42, TY - .06, 36), std('#0e2932', .5), 0, (TY - .06) / 2, 0); leg.castShadow = true;
    /* Lampe: das Skaper-Zeichen aus drei Bahnen */
    const l = new T.Group(); l.position.y = 2.95; sc.add(l); ['#e8b04b', '#ca693f', '#e8b04b'].forEach((c, i) => { const h = new T.Group(); h.rotation.y = i * Math.PI / 3; const r = add(h, new T.TorusGeometry(.5, .014, 8, 72), std(c, .3, .8, { emissive: c, emissiveIntensity: .55 })); r.scale.y = .34; r.rotation.x = .25; l.add(h); }); const s = new T.Sprite(new T.SpriteMaterial({ map: tex.star, color: '#fff2cf', transparent: true, depthWrite: false })); s.scale.setScalar(.42); const gl = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color: '#ffdf9e', transparent: true, opacity: .55, depthWrite: false })); gl.scale.setScalar(1.7); l.add(s, gl);
    return t => { l.rotation.y = t * .25; };
  }
  function sparks(sc) {
    const n = 220, p = new Float32Array(n * 3).fill(-99), c = new Float32Array(n * 3), v = [], g = new T.BufferGeometry(); let k = 0; for (let i = 0; i < n; i++) v.push({ x: 0, y: 0, z: 0, l: 0, g: 0 }); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3));
    const m = new T.Points(g, new T.PointsMaterial({ size: .1, map: tex.star, vertexColors: true, transparent: true, depthWrite: false })); m.frustumCulled = false; sc.add(m); const C = ['#e8b04b', '#fff5dc', '#ca693f', '#59b9cb'].map(x => new T.Color(x));
    return { burst(o, num, sp, up, gr, life) { for (let i = 0; i < num; i++) { const j = k = (k + 1) % n, a = Math.random() * 6.283, y = Math.random() * 2 - 1, r = Math.sqrt(1 - y * y), s = sp * (.4 + Math.random() * .6); p.set([o.x, o.y, o.z], j * 3); const q = C[Math.random() * 4 | 0]; c.set([q.r, q.g, q.b], j * 3); Object.assign(v[j], { x: Math.cos(a) * r * s, y: y * s + up, z: Math.sin(a) * r * s, l: life * (.6 + Math.random() * .4), g: gr }); } },
      step(dt) { let any = 0; for (let i = 0; i < n; i++) { const q = v[i]; if (q.l <= 0) continue; any = 1; q.l -= dt; q.y -= q.g * dt; p[i * 3] += q.x * dt; p[i * 3 + 1] += q.y * dt; p[i * 3 + 2] += q.z * dt; if (q.l <= 0) p[i * 3 + 1] = -99; } if (any) { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; } } };
  }

  /* ---- Haltung einer Figur ---- */
  const v1 = () => new T.Vector3();
  function settle(f, dt, t) { // Arme weich zum Ziel, Atmen, Blinzeln, Ohren
    const k = 1 - Math.exp(-dt * (f.quick || 9)); for (const h of [f.R, f.L]) { h.at.lerp(h.to, k); h.finger.visible = !!h.point; f.solve(h, h.dir); }
    const b = Math.sin(t * 1.7 + f.k * 2); f.body.scale.y = 1 + b * .006; const z = (t * .9 + f.k * 1.37) % 3.7; const bl = z < .12 ? .12 : 1; for (const e of f.eyes) e.scale.y = mix(e.scale.y, bl, .6); f.ears.forEach((e, i) => { if (e.isGroup) e.rotation.x = Math.sin(t * 2.3 + i + f.k) * .06; });
  }
  const rest = (f, dice) => { f.R.point = f.L.point = false; f.R.dir = f.L.dir = null; if (dice) { f.R.to.set(-.2, .87, .56); f.L.to.set(.2, .87, .56); } else { f.R.to.set(-.27, .87, .55); f.L.to.set(.1, 1.0, .43); } };

  /* ================= Tischansicht ================= */
  function View(el, o) { // o: {me, tag(s,i,P)->{cls,html}, onTarget(id), onTap(id), targets(P)->[id], steer()->Grad oder null, tilt()}
    const st = stage(el, !!o.me), { sc, cam } = st, moon = sky(sc), lamp = room(sc), fx = sparks(sc), figs = new Map(), tags = document.createElement('div'); tags.className = 'tags3'; el.append(tags);
    const gun = gunModel(); sc.add(gun); const flash = new T.Sprite(new T.SpriteMaterial({ map: tex.shot, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); flash.scale.setScalar(.01); sc.add(flash); const fl = new T.PointLight('#ffcf7a', 0, 6, 1.6); sc.add(fl);
    const halo = add(sc, new T.RingGeometry(.4, .47, 48), new T.MeshBasicMaterial({ color: '#e8b04b', transparent: true, opacity: .9, side: T.DoubleSide })); halo.rotation.x = -Math.PI / 2; halo.position.y = .012;
    const mark = card(0); sc.add(mark); mark.visible = false; const stand = add(sc, new T.RoundedBoxGeometry(.17, .025, .06, 3, .01), std('#e8b04b', .3, .85), 0, TY + .02, 0); stand.visible = false;
    const pile = []; let P = null, n = 0, hand = -1, tk = -1, t = 0, last = performance.now(), dead = false, evt = null, target = null, spin = 0, shook = 0, kick = 0, busy = 0;
    const look = { yaw: 0, pitch: 0, to: null, vy: 0, touch: -99 }, orb = { az: 0, el: 34 * D, d: 1, az0: null, touch: -99 }, camPos = v1(), camAt = v1(), a = v1(), b = v1(), c = v1(), fw = v1(), q = new T.Quaternion(); let first = true;
    const ang = i => i / n * 6.283185, seatPos = (i, r = SR) => v1().set(-Math.sin(ang(i)) * r, 0, Math.cos(ang(i)) * r), idx = id => P.s.findIndex(s => s.i === id), meI = () => o.me ? idx(o.me()) : -1;
    const headAt = f => f.head.getWorldPosition(v1()).add(a.set(0, .12, 0)); const cnt = s => { let k = 5; for (let m = s.u || 0; m; m &= m - 1) k--; return k; };

    function seatUp(s, i) {
      let f = figs.get(s.i); const k = (s.sk || 0) % 9; if (f && f.k !== k) { sc.remove(f.root); f.free(); f.tagEl.remove(); figs.delete(s.i); f = null; }
      if (!f) {
        f = Figures.build(k); f.id = s.i; sc.add(f.root); f.st = 'idle'; f.t0 = 0; f.gone = 0;
        const ch = new T.Group(); f.root.add(ch); const cu = add(ch, new T.CylinderGeometry(.3, .32, .09, 32), std('#ca693f', .8), 0, .47, 0), lg = add(ch, new T.CylinderGeometry(.05, .2, .44, 20), std('#0e2932', .5), 0, .22, 0), bk = add(ch, new T.CylinderGeometry(.36, .36, .34, 32, 1, true, Math.PI * .68, Math.PI * .64), std('#ca693f', .8, 0, { side: T.DoubleSide }), 0, .72, .02); cu.castShadow = lg.castShadow = bk.castShadow = true; Figures.bake(ch);
        f.fan = new T.Group(); f.body.add(f.fan); f.cards = [0, 1, 2, 3, 4].map(() => { card(0); const c = new T.Mesh(cardGeo, handMat = handMat || new T.MeshStandardMaterial({ map: tex.back, roughness: .6, envMapIntensity: .4, side: T.DoubleSide })); c.castShadow = true; f.fan.add(c); return c; }); // beidseitig Rückseite: niemand kennt die Karten
        f.cup = new T.Group(); f.root.add(f.cup); const cp = add(f.cup, new T.CylinderGeometry(.1, .135, .2, 28, 1, true), std('#8a4526', .55, 0, { side: T.DoubleSide }), 0, .1, 0), tp = add(f.cup, new T.CylinderGeometry(.1, .1, .012, 28), std('#8a4526', .55), 0, .2, 0), rg = add(f.cup, new T.TorusGeometry(.128, .01, 8, 32), std('#e8b04b', .3, .85), 0, .03, 0); rg.rotation.x = Math.PI / 2; cp.castShadow = tp.castShadow = true; Figures.bake(f.cup);
        f.dice = [0, 1, 2, 3, 4].map(j => { const d = die(j % 6 + 1, 1); f.root.add(d); d.visible = false; return d; }); f.tagEl = document.createElement('button'); f.tagEl.className = 'tag3'; f.tagEl.dataset.id = s.i; f.tagEl.addEventListener('click', e => { if (e.detail === 0) tapOn(s.i); }); tags.append(f.tagEl); figs.set(s.i, f);
      }
      f.i = i; f.s = s; f.root.position.copy(seatPos(i)); f.root.rotation.y = Math.PI - ang(i); return f;
    }
    function throwCards(f, k) { for (let j = 0; j < k; j++) { const c = card(0), from = f.L.hand.getWorldPosition(v1()); if (f.id === (o.me && o.me())) from.copy(cam.position).add(a.set(0, -.35, 0)); sc.add(c); const r = .1 + Math.random() * .2, an = Math.random() * 6.283; pile.push({ c, from, to: v1().set(Math.cos(an) * r, TY + .004 + pile.length * .004, Math.sin(an) * r), t0: t + j * .11, sp: Math.random() * 6.283, lift: null }); } }
    const clearPile = () => { for (const p of pile) sc.remove(p.c); pile.length = 0; };
    const set = (f, s) => { if (f && f.st !== s) { f.st = s; f.t0 = t; } };

    function sync(next) {
      const old = P; P = next; if (n !== P.s.length) { n = P.s.length; first = true; }
      P.s.forEach(seatUp); for (const [id, f] of figs) if (idx(id) < 0) { sc.remove(f.root); f.free(); f.tagEl.remove(); figs.delete(id); }
      if (old && old.id !== P.id) hand = tk = -1;
      const F = id => figs.get(id);
      if (P.h !== hand) { hand = P.h; clearPile(); shook = t; evt = null; for (const f of figs.values()) { f.said = 0; if (f.s.p && f.gone) { f.ghost(false); f.gone = 0; } set(f, 'idle'); f.t0 = t; } }
      for (const f of figs.values()) { if (!f.s.p && !(P.ph === 'bang' && P.bang.hit && P.bang.t === f.id) && !f.gone) { f.gone = 2; f.ghost(true); } if (f.s.p && f.gone) { f.gone = 0; f.ghost(false); } }
      if (P.tk !== tk) { const fresh = tk !== -1; tk = P.tk;
        if (P.v2 === 'deck') { let have = pile.length, must = P.s.reduce((k, s) => k + (s.p || P.ph !== 'play' ? 5 - cnt(s) : 0), 0); if (P.lp && must > have) { if (fresh && must - have <= 3) { throwCards(F(P.lp.s), must - have); if (F(P.lp.s)) set(F(P.lp.s), 'play'); } else while (pile.length < must) { throwCards([...figs.values()][0], 1); pile[pile.length - 1].t0 = -9; } } }
        else if (P.ph === 'play' && P.bid && fresh && F(P.bid.s)) set(F(P.bid.s), 'bid');
        if (P.ph === 'reveal') { evt = { k: 'reveal', t0: t }; const c = F(P.rv.call); set(c, 'call'); if (c) c.who = P.rv.by; set(F(P.rv.by), P.rv.ok ? 'proud' : 'caught'); if (P.rv.c) { while (pile.length < P.rv.c.length) { throwCards(F(P.rv.by) || [...figs.values()][0], 1); pile[pile.length - 1].t0 = -9; } const l = pile.slice(-P.rv.c.length); l.forEach((p, j) => { p.c.face(P.rv.c[j]); p.lift = { t0: t + .5 + j * .22, j, n: l.length, hit: P.rv.c[j] === P.r || P.rv.c[j] === 3 }; }); } }
        if (P.ph === 'bang') evt = { k: 'bang', t0: t, d: !fresh };
        if (P.ph === 'done') { evt = { k: 'done', t0: t, n: 0 }; for (const f of figs.values()) if (f.id === P.ch) set(f, 'win'); }
        if (P.ph === 'play' || P.ph === 'shoot') evt = null; if (P.ph !== 'reveal') for (const p of pile) if (p.lift && !p.off) p.off = t; target = undefined; }
      for (const f of figs.values()) { const g = o.tag(f.s, f.i, P); if (f.tagEl._c !== g.cls) f.tagEl.className = 'tag3 ' + (f.tagEl._c = g.cls); if (f.tagEl._h !== g.html) f.tagEl.innerHTML = f.tagEl._h = g.html; }
    }

    /* Bewegung jeder Figur für dieses Bild */
    function pose(f, dt) {
      const dice = P.v2 === 'dice', e = t - f.t0, me = f.i === meI(); f.root.visible = !me; f.quick = 9; rest(f, dice); let bz = 0, bx = 0, by = 0, yaw = 0, hy = 0, hp = 0, look = null;
      const shooter = P.sr === f.id && (P.ph === 'shoot' || P.ph === 'bang'), tgt = P.bang ? P.bang.t : P.aim;
      if (f.gone === 2) { f.R.to.set(-.32, .86, .24); f.L.to.set(.32, .86, .24); by = .12 + Math.sin(t * 1.4 + f.k) * .05; bz = -.14; f.body.rotation.z = Math.sin(t * .9 + f.k) * .06; }
      else if (P.ph === 'play' && P.turn === f.i) { look = v1().set(0, TY, 0); if (!dice) f.R.to.set(.02, 1.04, .46); }
      else if (P.ph === 'shoot' || P.ph === 'bang') { const w = figs.get(shooter ? tgt : P.sr); if (w) look = w.i === meI() ? cam.position.clone() : headAt(w); }
      else if (P.ph === 'play' && P.turn >= 0) { const w = [...figs.values()].find(x => x.i === P.turn); if (w) look = w.i === meI() ? cam.position.clone() : headAt(w); }
      if (f.st === 'play' && e < .9) { f.R.to.set(-.05, 1.0 - Math.sin(Math.min(1, e / .5) * 3.14) * .02, e < .25 ? .4 : .68); f.quick = 14; }
      if (f.st === 'bid' && e < 1.1) { f.R.to.set(-.2, 1.12, .5); f.R.point = true; f.R.dir = v1().set(.1, .5, 1).normalize(); }
      if (f.st === 'call') { const w = figs.get(f.who); if (w && e < 2.6) { const g = w.i === meI() ? cam.position.clone() : headAt(w); f.body.updateWorldMatrix(true, false); const l = f.body.worldToLocal(g.clone()), d = l.clone().sub(f.R.S).normalize(); f.R.to.copy(f.R.S).addScaledVector(d, .7); f.R.point = true; f.R.dir = d; f.quick = 16; f.L.to.set(.24, e < .16 ? 1.25 : .86, .55); bz = .1 * Math.min(1, e / .2); look = g; } }
      if (f.st === 'caught' && e > .9 && e < 3.6) { f.R.to.set(-.13, 1.36, .2); f.L.to.set(.13, 1.36, .2); hp = .32; } if (f.st === 'proud' && e > .9 && e < 3.4) { f.R.to.set(.12, 1.0, .27); f.L.to.set(-.12, .96, .29); hp = -.14; bz = -.06; }
      if (f.st === 'win') { const j = Math.abs(Math.sin(e * 5)); f.R.to.set(-.34, 1.62 + j * .08, .1); f.L.to.set(.34, 1.62 + j * .08, .1); by = calm() ? 0 : j * .09; yaw = calm() ? 0 : Math.sin(e * 2.5) * .25; look = null; }
      if (dice && shook && t - shook < 1.15 && f.s.p) { const s = t - shook; f.R.to.set(-.03 + Math.sin(s * 34) * .06, 1.05, .56); f.quick = 22; }
      if (shooter && f.gone !== 2) { const w = figs.get(tgt), self = P.sh === 'classic' || tgt === f.id; f.quick = 7;
        if (self) { f.R.to.set(-.1, 1.26, .5); f.aim = null; } else if (w) { const g = w.i === meI() ? cam.position.clone() : headAt(w).add(a.set(0, -.05, 0)); f.body.updateWorldMatrix(true, false); const l = f.body.worldToLocal(g.clone()); yaw = clamp(Math.atan2(l.x, l.z), -1, 1) * .5; const d = l.clone().sub(f.R.S).normalize(); f.R.to.copy(f.R.S).addScaledVector(d, .6 - kick * .12); f.R.to.y += .06 + kick * .1; f.R.dir = d; f.aim = g; } else { f.R.to.set(-.18, 1.2, .48); f.aim = null; } if (!dice) f.L.to.set(.2, .9, .45); }
      if (P.ph === 'shoot' && P.aim === f.id && !shooter) { f.R.to.set(-.24, 1.4, .3); f.L.to.set(.24, 1.4, .3); bz = -.1; f.R.dir = f.L.dir = v1().set(0, 1, .1).normalize(); }
      if (f.gone === 1) { const g = t - f.hit, k = ease(clamp(g / .75, 0, 1)); bz = -k * 1.25; by = -k * .25; f.R.to.set(-.42, 1.35, .15); f.L.to.set(.42, 1.35, .15); f.quick = 18; look = null; hp = -.4 * k; if (g > 1.5) { f.gone = 2; f.ghost(true); fx.burst(headAt(f), 14, .5, .5, .2, 1); } }
      if (look) { f.body.updateWorldMatrix(true, false); const l = f.body.worldToLocal(look.clone()).sub(f.head.position); hy = clamp(Math.atan2(l.x, l.z), -1.1, 1.1); hp = hp || clamp(-Math.atan2(l.y - .1, Math.hypot(l.x, l.z)), -.4, .5); }
      const k = 1 - Math.exp(-dt * 8); f.body.rotation.x = mix(f.body.rotation.x, bz, f.gone === 1 ? 1 : k); f.body.rotation.y = mix(f.body.rotation.y, yaw, k); if (f.gone !== 2) f.body.rotation.z = mix(f.body.rotation.z, 0, k); f.body.position.y = mix(f.body.position.y, by, f.st === 'win' ? .5 : k); f.head.rotation.y = mix(f.head.rotation.y, hy, k); f.head.rotation.x = mix(f.head.rotation.x, hp, k); settle(f, dt, t);
      /* Karten und Würfel */
      const m = dice || !f.s.p ? 0 : cnt(f.s); f.fan.position.copy(f.L.hand.position).add(a.set(-.015, .1, .01)); f.fan.rotation.set(-.18, Math.PI, 0); f.cards.forEach((c, j) => { c.visible = j < m; const x = j - (m - 1) / 2; c.position.set(x * .042, -Math.abs(x) * .008, -j * .003); c.rotation.z = -x * .15; });
      f.cup.visible = dice && !!f.s.p; if (dice) { const s = t - shook, op = f.s.dc ? ease(clamp((t - (evt ? evt.t0 : -9) - .35) / .5, 0, 1)) : 0; const sh = s < 1.1 ? Math.sin(s / 1.1 * 3.14) : 0; f.cup.position.set(Math.sin(s * 34) * .05 * sh + op * .27, TY + sh * .16 + Math.sin(op * 3.14) * .22, .74); f.cup.rotation.set(0, 0, sh * Math.sin(s * 30) * .5 - op * 0); f.dice.forEach((d, j) => { d.visible = !!f.s.dc && op > .02; if (d.visible) { const v = f.s.dc[j]; d.visible = v !== undefined; if (d.visible) { const h = P.bid && (v === P.bid.f || P.wi && v === 1), key = v + (h ? 'h' : ''); if (d._k !== key) { d.set(v, P.wi, h); d._k = key; } d.position.set((j - 2) * .088 - .05, TY + .038, .74 + (j % 2) * .05); d.rotation.y = (j * 1.7) % .5 - .25; } } }); } else f.dice.forEach(d => { d.visible = false; });
    }

    function weapon(dt) {
      const sh = figs.get(P.sr), on = sh && (P.ph === 'shoot' || P.ph === 'bang'), k = 1 - Math.exp(-dt * 9), pos = v1(), dir = v1(); kick *= Math.exp(-dt * 9);
      if (!on) { pos.set(P.v2 === 'dice' ? 0 : .42, TY + .03, P.v2 === 'dice' ? 0 : -.3); gun.position.lerp(pos, k); q.setFromUnitVectors(a.set(0, 0, 1), b.set(.8, 0, .6)); const z = new T.Quaternion().setFromAxisAngle(a.set(0, 0, 1), Math.PI / 2); q.multiply(z); gun.quaternion.slerp(q, k); }
      else {
        if (sh.i === meI()) { cam.getWorldDirection(fw); c.set(1, 0, 0).applyQuaternion(cam.quaternion); b.set(0, 1, 0).applyQuaternion(cam.quaternion); const self = P.sh === 'classic'; pos.copy(cam.position).addScaledVector(fw, self ? .62 : .52 - kick * .1).addScaledVector(c, self ? 0 : .1).addScaledVector(b, self ? -.06 : -.21 + kick * .05); dir.copy(self ? cam.position.clone().addScaledVector(b, -.03).sub(pos) : fw).normalize(); if (!self) dir.addScaledVector(c, -.12).addScaledVector(b, .2 + kick * .3).normalize(); }
        else { sh.R.hand.getWorldPosition(pos); dir.copy(sh.aim ? sh.aim : headAt(sh)).sub(pos).normalize(); pos.y += .045; if (sh.aim) dir.y += kick * .4; dir.normalize(); }
        const m = new T.Matrix4().lookAt(dir, a.set(0, 0, 0), b.set(0, 1, 0)); q.setFromRotationMatrix(m); gun.position.lerp(pos, sh.i === meI() ? Math.min(1, k * 2.4) : k * 1.6 > 1 ? 1 : k * 1.6); gun.quaternion.slerp(q, Math.min(1, k * 1.6));
      }
      gun.scale.setScalar(sh && on && sh.i === meI() ? .85 : 1.25); const g0 = sh ? sh.s.g : 0;
      if (evt && evt.k === 'bang') { const e = (t - evt.t0) * SPEED(), s = clamp(e, 0, 1); spin = (1 - (1 - s) ** 3) * 18.85 + P.bang.ch * 1.0472; gun.hammer.rotation.x = e < .9 ? -.5 - .5 * clamp(e / .8, 0, 1) : -.2;
        if (e >= 1 && !evt.d) { evt.d = true; const v = figs.get(P.bang.t); if (P.bang.hit) { gun.updateMatrixWorld(); const mz = gun.localToWorld(a.set(0, .035, .36).clone()); flash.position.copy(mz); evt.f = t; fl.position.copy(mz); kick = 1; if (v) { v.gone = 1; v.hit = t; fx.burst(headAt(v), 46, 2, .8, 3.2, 1.1); } fx.burst(mz, 12, .9, 0, .5, .4); } else { kick = .22; fx.burst(gun.getWorldPosition(v1()), 5, .3, .3, .4, .5); } } } else spin = mix(spin, g0 * 1.0472, k);
      gun.drum.rotation.z = -spin; const fa = evt && evt.f !== undefined ? (t - evt.f) / .16 : 9; flash.visible = fa < 1; flash.scale.setScalar(.25 + fa * .7); flash.material.opacity = Math.max(0, 1 - fa); fl.intensity = fa < 1.6 ? 14 * (1 - fa / 1.6) : 0;
    }

    function camera(dt) {
      const i = meI(), k = 1 - Math.exp(-dt * 5), smooth = !calm();
      if (i >= 0) { // vom eigenen Platz
        const s = P.s[i], out = !s.p && !(P.ph === 'bang' && P.bang.t === s.i), steer = o.steer && o.steer(), f = figs.get(s.i), fallen = f && f.gone === 1 ? clamp((t - f.hit) / .7, 0, 1) : 0, choose = P.ph === 'shoot' && P.sr === s.i && P.sh === 'duel';
        if (steer != null) { look.yaw += Aim.wrap(steer - look.yaw) * (1 - Math.exp(-dt * 16)); look.pitch = mix(look.pitch, o.tilt ? o.tilt() : 0, k); }
        else if (!drag) {
          if (choose) { const l = tlist(i); if (l.length) { if (look.to === null || !l.some(x => x.id === look.to)) look.to = Aim.near(l, look.yaw).id; const g = l.find(x => x.id === look.to); look.yaw = mix(look.yaw, g.a, 1 - Math.exp(-dt * 9)); look.pitch = mix(look.pitch, 0, k); } }
          else { look.to = null; look.yaw = clamp(look.yaw + look.vy * dt, -130, 130); look.vy *= Math.exp(-dt * 4); if (t - look.touch > 4 && smooth) { let g = 0; const w = P.ph === 'play' ? P.turn : P.ph === 'shoot' && P.sr !== s.i ? idx(P.sr) : P.ph === 'bang' && P.bang.t !== s.i ? idx(P.bang.t) : P.ph === 'bang' && P.bang.s !== s.i ? idx(P.bang.s) : P.ph === 'done' ? idx(P.ch) : -1; if (w >= 0 && w !== i) g = Aim.bearing(i, w, n) * (P.ph === 'play' ? .75 : 1); const kk = 1 - Math.exp(-dt * 2.2); look.yaw = mix(look.yaw, g, kk); look.pitch = mix(look.pitch, 0, kk); } }
        }
        if (choose) { const l = tlist(i), g = steer != null ? Aim.pick(l, look.yaw) : drag ? Aim.near(l, look.yaw) : l.find(x => x.id === look.to), id = g ? g.id : null; if (id !== target) { target = id; o.onTarget(id); } } else target = undefined;
        a.copy(seatPos(i, SR + (out ? .55 : .02))); a.y = EYE + (out ? .5 : 0); const wide = cam.aspect > 1; cam.fov = wide ? 52 : 66; const base = -8 - (out ? 6 : 0) + (P.ph === 'reveal' ? -6 : 0) + (choose || P.ph === 'shoot' || P.ph === 'bang' ? 5 : 0); look.base = mix(look.base === undefined ? base : look.base, base, k); const y = look.yaw * D, p = clamp(look.base + look.pitch, -60, 45) * D;
        fw.set(Math.sin(ang(i)), 0, -Math.cos(ang(i))); c.set(-fw.z, 0, fw.x); b.copy(fw).multiplyScalar(Math.cos(y)).addScaledVector(c, Math.sin(y)).multiplyScalar(Math.cos(p)); b.y = Math.sin(p);
        if (fallen && smooth) { a.y -= ease(fallen) * .55; a.addScaledVector(fw, -ease(fallen) * .5); b.lerp(v1().set(0, 1, 0), ease(fallen) * .75).normalize(); }
        if (kick > .02 && smooth) { a.x += (Math.random() - .5) * .05 * kick; a.y += (Math.random() - .5) * .05 * kick; }
        cam.position.lerp(a, first ? 1 : 1 - Math.exp(-dt * 10)); cam.up.set(0, 1, 0); cam.lookAt(c.copy(cam.position).add(b)); cam.updateProjectionMatrix();
      } else { // iPad: Blick von außen, frei drehbar
        const asp = cam.aspect; cam.fov = 38; let el = orb.el, d = (asp > 1.15 ? 5.6 : asp > .8 ? 6.6 : 8.2) * orb.d, az = orb.az, at = .85;
        if (t - orb.touch > 7 && smooth) { let g = 0; if ((P.ph === 'shoot' || P.ph === 'bang') && P.sr) { g = Aim.wrap(-ang(idx(P.sr)) / D + 24) * D; el = 24 * D; d *= .74; at = 1.0; } else if (P.ph === 'reveal') { g = 0; d *= .72; el = 38 * D; } else if (P.ph === 'done' && idx(P.ch) >= 0) { g = Aim.wrap(180 - ang(idx(P.ch)) / D) * D; d *= .62; el = 16 * D; at = 1.15; } else g = Math.sin(t * .13) * .12; orb.az += Aim.wrap((g - orb.az) / D) * D * (1 - Math.exp(-dt * 1.7)); }
        a.set(Math.sin(orb.az) * Math.cos(el) * d, at + Math.sin(el) * d, Math.cos(orb.az) * Math.cos(el) * d); b.set(0, at + .12, 0); if (kick > .02 && smooth) a.y += (Math.random() - .5) * .09 * kick; const kk = first ? 1 : 1 - Math.exp(-dt * 2.6); camPos.copy(cam.position); if (t - orb.touch < 7) cam.position.lerp(a, first ? 1 : 1 - Math.exp(-dt * 14)); else cam.position.lerp(a, kk); camAt.lerp(b, kk); if (first) camAt.copy(b); cam.lookAt(camAt); cam.updateProjectionMatrix();
      }
      first = false;
    }
    const tlist = i => o.targets(P).map(id => ({ id, a: Aim.bearing(i, idx(id), n) })).sort((x, y) => x.a - y.a);

    function props(dt) {
      for (const p of pile) { const e = clamp((t - p.t0) / .5, 0, 1); p.c.visible = t >= p.t0; if (p.lift && t > p.lift.t0) { const g = ease(clamp((t - p.lift.t0) / .6, 0, 1)) * (1 - ease(clamp((t - (p.off || t)) / .5, 0, 1))); cam.getWorldDirection(fw); fw.y = 0; fw.normalize(); c.set(-fw.z, 0, fw.x); a.set(0, TY + .3 + Math.sin(t * 2 + p.lift.j) * .008, 0).addScaledVector(c, (p.lift.j - (p.lift.n - 1) / 2) * .34).addScaledVector(fw, -.15); p.c.position.lerpVectors(p.to, a, g); p.c.scale.setScalar(1 + g * .9); q.setFromUnitVectors(a.set(0, 0, 1), b.copy(fw).negate()); const flat = new T.Quaternion().setFromAxisAngle(a.set(1, 0, 0), Math.PI / 2); p.c.quaternion.slerpQuaternions(flat, q, g); }
        else { p.c.position.lerpVectors(p.from, p.to, e); p.c.position.y += Math.sin(e * 3.14) * .22; p.c.rotation.set(Math.PI / 2, 0, p.sp + (1 - e) * 7); } }
      const deck = P.v2 === 'deck' && P.ph === 'play'; mark.visible = stand.visible = deck; if (deck) { mark.face(P.r); cam.getWorldDirection(fw); fw.y = 0; fw.normalize(); mark.position.set(0, TY + .135, 0).addScaledVector(fw, .42); stand.position.set(mark.position.x, TY + .018, mark.position.z); mark.rotation.set(0, Math.atan2(-fw.x, -fw.z), 0); stand.rotation.y = mark.rotation.y; }
      const w = P.ph === 'play' ? P.turn : P.ph === 'shoot' ? idx(P.sr) : P.ph === 'done' ? idx(P.ch) : -1; halo.visible = w >= 0 && w !== meI(); if (halo.visible) { const g = seatPos(w); halo.position.x = mix(halo.position.x, g.x, 1 - Math.exp(-dt * 7)); halo.position.z = mix(halo.position.z, g.z, 1 - Math.exp(-dt * 7)); halo.scale.setScalar(1 + Math.sin(t * 4) * .05); }
      if (evt && evt.k === 'done' && evt.n < 9 && t - evt.t0 > evt.n * .5) { evt.n++; const f = figs.get(P.ch); const g = f && f.root.visible ? headAt(f) : cam.position.clone().addScaledVector(cam.getWorldDirection(v1()), 1.6); g.y += .7; fx.burst(g, 22, 1, .9, 1.7, 1.8); }
    }
    /* Schilder über den Köpfen. Die Texttafel und näher sitzende Schilder bleiben frei. */
    let boxAt = -9, box = []; function labels() {
      const W = el.clientWidth, H = el.clientHeight, me = meI(), used = []; if (t - boxAt > .2) { boxAt = t; const q = el.getBoundingClientRect(); box = [...(o.avoid ? o.avoid() : [])].filter(b => b.textContent.trim()).map(b => b.getBoundingClientRect()).filter(r => r.width).map(r => [r.left - q.left, r.top - q.top - 4, r.right - q.left, r.bottom - q.top]); }
      used.push(...box); for (const f of [...figs.values()].sort((x, y) => x.root.position.distanceToSquared(cam.position) - y.root.position.distanceToSquared(cam.position))) { const e = f.tagEl; if (f.i === me) { e.style.display = 'none'; continue; } f.head.getWorldPosition(a); a.y += f.k === 4 || f.k === 1 ? .66 : .56; if (f.gone === 1) a.copy(f.root.position).setY(1.9); a.project(cam); const on = a.z < 1 && Math.abs(a.x) < 1.15 && a.y > -1.1; e.style.display = on ? '' : 'none'; if (on) { const w = e.offsetWidth / 2 + 4, h = e.offsetHeight + 4, x = clamp((a.x + 1) / 2 * W, w, W - w); let y = clamp((1 - a.y) / 2 * H, h, H - 4); const y0 = y; for (let k = 0; k < 4; k++) { const u = used.find(u => x + w > u[0] && x - w < u[2] && y > u[1] && y - h < u[3]); if (!u) break; y = u[3] + h; } if (me >= 0 && y - y0 > 30) { e.style.display = 'none'; continue; } used.push([x - w, y - h, x + w, y]); f.ly = f.ly === undefined || Math.abs(f.ly - y) > 90 ? y : mix(f.ly, y, .25); e.style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${f.ly.toFixed(1)}px)`; e.style.zIndex = String(1000 - a.z * 900 | 0); } }
    }

    /* Wischen und Tippen */
    let drag = null; const ptr = new Map(); el.style.touchAction = 'none';
    const down = e => { if (e.target.closest('button') && !e.target.closest('.tag3')) return; ptr.set(e.pointerId, [e.clientX, e.clientY]); const tg = e.target.closest('.tag3'); drag = { x: e.clientX, y: e.clientY, m: 0, t: e.timeStamp, tag: tg && tg.dataset.id }; look.vy = 0; look.touch = orb.touch = t; try { el.setPointerCapture(e.pointerId); } catch { } };
    const move = e => { const p = ptr.get(e.pointerId); if (!p) return; if (ptr.size === 2) { const o2 = [...ptr.entries()].find(x => x[0] !== e.pointerId)[1], d0 = Math.hypot(p[0] - o2[0], p[1] - o2[1]), d1 = Math.hypot(e.clientX - o2[0], e.clientY - o2[1]); orb.d = clamp(orb.d * d0 / Math.max(1, d1), .5, 1.5); } const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size > 1 || !drag) return; drag.m += Math.abs(dx) + Math.abs(dy); look.touch = orb.touch = t; const g = 75 / el.clientWidth; if (meI() >= 0) { look.yaw = clamp(look.yaw - dx * g, -130, 130); look.pitch = clamp(look.pitch + dy * g * .7, -35, 35); const h = Math.max(8, e.timeStamp - drag.t) / 1000; look.vy = clamp(-dx * g / h, -260, 260); drag.t = e.timeStamp; } else { orb.az -= dx * .007; orb.el = clamp(orb.el + dy * .005, 6 * D, 82 * D); } };
    const up = e => { if (!ptr.delete(e.pointerId) || !drag) return; const tap = drag.m < 9, i = meI(), tag = drag.tag; if (i >= 0 && !tap) { const l = tlist(i); look.to = l.length ? Aim.near(l, look.yaw).id : null; } drag = null; if (!tap) return; if (tag) return tapOn(tag); const r = el.getBoundingClientRect(), W = r.width, H = r.height; let best = null, m = 84; for (const f of figs.values()) { if (f.i === i) continue; f.head.getWorldPosition(a).project(cam); if (a.z > 1) continue; const d = Math.hypot((a.x + 1) / 2 * W - e.clientX + r.left, (1 - a.y) / 2 * H - e.clientY + r.top); if (d < m) { m = d; best = f; } } if (best) tapOn(best.id); };
    const tapOn = id => { const i = meI(); if (i >= 0) { look.to = id; look.touch = t; if (idx(id) >= 0 && !(P.ph === 'shoot' && P.sr === P.s[i].i)) { look.vy = 0; look.yaw = mix(look.yaw, Aim.bearing(i, idx(id), n), .98); } } else o.onTap && o.onTap(id); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', e => { ptr.delete(e.pointerId); drag = null; }); el.addEventListener('wheel', e => { if (meI() < 0) { e.preventDefault(); orb.d = clamp(orb.d * (1 + e.deltaY * .001), .5, 1.5); orb.touch = t; } }, { passive: false });

    function frame(now) {
      if (dead) return; if (!el.isConnected) return api.free(); requestAnimationFrame(frame); if (document.hidden || !P) { last = now; return; }
      const dt = Math.min(.1, (now - last) / 1000); last = now; t += dt; st.pace(dt); moon(t); lamp(t); camera(dt); for (const f of figs.values()) pose(f, dt); weapon(dt); props(dt); fx.step(dt); labels(); st.R.render(sc, cam); api.frames++;
    }
    const api = { el, frames: 0, get info() { return { ...st.R.info.render }; }, sync, tap: tapOn, step(d) { const l = tlist(meI()), k = l.findIndex(x => x.id === look.to); if (l.length) look.to = l[clamp(k + d, 0, l.length - 1)].id; look.touch = t; }, get target() { return target; }, look, orb, free() { if (dead) return; dead = true; for (const f of figs.values()) f.free(); tags.remove(); st.free(); } };
    requestAnimationFrame(frame); return api;
  }

  /* ================= Figur auswählen ================= */
  function Picker(el, start, onSkin) { // neun Figuren auf einem Drehkranz
    const st = stage(el, true), { sc, cam } = st, moon = sky(sc), fx = sparks(sc), F = [], N = 9, RR = 2.5; let k = start, rot = -start / N * 6.283, t = 0, last = performance.now(), dead = false, drag = null, act = -9, spinY = 0;
    const fl = add(sc, new T.CylinderGeometry(3.6, 3.7, .12, 80), std('#123944', .5, .1), 0, -.06, 0); fl.receiveShadow = true; const gr = add(sc, new T.TorusGeometry(3.6, .035, 8, 120), std('#e8b04b', .3, .85), 0, 0, 0); gr.rotation.x = Math.PI / 2;
    const wheel = new T.Group(); sc.add(wheel); st.sp.position.set(0, 5, 4.6); st.sp.target.position.set(0, .8, RR); st.sp.intensity = 48;
    for (let i = 0; i < N; i++) { const g = new T.Group(), a = i / N * 6.283; g.position.set(Math.sin(a) * RR, 0, Math.cos(a) * RR); g.rotation.y = a; wheel.add(g); const p = add(g, new T.CylinderGeometry(.44, .5, .42, 40), std('#0e2932', .5), 0, .21, 0); p.castShadow = p.receiveShadow = true; const r = add(g, new T.TorusGeometry(.445, .014, 8, 48), std('#e8b04b', .3, .85), 0, .42, 0); r.rotation.x = Math.PI / 2; const f = Figures.build(i); f.root.position.y = -.09; g.add(f.root); F.push(f); }
    const go = i => { i = (i + N) % N; if (i !== k) { k = i; act = t; onSkin(k); } };
    el.style.touchAction = 'pan-y'; el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; drag = { x: e.clientX, x0: e.clientX, r: rot }; try { el.setPointerCapture(e.pointerId); } catch { } }); el.addEventListener('pointermove', e => { if (drag) { rot = drag.r + (e.clientX - drag.x0) / el.clientWidth * 1.5; } });
    const up = e => { if (!drag) return; const d = e.clientX - drag.x0; drag = null; if (Math.abs(d) < 8) { cheer(); return; } let i = Math.round(-rot / 6.283 * N); if (((i % N) + N) % N === k && Math.abs(d) > 40) i -= Math.sign(d); go(((i % N) + N) % N); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { drag = null; });
    const cheer = () => { act = t; };
    function frame(now) {
      if (dead) return; if (!el.isConnected) return api.free(); requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const dt = Math.min(.1, (now - last) / 1000); last = now; t += dt; st.pace(dt); moon(t);
      if (!drag) { const g = -k / N * 6.283; rot += Aim.wrap((g - rot) / D) * D * (calm() ? 1 : 1 - Math.exp(-dt * 7)); } wheel.rotation.y = rot; cam.fov = cam.aspect > 1.2 ? 34 : 42; const d = cam.aspect > 1.2 ? 2.5 : 2.7; cam.position.set(0, 1.42, RR + d); cam.lookAt(0, .98, RR); cam.updateProjectionMatrix();
      F.forEach((f, i) => { const e = t - act, on = i === k; rest(f, true); f.R.to.set(-.36, .78, .2); f.L.to.set(.36, .78, .2); let by = 0, yaw = on ? Math.sin(t * .8) * .22 : 0; if (on && e < 2.2 && !calm()) { const m = i % 3; if (m === 0) { f.R.to.set(-.42, 1.5 + Math.sin(e * 14) * .05, .15 + Math.cos(e * 14) * .1); by = Math.abs(Math.sin(clamp(e, 0, 1.05) * 6)) * .1; } else if (m === 1) { f.R.to.set(-.3, 1.6, .1); f.L.to.set(.3, 1.6, .1); yaw = ease(clamp(e / 1.1, 0, 1)) * 6.283; by = Math.sin(clamp(e / 1.1, 0, 1) * 3.14) * .16; } else { f.R.to.set(-.1, 1.12, .62); f.R.point = true; f.L.to.set(.34, .84, .02); by = Math.abs(Math.sin(clamp(e, 0, 1.05) * 6)) * .06; yaw = Math.sin(e * 5) * .15; } f.quick = 13; } else f.quick = 8; f.body.position.y = by; f.body.rotation.y = mix(f.body.rotation.y % 6.283, yaw % 6.283 || 0, on && e < 1.12 && i % 3 === 1 ? 1 : 1 - Math.exp(-dt * 9)); f.head.rotation.y = on ? Math.sin(t * 1.1) * .12 : 0; settle(f, dt, t); });
      fx.step(dt); st.R.render(sc, cam); api.frames++;
    }
    const api = { el, frames: 0, go: d => go(k + d), to: i => go(i), pick() { act = t; fx.burst(new T.Vector3(0, 1.5, RR), 40, 1.5, .9, 2, 1.3); }, get skin() { return k; }, free() { if (dead) return; dead = true; F.forEach(f => f.free()); st.free(); } };
    act = 0; requestAnimationFrame(frame); return api;
  }

  /* Kleine Porträts für Listen, einmal gezeichnet */
  let shots; function portraits() {
    if (shots) return shots; shots = []; const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-300px;width:112px;height:112px'; document.body.append(box); const st = stage(box, true); st.sc.background = null; st.R.setPixelRatio(1); st.sp.position.set(1.5, 3, 4); st.sp.target.position.set(0, 1.3, 0); st.cam.fov = 27; st.cam.position.set(.42, 1.55, 2.15); st.cam.lookAt(0, 1.46, 0); st.cam.updateProjectionMatrix(); st.R.setClearColor('#1d4a55', 1);
    for (let i = 0; i < 9; i++) { const f = Figures.build(i); f.R.to.set(-.3, .7, .2); f.L.to.set(.3, .7, .2); f.R.at.copy(f.R.to); f.L.at.copy(f.L.to); settle(f, .016, 1); f.eyes.forEach(e => { e.scale.y = 1; }); st.sc.add(f.root); st.R.render(st.sc, st.cam); shots.push(st.cv.toDataURL('image/png')); st.sc.remove(f.root); f.free(); } st.free(); box.remove(); return shots;
  }
  window.Table3D = { load, wanted, can, View, Picker, portraits, get ready() { return !!tex && able !== false; } };
})();
