'use strict';
/* Oberfläche. Jede Ansicht wird aus dem Stand neu beschrieben; put() ersetzt nur Bereiche, die sich geändert haben. */
{
const E = Engine, $ = s => document.querySelector(s), app = $('#app'), sheet = $('#sheet');
/* Link der veröffentlichten Seite: das Fenster auf claude.ai kennt seine eigene Adresse nicht. */
const PAGE_URL = Net.ON_CLAUDE ? 'https://claude.ai/artifact/3c85C1bXnRazGhUJD4Ay2T' : location.href.split('#')[0];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fmt = n => (Number(n) || 0).toLocaleString('de-DE');
const put = (el, html) => { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } };
const RANK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], SUIT = ['Spades', 'Hearts', 'Diamonds', 'Clubs'];
const logo = '<svg class="logo" aria-hidden="true"><use href="#logo"/></svg>';
const card = (c, cls = '') => { c = c & 63; return `<span class="card ${(c & 3) === 1 || (c & 3) === 2 ? 'r' : ''} ${cls}" role="img" aria-label="${SUIT[c & 3]} ${RANK[c >> 2]}"><b>${RANK[c >> 2]}</b><svg aria-hidden="true"><use href="#s${c & 3}"/></svg>${logo}</span>`; };
const back = `<span class="card back" role="img" aria-label="verdeckte Karte">${logo}</span>`, slot = '<span class="card slot"></span>';
const cards = a => (a || []).map(c => card(c)).join('');
const ACT = { sb: 'Small Blind', bb: 'Big Blind', fold: 'Fold', check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise', allin: 'All-in' };

let view = 'home', H = null, C = null, solo = null, tables = null, stopWatch = null, ui = { raise: 0, tk: -1, hide: false, picks: [] }, histId = null;
const isHost = () => view === 'host';
const NAME = { cards: 'Card Table', chips: 'Chip Bank', bj: 'Blackjack', liar: "Liar's Table" };
/* Bausteine für js/games.js */
const GU = GameUI({ $, put, esc, fmt, card, get back() { return back; }, logo, E, toast, render: () => render(), open: (t, b) => open(t, b), close: () => sheet.close(), btn: (...a) => btn(...a),
  act: m => { C.send(Object.assign({ a: 'act', tk: C.S.tk }, m)); render(); }, me: () => C && C.S && C.net && C.S.s.find(x => x.c === C.net.cid), seat: id => S.seat(id), get H() { return H; }, get C() { return C; }, get ui() { return ui; }, get solo() { return solo; } });
const game = m => GU.games[m];

const toastEl = $('#toast');
function toast(t) { const e = toastEl; (sheet.open ? sheet : document.body).append(e); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); }
let lock; async function awake() { try { if (!lock || lock.released) lock = await navigator.wakeLock.request('screen'); } catch { } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && (H || C)) awake(); });

