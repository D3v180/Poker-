/* Die neun Figuren für Liar's Table. Eigene Entwürfe, geformt von tools/figuren/bauen.py und als models/figuren.bin geladen.
   Jede Figur sitzt im Ursprung und schaut nach +z zur Tischmitte. Arme, Hände, Augen, Lider, Brauen und Kiefer bewegt der Browser. */
(function () {
  const NAMES = ['Astronaut', 'Roboter', 'Alien', 'Fuchs', 'Bär', 'Katze', 'Pinguin', 'Frosch', 'Hai'];
  const L1 = .34, L2 = .32, HEAD = [0, 1.27, .02], POSES = ['rest', 'grip', 'gun', 'point', 'fist', 'open'];
  let T, M, geo = {}, noise, wait, capGeo, ballGeo, lidUp, lidLow, cuffGeo; const eyeTex = {};
  const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
  const FUR = [219, 0, 255, 0], CLOTH = [230, 0, 140, 128], SKIN = [133, 0, 90, 255], HARD = [115, 0, 0, 255], METAL = [69, 255, 0, 255];

  async function fetchModels() {
    T = THREE; const b = await (await fetch('models/figuren.bin')).arrayBuffer(), n = new Uint32Array(b, 0, 1)[0]; M = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); const o = 4 + n;
    for (const [k, m] of Object.entries(M.mesh)) { // Zahlen sind gepackt: Lage in 16 Bit, Rest in 8 Bit
      const g = new T.BufferGeometry(), q = new Int16Array(b, o + m.p, m.n * 4), p = new Float32Array(m.n * 3); for (let i = 0; i < m.n; i++) for (let j = 0; j < 3; j++) p[i * 3 + j] = q[i * 4 + j] / 32767 * m.s;
      const N = new Int8Array(b, o + m.nr, m.n * 4), nr = new Int8Array(m.n * 3); for (let i = 0; i < m.n; i++) for (let j = 0; j < 3; j++) nr[i * 3 + j] = N[i * 4 + j];
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(nr, 3, true)); g.setAttribute('aC', new T.BufferAttribute(new Uint8Array(b, o + m.c, m.n * 4), 4, true)); g.setAttribute('aM', new T.BufferAttribute(new Uint8Array(b, o + m.m, m.n * 4), 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(b, o + m.i, m.t), 1)); g.shared = true; g.piv = m.piv; geo[k] = g;
    }
    /* Struktur: rot = Gewebe, grün = Fell */
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256), h = new Float32Array(65536); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let k = 0; k < 5200; k++) { let a = rnd() * 256, e = rnd() * 256, t = 1.57 + (rnd() - .5) * .9; const l = 10 + rnd() * 16, v = rnd() - .5; for (let i = 0; i < l; i++) { h[(e & 255) * 256 + (a & 255)] += v * Math.sin(i / l * 3.14); a += Math.cos(t); e += Math.sin(t); t += (rnd() - .5) * .1; } }
    for (let i = 0; i < 65536; i++) { const u = i & 255, w = i >> 8, q = 8, a = (u % (q * 2)) < q === (w % (q * 2)) < q, y = a ? Math.sin((w % q) / q * 3.14) : Math.sin((u % q) / q * 3.14); d.data[i * 4] = 110 + y * 110 + rnd() * 20; d.data[i * 4 + 1] = Math.max(0, Math.min(255, 128 + h[i] * 70)); d.data[i * 4 + 3] = 255; }
    x.putImageData(d, 0, 0); noise = new T.CanvasTexture(c); noise.wrapS = noise.wrapT = T.RepeatWrapping; noise.anisotropy = 4;
    const solid = (g, col, m) => { const n = g.attributes.position.count, C = new Uint8Array(n * 4), K = new Uint8Array(n * 4), h = hex(col); for (let i = 0; i < n; i++) { C.set([...h, 255], i * 4); K.set(m, i * 4); } g.setAttribute('aC', new T.BufferAttribute(C, 4, true)); g.setAttribute('aM', new T.BufferAttribute(K, 4, true)); g.shared = true; return g; }; fetchModels.solid = solid;
    ballGeo = new T.SphereGeometry(1, 26, 18); { const p = ballGeo.attributes.position, u = ballGeo.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getZ(i) > 0 ? p.getX(i) / 2 + .5 : .02, p.getZ(i) > 0 ? p.getY(i) / 2 + .5 : .02); ballGeo.shared = true; }
    lidUp = solid(new T.SphereGeometry(1.09, 24, 12, 0, 6.2832, 0, 1.62), '#ffffff', SKIN); lidLow = solid(new T.SphereGeometry(1.08, 24, 10, 0, 6.2832, 1.57, 1.571), '#ffffff', SKIN); capGeo = solid(new T.CapsuleGeometry(.0125, .05, 5, 12).rotateZ(Math.PI / 2), '#ffffff', FUR);
    cuffGeo = solid(new T.LatheGeometry([[.052, -.03], [.066, -.03], [.0715, -.024], [.0715, .018], [.067, .025], [.052, .025], [.046, .015]].map(p => new T.Vector2(...p)), 22).rotateX(Math.PI / 2), '#ffffff', CLOTH); return true;
  }
  const load = () => wait = wait || fetchModels();

  /* Ein Material für alles: Farbe, Rauheit, Metall und Abschattung stecken in den Punkten. */
  function material(tint, o = {}) {
    const m = new T.MeshStandardMaterial(Object.assign({ color: tint || '#fff', roughness: 1, metalness: 1, envMapIntensity: .75 }, o));
    m.onBeforeCompile = s => {
      s.uniforms.tNoise = { value: noise };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;attribute vec4 aM;varying vec4 vC;varying vec4 vM;varying vec3 vO;varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=vec4(pow(aC.rgb,vec3(2.2)),aC.a);vM=aM;vO=position;vON=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vC;varying vec4 vM;varying vec3 vO;varying vec3 vON;uniform sampler2D tNoise;
float grain(vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(4.));w/=(w.x+w.y+w.z);float f=vM.w<.25?9.:13.;vec2 a=texture2D(tNoise,p.zy*f).rg*w.x+texture2D(tNoise,p.xz*f).rg*w.y+texture2D(tNoise,p.xy*f).rg*w.z;return vM.w<.25?a.g*1.5:vM.w<.75?a.r*.55:0.;}`)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vC.rgb;vec3 kn=normalize(vON);float gr=grain(vO,kn),grx=gr,gry=gr;if(vM.w<.75){grx=grain(vO+dFdx(vO),kn);gry=grain(vO+dFdy(vO),kn);}if(vM.w<.25)diffuseColor.rgb*=.72+.38*gr;else if(vM.w<.75)diffuseColor.rgb*=.86+.4*gr;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness*vM.x,.06,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*vM.y;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);float hs=vM.w<.25?.0034:.0022;vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 g=sign(dt)*((grx-gr)*hs*r1+(gry-gr)*hs*r2);normal=normalize(abs(dt)*normal+g);}')
        .replace('#include <aomap_fragment>', 'float ao=vC.a;reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao*ao;reflectedLight.directDiffuse*=mix(1.,ao,.55);{float nv=1.-saturate(dot(normal,normalize(vViewPosition)));reflectedLight.indirectDiffuse+=diffuseColor.rgb*vM.z*pow(nv,2.6)*vec3(.95,.86,.7)*1.1*ao;}');
    };
    m.customProgramCacheKey = () => 'figur'; return m;
  }

  function eyeMap(kind, iris) {
    const k = kind + iris; if (eyeTex[k]) return eyeTex[k]; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = kind === 'frog' ? '#fbe9a8' : '#fdf6e6'; g.fillRect(0, 0, 256, 256); const sh = g.createRadialGradient(128, 128, 60, 128, 128, 128); sh.addColorStop(0, 'rgba(120,70,50,0)'); sh.addColorStop(1, 'rgba(110,60,50,.55)'); g.fillStyle = sh; g.fillRect(0, 0, 256, 256);
    const R = kind === 'slit' ? 84 : kind === 'frog' ? 78 : 66, q = g.createRadialGradient(128, 150, 8, 128, 128, R); q.addColorStop(0, '#fff6c8'); q.addColorStop(.35, iris); q.addColorStop(.85, iris); q.addColorStop(1, '#1b120c'); g.fillStyle = q; g.beginPath(); g.arc(128, 128, R, 0, 7); g.fill(); g.globalAlpha = .25; g.strokeStyle = '#1b120c'; g.lineWidth = 2; for (let a = 0; a < 6.28; a += .19) { g.beginPath(); g.moveTo(128 + Math.cos(a) * R * .5, 128 + Math.sin(a) * R * .5); g.lineTo(128 + Math.cos(a) * R * .93, 128 + Math.sin(a) * R * .93); g.stroke(); } g.globalAlpha = 1;
    g.fillStyle = '#0a0807'; g.beginPath(); if (kind === 'slit') g.ellipse(128, 128, 17, 62, 0, 0, 7); else if (kind === 'frog') g.ellipse(128, 128, 52, 25, 0, 0, 7); else g.arc(128, 128, 36, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(150, 104, 13, 0, 7); g.fill(); g.globalAlpha = .7; g.beginPath(); g.arc(108, 150, 6, 0, 7); g.fill();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return eyeTex[k] = t;
  }

  /* Arm als weicher Schlauch von der Schulter bis zum Handgelenk */
  const RI = 13, SE = 12;
  function sleeve(col, m, fat) {
    const n = (RI + 1) * (SE + 1), g = new T.BufferGeometry(), I = []; for (let i = 0; i < RI; i++) for (let j = 0; j < SE; j++) { const a = i * (SE + 1) + j, b = a + SE + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setIndex(I); fetchModels.solid(g, col, m); g.shared = false; g.boundingSphere = new T.Sphere(new T.Vector3(0, 1, .2), 1.5);
    const K = [0, 1, 2].map(() => new T.Vector3()), P = new T.Vector3(), D = new T.Vector3(), N = new T.Vector3(), B = new T.Vector3(), up = new T.Vector3();
    g.bend = (S, E, W) => { // Bézierkurve mit rundem Ellenbogen
      K[0].copy(E).sub(S).multiplyScalar(.82).add(S); K[1].copy(E).sub(W).multiplyScalar(.8).add(W); const p = g.attributes.position.array, q = g.attributes.normal.array; up.copy(E).sub(S).cross(D.copy(W).sub(E)); if (up.lengthSq() < 1e-6) up.set(1, 0, 0); up.normalize();
      for (let i = 0; i <= RI; i++) { const t = i / RI, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; P.set(0, 0, 0).addScaledVector(S, a).addScaledVector(K[0], b).addScaledVector(K[1], c).addScaledVector(W, d); D.set(0, 0, 0).addScaledVector(S, -3 * u * u).addScaledVector(K[0], 3 * u * u - 6 * u * t).addScaledVector(K[1], 6 * u * t - 3 * t * t).addScaledVector(W, 3 * t * t).normalize(); B.copy(up).addScaledVector(D, -up.dot(D)).normalize(); N.crossVectors(B, D);
        const e = Math.exp(-((t - .5) ** 2) * 60), r = fat * ((.084 * u + .056 * t) * (1 - .45 * Math.exp(-t * 16)) + .006 * e + Math.sin(t * 34) * .002 * (.3 + e)); for (let j = 0; j <= SE; j++) { const w = j / SE * 6.28319, x = Math.cos(w), y = Math.sin(w), k = (i * (SE + 1) + j) * 3; for (const [o, ax] of [[0, 'x'], [1, 'y'], [2, 'z']]) { const v = N[ax] * x + B[ax] * y; q[k + o] = v; p[k + o] = P[ax] + v * r; } } }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    }; return g;
  }

  function build(k) {
    const F = M.fig[k], mats = [], V = (x, y, z) => new T.Vector3(x, y, z), keep = m => { mats.push(m); return m; }, main = keep(material()), own = [];
    const root = new T.Group(), body = new T.Group(), head = new T.Group(); root.add(body); body.add(head); head.position.set(...HEAD);
    const mesh = (p, g, m, sh = true) => { const o = new T.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; p.add(o); return o; };
    const ears = []; let jaw = null; mesh(body, geo[k + '_body'], main); mesh(head, geo[k + '_head'], main);
    for (const n of F.parts) if (!['body', 'head'].includes(n)) { const g = geo[k + '_' + n], o = mesh(head, g, main, n !== 'whisk' && n !== 'glass'); o.position.set(g.piv[0] - HEAD[0], g.piv[1] - HEAD[1], g.piv[2] - HEAD[2]); if (n[0] === 'e') ears.push(o); if (n === 'jaw') jaw = o; }
    /* Augen mit Lidern und Brauen */
    const eyes = [], lids = [], brows = [], leds = []; let mouth = null; const gloss = tex => keep(new T.MeshStandardMaterial(tex ? { map: tex, roughness: .12, envMapIntensity: .9 } : { color: '#0a0d13', roughness: .05, metalness: .25, envMapIntensity: 1.6 }));
    let em; F.eyes.forEach((e, i) => {
      const g = new T.Group(); g.position.set(e.p[0] - HEAD[0], e.p[1] - HEAD[1], e.p[2] - HEAD[2]); g.rotation.set(...e.r.map(x => x * Math.PI / 180)); g.scale.set(...e.s); head.add(g); em = em || gloss(e.kind === 'alien' ? null : eyeMap(e.kind, e.iris)); const b = mesh(g, ballGeo, em, false); eyes.push(b);
      const lm = i ? lids[0].up.material : keep(material(e.lid)), up = mesh(g, lidUp, lm, false), low = mesh(g, lidLow, lm, false); lids.push({ up, low, kind: e.kind });
      if (e.brow) { const w = mesh(head, capGeo, i ? brows[0].material : keep(material(e.brow)), false); w.base = V(e.p[0] * 1.02 - HEAD[0], e.p[1] + e.s[1] * 1.32 - HEAD[1], e.p[2] + e.s[2] * .78 - HEAD[2]); w.side = Math.sign(e.p[0]); w.rotation.y = w.side * .4; w.scale.set(e.s[0] / .046, 1.05, 1); brows.push(w); }
    });
    if (F.led) { const m = keep(new T.MeshStandardMaterial({ color: '#000', emissive: F.led.col, emissiveIntensity: 1.5 })); F.led.eyes.forEach(p => { const o = mesh(head, ballGeo, m, false); o.position.set(p[0] - HEAD[0], p[1] - HEAD[1], p[2] - HEAD[2]); o.r = F.led.r; o.scale.set(o.r, o.r * 1.15, .008); leds.push(o); }); if (F.led.mouth) { mouth = new T.Group(); mouth.position.set(...F.led.mouth.map((v, i) => v - HEAD[i])); head.add(mouth); for (let i = -3; i <= 3; i++) { const o = mesh(mouth, ballGeo, m, false); o.position.x = i * .021; o.scale.set(.0075, .008, .006); } mouth.bars = 1; } }
    if (F.mouth) { mouth = mesh(head, ballGeo, keep(new T.MeshStandardMaterial({ color: F.mouth.col, roughness: .5 })), false); mouth.position.set(...F.mouth.p.map((v, i) => v - HEAD[i])); mouth.w = F.mouth.w; mouth.scale.set(mouth.w, .002, .02); }
    /* Arme */
    const cm = keep(material(F.cuff)), hm = keep(material(F.hand)); if (k === 1) { hm.roughness = .6; }
    const arm = s => { const g = sleeve(F.sleeve[0], k === 1 ? [90, 110, 0, 255] : CLOTH, k === 0 ? 1.16 : k === 1 ? .82 : 1); own.push(g); const o = mesh(body, g, main), h = new T.Group(); body.add(h); const cu = mesh(h, cuffGeo, cm); cu.position.z = -.02; cu.scale.setScalar(k === 0 ? 1.1 : .9); const hs = {}; for (const p of POSES) { hs[p] = mesh(h, geo['hand_' + p], hm); hs[p].scale.set(s < 0 ? 1.12 : -1.12, 1.12, 1.12); hs[p].position.z = .012; hs[p].visible = p === 'rest'; } o.frustumCulled = false; return { s, S: V(s * .2, 1.062, -.005), tube: g, hand: h, hs, pose: 'rest', at: V(s * .2, .9, .5), to: V(s * .2, .9, .5), dir: null, up: null, d: V(0, 0, 1), u: V(0, 1, 0) }; };
    const R = arm(-1), L = arm(1), a = V(), b = V(), c = V(), x = V(), y = V(), z = V(), mt = new T.Matrix4(), q = new T.Quaternion(), e = V(), t = V();
    function solve(o, k = 1) {
      a.copy(o.at).sub(o.S); const d = Math.min(a.length(), L1 + L2 - .008), D = a.normalize(); t.copy(o.S).addScaledVector(D, d); const xx = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - xx * xx)); b.set(o.s * .8, -1, -.25); b.addScaledVector(D, -b.dot(D)).normalize(); e.copy(o.S).addScaledVector(D, xx).addScaledVector(b, h); o.tube.bend(o.S, e, t);
      z.copy(o.dir || c.copy(t).sub(e)).normalize(); o.d.lerp(z, k).normalize(); o.u.lerp(o.up || c.set(0, 1, 0), k).normalize(); z.copy(o.d); y.copy(o.u).addScaledVector(z, -o.u.dot(z)); if (y.lengthSq() < 1e-4) y.set(0, 0, -1); y.normalize(); x.crossVectors(y, z); mt.makeBasis(x, y, z); q.setFromRotationMatrix(mt); o.hand.position.copy(t); o.hand.quaternion.copy(q);
      if (o.shown !== o.pose) { for (const p of POSES) o.hs[p].visible = p === o.pose; o.shown = o.pose; }
    }
    /* Mimik: lid 0 offen bis 1 zu, brow -1 grimmig bis 1 ängstlich, open Mund, look Blick in Kopfkoordinaten */
    const face = { lid: .22, brow: 0, open: 0, look: V(0, 0, 1) }, now = { lid: .22, brow: 0, open: 0, look: V(0, 0, 1) };
    function mimic(dt, tm) {
      const k1 = 1 - Math.exp(-dt * 11); for (const n of ['lid', 'brow', 'open']) now[n] += (face[n] - now[n]) * k1; now.look.lerp(face.look, k1).normalize(); const zt = (tm * .85 + F.parts.length + k * 1.37) % 3.9, bl = zt < .16 ? Math.sin(zt / .16 * Math.PI) : 0, lid = Math.max(now.lid, bl);
      const ex = Math.atan2(now.look.x, now.look.z), ey = Math.asin(Math.max(-1, Math.min(1, now.look.y))); eyes.forEach((o, i) => { o.rotation.set(Math.max(-.4, Math.min(.4, -ey)), Math.max(-.5, Math.min(.5, ex - o.parent.rotation.y * .8)), 0); const l = lids[i], al = l.kind === 'alien'; l.up.rotation.x = -1.0 + (al ? .1 : 0) + lid * 1.62; l.low.rotation.x = .98 - lid * .55 - (now.brow < 0 ? -now.brow * .18 : 0); });
      brows.forEach(o => { o.position.copy(o.base); o.position.y += now.brow * .014 - lid * .006; o.rotation.z = o.side * (now.brow < 0 ? -now.brow * .42 : -now.brow * .34) + o.side * .06; });
      leds.forEach(o => { o.scale.y = Math.max(.12, 1.15 - lid * 1.15 + (now.brow > 0 ? now.brow * .25 : 0)) * o.r; o.rotation.z = Math.sign(o.position.x) * (now.brow < 0 ? -now.brow * .5 : -now.brow * .3); o.position.x += (Math.sign(o.position.x) * .075 + ex * .02 - o.position.x) * .3; });
      if (jaw) jaw.rotation.x = now.open * (k === 8 ? .55 : k === 7 ? .34 : .48); if (mouth) { if (mouth.bars) mouth.children.forEach((o, i) => { o.scale.y = .006 + now.open * .02 * (.4 + Math.abs(Math.sin(tm * 21 + i * 1.7))); }); else mouth.scale.y = .003 + now.open * .03; }
    }
    return { k, root, body, head, eyes, ears, R, L, solve, face, mimic, mats, name: NAMES[k],
      ghost(on) { for (const m of mats) { m.transparent = on; m.opacity = on ? .4 : 1; m.depthWrite = !on; m.needsUpdate = true; } root.traverse(o => { if (o.isMesh && o.castShadow !== undefined) { if (o._s === undefined) o._s = o.castShadow; o.castShadow = on ? false : o._s; } }); },
      free() { own.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); } };
  }
  /* Feste Teile mit gleichem Material verschmelzen, das spart Zeichenaufwand. */
  function bake(g) {
    const by = new Map(); for (const o of [...g.children]) { if (o.isMesh && !o.children.length && !o.live) { const k = o.material.uuid + o.castShadow; if (!by.has(k)) by.set(k, []); by.get(k).push(o); } else if (o.isGroup) bake(o); }
    for (const l of by.values()) { if (l.length < 2) continue; let v = 0, x = 0; for (const o of l) { v += o.geometry.attributes.position.count; x += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; } const P = new Float32Array(v * 3), N = new Float32Array(v * 3), I = new Uint32Array(x); let a = 0, b = 0;
      for (const o of l) { o.updateMatrix(); const q = o.geometry.clone().applyMatrix4(o.matrix), n = q.attributes.position.count, ix = q.index; P.set(q.attributes.position.array, a * 3); N.set(q.attributes.normal.array, a * 3); if (ix) for (let i = 0; i < ix.count; i++) I[b++] = ix.array[i] + a; else for (let i = 0; i < n; i++) I[b++] = i + a; a += n; q.dispose(); o.geometry.dispose(); g.remove(o); }
      const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(N, 3)); m.setIndex(new THREE.BufferAttribute(I, 1)); const o = new THREE.Mesh(m, l[0].material); o.castShadow = l[0].castShadow; o.receiveShadow = true; g.add(o); }
  }
  window.Figures = { NAMES, load, build, bake, material, geo };
})();
