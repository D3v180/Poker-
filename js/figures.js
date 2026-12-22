/* Die neun Figuren für Liar's Table, aus einfachen Körpern gebaut (three.js). Eigene Entwürfe.
   Jede Figur sitzt im Ursprung und schaut nach +z zur Tischmitte. Arme werden auf Zielpunkte gerechnet. */
(function () {
  const NAMES = ['Astronaut', 'Roboter', 'Alien', 'Fuchs', 'Bär', 'Katze', 'Pinguin', 'Frosch', 'Hai'];
  const L1 = .37, L2 = .36, Y = [0, 1, 0];
  /* Feste Teile mit gleichem Material werden zu einem Körper verschmolzen, das spart dem Handy viel Arbeit. */
  function bake(g) {
    const by = new Map(); for (const o of [...g.children]) { if (o.isMesh && !o.children.length && !o.live) { const k = o.material.uuid + o.castShadow; if (!by.has(k)) by.set(k, []); by.get(k).push(o); } else if (o.isGroup) bake(o); }
    for (const l of by.values()) { if (l.length < 2) continue; let v = 0, x = 0; for (const o of l) { v += o.geometry.attributes.position.count; x += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; } const P = new Float32Array(v * 3), N = new Float32Array(v * 3), I = new Uint32Array(x); let a = 0, b = 0;
      for (const o of l) { o.updateMatrix(); const q = o.geometry.clone().applyMatrix4(o.matrix), n = q.attributes.position.count, ix = q.index; P.set(q.attributes.position.array, a * 3); N.set(q.attributes.normal.array, a * 3); if (ix) for (let i = 0; i < ix.count; i++) I[b++] = ix.array[i] + a; else for (let i = 0; i < n; i++) I[b++] = i + a; a += n; q.dispose(); o.geometry.dispose(); g.remove(o); }
      const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(N, 3)); m.setIndex(new THREE.BufferAttribute(I, 1)); const o = new THREE.Mesh(m, l[0].material); o.castShadow = l[0].castShadow; o.receiveShadow = true; g.add(o); }
  }
  function build(k) {
    const T = THREE, mats = [], V = (x, y, z) => new T.Vector3(x, y, z);
    const M = (c, r = .72, m = 0, e) => { const x = new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMapIntensity: .55 }); if (e) { x.emissive.set(e); x.emissiveIntensity = 1; } mats.push(x); return x; };
    const mesh = (p, g, m, x = 0, y = 0, z = 0, s) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); if (s) o.scale.set(...s); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };
    const ball = (p, r, m, x, y, z, s) => mesh(p, new T.SphereGeometry(r, r > .15 ? 28 : r > .06 ? 18 : 12, r > .15 ? 20 : r > .06 ? 12 : 8), m, x, y, z, s);
    const cyl = (p, a, b, h, m, x, y, z) => mesh(p, new T.CylinderGeometry(a, b, h, 24), m, x, y, z);
    const cone = (p, r, h, m, x, y, z, n = 20) => mesh(p, new T.ConeGeometry(r, h, n), m, x, y, z);
    const box = (p, w, h, d, r, m, x, y, z) => mesh(p, new T.RoundedBoxGeometry(w, h, d, 4, r), m, x, y, z);
    const ring = (p, r, t, m, x, y, z) => mesh(p, new T.TorusGeometry(r, t, 10, 36), m, x, y, z);

    const gold = M('#e8b04b', .32, .85), terra = M('#ca693f'), cream = M('#fff5dc', .6), ink = M('#0b1f26', .5), nose = M('#1a1512', .25);
    const root = new T.Group(), body = new T.Group(), head = new T.Group(); root.add(body); body.add(head); head.position.set(0, 1.3, .02);
    /* Farben je Figur: Anzug, Ärmel, Hand, Hemd */
    const C = [['#eef1ea', '#eef1ea', '#ca693f', null], ['#2f7f8f', '#8fa9ad', '#e8b04b', null], ['#5b3f73', '#5b3f73', '#86bf5c', '#e8b04b'], ['#1d3b46', '#1d3b46', '#d9692c', '#fff5dc'], ['#7a2f2a', '#fff5dc', '#7b5233', '#fff5dc'], ['#c9973a', '#2b2f3a', '#3a3f4d', '#fff5dc'], ['#15191f', '#15191f', '#15191f', '#fbf7ea'], ['#2c4f8a', '#2c4f8a', '#5da84f', '#fff5dc'], ['#e9e2cf', '#e9e2cf', '#5f8296', '#1d4a55']][k];
    const suit = M(C[0]), sleeve = C[1] === C[0] ? suit : M(C[1]), skin = M(C[2], .6), shirt = C[3] ? M(C[3]) : null;

    /* Rumpf */
    if (k === 1) { box(body, .5, .56, .34, .07, suit, 0, .86, 0); box(body, .3, .2, .05, .03, ink, 0, .94, .165); const led = M('#e8b04b', .4, 0, '#e8b04b'); [-.08, 0, .08].forEach(x => ball(body, .02, led, x, .97, .195)); [-.08, 0, .08].forEach(x => box(body, .05, .015, .01, .005, terra, x, .9, .192)); cyl(body, .07, .07, .1, sleeve, 0, 1.16, 0); }
    else {
      const w = k === 4 || k === 6 ? 1.14 : k === 2 ? .84 : 1, pts = [[.001, .5], [.22, .5], [.285, .6], [.295, .74], [.275, .9], [.245, 1.03], [.19, 1.13], [.1, 1.19], [.001, 1.2]].map(p => new T.Vector2(p[0] * w, p[1]));
      const t = mesh(body, new T.LatheGeometry(pts, 36), suit); t.scale.z = .82;
      if (shirt && k !== 6) { ball(body, .2, shirt, 0, .97, .062 * w + .012, [.62, 1.12, .86 * w]); [-1, 1].forEach(s => { const l = box(body, .075, .3, .03, .012, suit, s * .1, 1.02, .222 * w); l.rotation.set(-.32, s * .3, s * -.32); }); }
      if (k === 6) ball(body, .27, shirt, 0, .86, .08, [.82, 1.18, .82]);
      if (k === 0) { box(body, .24, .15, .07, .03, M('#cfd8d6'), 0, .93, .215); ball(body, .022, terra, -.06, .95, .252); ball(body, .022, gold, 0, .95, .252); box(body, .05, .05, .02, .008, ink, .065, .945, .247); ring(body, .17, .03, gold, 0, 1.19, 0).rotation.x = Math.PI / 2; [-1, 1].forEach(s => box(body, .1, .035, .05, .014, terra, s * .16, 1.1, .1).rotation.set(-.4, s * .4, s * -.5)); box(body, .4, .46, .18, .06, M('#b9c4c3'), 0, .96, -.27); }
      if ([3, 4, 6, 8].includes(k)) { const b = [gold, gold, 0, gold, ink, 0, terra, 0, terra][k] || terra; [-1, 1].forEach(s => { const c = cone(body, .052, .1, b, s * .052, 1.14, .222); c.rotation.z = s * Math.PI / 2; c.scale.z = .5; }); ball(body, .026, b, 0, 1.14, .235); }
      if (k === 5) { ring(body, .13, .022, terra, 0, 1.17, .02).rotation.x = Math.PI / 2 - .15; ball(body, .035, gold, 0, 1.13, .165); }
      if (k === 7) { const c = box(body, .07, .24, .02, .008, terra, 0, 1.01, .245); c.rotation.x = -.22; }
      if (k === 2) { ring(body, .15, .035, gold, 0, 1.17, 0).rotation.x = Math.PI / 2; ball(body, .035, gold, 0, 1.06, .205); }
    }
    [-1, 1].forEach(s => { const f = ball(root, .09, k === 1 ? sleeve : [2, 7].includes(k) ? skin : ink, s * .13, .52, .24, [1, .72, 1.5]); f.rotation.y = s * .3; });
    /* Kopf */
    const eyes = [], ears = [];
    const eye = (x, y, z, r = .052, o = {}) => { const g = new T.Group(); g.position.set(x, y, z); head.add(g); eyes.push(g); if (o.lamp) { const l = ball(g, r, M(o.lamp, .4, 0, o.lamp), 0, 0, 0, [1, 1, .4]); l.castShadow = false; } else { ball(g, r, cream, 0, 0, 0, [1, 1.1, .7]); if (o.iris) ball(g, r * .74, M(o.iris, .3), 0, 0, r * .3, [1, 1.05, .62]); ball(g, r * .5, nose, 0, 0, r * .56, [1, 1.15, .5]); ball(g, r * .16, M('#fff', .2, 0, '#ffffff'), r * .2, r * .26, r * .84); } return g; };
    const brow = (x, y, z, m, a = .2) => { const b = mesh(head, new T.CapsuleGeometry(.012, .06, 4, 8), m, x, y, z); b.rotation.z = Math.PI / 2 - Math.sign(x) * a; return b; };
    if (k === 0) {
      const w = M('#f3f5ef', .4); ball(head, .27, w, 0, .13, -.02); const v = ball(head, .235, M('#e0a53e', .12, .9), 0, .13, .06, [1, .84, .9]); v.castShadow = false; ring(head, .212, .024, w, 0, .13, .115).scale.y = .86;
      [-1, 1].forEach(s => { const c = cyl(head, .07, .07, .06, terra, s * .265, .13, -.02); c.rotation.z = Math.PI / 2; }); cyl(head, .008, .008, .16, gold, .27, .27, -.02); ball(head, .025, terra, .27, .36, -.02);
      eye(-.08, .14, .262, .036, { lamp: '#fff5dc' }); eye(.08, .14, .262, .036, { lamp: '#fff5dc' });
    } else if (k === 1) {
      box(head, .42, .34, .33, .08, sleeve, 0, .12, 0); box(head, .34, .22, .04, .05, ink, 0, .13, .155).castShadow = false; eye(-.08, .15, .18, .042, { lamp: '#f2c15e' }); eye(.08, .15, .18, .042, { lamp: '#f2c15e' });
      [-.05, -.017, .017, .05].forEach(x => box(head, .02, .022, .012, .004, terra, x, .07, .178)); cyl(head, .012, .012, .12, gold, 0, .34, 0); const a = ball(head, .038, M('#ca693f', .4, 0, '#ca693f'), 0, .42, 0); ears.push(a); [-1, 1].forEach(s => { const c = cyl(head, .06, .075, .05, gold, s * .23, .12, 0); c.rotation.z = -s * Math.PI / 2; });
    } else if (k === 2) {
      ball(head, .24, skin, 0, .2, 0, [1.04, 1, .95]); ball(head, .15, skin, 0, .035, .045, [.95, .95, .9]); [-1, 1].forEach(s => { const g = new T.Group(); g.position.set(s * .1, .16, .19); g.rotation.set(-.1, s * .35, s * -.42); head.add(g); eyes.push(g); ball(g, .085, M('#0d0f14', .08, .1), 0, 0, 0, [.72, 1.1, .5]); ball(g, .016, M('#fff', .2, 0, '#fff'), -.015, .04, .04); const st = new T.Group(); st.position.set(s * .09, .4, 0); st.rotation.z = -s * .35; head.add(st); ears.push(st); cyl(st, .01, .014, .14, skin, 0, .06, 0); ball(st, .034, gold, 0, .145, 0); });
      const m = ring(head, .035, .008, M('#2f5a2a'), 0, .005, .17); m.scale.y = .4;
    } else if (k === 3) {
      ball(head, .225, skin, 0, .12, 0, [1.06, .95, .95]); [-1, 1].forEach(s => { ball(head, .12, cream, s * .115, .055, .1, [1, .8, .9]); const e = new T.Group(); e.position.set(s * .135, .27, -.01); e.rotation.z = -s * .22; head.add(e); ears.push(e); const o = cone(e, .085, .2, skin, 0, .06, 0, 4); o.rotation.y = Math.PI / 4; o.scale.z = .7; const i = cone(e, .05, .13, ink, 0, .05, .03, 4); i.rotation.y = Math.PI / 4; i.scale.z = .5; brow(s * .09, .225, .19, ink, .35); });
      const s = cone(head, .085, .2, skin, 0, .06, .255); s.rotation.x = Math.PI / 2; ball(head, .07, cream, 0, .035, .235, [.9, .6, 1.25]); ball(head, .032, nose, 0, .068, .352); eye(-.09, .15, .175, .046, { iris: '#c98a1b' }); eye(.09, .15, .175, .046, { iris: '#c98a1b' });
    } else if (k === 4) {
      ball(head, .25, skin, 0, .12, 0, [1.05, .95, .95]); ball(head, .115, M('#c39a6b'), 0, .06, .2, [1.05, .82, .8]); ball(head, .038, nose, 0, .1, .29, [1.25, .85, .8]); [-1, 1].forEach(s => { const e = new T.Group(); e.position.set(s * .195, .29, -.02); head.add(e); ears.push(e); ball(e, .08, skin, 0, 0, 0, [1, 1, .6]); ball(e, .048, M('#c39a6b'), 0, 0, .035, [1, 1, .5]); brow(s * .09, .235, .2, nose, -.12); }); eye(-.09, .165, .2, .038); eye(.09, .165, .2, .038);
      const h = new T.Group(); h.position.set(.03, .33, -.01); h.rotation.z = -.1; head.add(h); cyl(h, .2, .2, .02, ink, 0, 0, 0); cyl(h, .135, .125, .19, ink, 0, .1, 0); cyl(h, .131, .129, .04, terra, 0, .035, 0);
    } else if (k === 5) {
      ball(head, .225, skin, 0, .12, 0, [1.08, .94, .94]); ball(head, .06, cream, -.045, .055, .19, [1, .8, .7]); ball(head, .06, cream, .045, .055, .19, [1, .8, .7]); ball(head, .022, terra, 0, .088, .238, [1.2, .8, .8]);
      [-1, 1].forEach(s => { const e = new T.Group(); e.position.set(s * .135, .275, -.01); e.rotation.z = -s * .2; head.add(e); ears.push(e); const o = cone(e, .085, .16, skin, 0, .04, 0, 4); o.rotation.y = Math.PI / 4; o.scale.z = .65; const i = cone(e, .05, .1, terra, 0, .03, .028, 4); i.rotation.y = Math.PI / 4; i.scale.z = .5; [-.18, .02, .22].forEach(a => { const w = cyl(head, .0035, .0035, .17, cream, s * .17, .06 + a * .12, .19); w.rotation.z = Math.PI / 2 + s * a; }); }); eye(-.09, .15, .175, .052, { iris: '#7fc05a' }); eye(.09, .15, .175, .052, { iris: '#7fc05a' });
    } else if (k === 6) {
      ball(head, .235, skin, 0, .12, 0, [1, 1, .95]); [-1, 1].forEach(s => ball(head, .125, shirt, s * .075, .12, .115, [.92, 1.15, .88])); const b = cone(head, .06, .16, M('#e58a2e', .45), 0, .085, .28); b.rotation.x = Math.PI / 2; b.scale.x = 1.25; eye(-.082, .165, .205, .036); eye(.082, .165, .205, .036); ring(head, .06, .009, gold, .085, .165, .232); cyl(head, .003, .003, .2, gold, .145, .06, .21); [-1, 1].forEach(s => brow(s * .09, .255, .19, nose, .1));
    } else if (k === 7) {
      ball(head, .25, skin, 0, .09, 0, [1.18, .74, .95]); ball(head, .2, M('#cfe3a0'), 0, .025, .07, [1.15, .5, .85]); const m = mesh(head, new T.TorusGeometry(.17, .008, 8, 30, Math.PI * .8), M('#2c5a26'), 0, .125, .125); m.rotation.set(-.5, 0, Math.PI + .1 * Math.PI); [-1, 1].forEach(s => ball(head, .085, skin, s * .13, .25, .03)); eye(-.13, .265, .075, .062, { iris: '#e8b04b' }); eye(.13, .265, .075, .062, { iris: '#e8b04b' });
      const c = new T.Group(); c.position.set(0, .29, -.05); head.add(c); mesh(c, new T.CylinderGeometry(.085, .075, .05, 20, 1, true), gold).material.side = T.DoubleSide; for (let a = 0; a < 5; a++) { const q = a / 5 * 6.283; cone(c, .022, .06, gold, Math.sin(q) * .08, .05, Math.cos(q) * .08, 8); }
    } else {
      ball(head, .23, skin, 0, .14, -.01, [1, 1, 1]); const s = ball(head, .17, skin, 0, .15, .17, [.95, .78, 1.15]); s.rotation.x = -.1; ball(head, .15, cream, 0, .065, .14, [1, .62, 1.2]); const f = cone(head, .1, .26, skin, 0, .39, -.06, 24); f.scale.x = .25; f.rotation.x = -.45; ears.push(f); const mt = M('#fff', .3);
      for (let a = -3; a <= 3; a++) { const c = cone(head, .017, .04, mt, a * .036, .083, .335 - a * a * .008, 6); c.rotation.x = Math.PI; } [-1, 1].forEach(q => { eye(q * .135, .205, .2, .036).rotation.y = q * .45; brow(q * .13, .26, .2, ink, -.45); for (let g = 0; g < 3; g++) { const c = box(head, .008, .09, .012, .003, ink, q * .222, .1, .03 - g * .04); c.rotation.z = q * .12; } });
    }
    /* Arme */
    const cap = (r, l, m) => { const o = new T.Mesh(new T.CapsuleGeometry(r, l - r, 6, 16), m); o.castShadow = true; o.live = true; body.add(o); return o; };
    const arm = s => { const h = new T.Group(); body.add(h); ball(h, .062, skin, 0, 0, 0, [1, .8, 1.15]); ball(h, .026, skin, -s * .045, .02, .02, [1, 1, 1.5]); const finger = mesh(h, new T.CapsuleGeometry(.019, .1, 4, 10), skin, 0, .012, .1); finger.rotation.x = Math.PI / 2; finger.live = true; const cu = cyl(h, .064, .064, .035, k === 1 ? ink : shirt && k !== 6 ? shirt : terra, 0, 0, -.06); cu.rotation.x = Math.PI / 2; ball(body, .1, sleeve, s * .245, 1.06, 0); return { s, S: V(s * .25, 1.06, 0), up: cap(.075, L1, sleeve), lo: cap(.06, L2, sleeve), hand: h, finger, at: V(s * .2, .9, .5), to: V(s * .2, .9, .5) }; };
    const R = arm(-1), L = arm(1), a = V(), b = V(), c = V(), up = V(...Y);
    const put = (m, p, q) => { m.position.copy(p).add(q).multiplyScalar(.5); m.quaternion.setFromUnitVectors(up, c.copy(q).sub(p).normalize()); };
    function solve(o, dir) {
      a.copy(o.at).sub(o.S); const d = Math.min(a.length(), L1 + L2 - .01), D = a.clone().normalize(), t = o.S.clone().addScaledVector(D, d), x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
      b.set(o.s * .75, -1, -.15).addScaledVector(D, -b.dot(D)).normalize(); const e = o.S.clone().addScaledVector(D, x).addScaledVector(b, h);
      put(o.up, o.S, e); put(o.lo, e, t); o.hand.position.copy(t); o.hand.quaternion.setFromUnitVectors(c.set(0, 0, 1), dir ? dir : a.copy(t).sub(e).normalize());
    }
    bake(root);
    return { k, root, body, head, eyes, ears, R, L, solve, mats, name: NAMES[k],
      ghost(on) { for (const m of mats) { m.transparent = on; m.opacity = on ? .26 : 1; m.depthWrite = !on; m.needsUpdate = true; } root.traverse(o => { if (o.isMesh) o.castShadow = !on; }); },
      free() { root.traverse(o => o.geometry && o.geometry.dispose()); mats.forEach(m => m.dispose()); } };
  }
  window.Figures = { NAMES, build, bake };
})();