/* ================= Start ================= */
function go(v) { view = v; app._h = null; if (sheet.open) sheet.close(); render(); }
function pile(x, y, n, d) { return `<div class="pile" style="left:${x}%;top:${y}%">${Array.from({ length: n }, (_, i) => `<span class="chip ${d ? 'd' : ''}" style="top:${-i * .13}em"></span>`).join('')}</div>`; }
function home() {
  if (!stopWatch && Net.ON_CLAUDE) { stopWatch = () => { }; Net.watchTables(l => { tables = l; if (view === 'home') home(); }).then(f => stopWatch = f); }
  const last = Store.get('sessions', []).find(s => !s.ended && !s.solo && Store.get('g.' + s.id)), name = Store.get('name', '');
  if (!app.querySelector('.home')) {
    app._h = null;
    put(app, `<div class="home"><div class="scene" aria-hidden="true"><svg class="orbit" viewBox="-500 -260 1000 520"><g transform="rotate(-8)"><ellipse rx="440" ry="205"/><g class="planet"><circle r="26"/><circle r="11"/></g></g></svg>${pile(9, 74, 5)}${pile(24, 82, 3, 1)}${pile(78, 76, 6, 1)}<div class="fan">${[49, 45, 41, 37, -1].map((c, i) => (c < 0 ? back : card(c, '')).replace('class="', `style="transform:rotate(${(i - 2) * 15}deg)" class="`)).join('')}</div></div>
    <div class="start"><div class="brand">${logo}<div><h1>Pokerrunde</h1><p>Skaper <span>Studios</span></p></div></div>
      <form class="joinbox" data-form="join"><h3>Am Handy mitspielen</h3>
        <div class="row"><input id="jname" maxlength="12" placeholder="Dein Name" aria-label="Dein Name" autocomplete="off" value="${esc(name)}"><input id="jcode" class="code" maxlength="4" placeholder="Code" aria-label="Tisch-Code" autocomplete="off" autocapitalize="characters" value="${esc(codeFromHash())}"></div>
        <button class="btn go">Beitreten</button><div id="open"></div></form>
      <div class="modes"><h3>Dieses Gerät ist der Tisch</h3><div id="resume"></div>
        <button class="mode" data-do="new:cards"><span class="pic">${card(51)}${card(45)}</span><span><strong>Card Table</strong>Texas Hold'em: Board und Pot liegen hier, die Karten hat jeder auf dem Handy.</span></button>
        <button class="mode" data-do="new:chips"><span class="pic"><span class="chip"></span><span class="chip d"></span></span><span><strong>Chip Bank</strong>Hold'em mit echten Karten, die App verwaltet Chips, Blinds und Pots.</span></button>
        <button class="mode" data-do="new:bj"><span class="pic">${card(48)}${card(37)}</span><span><strong>Blackjack</strong>Dieses Gerät ist der Dealer, alle spielen am Handy dagegen.</span></button>
        <button class="mode" data-do="new:liar"><span class="pic drumpic"><svg class="drum" viewBox="-50 -50 100 100"><circle r="42"/>${[0, 1, 2, 3, 4, 5].map(k => `<circle class="ch ${k ? '' : 'b'}" cx="${Math.sin(k * Math.PI / 3) * 25}" cy="${-Math.cos(k * Math.PI / 3) * 25}" r="9"/>`).join('')}</svg></span><span><strong>Liar's Table</strong>Lügen, anzweifeln, abdrücken. Mit Karten oder Würfeln.</span></button>
        <div class="row"><button class="btn ghost small grow" data-do="practice">Allein gegen Bots üben</button><button class="btn ghost small grow" data-do="history">Verlauf</button></div>${Net.ON_CLAUDE ? '' : '<a class="old" href="v1/">Vorherige Version öffnen</a>'}</div>
    </div></div>`);
  }
  put($('#open'), (tables || []).map(t => `<button type="button" class="btn small" data-do="table:${esc(t.code)}">Offener Tisch ${esc(t.code)} (${t.n | 0} Spieler)</button>`).join(' '));
  put($('#resume'), last ? `<button class="btn grow" style="width:100%" data-do="resume:${esc(last.id)}">Tisch ${esc(Store.get('g.' + last.id).code)} fortsetzen (${last.hands ? 'Hand ' + fmt(last.hands) : 'Lobby'})</button>` : '');
}
const codeFromHash = () => (/^#t-([A-Za-z0-9]{4})$/.exec(location.hash) || [])[1]?.toUpperCase() || '';
addEventListener('hashchange', () => { if (view === 'home' && codeFromHash()) $('#jcode').value = codeFromHash(); });
const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[E.cryptoInt(24)]).join('');

/* ================= Host ================= */
function host(G, transport) {
  if (H) H.close();
  H = new (game(G.mode) ? GameHost : Host)(G, () => { if (H && (view === 'host')) render(); });
  H.open(transport || Net.host); awake();
}
function settings(c) {
  const sel = (k, o) => `<select id="c_${k}" data-cfg="${k}">${o.map(([v, t]) => `<option value="${v}" ${String(c[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const num = k => `<input id="c_${k}" data-cfg="${k}" type="number" inputmode="numeric" min="1" value="${c[k]}">`;
  const m = H.G.mode, clock = `<label class="f">Shot Clock${sel('timer', [[0, 'Unbegrenzt'], [30, '30 Sekunden'], [60, '60 Sekunden']])}</label>`, euro = `<label class="f">Buy-in in Euro<input id="c_value" data-cfg="value" type="number" inputmode="decimal" min="0" step="0.5" value="${c.value || ''}" placeholder="ohne Geld"></label>`;
  if (m === 'liar') return `<div class="grid wide"><label class="f">Spiel${sel('play', [['deck', 'Karten'], ['dice', 'Würfel']])}</label><label class="f">Wer schießt${sel('shoot', [['duel', 'Duell: auf Gegner'], ['classic', 'Klassisch: auf sich selbst']])}</label><label class="f">Einsen beim Würfeln${sel('wild', [[true, 'Zählen als jede Zahl'], [false, 'Zählen nur als Eins']])}</label>${clock}</div>`;
  if (m === 'bj') return `<div class="grid"><label class="f">Starting Stack${num('stack')}</label><label class="f">Mindesteinsatz${num('min')}</label><label class="f">Dealer bei Soft 17${sel('s17', [[true, 'Bleibt stehen'], [false, 'Zieht noch eine']])}</label><label class="f">Rebuy${sel('rebuy', [[true, 'Erlaubt'], [false, 'Kein Rebuy']])}</label>${clock}<label class="f">Nächste Runde${sel('auto', [[true, 'Startet von selbst'], [false, 'Auf Knopfdruck']])}</label>${euro}</div>`;
  return `<div class="grid"><label class="f">Starting Stack${num('stack')}</label><label class="f">Small Blind${num('sb')}</label><label class="f">Big Blind${num('bb')}</label>
  <label class="f">Blinds steigen${sel('up', [[0, 'Nie'], [8, 'Alle 8 Hände'], [12, 'Alle 12 Hände'], [20, 'Alle 20 Hände']])}</label>
  <label class="f">Rebuy${sel('rebuy', [[true, 'Erlaubt'], [false, 'Freezeout, kein Rebuy']])}</label>
  ${H.G.mode === 'cards' ? `<label class="f">Shot Clock${sel('timer', [[0, 'Unbegrenzt'], [30, '30 Sekunden'], [60, '60 Sekunden']])}</label><label class="f">Nächste Hand${sel('auto', [[true, 'Startet von selbst'], [false, 'Auf Knopfdruck']])}</label>` : ''}
  <label class="f">Buy-in in Euro<input id="c_value" data-cfg="value" type="number" inputmode="decimal" min="0" step="0.5" value="${c.value || ''}" placeholder="ohne Geld"></label></div>`;
}
const linkText = () => ({ on: 'Handys können beitreten', wait: 'Verbindung wird aufgebaut', off: 'Keine Verbindung zu Handys möglich' })[H.link];
function qr(code) {
  const q = qrcode(0, 'M'); q.addData(PAGE_URL + '#t-' + code); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<div class="qr"><svg viewBox="0 0 ${n} ${n}" role="img" aria-label="QR-Code zum Beitreten" shape-rendering="crispEdges"><path d="${d}" fill="#0b1f26"/></svg></div>`;
}
function pairBox() {
  const G = H.G;
  return `${qr(G.code)}<div><div class="bigcode">${G.code}</div><p class="link ${H.link}">${linkText()}</p></div>
  <p class="soft">${Net.ON_CLAUDE ? 'Mit der Handy-Kamera scannen. Jeder braucht ein Claude-Konto und muss über „Teilen“ eingeladen sein.' : 'Mit der Handy-Kamera scannen oder den Code eingeben.'}</p>${Net.ON_CLAUDE ? '<claude-share></claude-share>' : ''}`;
}
const kind = s => s.kind === 'bot' ? 'Bot' : s.client ? (H.on[s.client] ? 'Handy verbunden' : 'Handy getrennt') : H.G.mode === 'chips' ? 'spielt über dieses Gerät' : 'wartet auf ein Handy';
const levelSel = s => `<select data-level="${s.id}" id="lv_${s.id}" aria-label="Schwierigkeit von ${esc(s.name)}">${Bots.LEVELS.map((l, i) => `<option value="${i}" ${s.level === i ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
function lobby() {
  const G = H.G, ch = G.mode === 'chips', n = G.seats.length;
  if (!app.querySelector('.lobby')) {
    app._h = null;
    put(app, `<div class="page"><div class="head"><h1>${NAME[G.mode]}</h1><button class="btn ghost small" data-do="home">Zurück</button></div>
    <div class="lobby"><div class="pair" id="pair"></div><div class="list" style="gap:20px"><div class="list"><h2 id="cnt"></h2><div class="people" id="people"></div>
    ${ch ? `<form class="row" data-form="addplayer" style="flex-wrap:nowrap"><input id="pname" maxlength="12" placeholder="Name am Tisch" aria-label="Name" autocomplete="off"><button class="btn">Hinzufügen</button></form>` : `<div class="row">${Bots.LEVELS.map((l, i) => `<button class="btn small grow" data-do="bot:${i}">+ Bot ${l}</button>`).join('')}</div>`}</div>
    <div class="list"><h2>Regeln</h2><div id="cfg">${settings(G.cfg)}</div></div><button class="btn go" id="start" data-do="start"></button></div></div></div>`);
  }
  put($('#pair'), pairBox());
  put($('#cnt'), n ? `${n} am Tisch` : 'Noch niemand am Tisch');
  put($('#people'), (G.mode === 'liar' && n > 1 ? '<p class="soft">Ordnet die Namen im Uhrzeigersinn so, wie ihr um das iPad sitzt. Dann stimmt das Zielen.</p>' : '') + G.seats.map((s, i) => `<div class="person">${G.mode === 'liar' ? GU.face(s) : ''}<div class="grow"><strong>${esc(s.name)}</strong><small>${kind(s)}</small></div>${s.kind === 'bot' ? levelSel(s) : ''}${G.mode === 'liar' && i ? `<button class="x" data-do="up:${s.id}" aria-label="${esc(s.name)} einen Platz nach vorn">↑</button>` : ''}<button class="x" data-do="kick:${s.id}" aria-label="${esc(s.name)} entfernen">×</button></div>`).join('') || `<p class="soft">${ch ? 'Trage alle Namen ein. Wer mag, tritt zusätzlich mit dem Handy bei und setzt dort selbst.' : 'Scannt den Code mit euren Handys und füllt freie Plätze mit Bots.'}</p>`);
  const min = G.mode === 'bj' ? 1 : 2, b = $('#start'); b.disabled = n < min; b.textContent = n < min ? (min < 2 ? 'Mindestens ein Spieler nötig' : 'Mindestens zwei Spieler nötig') : 'Spiel starten';
}
const lastText = s => !s.p && s.o ? 'Sitting out' : s.w ? '+' + fmt(s.w) : s.l ? ACT[s.l[0]] || '' : !s.p && s.s === 0 ? 'Busted' : '';
function sayText(P) {
  if (P.pa) return 'Pause';
  if (P.pe === 'award') return 'Showdown: Karten zeigen';
  if (P.ph === 'done') { const w = P.s.filter(s => s.w); return w.map(s => `${s.n} gewinnt ${fmt(s.w)}${s.d ? ' mit ' + s.d : ''}`).join(', '); }
  if (P.turn >= 0 && P.s[P.turn]) return P.s[P.turn].n + ' ist dran';
  return P.pe ? '' : 'Gleich geht es los';
}
const REAL = { preflop: 'Preflop Betting', flop: 'Flop liegt: 3 Karten', turn: 'Turn liegt: 4. Karte', river: 'River liegt: 5. Karte' };
function table() {
  const G = H.G, P = E.pub(G, H.on); if (H.paused) P.pa = 1; const n = P.s.length, ch = P.m === 'chips';
  if (!app.querySelector('.table')) {
    app._h = null;
    put(app, `<div class="table ${ch ? 'bank' : ''}"><div class="bar" id="bar"></div><div class="felt" id="felt">${logo}<div class="mid"><div class="pots" id="street"></div><div class="board" id="board"></div><div><div class="pot" id="pot"></div><div class="pots" id="pots"></div></div><div class="say" id="say" aria-live="polite"></div></div><div id="seats"></div></div><div class="foot" id="foot"></div></div>`);
    new ResizeObserver(() => { if (H && view === 'host') place(); }).observe($('#felt'));
  }
  const up = G.cfg.up ? G.cfg.up - (G.hand - 1) % G.cfg.up : 0;
  put($('#bar'), `<div class="kv">Tisch<b>${G.code}</b></div><div class="kv">Blinds<b>${fmt(P.sb)} / ${fmt(P.bb)}</b></div><div class="kv hideXS">Hand<b>${P.h}</b></div>${up ? `<div class="kv hideS">Blinds steigen in<b>${up} ${up === 1 ? 'Hand' : 'Händen'}</b></div>` : ''}<span class="grow"></span>
    ${ch ? `<button class="btn small" data-do="undo" aria-label="Zurücknehmen" ${H.undo.length ? '' : 'disabled'}><span class="hideXS">Zurücknehmen</span><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3"/></svg></button>` : `<button class="btn small" data-do="pause">${H.paused ? 'Weiter' : 'Pause'}</button>`}<button class="btn small" data-do="menu">Menü</button>`);
  put($('#street'), ch ? (E.live(G) ? (G.pending === 'award' && G.runout ? 'Alle All-in: restliche Karten aufdecken' : REAL[P.ph]) : '') : '');
  const bd = $('#board'); bd.style.display = ch ? 'none' : '';
  if (bd.children.length !== 5) bd.innerHTML = '<div></div>'.repeat(5);
  for (let i = 0; i < 5; i++) put(bd.children[i], P.b[i] == null ? slot : card(P.b[i], 'in'));
  put($('#pot'), P.pot || E.live(G) ? `<span class="chip"></span>${fmt(P.pot)}` : '');
  put($('#pots'), P.ps ? P.ps.map((a, i) => (i ? 'Side Pot ' + (P.ps.length > 2 ? i + ' ' : '') : 'Main Pot ') + fmt(a)).join(' · ') : '');
  put($('#say'), esc(sayText(P)));
  const seats = $('#seats');
  while (seats.children.length > n) seats.lastChild.remove();
  while (seats.children.length < n) seats.insertAdjacentHTML('beforeend', '<button class="seat"><div class="hole"></div><div class="plate"></div><div class="w"></div></button>');
  P.s.forEach((s, i) => {
    const el = seats.children[i], win = P.ph === 'done' && s.w; el.dataset.do = 'seat:' + s.i;
    el.className = `seat ${i === P.turn ? 'turn' : ''} ${s.f || !s.p ? 'fold' : ''} ${win ? 'win' : ''} ${el.dataset.v || ''}`;
    el.children[0].className = 'hole' + (s.hc ? ' show' : '');
    put(el.children[0], ch || !s.p || s.f && !s.hc ? '' : s.hc ? cards(s.hc) : back + back);
    put(el.children[1], `${i === P.btn ? '<span class="dealer" title="Dealer">D</span>' : ''}${s.x ? '<span class="gone-dot" title="Handy getrennt"></span>' : ''}<span class="nm">${esc(s.n)}</span><span class="st">${fmt(s.s)}</span><span class="la">${esc(P.ph === 'done' && s.d ? s.d : lastText(s))}</span>`);
    put(el.children[2], s.b ? `<span class="wager"><span class="chip"></span>${fmt(s.b)}</span>` : '');
  });
  place(); foot(G, P, ch);
}
/* Tisch von Blackjack und Liar's Table, gleicher Rahmen wie beim Poker. */
function gtable() {
  const G = H.G, g = game(G.mode), P = H.pub(), n = P.s.length;
  if (!app.querySelector('.table')) {
    app._h = null;
    put(app, `<div class="table g-${G.mode}"><div class="bar" id="bar"></div><div class="felt" id="felt">${logo}${g.extra || ''}<div class="mid">${g.mid}</div><div id="seats"></div></div><div class="foot" id="foot"></div></div>`);
    new ResizeObserver(() => { if (H && view === 'host') { place(); g.after && g.after(H.pub()); } }).observe($('#felt'));
  }
  put($('#bar'), `<div class="kv">Tisch<b>${G.code}</b></div>${g.kv(P)}<span class="grow"></span><button class="btn small" data-do="pause">${H.paused ? 'Weiter' : 'Pause'}</button><button class="btn small" data-do="menu">Menü</button>`);
  g.draw(P); const seats = $('#seats');
  while (seats.children.length > n) seats.lastChild.remove();
  while (seats.children.length < n) seats.insertAdjacentHTML('beforeend', '<button class="seat"><div class="hole"></div><div class="plate"></div><div class="w"></div></button>');
  P.s.forEach((s, i) => {
    const el = seats.children[i], v = g.seat(s, i, P); el.dataset.do = 'seat:' + s.i;
    el.className = `seat ${v.turn ? 'turn' : ''} ${v.dim ? 'fold' : ''} ${v.win ? 'win' : ''} ${v.cls || ''} ${el.dataset.v || ''}`;
    el.children[0].className = 'hole' + (v.show ? ' show' : ''); put(el.children[0], v.hole);
    put(el.children[1], `${s.x ? '<span class="gone-dot" title="Handy getrennt"></span>' : ''}<span class="nm">${esc(s.n)}</span><span class="st">${v.st}</span><span class="la">${v.la}</span>`);
    put(el.children[2], v.wager ? `<span class="wager"><span class="chip"></span>${fmt(v.wager)}</span>` : '');
  });
  place(); put($('#foot'), H.paused ? '<div class="row"><span class="who grow">Pause</span><button class="btn go" data-do="pause">Weiterspielen</button></div>' : g.foot(P)); g.after && g.after(P);
}
/* Handy-Ansicht der beiden Spiele */
function gphone(S, seat, i) {
  const g = game(S.m), st = C.st, n = S.s.length, sent = C.q.some(m => m.a === 'act' && m.tk === S.tk || m.a === 'bet' && m.h === S.h && S.ph === 'bet');
  if (!app.querySelector('.phone')) { app._h = null; put(app, `<div class="phone g"><div id="ptop"></div><div class="others" id="oth"></div><div class="hand">${S.m === 'liar' ? '<div id="v3"></div>' : ''}<div class="gin" id="gi"></div></div><div class="foot" id="pf"></div></div>`); }
  const v = g.phone(S, seat, i, sent); app.firstChild.className = `phone g g-${S.m} ${v.mine ? 'myturn' : ''} ${v.cls || ''}`;
  put($('#ptop'), `${st !== 'on' ? '<div class="banner">Verbindung unterbrochen, wird neu aufgebaut</div>' : ''}<div class="bar"><div class="kv">Tisch<b>${esc(C.code)}</b></div>${v.top}<span class="grow"></span><button class="btn small" data-do="${solo ? 'solomenu' : 'pmenu'}">Menü</button></div>`);
  put($('#oth'), Array.from({ length: n - 1 }, (_, k) => (i + 1 + k) % n).map(j => { const s = S.s[j], m = g.mini(s, j, S); return `<div class="mini ${m.turn ? 'turn' : ''} ${m.dim ? 'fold' : ''} ${m.cls || ''}"><span class="nm">${esc(s.n)}</span><span class="st">${m.st}</span><span class="la">${m.la}</span></div>`; }).join(''));
  put($('#gi'), v.body); put($('#pf'), (v.timer && S.tm ? `<div class="time"><i data-k="${S.tk}" style="animation-duration:${S.tm | 0}s"></i></div>` : '') + v.foot);
  if (g.drawn) g.drawn(S, seat);
  if (v.mine && C.buzz !== S.tk && S.ph !== 'bet') { C.buzz = S.tk; Sound.buzz(120); }
}
/* Plätze gleichmäßig auf dem Rand des Tischs verteilen, in jedem Format. */
function place() {
  const f = $('#felt'), seats = $('#seats'); if (!f || !seats || f.classList.contains('d3')) return;
  const W = f.clientWidth, Hh = f.clientHeight, n = seats.children.length; if (!W || !n) return;
  /* Zu wenig Platz für einen runden Tisch (Handy als Host): Board oben oder links, Plätze als Kacheln. */
  const flat = W < 560 || Hh < 330; f.classList.toggle('flat', flat); f.classList.toggle('wide', flat && W >= 560);
  if (flat) { f.style.setProperty('--sw', '96px'); for (const el of seats.children) { el.style.left = el.style.top = ''; el.dataset.v = ''; el.classList.remove('up', 'down', 'side'); } return; }
  const sw = Math.max(84, Math.min(158, W * (n > 6 ? .15 : .17), Hh * .27)), sh = sw * .56 + 74;
  f.style.setProperty('--sw', sw + 'px'); f.style.setProperty('--ix', sw * .5 + 'px'); f.style.setProperty('--iy', sh * .5 + 'px');
  const a = W / 2 - sw / 2 - 12, b = Hh / 2 - sh / 2 - 6, pts = [], sg = (v, p) => Math.sign(v) * Math.abs(v) ** p; let len = 0;
  for (let k = 0; k <= 360; k++) { const t = Math.PI / 2 + k * Math.PI / 180, x = a * sg(Math.cos(t), .7), y = b * sg(Math.sin(t), .7); if (k) len += Math.hypot(x - pts[k - 1][0], y - pts[k - 1][1]); pts.push([x, y, len]); }
  for (let i = 0; i < n; i++) {
    const p = pts.find(q => q[2] >= len * i / n - .01), el = seats.children[i];
    el.style.left = W / 2 + p[0] + 'px'; el.style.top = Hh / 2 + p[1] + 'px';
    const v = (p[1] < 0 ? 'up' : 'down') + (Math.abs(p[0]) < (W > 700 && Hh < 560 ? W * .3 : sw * .6) ? ' side' : ''); el.dataset.v = v; el.classList.remove('up', 'down', 'side'); el.classList.add(...v.split(' '));
  }
}
function foot(G, P, ch) {
  const f = $('#foot'); let h = '';
  const over = !H.canGo(), left = G.seats.filter(s => s.stack > 0 && !s.leaving);
  if (H.paused) h = `<div class="row"><span class="who grow">Pause</span><button class="btn go" data-do="pause">Weiterspielen</button></div>`;
  else if (G.pending === 'award') h = awardBox(G);
  else if (P.turn >= 0) {
    const s = G.seats[P.turn], off = s.kind === 'human' && !(s.client && H.on[s.client]);
    if (ch) h = `<div class="row"><span class="who grow">${esc(s.name)} ist dran</span><span><span class="soft">Schon im Pot</span> <b class="num" style="font-size:22px">${fmt(s.total)}</b></span></div>` + actions(P, P.turn);
    else h = `<div class="row"><span class="soft grow">${G.rec.acts.slice(-3).map(a => { const p = G.rec.players.find(x => x.id === a.s); return esc(p.name) + ': ' + VERB[a.a] + (a.n ? ' ' + fmt(a.n) : ''); }).join(', ')}</span>${off ? `<span class="soft">Handy getrennt</span><button class="btn small" data-do="forP">${esc(s.name)}: ${P.L.check ? 'Check' : 'Fold'}</button>` : ''}</div>`;
    if (G.cfg.timer && !ch && s.kind !== 'bot' && H.due) h += `<div class="time"><i style="animation-duration:${G.cfg.timer}s"></i></div>`;
  } else if (G.ph === 'done') h = over
    ? `<div class="row"><span class="who grow">${left.length === 1 ? esc(left[0].name) + ' hat alle Chips' : 'Zu wenige Spieler mit Chips'}</span><button class="btn" data-do="players">Spieler</button><button class="btn go" data-do="settle">Abrechnung</button></div>`
    : `<div class="row"><span class="who grow">${H.due ? 'Nächste Hand startet gleich' : !ch && G.cfg.rebuy && !G.seats.some(s => s.kind === 'human' && s.stack > 0) ? 'Warte auf Rebuy' : 'Hand beendet'}</span><button class="btn go" data-do="next">Nächste Hand</button></div>`;
  put(f, h);
}
function awardBox(G) {
  if (ui.awk !== G.tk + ':' + G.hand) { ui.awk = G.tk + ':' + G.hand; ui.picks = G.pots.map(p => p.e.length === 1 ? p.e.slice() : []); }
  const nm = id => esc(G.seats.find(s => s.id === id).name);
  return `<div class="potpick"><div class="who">Wer gewinnt?</div>${G.pots.map((p, k) => `<div class="row"><span style="width:130px">${G.pots.length > 1 ? (k ? 'Side Pot ' + (G.pots.length > 2 ? k : '') : 'Main Pot') : 'Pot'} <b class="num" style="font-size:21px">${fmt(p.a)}</b></span>${p.e.map(id => `<button class="btn small" data-do="pick:${k}:${id}" aria-pressed="${ui.picks[k].includes(id)}">${nm(id)}</button>`).join('')}</div>`).join('')}
  <div class="row"><span class="soft grow">Bei Split Pot mehrere antippen.</span><button class="btn go" data-do="award" ${ui.picks.every(p => p.length) ? '' : 'disabled'}>Pot auszahlen</button></div></div>`;
}

/* ================= Aktionsleiste (Handy und Chip-Bank) ================= */
function actions(P, i) {
  const L = P.L, me = P.s[i]; if (!L) return '';
  if (ui.tk !== P.tk) { ui.tk = P.tk; ui.raise = L.min; }
  ui.L = L; ui.bb = P.bb;
  const pot = f => Math.max(L.min, Math.min(L.max, Math.round(P.cb + (P.pot + L.call) * f)));
  const word = L.bet ? 'Bet' : 'Raise to', pre = P.ph === 'preflop';
  const quick = pre ? [['Min', L.min], ['3 BB', Math.max(L.min, Math.min(L.max, P.bb * 3))], ['Pot', pot(1)], ['All-in', L.max]] : [['Min', L.min], ['½ Pot', pot(.5)], ['¾ Pot', pot(.75)], ['Pot', pot(1)], ['All-in', L.max]];
  return `<div class="acts" data-tk="${P.tk}">${L.raise && L.max > L.min ? `<div class="sizes">${quick.map(([t, v]) => `<button class="btn small" data-do="size:${v}">${t}</button>`).join('')}</div>
    <div class="slide"><button class="btn" data-do="step:-1" aria-label="Weniger">−</button><input type="range" id="rng" min="${L.min}" max="${L.max}" step="1" value="${L.min}" aria-label="Bet Size"><button class="btn" data-do="step:1" aria-label="Mehr">+</button><input type="number" id="amt" inputmode="numeric" value="${L.min}" min="${L.min}" max="${L.max}" aria-label="Betrag"></div>` : ''}
    <div class="main3">${L.check ? '' : `<button class="btn ghost" data-do="act:fold">Fold</button>`}<button class="btn ${L.raise ? '' : 'go'}" data-do="act:${L.check ? 'check' : 'call'}">${L.check ? 'Check' : (L.call >= me.s ? 'Call All-in' : 'Call') + `<b>${fmt(L.call)}</b>`}</button>
    ${L.raise ? `<button class="btn go" data-do="act:raise"><span id="rw" data-w="${word}">${L.min >= L.max ? 'All-in' : word}</span><b id="ra">${fmt(L.min)}</b></button>` : ''}</div></div>`;
}
function setRaise(v, from) {
  const L = ui.L; if (!L) return; v = Math.round(Number(v) || 0);
  if (from !== 'amt') v = Math.max(L.min, Math.min(L.max, v));
  ui.raise = v; const r = $('#rng'), a = $('#amt');
  if (r && from !== 'rng') r.value = v; if (a && from !== 'amt') a.value = v;
  if ($('#ra')) { $('#ra').textContent = fmt(v); $('#rw').textContent = v >= L.max ? 'All-in' : $('#rw').dataset.w; }
}

/* ================= Handy ================= */
function client(code, name, transport) {
  if (C) C.net && C.net.close();
  const me = C = { code, name, q: Store.get('q.' + code, []), S: null, cards: null, st: 'connecting', net: null };
  me.send = m => { m.i = Math.max(Date.now(), (me.lastI || 0) + 1); me.lastI = m.i; me.q = me.q.concat(m).slice(-6); me.push(); };
  me.push = () => { Store.set('q.' + code, me.q); if (me.net) me.net.push({ n: me.name, q: me.q }); };
  const cb = {
    status: (s, via) => { if (C !== me) return; me.st = s; me.via = via; render(); },
    state: (s, c) => {
      if (C !== me || !s || !Array.isArray(s.s)) return;
      me.S = s; me.cards = Array.isArray(c) ? c : null; const seat = s.s.find(x => x.c === me.net.cid);
      if (seat && seat.a) { const q = me.q.filter(m => m.i > seat.a); if (q.length !== me.q.length) { me.q = q; me.push(); } }
      if (seat) me.joined = true;
      else if (!me.joined && !me.auto && !s.end && s.s.length < E.MAX_SEATS && !s.s.some(x => x.k === 'h' && !x.c)) { me.auto = true; me.send({ a: 'join' }); }
      render();
    }
  };
  Promise.resolve((transport || Net.client)(code, cb)).then(n => { if (C !== me) { n && n.close(); return; } me.net = n; if (n) me.push(); });
  Store.set('name', name); awake();
}
function phone() {
  const S = C.S, st = C.st, seat = S && C.net ? S.s.find(x => x.c === C.net.cid) : null;
  const wait = (t, sub, btn = '') => { app.querySelector('.phone') && (app._h = null); put(app, `<div class="wait"><h1>${t}</h1><p class="soft" style="max-width:34ch">${sub}</p>${btn}<button class="btn ghost" data-do="home">Zurück</button></div>`); };
  if (!S) {
    if (st === 'off') return wait('Keine Verbindung', Net.ON_CLAUDE ? 'Melde dich bei Claude an und öffne die Seite über die Einladung. Ohne Anmeldung kann das Handy nicht beitreten.' : 'Prüfe die Internetverbindung und lade die Seite neu.');
    if (st === 'nohost') return wait('Tisch ' + esc(C.code) + ' nicht gefunden', 'Stimmt der Code und ist der Tisch auf dem iPad geöffnet? Die Suche läuft weiter.');
    return wait('Tisch ' + esc(C.code), 'Verbinde mit dem Host.');
  }
  if (S.end) return wait('Spiel beendet', seat ? S.m === 'liar' ? 'Danke fürs Mitspielen.' : `Du gehst mit ${fmt(seat.s)} Chips vom Tisch.` : 'Der Host hat den Tisch geschlossen.');
  if (!seat) {
    const joining = C.q.some(m => m.a === 'join');
    const free = S.s.filter(x => x.k === 'h' && !x.c);
    if (joining && !free.length && S.s.length < E.MAX_SEATS && !C.joined) return wait('Einen Moment', 'Du bekommst gleich deinen Platz.');
    return wait('Tisch ' + esc(C.code), free.length ? 'Bist du schon eingetragen? Dann übernimm deinen Platz.' : S.s.length >= E.MAX_SEATS ? 'Alle neun Plätze sind besetzt.' : 'Du sitzt noch nicht am Tisch.',
      free.map(x => `<button class="btn" data-do="claim:${esc(x.i)}">Ich bin ${esc(x.n)}</button>`).join('') + (S.s.length < E.MAX_SEATS ? `<button class="btn go" data-do="sit">Als ${esc(C.name)} hinsetzen</button>` : ''));
  }
  if (!S.on && S.m === 'liar' && GU.games.liar.lobby(S, seat)) return;
  if (!S.on) return wait('Du sitzt am Tisch', `${S.s.length} Spieler sind da. Der Host startet das Spiel.`, S.m === 'liar' && S.sh === 'duel' ? btn('aimset', GU.motion() ? 'Zielen neu ausrichten' : 'Zielen durch Bewegen einrichten') : '');
  if (game(S.m)) return gphone(S, seat, S.s.indexOf(seat));

  const i = S.s.indexOf(seat), ch = S.m === 'chips', mine = S.turn === i && !S.pa && !C.q.some(m => m.a === 'act' && m.tk === S.tk), n = S.s.length;
  if (!app.querySelector('.phone')) {
    app._h = null;
    put(app, `<div class="phone"><div id="ptop"></div><div class="others" id="oth"></div><div class="hand"><div class="inner ${ch ? 'ch' : ''}"><div class="board" id="pb"></div><div class="info"><div class="pot" id="pp"></div><div class="say" id="ps" aria-live="polite"></div><div class="str" id="px"></div></div><div id="pm"></div><div class="me" id="pi"></div></div></div><div class="foot" id="pf"></div></div>`);
  }
  app.firstChild.classList.toggle('myturn', mine);
  put($('#ptop'), `${st !== 'on' ? '<div class="banner">Verbindung unterbrochen, wird neu aufgebaut</div>' : ''}<div class="bar"><div class="kv">Tisch<b>${esc(C.code)}</b></div><div class="kv">Blinds<b>${fmt(S.sb)} / ${fmt(S.bb)}</b></div><span class="grow"></span><button class="btn small" data-do="${solo ? 'solomenu' : 'pmenu'}">Menü</button></div>`);
  put($('#oth'), Array.from({ length: n - 1 }, (_, k) => (i + 1 + k) % n).map(j => { const s = S.s[j]; return `<div class="mini ${j === S.turn ? 'turn' : ''} ${s.f || !s.p ? 'fold' : ''}">${j === S.btn ? '<span class="dealer">D</span>' : ''}<span class="nm">${esc(s.n)}</span><span class="st">${fmt(s.s)}</span><span class="la">${s.b ? fmt(s.b) + ' ' : ''}${esc(s.b && s.l && { sb: 'SB', bb: 'BB' }[s.l[0]] || lastText(s))}</span>${s.hc ? `<span class="hole">${cards(s.hc)}</span>` : ''}</div>`; }).join(''));
  const pb = $('#pb'); pb.style.display = ch ? 'none' : ''; if (pb.children.length !== 5) pb.innerHTML = '<div></div>'.repeat(5);
  for (let k = 0; k < 5; k++) put(pb.children[k], S.b[k] == null ? slot : card(S.b[k], 'in'));
  put($('#pp'), S.pot ? `<span class="chip"></span>${fmt(S.pot)}` : '');
  put($('#ps'), mine ? 'Du bist dran' : esc(S.turn === i && !S.pa ? 'Zug wird gesendet' : sayText(S)));
  const cs = C.cards && seat.p ? C.cards : null;
  put($('#pm'), ch ? '' : cs ? `<button class="mine ${seat.f ? 'gone' : ''}" data-do="peek" aria-label="Karten ${ui.hide ? 'ansehen' : 'verdecken'}">${ui.hide ? back + back : cards(cs)}</button>` : `<div class="mine">${slot + slot}</div>`);
  const strength = cs && !ui.hide && !seat.f && S.b.length >= 3 ? E.describe(E.evaluate(cs.concat(S.b))) : '';
  put($('#pi'), `<span><span class="soft">Dein Stack</span> <span class="num">${fmt(seat.s)}</span></span>${seat.p && seat.t ? `<span><span class="soft">Schon im Pot</span> <span class="num">${fmt(seat.t)}</span></span>` : ''}`);
  put($('#px'), strength);
  let f = '';
  if (mine) f = (S.tm ? `<div class="time"><i data-k="${S.tk}" style="animation-duration:${S.tm | 0}s"></i></div>` : '') + actions(S, i);
  else if (seat.o) f = '<button class="btn go" data-do="out:0">Sit in</button>';
  else if (seat.s === 0 && (!seat.p || S.ph === 'done') && S.rb) f = `<button class="btn go" data-do="rebuy">Rebuy ${fmt(S.rb)}</button>`;
  else if (S.ph === 'done' && cs && !seat.hc) f = '<button class="btn" data-do="show">Show Cards</button>';
  else if (S.ph === 'done' && solo) f = '';
  put($('#pf'), f);
  if (mine && C.buzz !== S.tk) { C.buzz = S.tk; try { navigator.vibrate && navigator.vibrate(120); } catch { } }
}

/* ================= Fenster ================= */
function open(title, body) { sheet.innerHTML = `<div class="sheet"><div class="head"><h2>${title}</h2><button class="x" data-do="close" aria-label="Schließen">×</button></div>${body}</div>`; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
const btn = (d, t, c = '') => `<button class="btn ${c}" data-do="${d}">${t}</button>`, sure = (d, t) => `<button class="btn ghost" data-sure="1" data-do="${d}">${t}</button>`;
const S = {
  menu() { open('Menü', `<div class="grid">${btn('players', 'Spieler und Bots')}${btn('invite', 'QR-Code zeigen')}${btn('hist', game(H.G.mode) ? 'Verlauf' : 'Hände ansehen')}${btn('settle', H.G.mode === 'liar' ? 'Siege' : 'Abrechnung')}${btn('rules', 'Regeln ändern')}${game(H.G.mode) ? btn('mute', Store.get('mute') ? 'Ton einschalten' : 'Ton ausschalten') : ''}${H.G.mode === 'liar' ? GU.menu3() : ''}${btn('home', 'Zum Start')}</div>`); },
  invite() { open('Mitspielen', `<div class="pair">${pairBox()}</div>`); },
  rules() { open('Regeln', `${settings(H.G.cfg)}<p class="soft">Gilt ab der nächsten ${H.G.mode === 'cards' || H.G.mode === 'chips' ? 'Hand' : 'Runde'}.</p>${btn('close', 'Fertig', 'go')}`); },
  players() {
    const G = H.G, full = G.seats.filter(s => !s.leaving).length >= E.MAX_SEATS;
    open('Spieler', `<div class="people">${G.seats.filter(s => !s.leaving).map(s => `<div class="person"><div class="grow"><strong>${esc(s.name)}</strong><small>${G.mode === 'liar' ? `${s.wins || 0} Siege` : fmt(s.stack) + ' Chips'}, ${kind(s)}</small></div>${s.kind === 'bot' ? levelSel(s) : ''}${btn('seat:' + s.id, 'Ändern', 'small')}</div>`).join('')}</div>
    ${full ? '' : G.mode === 'chips' ? `<form class="row" data-form="addplayer" style="flex-wrap:nowrap"><input id="pname" maxlength="12" placeholder="Name" aria-label="Name" autocomplete="off"><button class="btn">Hinzufügen</button></form>` : `<div class="row">${Bots.LEVELS.map((l, i) => `<button class="btn small grow" data-do="bot:${i}">+ Bot ${l}</button>`).join('')}</div>`}`);
  },
  seat(id) {
    const G = H.G, s = G.seats.find(x => x.id === id); if (!s) return; const busy = E.live(G) && s.inHand;
    const liar = G.mode === 'liar';
    open(esc(s.name), `<p class="soft">${liar ? `${s.wins || 0} Siege` : `${fmt(s.stack)} Chips, Buy-in ${fmt(s.buyin)}${s.cash ? `, Cash-out ${fmt(s.cash)}` : ''}`}, ${kind(s)}.</p>
    <form class="row" data-form="name:${id}" style="flex-wrap:nowrap"><input id="sname" maxlength="12" value="${esc(s.name)}" aria-label="Name" autocomplete="off"><button class="btn">Umbenennen</button></form>
    ${s.kind === 'bot' ? `<label class="f">Schwierigkeit${levelSel(s)}</label>` : ''}
    ${liar ? '' : `${s.ci ? `<div class="pay"><span>${fmt(s.ci)} Chips kommen nach dieser Hand dazu.</span>${btn('unplan:ci:' + id, 'Abbrechen', 'small')}</div>` : ''}${s.co ? `<div class="pay"><span>${fmt(s.co)} Chips werden nach dieser Hand entfernt.</span>${btn('unplan:co:' + id, 'Abbrechen', 'small')}</div>` : ''}
    <form class="row money" data-form="buy:${id}"><input id="sbuy" type="number" inputmode="numeric" min="1" value="${G.cfg.stack}" aria-label="Anzahl Chips hinzufügen"><button class="btn go">Chips hinzufügen</button></form>
    <form class="row money" data-form="cash:${id}"><input id="scash" type="number" inputmode="numeric" min="1" placeholder="Anzahl" aria-label="Anzahl Chips entfernen"><button class="btn">Chips entfernen</button></form>
    ${busy ? '<p class="soft">Während einer Hand wird beides vorgemerkt und direkt danach ausgeführt.</p>' : G.mode === 'chips' ? `<form class="row money" data-form="fix:${id}"><input id="sfix" type="number" inputmode="numeric" min="0" value="${s.stack}" aria-label="Stack"><button class="btn">Stack korrigieren</button></form>` : ''}`}
    <div class="row">${btn('sitout:' + id, s.out ? 'Sit in' : 'Sit out', 'grow')}${s.client ? `<button class="btn grow" data-do="unpair:${id}">Handy trennen</button>` : ''}${sure('kick:' + id, 'Vom Tisch nehmen')}</div>`);
  },
  settle() {
    if (H.G.mode === 'liar') { const l = H.G.seats.slice().sort((a, b) => (b.wins || 0) - (a.wins || 0)); return open('Siege', `<div class="scroll"><table><thead><tr><th>Name</th><th>Siege</th></tr></thead><tbody>${l.map(s => `<tr><td>${esc(s.name)}</td><td>${s.wins || 0}</td></tr>`).join('')}</tbody></table></div>${H.G.ended ? btn('home', 'Zum Start', 'go') : sure('finish', 'Abend beenden')}`); }
    const G = H.G, r = E.settle(G), co = r.rows.some(x => x.cash), v = G.cfg.value > 0 ? G.cfg.value / G.cfg.stack : 0, eur = n => (n * v).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }), am = n => v ? eur(n) : fmt(n) + ' Chips';
    open('Abrechnung', `${r.rows.length ? `<div class="scroll"><table><thead><tr><th>Name</th><th>Buy-in</th>${co ? '<th>Cash-out</th>' : ''}<th>Stack</th><th>Ergebnis</th></tr></thead><tbody>${r.rows.sort((a, b) => b.d - a.d).map(x => `<tr><td>${esc(x.name)}</td><td>${fmt(x.buyin)}</td>${co ? `<td>${fmt(x.cash)}</td>` : ''}<td>${fmt(x.stack)}</td><td>${x.d > 0 ? '+' : ''}${v ? eur(x.d) : fmt(x.d)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="soft">Noch keine Spieler.</p>'}
    ${G.mode === 'bj' ? '<p class="soft">Beim Blackjack spielt jeder gegen die Bank. Plus zahlt die Bank aus, Minus geht an die Bank.</p>' : r.pays.length ? `<h3>Ausgleich</h3><div class="list">${r.pays.map(p => `<div class="pay"><span>${esc(p.from)} an ${esc(p.to)}</span><b class="num" style="font-size:22px">${am(p.n)}</b></div>`).join('')}</div>` : ''}
    ${r.even || G.mode === 'bj' ? '' : '<p class="soft">Bots oder Korrekturen haben Chips gewonnen oder verloren, deshalb geht die Rechnung unter euch nicht ganz auf.</p>'}
    ${G.ended ? btn('home', 'Zum Start', 'go') : sure('finish', 'Abend beenden')}`);
  },
  pmenu() { const s = C.S.s.find(x => x.c === C.net.cid); open('Menü', `<div class="list">${s ? btn('out:' + (s.o ? 0 : 1), s.o ? 'Sit in' : 'Sit out') + sure('leave', 'Tisch verlassen') : ''}${btn('home', 'Zum Start')}</div>${s && s.y ? `<p>Buy-in bisher ${fmt(s.y)}${s.y2 ? `, Cash-out ${fmt(s.y2)}` : ''}</p>` : ''}${C.S.m === 'liar' ? btn('aimset', 'Umschauen und zielen') + GU.menu3(s) : ''}<p class="soft">${C.S.m === 'cards' ? 'Tippe auf deine Karten, um sie zu verdecken.' : ''}${C.via && C.via.length ? ` Verbindung: ${C.via.includes(0) ? 'direkt' : 'über Vermittlungsserver'}.` : ''}</p>`); },
  solomenu() { const b = H.G.seats.filter(s => s.kind === 'bot'); open('Üben', `${H.G.mode === 'liar' ? btn('aimset', 'Umschauen und zielen') + GU.menu3(1) : ''}<div class="people">${b.map(s => `<div class="person"><div class="grow"><strong>${esc(s.name)}</strong></div>${levelSel(s)}</div>`).join('')}</div>${btn('hist', game(H.G.mode) ? 'Verlauf' : 'Hände ansehen')}${btn('home', 'Beenden')}`); },
  practice() { open('Üben gegen Bots', `<div class="grid">${btn('solo:cards', "Texas Hold'em")}${btn('solo:bj', 'Blackjack')}${btn('solo:deck', "Liar's Table: Karten")}${btn('solo:dice', "Liar's Table: Würfel")}</div>`); }
};

/* ================= Verlauf ================= */
const VERB = { sb: 'Small Blind', bb: 'Big Blind', fold: 'Fold', check: 'Check', call: 'Call', callall: 'Call All-in', bet: 'Bet', raise: 'Raise to', allin: 'All-in', back: 'Uncalled Bet zurück' };
function handHTML(h, all) {
  if (h.txt) return `<details><summary><span class="no">${h.no}</span><span class="grow">${h.mode === 'bj' ? h.wins.map(w => `${esc(w.name)} <b class="num" style="font-size:19px">+${fmt(w.n)}</b>`).join(', ') || 'Bank gewinnt' : esc(h.txt[h.txt.length - 1] || '')}</span></summary><div class="log">${h.txt.map(t => `<div>${esc(t)}</div>`).join('')}</div></details>`;
  const nm = id => esc((h.players.find(p => p.id === id) || {}).name), cut = { flop: [0, 3], turn: [3, 4], river: [4, 5] }; let st = '';
  const lines = []; const head = s => `<h4>${E.STREET_NAME[s]}<span class="cards">${cut[s] ? cards((h.board || []).slice(...cut[s])) : ''}</span></h4>`;
  const order = ['preflop', 'flop', 'turn', 'river'], dealt = [1, 3, 4, 5];
  const upTo = s => { while (st !== s) { st = order[order.indexOf(st) + 1]; lines.push(head(st)); } };
  for (const a of h.acts) { upTo(a.st); lines.push(`<div>${nm(a.s)}: ${VERB[a.a] || ''}${a.n ? ' <b>' + fmt(a.n) + '</b>' : ''}</div>`); }
  if (h.board.length > dealt[order.indexOf(st)]) upTo(order[dealt.indexOf(h.board.length)]);
  const seen = h.players.filter(p => p.hole && (all || (h.shown || []).includes(p.id)));
  return `<details><summary><span class="no">${h.no}</span><span class="grow">${h.wins.map(w => `${nm(w.id)} <b class="num" style="font-size:19px">+${fmt(w.n)}</b>`).join(', ')}</span><span class="cards">${cards(h.board)}</span></summary><div class="log">${seen.map(p => `<div class="pl"><span class="cards">${cards(p.hole)}</span>${esc(p.name)}${(h.wins.find(w => w.id === p.id) || {}).hd ? ', ' + esc(h.wins.find(w => w.id === p.id).hd) : ''}</div>`).join('')}${lines.join('')}</div></details>`;
}
async function handList(id, el) {
  const hs = await Store.hands(id), g = Store.get('g.' + id), over = !g || g.ended; let all = false, max = 60;
  const draw = () => { el.innerHTML = hs.length ? `${over && hs.some(h => h.mode === 'cards') ? `<button class="btn small" id="allc" aria-pressed="${all}">Verdeckte Karten aufdecken</button>` : ''}<div class="list" id="hands">${hs.slice().reverse().slice(0, max).map(h => handHTML(h, all)).join('')}</div>${hs.length > max ? '<button class="btn" id="more">Ältere Hände</button>' : ''}` : '<p class="soft">Noch keine Hand zu Ende gespielt.</p>';
    const a = el.querySelector('#allc'), m = el.querySelector('#more'); if (a) a.onclick = () => { all = !all; draw(); }; if (m) m.onclick = () => { max += 60; draw(); }; };
  draw();
}
function history() {
  const l = Store.get('sessions', []).filter(s => s.hands), s = l.find(x => x.id === histId);
  const when = t => new Date(t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' });
  app._h = null;
  if (s) { put(app, `<div class="page"><div class="head"><h1>${when(s.t)}</h1><button class="btn ghost small" data-do="history">Zurück</button></div><p class="soft">${s.names.map(esc).join(', ')}</p><div class="list" id="hl"></div><div>${sure('delsess:' + s.id, 'Diesen Abend löschen')}</div></div>`); handList(s.id, $('#hl')); return; }
  put(app, `<div class="page"><div class="head"><h1>Verlauf</h1><button class="btn ghost small" data-do="home">Zurück</button></div><div class="people">${l.map(x => `<div class="person"><div class="grow"><strong>${when(x.t)}</strong><small>${NAME[x.mode]}${x.solo ? ' (Üben)' : ''}, ${fmt(x.hands)} ${game(x.mode) ? x.hands === 1 ? 'Runde' : 'Runden' : x.hands === 1 ? 'Hand' : 'Hände'}: ${x.names.map(esc).join(', ')}</small></div>${btn('sess:' + x.id, 'Ansehen', 'small')}</div>`).join('') || '<p class="soft">Hier erscheinen eure Spielabende, sobald auf diesem Gerät eine Hand zu Ende ist.</p>'}</div></div>`);
}

/* ================= Bedienung ================= */
function render() {
  if (view === 'host') { if (!H.G.started) lobby(); else if (game(H.G.mode)) gtable(); else table(); }
  else if (view === 'phone') phone();
  else if (view === 'history') { if (!app.querySelector('.page')) history(); }
  else home();
}
function leaveAll() { if (C) { C.net && C.net.close(); C = null; } if (H) { H.close(); H = null; } solo = null; if (lock) { lock.release().catch(() => { }); lock = null; } }
const create = (m, cfg, code) => m === 'bj' ? Blackjack.newGame(cfg, code) : m === 'liar' ? Liar.newGame(cfg, code) : E.newGame(m, cfg, code);
const DO = Object.assign(GU.DO, {
  home() { leaveAll(); Aim.cb = null; app.innerHTML = ''; go('home'); },
  close() { sheet.close(); },
  new(mode) { view = 'host'; app.innerHTML = ''; host(create(mode, Object.assign({}, Store.get('cfg.' + mode, {})), newCode())); go('host'); },
  resume(id) { const G = Store.get('g.' + id); if (!G) return; view = 'host'; app.innerHTML = ''; host(G); go('host'); },
  practice: () => S.practice(),
  solo(k) {
    if (sheet.open) sheet.close(); const m = k === 'deck' || k === 'dice' ? 'liar' : k;
    solo = Net.loop(); const G = create(m, m === 'liar' ? { play: k } : { rebuy: true, stack: 1000, sb: 5, bb: 10 }, 'ÜBEN'); G.solo = true;
    H = new (game(m) ? GameHost : Host)(G, () => { }); H.open(solo.host); (m === 'cards' ? [0, 1, 1, 2] : m === 'bj' ? [1, 2] : [0, 1, 2]).forEach(l => H.addBot(l));
    client('ÜBEN', Store.get('name', '') || 'Du', solo.client); app.innerHTML = ''; go('phone');
    const next = () => { if (H && H.G === G && !G.started) H.next(); }; // in 3D wählt man erst seine Figur
    if (m === 'liar' && Table3D.wanted()) Table3D.load().then(ok => ok || next()); else setTimeout(next, 400);
  },
  table(code) { $('#jcode').value = code; FORM.join(); },
  history() { histId = null; view = 'history'; history(); }, sess(id) { histId = id; history(); },
  async delsess(id) { await Store.remove(id); histId = null; history(); },
  start() { if (H.next()) go('host'); }, next() { if (!H.next()) toast(H.G.mode === 'bj' ? 'Niemand hat genug Chips für den Mindesteinsatz.' : H.G.mode === 'liar' ? 'Mindestens zwei Spieler müssen dabei sein.' : 'Mindestens zwei Spieler brauchen Chips.'); },
  bot(l) { if (H.G.seats.length >= E.MAX_SEATS) return toast('Alle neun Plätze sind besetzt.'); H.addBot(+l); if (sheet.open) S.players(); },
  up(id) { H.edit(G => { const a = G.seats, i = a.findIndex(s => s.id === id); if (i > 0) [a[i - 1], a[i]] = [a[i], a[i - 1]]; }); },
  mute() { Store.set('mute', !Store.get('mute')); S.menu(); },
  kick(id) { H.edit(G => H.R.removeSeat(G, id)); if (sheet.open) S.players(); },
  pause() { H.paused = !H.paused; H.changed(); }, undo() { ui.awk = null; H.back(); },
  menu: S.menu, invite: S.invite, rules: S.rules, players: S.players, seat: S.seat, settle: S.settle, pmenu: S.pmenu, solomenu: S.solomenu,
  hist() { open(game(H.G.mode) ? 'Verlauf' : 'Hände', '<div class="list" id="hl2"></div>'); handList(H.G.id, $('#hl2')); },
  sitout(id) { H.edit(G => { const s = G.seats.find(x => x.id === id); s.out = !s.out; }); S.seat(id); },
  unpair(id) { H.edit(G => { G.seats.find(x => x.id === id).client = null; }); S.seat(id); toast('Der Platz kann mit einem anderen Handy übernommen werden.'); },
  unplan(k, id) { H.edit(G => { G.seats.find(x => x.id === id)[k] = 0; }); S.seat(id); },
  finish() { H.edit(G => { G.ended = true; }); S.settle(); },
  forP() { H.act(H.G.turn >= 0 && E.legal(H.G, H.G.turn).check ? 'check' : 'fold'); },
  pick(k, id) { const p = ui.picks[k], on = p.includes(id); ui.picks[k] = on ? p.filter(x => x !== id) : p.concat(id);
    if (!on && +k === 0) H.G.pots.forEach((q, j) => { if (j && !ui.picks[j].length && q.e.includes(id)) ui.picks[j] = [id]; }); render(); },
  award() { H.award(ui.picks); },
  act(t) { const n = t === 'raise' ? ui.raise : 0;
    if (t === 'raise' && !(n >= ui.L.min && n <= ui.L.max)) return toast(`Möglich sind ${fmt(ui.L.min)} bis ${fmt(ui.L.max)}.`);
    if (isHost()) { const e = H.act(t, n); if (e) toast(e); } else { C.send({ a: 'act', tk: C.S.tk, t, n }); render(); } },
  size(v) { setRaise(v); }, step(d) { setRaise(ui.raise + d * ui.bb); },
  peek() { ui.hide = !ui.hide; render(); }, show() { C.send({ a: 'show' }); }, rebuy() { C.send({ a: 'rebuy' }); },
  out(v) { C.send({ a: 'out', v: +v }); if (sheet.open) sheet.close(); }, leave() { C.send({ a: 'leave' }); C.joined = true; sheet.close(); },
  claim(id) { C.send({ a: 'join', seat: id }); }, sit() { C.joined = false; C.send({ a: 'join' }); render(); }
});
const FORM = {
  join() {
    const n = $('#jname').value.trim(), c = $('#jcode').value.trim().toUpperCase();
    if (!n) { $('#jname').focus(); return toast('Wie heißt du?'); }
    if (!/^[A-Z0-9]{4}$/.test(c)) { $('#jcode').focus(); return toast('Der Code steht auf dem iPad, vier Zeichen.'); }
    client(c, n); app.innerHTML = ''; go('phone');
  },
  addplayer() { const e = $('dialog[open] #pname') || $('#pname'), n = e.value.trim(); if (!n) return; if (H.G.seats.length >= E.MAX_SEATS) return toast('Alle neun Plätze sind besetzt.'); H.addPlayer(n); if (sheet.open) S.players(); const f = $('dialog[open] #pname') || $('#pname'); f.value = ''; f.focus(); },
  name(id) { const n = $('#sname').value; H.edit(G => { const s = G.seats.find(x => x.id === id); const o = s.name; s.name = ''; s.name = n.trim() ? H.uniq(n) : o; }); S.seat(id); },
  cash(id) {
    const n = Math.round(+$('#scash').value), s = H.G.seats.find(x => x.id === id); if (!s) return;
    if (!(n > 0)) { $('#scash').focus(); return toast('Wie viele Chips?'); }
    const busy = E.live(H.G) && s.inHand;
    if (!busy && n > s.stack) return toast(`${s.name} hat nur ${fmt(s.stack)} Chips.`);
    H.edit(G => E.cashout(G, id, n)); S.seat(id); toast(busy ? 'Vorgemerkt, wird nach dieser Hand entfernt.' : `${fmt(n)} Chips entfernt.`);
  },
  buy(id) {
    const n = Math.round(+$('#sbuy').value); if (!(n > 0)) { $('#sbuy').focus(); return toast('Wie viele Chips?'); }
    let r; H.edit(G => { r = E.addChips(G, id, n); }); S.seat(id); toast(r === 'later' ? 'Vorgemerkt, kommt nach dieser Hand dazu.' : `${fmt(n)} Chips hinzugefügt.`);
  },
  fix(id) { const n = Math.round(+$('#sfix').value); if (n >= 0) H.edit(G => { if (!E.live(G) || !G.seats.find(x => x.id === id).inHand) G.seats.find(x => x.id === id).stack = n; }); S.seat(id); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
  if (b.dataset.sure === '1') { b.dataset.sure = '2'; b.textContent = 'Wirklich? Nochmal tippen'; setTimeout(() => { if (b.isConnected && b.dataset.sure === '2') { b.dataset.sure = '1'; b.textContent = 'Abgebrochen'; } }, 4000); return; }
  const [k, ...a] = b.dataset.do.split(':'); DO[k](...a);
});
document.addEventListener('submit', e => { e.preventDefault(); const [k, ...a] = (e.target.dataset.form || '').split(':'); if (FORM[k]) FORM[k](...a); });
document.addEventListener('input', e => { if (e.target.id === 'rng') setRaise(e.target.value, 'rng'); if (e.target.id === 'amt') setRaise(e.target.value, 'amt'); });
document.addEventListener('change', e => {
  const t = e.target, k = t.dataset.cfg;
  if (t.dataset.level) { H.edit(G => { G.seats.find(s => s.id === t.dataset.level).level = +t.value; }); return; }
  if (!k) return;
  const v = t.value === 'true' ? true : t.value === 'false' ? false : k === 'play' || k === 'shoot' ? t.value : Number(t.value) || 0, c = H.G.cfg, old = c.stack;
  if (['stack', 'sb', 'bb', 'min'].includes(k) && !(v >= 1)) { t.value = c[k]; return; }
  c[k] = typeof v === 'number' && k !== 'value' ? Math.round(v) : v;
  if (k === 'sb' && c.bb < c.sb) c.bb = c.sb * 2; if (k === 'bb' && c.sb > c.bb) c.sb = Math.max(1, Math.floor(c.bb / 2));
  for (const x of ['sb', 'bb']) { const i = $((sheet.open ? 'dialog ' : '') + '#c_' + x); if (i) i.value = c[x]; }
  if (k === 'stack' && !H.G.started) for (const s of H.G.seats) if (s.stack === old) s.stack = s.buyin = c.stack;
  Store.set('cfg.' + H.G.mode, c); H.changed();
});
app.innerHTML = ''; go('home');
if (Net.ON_CLAUDE) Store.connect().then(ok => { if (ok && view === 'home') home(); });
window.POKER = { get H() { return H; }, get C() { return C; } };
}
