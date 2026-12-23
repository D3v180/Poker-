/* Oberfläche von Blackjack und Liar's Table. app.js liefert die Bausteine und ruft je Spiel dieselben Funktionen auf:
   host: kv, mid, draw, seat, foot. Handy: phone liefert {top, body, foot, mine, others}. */
window.GameUI = u => {
  const { $, put, esc, fmt, card, back, logo } = u, B = Blackjack, L = Liar;
  const PIP = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  const die = (d, cls = '', wild) => `<svg class="die ${cls}" viewBox="0 0 40 40" role="img" aria-label="${d}"><rect x="1" y="1" width="38" height="38" rx="9"/>${d === 1 && wild ? '<path transform="translate(20 20) scale(.083)" d="M0-192 15-36 63-63 36-15 192 0 36 15 63 63 15 36 0 192-15 36-63 63-36 15-192 0-36-15-63-63-15-36z"/>' : PIP[d].map(([x, y]) => `<circle cx="${20 + x * 10}" cy="${20 + y * 10}" r="4"/>`).join('')}</svg>`;
  const lcard = (c, cls = '') => `<span class="card lc k${c} ${cls}" role="img" aria-label="${L.RANK[c]}"><b>${c === 3 ? '★' : 'QKA'[c]}</b>${logo}<i>${L.RANK[c]}</i></span>`;
  /* Trommel mit sechs Kammern; n = schon abgedrückt. */
  const drum = (n, cls = '') => `<svg class="drum ${cls}" viewBox="-50 -50 100 100" aria-hidden="true"><path class="ptr" d="M-5-50h10L0-41z"/><g class="rot" style="--r:${-60 * n}deg"><circle r="40"/>${Array.from({ length: 6 }, (_, k) => { const a = k * 60 * Math.PI / 180; return `<circle class="ch ${k < n ? 'used' : ''}" cx="${(Math.sin(a) * 25).toFixed(1)}" cy="${(-Math.cos(a) * 25).toFixed(1)}" r="9"/>`; }).join('')}<circle class="ax" r="6"/></g></svg>`;
  const pips = n => `<span class="pips" role="img" aria-label="${n} von 6 Kammern benutzt">${Array.from({ length: 6 }, (_, k) => `<i class="${k < n ? 'x' : ''}"></i>`).join('')}</span>`;
  const by = (P, id) => P.s.find(s => s.i === id) || { n: '' };
  const names = a => a.length > 3 ? `${a.length} Spieler` : a.join(', ');

  /* ================= Blackjack ================= */
  const val = cs => { const v = B.value(cs); return (v.soft && v.t < 21 ? 'Soft ' : '') + v.t; };
  const hand = (h, cur) => `<span class="bjh ${cur ? 'cur' : ''}">${h[0].map(c => card(c)).join('')}</span>`;
  const RES = { Blackjack: 'Blackjack', Win: 'Gewonnen', Push: 'Unentschieden', Lose: 'Verloren', Bust: 'Bust' };
  const waiting = P => P.s.filter(s => !s.p && !s.o && s.s >= P.min);
  const bjSay = P => P.pa ? 'Pause' : P.ph === 'bet' ? 'Einsätze bitte' : P.ph === 'play' ? P.s[P.turn].n + ' ist dran' : P.ph === 'dealer' ? 'Der Dealer ist dran' : P.dl.length ? 'Dealer: ' + (B.value(P.dl).t > 21 ? 'Bust mit ' + B.value(P.dl).t : B.natural({ c: P.dl }) ? 'Blackjack' : B.value(P.dl).t) : '';
  const bjLa = (s, P) => s.hs ? s.hs.map(h => h[2] ? h[2] : val(h[0])).join(' / ') : s.o ? 'Sitting out' : s.s < P.min ? 'Busted' : P.ph === 'bet' && !s.p ? 'setzt noch' : '';
  const dealer = P => P.dl.map(c => card(c)).concat(P.hid ? [back] : []);
  const bj = {
    name: 'Blackjack', unit: 'Runde',
    kv: P => `<div class="kv hideXS">Runde<b>${P.h}</b></div><div class="kv">Min. Bet<b>${fmt(P.min)}</b></div>`,
    mid: '<div class="pots" id="street">Dealer</div><div class="board" id="board"></div><div class="pot" id="pot"></div><div class="say" id="say" aria-live="polite"></div>',
    draw(P) {
      const d = dealer(P), bd = $('#board'); bd.classList.toggle('many', d.length > 5);
      const l = d.length ? d : ['<span class="card slot"></span>', '<span class="card slot"></span>'];
      while (bd.children.length > l.length) bd.lastChild.remove(); while (bd.children.length < l.length) bd.append(document.createElement('div'));
      l.forEach((h, i) => put(bd.children[i], h.replace('class="card', 'class="card in')));
      put($('#pot'), P.dl.length ? val(P.dl) : ''); put($('#say'), esc(bjSay(P)));
    },
    seat: (s, i, P) => ({ turn: i === P.turn, dim: P.ph !== 'bet' && !s.p || s.o, win: s.w > 0, show: 1, hole: s.hs ? s.hs.map((h, k) => hand(h, i === P.turn && k === s.cur && s.hs.length > 1)).join('') : '', st: fmt(s.s), la: (s.w ? (s.w > 0 ? '+' : '−') + fmt(Math.abs(s.w)) + ' ' : '') + bjLa(s, P), wager: s.b ? s.hs ? s.hs.reduce((n, h) => n + h[1], 0) : s.b : 0 }),
    foot(P) {
      if (P.ph === 'bet') { const w = waiting(P), any = P.s.some(s => s.p); return `<div class="row"><span class="soft grow">${w.length ? names(w.map(s => esc(s.n))) + (w.length === 1 ? ' setzt noch' : ' setzen noch') : ''}</span><button class="btn go" data-do="force" ${any ? '' : 'disabled'}>Karten geben</button></div>`; }
      if (P.ph === 'play') { const s = P.s[P.turn]; return `<div class="row"><span class="who grow">${esc(s.n)} ist dran</span>${s.k === 'h' && (s.x || !s.c) ? `<button class="btn small" data-do="force">Stand für ${esc(s.n)}</button>` : ''}</div>`; }
      if (P.ph === 'done') return `<div class="row"><span class="who grow">${u.H.due ? 'Nächste Runde startet gleich' : 'Runde beendet'}</span><button class="btn go" data-do="next">Nächste Runde</button></div>`;
      return '<div class="row"><span class="soft">Der Dealer zieht bis 17.</span></div>';
    },
    mini: (s, i, P) => ({ turn: i === P.turn, dim: s.o, st: fmt(s.s), la: s.hs ? bjLa(s, P) : s.b ? 'Bet ' + fmt(s.b) : bjLa(s, P) }),
    phone(P, s, i, sent) {
      const mine = P.turn === i && !P.pa && !sent, betting = P.ph === 'bet' && !s.p && !s.o && s.s >= P.min && !P.pa && !sent, ui = u.ui;
      if (ui.bh !== P.h) { ui.bh = P.h; ui.bet = Math.min(s.s, Math.max(P.min, s.lb || P.min)); }
      const hs = s.hs || [], say = mine ? 'Du bist dran' : betting ? 'Dein Einsatz' : P.ph === 'bet' ? s.p ? 'Warte auf die anderen' : 'Einsätze bitte' : P.ph === 'done' && hs.length ? hs.map(h => RES[h[2]]).join(' / ') + (s.w ? `: ${s.w > 0 ? '+' : '−'}${fmt(Math.abs(s.w))}` : '') : bjSay(P);
      const d = dealer(P);
      const body = `${d.length ? `<div class="bjd"><span class="bjh">${d.join('')}</span><span class="soft">Dealer <b class="num">${val(P.dl)}</b></span></div>` : ''}<div class="say">${esc(say)}</div>
        ${hs.length ? `<div class="bjm n${hs.length} ${hs.some(h => h[0].length > 4) ? 'long' : ''}">${hs.map((h, k) => `<div>${hand(h, mine && k === s.cur && hs.length > 1)}<b class="num">${h[2] === 'Blackjack' ? 'Blackjack' : val(h[0])}</b></div>`).join('')}</div>` : betting ? `<div class="bigbet"><span class="chip"></span><b class="num" id="bet">${fmt(ui.bet)}</b></div>` : ''}
        <div class="me"><span><span class="soft">Dein Stack</span> <span class="num">${fmt(s.s)}</span></span>${s.b ? `<span><span class="soft">Einsatz</span> <span class="num">${fmt(hs.length ? hs.reduce((n, h) => n + h[1], 0) : s.b)}</span></span>` : ''}</div>`;
      let foot = '';
      if (mine) foot = `<div class="main3">${[['stand', 'Stand'], ['hit', 'Hit']].map(([k, t]) => `<button class="btn ${k === 'hit' ? 'go' : ''}" data-do="g:${k}">${t}</button>`).join('')}</div>${P.L && (P.L.double || P.L.split) ? `<div class="main3">${P.L.double ? '<button class="btn ghost" data-do="g:double">Double</button>' : ''}${P.L.split ? '<button class="btn ghost" data-do="g:split">Split</button>' : ''}</div>` : ''}`;
      else if (betting) foot = `<div class="chips">${[1, 5, 10, 50].map((k, j) => `<button class="cchip c${j}" data-do="chip:${k * P.min}" ${ui.bet + k * P.min > s.s ? 'disabled' : ''} aria-label="${fmt(k * P.min)} dazu">${fmt(k * P.min)}</button>`).join('')}</div><div class="main3"><button class="btn ghost" data-do="chip:0">Zurücksetzen</button><button class="btn go" data-do="bet">Setzen<b>${fmt(ui.bet)}</b></button></div>`;
      else if (s.o) foot = '<button class="btn go" data-do="out:0">Sit in</button>';
      else if (s.s < P.min && !s.p | P.ph === 'done' && s.s < P.min && P.rb) foot = P.rb ? `<button class="btn go" data-do="rebuy">Rebuy ${fmt(P.rb)}</button>` : '';
      else if (P.ph === 'done' && u.solo) foot = '<button class="btn go" data-do="next">Nächste Runde</button>';
      return { mine: mine || betting, top: `<div class="kv">Runde<b>${P.h}</b></div>`, body, foot, timer: mine };
    }
  };

  /* ---- 3D-Raum: lädt im Hintergrund, bis dahin und ohne WebGL gilt die flache Ansicht ---- */
  let view = null, pk = null;
  const d3 = () => { if (!Table3D.wanted()) return false; if (Table3D.ready) return true; if (!u.ui.l3) { u.ui.l3 = 1; Table3D.load().then(ok => { if (ok) redo(); }); } return false; };
  function show3(P, me) {
    const el = $('#v3'); if (!el) return; if (!d3()) { if (view) { view.free(); view = null; } return; }
    if (!view || view.el !== el) { if (view) view.free();
      view = Table3D.View(el, me ? { me: () => u.me() ? u.me().i : null, tag: (s, i, P) => tag3(s, i, P, 1), avoid: () => document.querySelectorAll('#gi>.i3,#gi>.say'), seen: () => $('.phone .hand').clientHeight, snd, targets: P => P.s.filter(s => s.p && s.i !== me).map(s => s.i), steer: () => motion() ? Aim.dir : null, tilt: () => Aim.tilt, onTarget(id) { u.ui.target = id; if (id) Sound.buzz(15); announce(id); u.render(); } }
        : { snd, tag: tag3, avoid: () => document.querySelectorAll('#lm .i3,#say'), targets: () => [], onTap: id => u.seat(id) }); window.VIEW3 = view; }
    if (me) fit3(el); view.sync(P);
  }
  /* Die 3D-Fläche reicht am Handy immer bis zum unteren Rand. Kommen oder gehen Knöpfe, ändert sich nur der Bildausschnitt, nicht ihre Größe. */
  function fit3(el) { const p = $('.phone'), h = $('.phone .hand'), f = $('#pf'); if (!p || !h || !f) return; const H = h.getBoundingClientRect(), F = f.getBoundingClientRect(), below = F.left < H.right - 9 && F.top >= H.bottom - 2, z = Math.round(below ? p.getBoundingClientRect().bottom - H.top : H.height) + 'px'; if (el.style.height !== z) el.style.height = z; }
  addEventListener('resize', () => { const el = $('.phone #v3'); if (el) fit3(el); });
  /* Töne, die genau zum Bild passen. Bei gemeinsamem Spiel nur am iPad und bei den Beteiligten. */
  const snd = k => { const S = u.C && u.C.S, b = S && S.bang, m = u.me && u.me(); if (S && !u.solo && b && m && m.i !== b.s && m.i !== b.t) return; Sound[k](); if (m && b && b.t === m.i) { if (k === 'hit') Sound.buzz([260, 50, 120]); else if (k === 'whiz') Sound.buzz([30, 170, 40, 140, 50, 100, 60, 70, 70]); else if (k === 'thud') Sound.buzz(180); } };
  const tag3 = (s, i, P, small) => { const v = liar.seat(s, i, P); return { cls: `${v.turn ? 'turn' : ''} ${v.dim ? 'fold' : ''} ${/target/.test(v.cls) ? 'target' : ''} ${v.win ? 'win' : ''}`, html: P.ph === 'reveal' && P.rv.call === s.i ? '<b class="shout">Liar!</b>' : `<b>${s.x ? '<i class="gone-dot"></i>' : ''}${esc(s.n)}</b>${small ? '' : v.st}${v.la ? `<small>${v.la}</small>` : ''}` }; };
  /* Zielwechsel gebremst melden, damit das Netz nicht mit jedem Grad Bewegung arbeitet. */
  let wantId, sentId, sendId = 0; function announce(id) { wantId = id; if (!sendId) flushAim(); }
  function flushAim() { const P = u.C && u.C.S; if (!P || P.ph !== 'shoot' || sentId === P.tk + ':' + wantId) return; sentId = P.tk + ':' + wantId; u.C.send({ a: 'aim', t: wantId }); sendId = setTimeout(() => { sendId = 0; flushAim(); }, 250); }

  /* ---- Figur auswählen ---- */
  const pickBox = '<div class="pk" id="pk3"></div><div id="pkf"></div>';
  function pickMount(P, s) {
    const el = $('#pk3'), ui = u.ui; if (!el) return; if (!pk || pk.el !== el) { if (pk) pk.free(); ui.pick = s.sk || 0; pk = Table3D.Picker(el, ui.pick, k => { ui.pick = k; pickFoot(); }); window.PICK3 = pk; } pickFoot();
  }
  function pickFoot() {
    const P = u.C && u.C.S, f = $('#pkf'); if (!P || !f) return; const k = u.ui.pick, s = u.me(), o = P.s.find(x => x.sk === k && x !== s && x.k === 'h' && x.c), mine = s && s.sk === k;
    put(f, `<div class="row pkn"><button class="btn" data-do="pkgo:-1" aria-label="Vorherige Figur">‹</button><h2 class="grow" aria-live="polite">${Figures.NAMES[k]}</h2><button class="btn" data-do="pkgo:1" aria-label="Nächste Figur">›</button></div><button class="btn go big" data-do="skin" ${o || mine ? 'disabled' : ''}>${mine ? 'Das bist du' : o ? 'Vergeben an ' + esc(o.n) : 'Diese Figur nehmen'}</button>`);
  }
  /* Merkt sich die zuletzt gewählte Figur und meldet sie einmal je Tisch. */
  function wish(P, s) { const k = Store.get('skin'), C = u.C; if (k === undefined || C.wished === P.id) return; C.wished = P.id; if (k !== s.sk) C.send({ a: 'skin', v: k }); }

  /* ================= Liar's Table ================= */
  const bidT = (b, w) => `${b.n} × ${die(b.f, 'sm', w)}`;
  const spoil = (P, s) => P.ph === 'bang' && P.bang.hit && P.bang.t === s.i; // erst nach der Animation verraten
  const said = (P, s) => !s.l ? '' : P.v2 === 'dice' ? bidT({ n: s.l[0], f: s.l[1] }, P.wi) : `legt ${s.l}`;
  const cnt = s => { let n = 5; for (let m = s.u || 0; m; m &= m - 1) n--; return n; };
  const ask = P => P.v2 === 'dice' ? (P.bid ? `<div class="bid"><span class="soft">${esc(by(P, P.bid.s).n)} bietet</span><b>${bidT(P.bid, P.wi)}</b></div>` : '<div class="say">Noch kein Gebot</div>')
    : `<div class="ask">${lcard(P.r)}<div><span class="soft">Gefragt sind</span><b>${L.PL[P.r]}</b>${P.lp ? `<span>${esc(by(P, P.lp.s).n)} hat ${P.lp.n} ${P.lp.n === 1 ? 'Karte' : 'Karten'} gelegt</span>` : '<span class="soft">Noch nichts gelegt</span>'}</div></div>`;
  function verdict(P) {
    const r = P.rv, a = by(P, r.call), b = by(P, r.by);
    return `<div class="verd ${r.ok ? 'ok' : 'lie'}"><span class="soft">${esc(a.n)} ruft Liar</span>${P.v2 === 'dice' ? `<b class="num">${bidT(P.bid, P.wi)}</b><span>geboten, ${r.n} sind es wirklich</span>` : `<div class="cardsrow">${r.c.map(c => lcard(c, 'in ' + (c === P.r || c === 3 ? 'hit' : ''))).join('')}</div>`}<strong>${r.ok ? esc(b.n) + ' hat die Wahrheit gesagt' : esc(b.n) + ' hat gelogen'}</strong></div>`;
  }
  function bang(P, me) {
    const b = P.bang, s = by(P, b.s), t = by(P, b.t), self = b.s === b.t, T = t.i === me ? 'Dich' : esc(t.n);
    return `<div class="bang ${b.hit ? 'hit' : 'safe'}">${drum(b.ch - 1, 'spin')}<strong>${self ? `${s.i === me ? 'Du drückst' : esc(s.n) + ' drückt'} ab` : `${s.i === me ? 'Du schießt' : esc(s.n) + ' schießt'} auf ${t.i === me ? 'dich' : esc(t.n)}`}</strong><b class="res">${b.hit ? (t.i === me ? 'Du bist raus' : T + ' ist raus') : 'Klick. Leer.'}</b></div>`;
  }
  const winner = (P, me) => `<div class="champ">${logo}<strong>${P.ch === me ? 'Du gewinnst' : esc(by(P, P.ch).n || 'Niemand') + (P.ch ? ' gewinnt' : '')}</strong></div>`;
  const lsay = P => P.pa ? 'Pause' : P.ph === 'play' ? P.s[P.turn].n + ' ist dran' : P.ph === 'shoot' ? by(P, P.sr).n + (P.sh === 'classic' ? ' muss abdrücken' : P.aim ? ' zielt auf ' + by(P, P.aim).n : ' sucht ein Ziel') : '';
  const X = '<svg class="xhair" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="34"/><path d="M0-48v26M0 48V22M-48 0h26M48 0H22"/></svg>';
  const liar = {
    name: "Liar's Table", unit: 'Runde',
    kv: P => `<div class="kv">Runde<b>${P.h}</b></div><div class="kv hideXS">Im Spiel<b>${P.s.filter(s => s.p).length} von ${P.s.length}</b></div>`,
    mid: '<div id="lm"></div><div class="say" id="say" aria-live="polite"></div>', extra: '<div id="v3"></div><svg id="beam" aria-hidden="true"><line/></svg>',
    draw(P) {
      const three = d3(); $('#felt').classList.toggle('d3', three); if (three) { put($('#lm'), info3(P)); put($('#say'), P.ph === 'play' ? esc(lsay(P)) : ''); show3(P); return shotSound(P, 1); } show3(P);
      put($('#lm'), P.ph === 'reveal' ? verdict(P) : P.ph === 'bang' ? bang(P) : P.ph === 'done' ? winner(P) : P.ph === 'shoot' ? `<div class="shoot">${drum(by(P, P.sr).g)}<span class="soft">Kammer ${by(P, P.sr).g + 1} von 6</span></div>` : ask(P));
      put($('#say'), esc(lsay(P))); shotSound(P, 1);
    },
    after(P) { // Ziellinie zwischen den Plätzen
      if ($('#felt').classList.contains('d3')) return;
      const f = $('#felt'), l = $('#beam line'), a = P.s.findIndex(s => s.i === P.sr), b = P.s.findIndex(s => s.i === (P.bang ? P.bang.t : P.aim)), on = a >= 0 && b >= 0 && a !== b && !f.classList.contains('flat') && (P.ph === 'shoot' || P.ph === 'bang');
      $('#beam').style.display = on ? '' : 'none'; if (!on) return;
      const F = f.getBoundingClientRect(), c = k => { const r = $('#seats').children[k].children[1].getBoundingClientRect(); return [r.x + r.width / 2 - F.x, r.y + r.height / 2 - F.y]; }, [x1, y1] = c(a), [x2, y2] = c(b);
      for (const [k, v] of Object.entries({ x1, y1, x2, y2 })) l.setAttribute(k, v);
    },
    seat(s, i, P) {
      const sp = spoil(P, s), alive = s.p || sp, dice = s.dc ? s.dc.map(d => die(d, d === P.bid.f || P.wi && d === 1 ? 'hit' : '', P.wi)).join('') : '';
      return { turn: i === P.turn || P.ph === 'shoot' && P.sr === s.i, dim: !alive, win: P.ph === 'done' && P.ch === s.i, cls: (sp ? 'dying ' : '') + ((P.aim === s.i && P.ph === 'shoot' || P.bang && P.bang.t === s.i) && P.sr !== s.i ? 'target' : ''), show: dice ? 1 : 0, hole: dice ? `<span class="dice">${dice}</span>` : alive && P.v2 === 'deck' ? `<span class="bjh">${back.repeat(cnt(s))}</span>` : '', st: pips(s.g), la: (alive ? said(P, s) : 'Raus') + (s.wn ? ` <span class="wins">★ ${s.wn}</span>` : '') };
    },
    foot(P) {
      if (P.ph === 'done') return `<div class="row"><span class="who grow">${esc(by(P, P.ch).n || '')} gewinnt</span><button class="btn" data-do="players">Spieler</button><button class="btn go" data-do="next">Nochmal spielen</button></div>`;
      const s = P.ph === 'play' ? P.s[P.turn] : P.ph === 'shoot' ? by(P, P.sr) : null, off = s && s.k === 'h' && (s.x || !s.c);
      return `<div class="row"><span class="soft grow">${P.v2 === 'dice' ? (P.wi ? 'Einsen zählen als jede Zahl.' : 'Einsen zählen nur als Eins.') : 'Joker zählen immer als wahr.'}</span>${off ? `<button class="btn small" data-do="force">Für ${esc(s.n)} spielen</button>` : ''}</div>`;
    },
    mini: (s, i, P) => { const sp = spoil(P, s); return { turn: i === P.turn || P.ph === 'shoot' && P.sr === s.i, dim: !s.p && !sp, cls: P.ph === 'shoot' && P.aim === s.i ? 'target' : '', st: pips(s.g), la: s.p || sp ? s.dc ? s.dc.map(d => die(d, 'xs ' + (d === P.bid.f || P.wi && d === 1 ? 'hit' : ''), P.wi)).join('') : said(P, s) || (P.v2 === 'deck' ? cnt(s) + ' Karten' : '') : 'Raus' }; },
    drawn(P, s) { show3(P, s.i); wish(P, s); glide(P); },
    lobby(P, s) {
      wish(P, s); if (!d3()) return false; const app = $('#app'); if (!$('#pk3')) { app._h = null; app.innerHTML = `<div class="pickp"><h1>Wähle deine Figur</h1>${pickBox}<div id="pkm"></div></div>`; }
      pickMount(P, s); put($('#pkm'), `${u.btn('aimset', motion() ? 'Handy neu ausrichten' : 'Umschauen durch Bewegen einrichten')}${u.solo ? u.btn('next', 'Spiel starten', s.sk === Store.get('skin') ? 'go' : '') : `<p class="soft">${P.s.length} am Tisch. Der Host startet das Spiel.</p>`}${u.btn('home', 'Zurück', 'ghost small')}`); return true;
    },
    phone(P, s, i, sent) {
      const ui = u.ui, me = s.i, C = u.C.cards, dice = P.v2 === 'dice', mine = P.turn === i && !P.pa && !sent, gun = P.ph === 'shoot' && P.sr === me && !P.pa && !sent;
      shotSound(P, 0, me);
      let body = '', foot = '';
      if (ui.ltk !== P.tk) { ui.ltk = P.tk; ui.sel = []; ui.target = null; const b = P.bid; ui.bn = b ? b.f === 6 ? b.n + 1 : b.n : 1; ui.bf = b ? b.f === 6 ? 1 : b.f + 1 : 2; if (b && ui.bn > (P.L ? P.L.max : 99)) { ui.bn = b.n; ui.bf = 6; } }
      const own = !C || !s.p ? '' : dice ? `<div class="dice own">${C.map(d => die(d, '', P.wi)).join('')}</div>`
        : `<div class="lh">${C.map((c, k) => s.u >> k & 1 || sent && ui.sel.includes(k) ? '' : `<button class="pickc ${ui.sel.includes(k) ? 'on' : ''}" data-do="pickc:${k}" aria-pressed="${ui.sel.includes(k)}" ${mine && P.L && P.L.play ? '' : 'disabled'}>${lcard(c, c === P.r || c === 3 ? 'hit' : '')}</button>`).join('')}</div>`;
      const three = d3(); cardsAt = {}; for (const e of document.querySelectorAll('.lh .pickc')) { const q = e.getBoundingClientRect(); cardsAt[e.dataset.do] = [e, q.left, q.top]; }
      if (three && P.ph !== 'play') {
        body = info3(P, me); if (P.ph === 'done' && u.solo) foot = '<button class="btn go" data-do="next">Nochmal spielen</button>';
        if (gun && P.sh === 'duel') { const t = by(P, ui.target); body = `<div class="i3"><strong>${motion() ? 'Zeige mit dem Handy auf dein Ziel' : 'Wische zu deinem Ziel'}</strong><span class="soft">Kammer ${s.g + 1} von 6, Trefferchance 1 von ${6 - s.g}</span></div>${X}`; foot = `<div class="main3 aimrow">${motion() ? '' : '<button class="btn" data-do="aimstep:-1" aria-label="Ziel links">‹</button>'}<button class="btn go big" id="fire" data-do="fire" ${ui.target ? '' : 'disabled'}>${ui.target ? 'Auf ' + esc(t.n) + ' schießen' : 'Kein Ziel'}</button>${motion() ? '' : '<button class="btn" data-do="aimstep:1" aria-label="Ziel rechts">›</button>'}</div><button class="btn ghost small" data-do="aimset">${motion() ? 'Neu ausrichten oder wischen' : 'Durch Bewegen zielen'}</button>`; }
        else if (gun) foot = '<button class="btn go big" data-do="fire">Abdrücken</button>';
      }
      else if (P.ph === 'done') { body = winner(P, me); if (u.solo) foot = '<button class="btn go" data-do="next">Nochmal spielen</button>'; }
      else if (P.ph === 'reveal') body = verdict(P);
      else if (P.ph === 'bang') body = bang(P, me);
      else if (P.ph === 'shoot') {
        if (gun && P.sh === 'duel') return Object.assign(aimPanel(P, s, i), { mine: true, top: top(P), timer: true });
        if (gun) { body = `<div class="shoot">${drum(s.g)}<strong>Du musst abdrücken</strong><span class="soft">Kammer ${s.g + 1} von 6</span></div>`; foot = '<button class="btn go big" data-do="fire">Abdrücken</button>'; }
        else if (P.aim === me && P.sr !== me) body = `<div class="danger">${X}<strong>${esc(by(P, P.sr).n)} zielt auf dich</strong><span>Kammer ${by(P, P.sr).g + 1} von 6</span></div>`;
        else body = `<div class="shoot">${drum(by(P, P.sr).g)}<strong>${esc(lsay(P))}</strong></div>`;
      } else {
        body = `${three ? info3(P, me) : ask(P)}<div class="say">${!s.p ? 'Du bist raus und schaust zu' : mine ? 'Du bist dran' : sent ? '<span class="later">Zug wird gesendet</span>' : esc(lsay(P))}</div>${own}`;
        if (mine && P.L) {
          const lie = P.L.call ? `<button class="btn terra" data-do="g:call">Liar!</button>` : '';
          if (dice) foot = `${P.L.bid ? `<div class="bidrow"><button class="btn" data-do="bn:-1" aria-label="Weniger">−</button><b class="num">${ui.bn} ×</b><button class="btn" data-do="bn:1" aria-label="Mehr">+</button></div><div class="faces">${[1, 2, 3, 4, 5, 6].map(f => `<button data-do="bf:${f}" aria-pressed="${ui.bf === f}">${die(f, '', P.wi)}</button>`).join('')}</div>` : ''}<div class="main3">${lie}${P.L.bid ? `<button class="btn go" data-do="bid" ${L.higher(P.bid, ui.bn, ui.bf) && ui.bn <= P.L.max ? '' : 'disabled'}>Bieten<b>${ui.bn} × ${ui.bf}</b></button>` : ''}</div>`;
          else foot = `<div class="main3">${lie}${P.L.play ? `<button class="btn go" data-do="lay" ${ui.sel.length ? '' : 'disabled'}>${ui.sel.length ? `${ui.sel.length} ${ui.sel.length === 1 ? 'Karte' : 'Karten'} legen` : 'Karten wählen'}</button>` : ''}</div>`;
        }
      }
      return { mine: mine || gun, body, foot, top: top(P), timer: mine || gun, cls: (three ? 'g3 ' : '') + (P.ph === 'shoot' && P.aim === me && P.sr !== me ? 'alarm' : P.ph === 'bang' && P.bang.t === me && P.bang.hit ? 'hitme' : '') };
    }
  };
  /* Texttafel über dem 3D-Raum: das Geschehen selbst zeigen die Figuren. */
  function info3(P, me) {
    const box = (h, s = '') => `<div class="i3">${h}${s ? `<span>${s}</span>` : ''}</div>`, n = x => x.i === me ? 'Du' : esc(x.n);
    if (P.ph === 'play') return P.v2 === 'dice' ? P.bid ? box(`<span class="soft">${n(by(P, P.bid.s))} ${P.bid.s === me ? 'bietest' : 'bietet'}</span><strong class="bidt">${bidT(P.bid, P.wi)}</strong>`) : box('<strong>Noch kein Gebot</strong>') : box(`<span class="soft">Gefragt sind</span><strong>${L.PL[P.r]}</strong>`, P.lp ? `${n(by(P, P.lp.s))} ${P.lp.s === me ? 'hast' : 'hat'} ${P.lp.n} gelegt` : 'Noch nichts gelegt');
    if (P.ph === 'reveal') { const r = P.rv, b = by(P, r.by), a = by(P, r.call), h = r.by === me; return `<div class="i3 late ${r.ok ? 'ok' : 'lie'}"><span class="soft">${n(a)} ${r.call === me ? 'rufst' : 'ruft'} Liar!</span><strong>${n(b)} ${h ? 'hast' : 'hat'} ${r.ok ? 'die Wahrheit gesagt' : 'gelogen'}</strong><span>${P.v2 === 'dice' ? `Geboten ${bidT(P.bid, P.wi)}, es sind ${r.n}` : 'Gelegt: ' + r.c.map(c => L.RANK[c]).join(', ')}</span></div>`; }
    if (P.ph === 'shoot') { const s = by(P, P.sr), self = P.sh === 'classic'; return box(`<strong>${P.aim === me && s.i !== me ? esc(s.n) + ' zielt auf dich' : self ? n(s) + (s.i === me ? ' musst' : ' muss') + ' abdrücken' : P.aim ? n(s) + ' zielt auf ' + esc(by(P, P.aim).n) : n(s) + ' sucht ein Ziel'}</strong>`, `Kammer ${s.g + 1} von 6`); }
    if (P.ph === 'bang') { const b = P.bang, t = by(P, b.t); return `<div class="i3 res3 ${b.hit ? 'lie' : 'ok'} ${b.hit && b.s !== b.t ? 'fly' : ''}"><strong>${b.hit ? n(t) + (t.i === me ? ' bist raus' : ' ist raus') : 'Klick. Leer.'}</strong></div>`; }
    return box(`<strong>${P.ch === me ? 'Du gewinnst' : esc(by(P, P.ch).n || 'Niemand') + (P.ch ? ' gewinnt' : '')}</strong>`);
  }
  /* Handkarten gleiten an ihren neuen Platz, statt zu springen. Eine neue Hand wird von unten ausgeteilt. */
  let cardsAt = {}, dealt = '';
  function glide(P) {
    const l = [...document.querySelectorAll('.lh .pickc')], fresh = dealt !== P.id + P.h; if (!l.length) return; dealt = P.id + P.h; if (!l[0].animate || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    l.forEach((e, j) => { const o = cardsAt[e.dataset.do], ease = 'cubic-bezier(.2,.8,.2,1)'; if (fresh) return e.animate({ translate: ['0 180%', '0 0'], rotate: ['14deg', '0deg'] }, { duration: 340, delay: j * 45, easing: ease, fill: 'backwards' }); if (!o || o[0] === e) return; const q = e.getBoundingClientRect(), x = o[1] - q.left, y = o[2] - q.top; if (Math.abs(x) + Math.abs(y) > 2) e.animate({ translate: [`${x}px ${y}px`, '0px 0px'] }, { duration: 240, easing: ease }); });
  }
  const top = P => `<div class="kv">Runde<b>${P.h}</b></div>`;

  /* Zielen auf dem Handy: Wischen oder Bewegen, beides über dieselbe Leiste. */
  const motion = () => Store.get('aim') === 'motion' && Aim.ready;
  function aimPanel(P, s, i) {
    const mo = motion(), n = P.s.length, t = P.s.map((x, j) => ({ x, j, a: Aim.bearing(i, j, n) })).filter(o => o.x.p && o.j !== i).sort((a, b) => a.a - b.a);
    setTimeout(startAim);
    return { body: `<div class="say">${mo ? 'Zeige mit dem Handy auf dein Ziel' : 'Wische zu deinem Ziel'}</div><div class="aim ${mo ? 'mo' : 'sw'}" id="aim" data-tk="${P.tk}">${X}<div class="strip" id="strip">${t.map(o => `<button class="tg" data-do="aimto:${o.x.i}" data-id="${o.x.i}" data-a="${o.a}"><b>${esc(o.x.n)}</b>${o.x.k === 'b' ? 'Bot' : 'Spieler'}</button>`).join('')}</div></div>
      <div class="shoot row2">${drum(s.g)}<span>Kammer ${s.g + 1} von 6<br><span class="soft">Trefferchance 1 von ${6 - s.g}</span></span></div>`,
      foot: `<button class="btn go big" id="fire" data-do="fire" disabled>Ziel wählen</button><button class="btn ghost small" data-do="aimset">${mo ? 'Neu ausrichten oder wischen' : 'Durch Bewegen zielen'}</button>` };
  }
  let sendT = 0, wantT = null;
  function setTarget(id) {
    const ui = u.ui, el = $('#aim'), f = $('#fire'); if (!el || !f || ui.target === id && el.dataset.t === String(id)) return;
    ui.target = id; el.dataset.t = String(id); for (const b of el.querySelectorAll('.tg')) b.classList.toggle('on', b.dataset.id === id);
    const s = id && u.C.S.s.find(x => x.i === id); f.disabled = !s; f.textContent = s ? `Auf ${s.n} schießen` : 'Kein Ziel'; if (s) Sound.buzz(15);
    wantT = id; if (!sendT) { u.C.send({ a: 'aim', t: id }); sendT = setTimeout(function next() { sendT = 0; if (wantT !== id && u.C) { id = wantT; u.C.send({ a: 'aim', t: id }); sendT = setTimeout(next, 250); } }, 250); }
  }
  function startAim() {
    const el = $('#aim'), st = $('#strip'); if (!el || el.dataset.go) return; el.dataset.go = 1; u.ui.target = undefined; const T = [...st.children];
    if (el.classList.contains('mo')) {
      const list = T.map(b => ({ a: +b.dataset.a, id: b.dataset.id, b }));
      Aim.cb = () => { if (!el.isConnected) { Aim.cb = null; return; } const k = el.clientWidth / 70, d = Aim.dir; for (const t of list) t.b.style.transform = `translateX(calc(${Aim.wrap(t.a - d) * k}px - 50%))`; const p = Aim.pick(list, d); setTarget(p ? p.id : null); };
      Aim.cb();
    } else {
      const near = () => { const m = st.scrollLeft + st.clientWidth / 2; let b = T[0], q = 1e9; for (const t of T) { const d = Math.abs(t.offsetLeft + t.offsetWidth / 2 - m); if (d < q) { q = d; b = t; } } setTarget(b.dataset.id); };
      const c = T[Math.floor((T.length - 1) / 2)]; st.scrollLeft = c.offsetLeft + c.offsetWidth / 2 - st.clientWidth / 2; near(); st.addEventListener('scroll', near, { passive: true });
    }
  }
  /* Ton und Vibration genau dann, wenn die Trommel steht. */
  let heard = '';
  function shotSound(P, host, me) {
    const key = P.id + P.tk; if (P.ph !== 'bang' || heard === key) return; heard = key; const b = P.bang;
    if (!host && !u.solo && b.s !== me && b.t !== me) return; Sound.spin(); setTimeout(() => { if (b.hit) { Sound.bang(); if (b.t === me && !(view && d3())) Sound.buzz([200, 60, 400]); } else { Sound.click(); if (b.t === me) Sound.buzz(40); } }, 1000 / (window.POKER_SPEED || 1));
  }

  const setup = () => u.open('Umschauen und zielen', `<div class="list">${Aim.h === null ? `<p>Du schaust dich um und zielst, indem du das Handy bewegst. Eine Kamera wird nicht benutzt. Setzt euch dafür so um das iPad, wie die Plätze auf dem Bildschirm liegen.</p>${u.btn('aimon', 'Bewegung einschalten', 'go')}` : `<p>Halte das Handy so, dass seine Oberkante auf die <b>Mitte des iPads</b> zeigt. Tippe dann auf Ausrichten.</p>${u.btn('aimzero', 'Ausrichten', 'go')}`}${u.btn('aimswipe', 'Lieber wischen')}</div>`);
  const DO = {
    force() { u.H.force(); }, g(t) { u.act({ t }); },
    chip(n) { const s = u.me(); u.ui.bet = +n ? Math.min(s.s, u.ui.bet + +n) : u.C.S.min; u.render(); }, bet() { u.C.send({ a: 'bet', h: u.C.S.h, n: u.ui.bet }); u.render(); },
    pickc(k) { const a = u.ui.sel; k = +k; u.ui.sel = a.includes(k) ? a.filter(x => x !== k) : a.length < 3 ? a.concat(k) : a; u.render(); }, lay() { if (!u.ui.sel.length) return; if (view && d3()) view.lay(u.ui.sel.map(k => ({ r: $(`[data-do="pickc:${k}"] .card`).getBoundingClientRect(), v: u.C.cards[k] }))); u.act({ t: 'play', c: u.ui.sel }); },
    bn(d) { u.ui.bn = Math.max(1, Math.min(u.C.S.L.max, u.ui.bn + +d)); u.render(); }, bf(f) { u.ui.bf = +f; u.render(); }, bid() { u.act({ t: 'bid', n: u.ui.bn, f: u.ui.bf }); },
    aimto(id) { const st = $('#strip'), b = st && [...st.children].find(x => x.dataset.id === id); if (b && !motion()) st.scrollTo({ left: b.offsetLeft + b.offsetWidth / 2 - st.clientWidth / 2, behavior: 'smooth' }); },
    fire() { const P = u.C.S; if (P.sh === 'duel' && !u.ui.target) return; u.act({ t: 'fire', n: P.sh === 'duel' ? u.ui.target : P.sr }); },
    aimstep(d) { if (view) view.step(+d); }, pkgo(d) { if (pk) pk.go(+d); },
    skin() { const k = u.ui.pick; Store.set('skin', k); u.C.send({ a: 'skin', v: k }); if (pk) pk.pick(); if ($('#sheet').open) setTimeout(() => u.close(), 1100); else setTimeout(pickFoot, 400); },
    figure() { u.open('Deine Figur', `<div class="pickd">${pickBox}</div>`); pickMount(u.C.S, u.me()); },
    nskin(id) { u.H.edit(G => { const s = G.seats.find(x => x.id === id), used = G.seats.map(x => x.skin); for (let d = 1; d < 9; d++) { const k = (s.skin + d) % 9; if (!used.includes(k)) { s.skin = k; break; } } }); },
    d3() { Store.set('3d', !Store.get('3d', true)); if (view) view.free(); view = null; u.close(); $('#app')._h = null; $('#app').innerHTML = ''; u.render(); },
    aimset: setup, async aimon() { if (await Aim.enable()) setup(); else { Store.set('aim', 'swipe'); u.close(); u.toast('Dieses Gerät liefert keine Bewegungsdaten. Du zielst durch Wischen.'); } },
    aimzero() { Aim.center(); Store.set('aim', 'motion'); u.close(); u.toast('Ausgerichtet. Zeig zum Zielen einfach auf die Person.'); redo(); }, aimswipe() { Store.set('aim', 'swipe'); u.close(); redo(); }
  };
  function redo() { const g = $('#gi'); if (g) g._h = null; const l = $('#people'); if (l) l._h = null; u.render(); }
  let faces; const face = s => { if (!d3() || s.skin === undefined) return ''; if (!faces) { if (!u.ui.pf) { u.ui.pf = 1; setTimeout(() => { faces = Table3D.portraits(); redo(); }, 60); } return '<span class="pf"></span>'; } const i = `<img class="pf" src="${faces[s.skin]}" alt="${Figures.NAMES[s.skin]}">`; return s.client ? i : `<button class="pfb" data-do="nskin:${s.id}" aria-label="Andere Figur für ${esc(s.name)}">${i}</button>`; };
  const menu3 = who => Table3D.can() ? (who && d3() ? u.btn('figure', 'Figur wechseln') : '') + u.btn('d3', Store.get('3d', true) ? '3D ausschalten' : '3D einschalten') : '';
  return { games: { bj, liar }, DO, motion, face, menu3 };
};
