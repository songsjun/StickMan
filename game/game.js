// 画面与操作。战斗规则在 sim.js，识别在 recognize.js。
const $ = i => document.getElementById(i);
// 停笔多久算画完（毫秒）：[认得出就出兵, 还认不出就算失败]。鼠标两笔之间停得久，多等一会儿
const WAIT = { mouse: [900, 1900], other: [500, 1200] };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const pad = $('pad'), g = pad.getContext('2d'), field = $('field'), f = field.getContext('2d');
let duel = null; // 联机时的对战逻辑，见 duel.js 和 online.js
let battle, ais = [], mode = 'menu', level = 1, looks = new Map(), ghosts = [], fx = [], seen = 0, drawn = [0, 0, 0, 0], last = 0, owed = 0, shake = 0;
let wonAt = 0, bits = [], shown = '', W = 0, H = 0, size = 40, edge = 40, fort = 60, paper = '', colors = ['', ''];

const online = { open: false, clock: () => 0, leave() {}, again() {}, speak() {} };

// ---------- 画板 ----------
let strokes = [], cur = null, timer = 0, wait = WAIT.other;
const rest = () => { clearTimeout(timer); timer = setTimeout(judge, wait[0]); };
function fit(c, x) { const d = Math.min(3, devicePixelRatio || 1); c.width = c.clientWidth * d; c.height = c.clientHeight * d; x.setTransform(d, 0, 0, d, 0, 0); }
function trace(x, s) { x.beginPath(); x.moveTo(s[0][0], s[0][1]); if (s.length < 2) x.lineTo(s[0][0] + .1, s[0][1]); for (const p of s) x.lineTo(p[0], p[1]); x.stroke(); }
function redraw() { g.clearRect(0, 0, pad.clientWidth, pad.clientHeight); g.strokeStyle = colors[0]; g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; for (const s of strokes) trace(g, s); }
const at = e => { const r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
pad.onpointerdown = e => {
  if (mode !== 'play' || cur || e.button > 0) return; e.preventDefault(); clearTimeout(timer);
  try { pad.setPointerCapture(e.pointerId); } catch {}
  wait = WAIT[e.pointerType] || WAIT.other; cur = [at(e)]; cur.id = e.pointerId; strokes.push(cur); redraw();
};
pad.onpointermove = e => { if (!cur || e.pointerId !== cur.id) return; const ev = e.getCoalescedEvents?.() || []; for (const q of ev.length ? ev : [e]) cur.push(at(q)); redraw(); };
pad.onpointerup = pad.onpointercancel = e => { if (!cur || e.pointerId !== cur.id) return; cur = null; rest(); };
for (const t of ['touchstart', 'touchmove']) pad.addEventListener(t, e => e.preventDefault(), { passive: false });
function wipe() { clearTimeout(timer); strokes = []; cur = null; redraw(); }
function judge(last) {
  if (mode !== 'play' || !strokes.length) return;
  const s = strokes, r = recognize(s);
  if (r.type > 3 && last !== true) { timer = setTimeout(judge, wait[1] - wait[0], true); return; } // 多半还没画完，再等等
  strokes = []; redraw();
  if (r.type > 3) { Sound.play('miss'); return say('miss', {}, true); }
  Sound.play('r' + r.type);
  drawn[r.type]++; if (duel) duel.draw(r.type, s, online.open ? pack(s) : undefined); else enlist(battle.spawn(0, r.type), s);
  say(battle.phase === 'muster' ? 'ready' : 'charge', { u: r.type });
}
let said = ['', {}];
function say(key, v = {}, no) { said = [key, v]; $('say').textContent = key && tr(key, 'u' in v ? { u: TEXT[lang].units[v.u] } : v); $('say').classList.toggle('no', !!no); }

// ---------- 语言 ----------
let lang = 'zh', hand = 'cursive';
const tr = (key, v = {}) => key === 'beats' ? [1, 2, 3, 1].map(i => TEXT[lang].units[i]).join(' ▸ ') : TEXT[lang][key].replace(/\{(\w+)\}/g, (_, k) => v[k]);
function speak(code) {
  lang = code; const T = TEXT[code], font = fontOf(code); document.documentElement.lang = code; document.title = T.title;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = T[e.dataset.t];
  for (const e of document.querySelectorAll('[data-a]')) e.setAttribute('aria-label', T[e.dataset.a]);
  document.querySelectorAll('.eg b').forEach((e, i) => e.textContent = T.units[i]); document.querySelectorAll('[data-l]').forEach((e, i) => e.textContent = T.levels[i]);
  $('lang').value = code;
  hand = `"${font}","PingFang SC","Microsoft YaHei",cursive`; document.documentElement.style.setProperty('--hand', hand);
  if (!document.querySelector(`link[data-f="${code}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.f = code; l.href = `https://fonts.googleapis.com/css2?family=${font.replaceAll(' ', '+')}&display=swap`; document.head.append(l); }
  online.speak(); shown = ''; Sound.lang = code; Sound.prepare(['charge']); say(...said);
}
$('lang').append(...Object.entries(TEXT).map(([c, t]) => { const o = new Option(t.name, c); o.lang = c; return o; }));
$('lang').onchange = () => { speak($('lang').value); try { localStorage.setItem('lang', lang); } catch {} };

// ---------- 小人的样子 ----------
// 把笔画缩到统一身高，画进一张小图，之后每帧只贴图
function enlist(u, ss) {
  const a = ss.flat(), xs = a.map(p => p[0]), ys = a.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  const k = size / Math.max(h, w * .75, 1), m = 4, d = Math.min(2, devicePixelRatio || 1), c = document.createElement('canvas');
  c.width = Math.ceil((w * k + m * 2) * d); c.height = Math.ceil((h * k + m * 2) * d);
  const q = c.getContext('2d'); q.scale(d, d); q.translate(m - x * k, m - y * k); q.scale(k, k); q.lineCap = q.lineJoin = 'round';
  // 先垫一层纸色，前面的小人就能挡住后面的，挤在一起也分得清
  q.strokeStyle = q.fillStyle = paper; q.lineWidth = 7 / k; for (const s of ss) { trace(q, s); q.fill(); }
  q.strokeStyle = colors[u.side]; q.lineWidth = 2 / k; for (const s of ss) trace(q, s);
  looks.set(u.id, { c, w: c.width / d, h: c.height / d, x: u.x, off: 0, lane: (u.id * .618) % 1, f: u.id * 1.7, hit: 0, side: u.side, max: UNITS[u.type].hp, born: performance.now() });
}
// 对手的小人：程序随手画，每个都有点不一样，面朝左
function doodle(type) {
  const j = (n = .05) => (Math.random() - .5) * n, L = (...p) => { const o = []; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k <= 4; k++) o.push([p[i][0] + (p[i + 1][0] - p[i][0]) * k / 4 + j(.02), p[i][1] + (p[i + 1][1] - p[i][1]) * k / 4 + j(.02)]); return o; };
  const r = .12 + Math.random() * .05, neck = [j(), r * 2], hip = [j(.1), .6 + j()], sh = [neck[0], .38 + j()], hand = [-.27 + j(.08), .42 + j(.14)], out = [];
  out.push(Array.from({ length: 19 }, (_, i) => { const t = 1.57 + i / 18 * 6.5; return [r * Math.cos(t) * 1.05 + j(.015), r + r * Math.sin(t) + j(.015)]; }));
  out.push(L(neck, hip), L(hand, sh, [.24 + j(.1), .45 + j(.14)]), L([-.2 + j(.1), 1], hip, [.2 + j(.1), 1 + j(.04)]));
  const [x, y] = hand;
  if (type === 1) out.push(L([x + .02, y + .08], [x - .18 + j(.1), y - .42]), L([x - .1, y - .06], [x + .07, y]));
  if (type === 2) out.push(L([x - .2, y - .2], [x + .16, y - .2], [x + .15, y + .06], [x - .02, y + .32], [x - .19, y + .06], [x - .2, y - .2]));
  if (type === 3) out.push(Array.from({ length: 11 }, (_, i) => { const v = i / 5 - 1; return [x - .02 - .19 * (1 - v * v) + j(.01), y + v * .33]; }), L([x + .1, y], [x - .34, y]), L([x - .27, y - .07], [x - .35, y], [x - .27, y + .07]));
  return out;
}

// ---------- 战场 ----------
const px = x => edge + x / 1000 * (W - edge * 2), ground = lane => H * .5 + lane * (H * .5 - 8);
function resize() {
  fit(pad, g); fit(field, f); W = field.clientWidth; H = field.clientHeight; size = Math.max(30, Math.min(72, H * .3, W * .105)); fort = Math.min(size * 2.1, H * .55); edge = fort * .66;
  paper = getComputedStyle($('board')).backgroundColor; colors = [getComputedStyle(document.body).color, getComputedStyle(document.querySelector('.foe')).color, getComputedStyle(document.querySelector('.eg')).borderColor]; redraw();
}
// 攒兵时看不到对方是什么兵：画成一张折起来的纸，位置也打乱，免得从站位猜出来
const veiled = u => u.side === 1 && battle.phase === 'muster' && mode !== 'menu', veilX = id => 1000 - 45 - (id * .381 % 1) * 95;
function veil(x, y, id) {
  const s = size * .36, h = size * .8; f.fillStyle = paper; f.strokeStyle = colors[1]; f.lineWidth = 2.2;
  f.beginPath(); f.rect(x - s, y - h, s * 2, h); f.fill(); pen([[x - s, y - h], [x + s * .5, y - h], [x + s, y - h + s * .5], [x + s, y], [x - s, y], [x - s, y - h]], id % 9 + 1); pen([[x + s * .5, y - h], [x + s * .5, y - h + s * .5], [x + s, y - h + s * .5]], 2);
  f.fillStyle = colors[1]; f.font = `${size * .5}px ${hand}`; f.textAlign = 'center'; f.fillText('?', x, y - h * .28);
}
const wob = (a, b) => Math.sin(a * 12.9898 + b * 78.233) * 1.3;
function pen(pts, s) { trace(f, pts.map(([x, y], i) => [x + wob(i, s), y + wob(s, i)])); }
function castle(side) {
  const hold = side && wonAt && performance.now() < wonAt + HIT * 1000, hp = hold ? Math.max(.1, battle.castle[1] / battle.castleMax) : battle.castle[side] / battle.castleMax, s = fort, w = s * .62, y = H * .86, dir = side ? -1 : 1, bx = side ? W - 3 : 3;
  f.save(); f.translate(bx + (shake && !calm ? wob(shake, side) * shake * 3 : 0), y); f.scale(dir, 1); f.strokeStyle = colors[side]; f.lineWidth = 2.4;
  if (hp <= 0) { f.translate(0, 0); pen([[0, 0], [w * .2, -s * .2], [w * .4, -s * .08], [w * .6, -s * .26], [w * .8, -s * .06], [w * 1.1, 0]], 3); pen([[w * .1, 0], [w * .3, -s * .1], [w * .5, 0]], 4); f.restore(); return; }
  const t = -s * .8, n = w / 5; pen([[0, 0], [0, t], [n, t], [n, t + n], [2 * n, t + n], [2 * n, t], [3 * n, t], [3 * n, t + n], [4 * n, t + n], [4 * n, t], [w, t], [w, 0]], 1);
  pen([[w * .3, 0], [w * .3, -s * .2], [w * .5, -s * .3], [w * .7, -s * .2], [w * .7, 0]], 2); pen([[w / 2, t + n], [w / 2, t - s * .3]], 5); pen([[w / 2, t - s * .3], [w * .95, t - s * .2], [w / 2, t - s * .1]], 6);
  if (hp < .7) pen([[w * .1, t + s * .2], [w * .3, t + s * .3], [w * .2, t + s * .42], [w * .42, t + s * .5]], 7);
  if (hp < .35) { pen([[w, t + s * .15], [w * .7, t + s * .28], [w * .82, t + s * .4], [w * .6, t + s * .52]], 8); pen([[w * .5, t + s * .12], [w * .6, t + s * .26], [w * .45, t + s * .34]], 9); }
  f.restore();
}
function put(v, x, y, turn, alpha) { f.save(); f.globalAlpha = alpha; f.translate(x, y); f.rotate(turn); f.drawImage(v.c, -v.w / 2, -v.h, v.w, v.h); f.restore(); }
function arrow(x, y, dir, a) { f.save(); f.translate(x, y); f.rotate(a * dir); f.scale(dir, 1); f.beginPath(); f.moveTo(-9, 0); f.lineTo(7, 0); f.moveTo(2, -4); f.lineTo(7, 0); f.lineTo(2, 4); f.stroke(); f.restore(); }
function paint(now) {
  f.clearRect(0, 0, W, H); f.lineCap = f.lineJoin = 'round';
  f.strokeStyle = colors[2]; f.lineWidth = 2; // 背景：太阳、云、地面
  f.beginPath(); f.arc(W * .5, H * .2, size * .32, 0, 7); for (let i = 0; i < 8; i++) { const a = i * .785 + .2; f.moveTo(W * .5 + Math.cos(a) * size * .45, H * .2 + Math.sin(a) * size * .45); f.lineTo(W * .5 + Math.cos(a) * size * .62, H * .2 + Math.sin(a) * size * .62); }
  for (const [cx, cy] of [[.27, .22], [.76, .3]]) { const s = size * .28; f.moveTo(W * cx - s * 2, H * cy); f.arc(W * cx - s, H * cy, s, 3.14, 5.2); f.arc(W * cx + s * .2, H * cy - s * .3, s, 3.6, 6); f.arc(W * cx + s * 1.3, H * cy, s * .8, 4.4, 6.28); f.closePath(); } f.stroke();
  pen(Array.from({ length: 13 }, (_, i) => [i * W / 12, H - 4]), 11);
  castle(0); castle(1);
  const live = new Map(battle.units.map(u => [u.id, u]));
  for (const [id, v] of looks) if (!live.has(id)) { v.dead = now; ghosts.push(v); looks.delete(id); if (mode === 'play') Sound.play('fall'); }
  for (const v of ghosts) { // 阵亡：被对方的笔划掉
    const t = (now - v.dead) / 900, y = ground(v.lane), x = px(v.x); if (t >= 1) continue;
    put(v, x, y, calm ? 0 : (v.side ? 1 : -1) * Math.min(1, t * 4) * .5, 1 - t); f.globalAlpha = 1 - t; f.strokeStyle = colors[1 - v.side]; f.lineWidth = 2.5; f.beginPath(); const s = size * .32, m = y - size * .5; f.moveTo(x - s, m - s); f.lineTo(x + s, m + s); f.moveTo(x + s, m - s); f.lineTo(x - s, m + s); f.stroke(); f.globalAlpha = 1;
  }
  ghosts = ghosts.filter(v => now - v.dead < 900);
  const row = battle.units.map(u => [u, looks.get(u.id)]).sort((a, b) => a[1].lane - b[1].lane), unit = (W - edge * 2) / 1000;
  spread(row, unit);
  for (const [u, v] of row) {
    const go = battle.phase === 'fight' && !u.busy; const secret = veiled(u); if (secret) v.x = veilX(u.id); else { if (v.secret) v.born = now; v.x += (u.x + v.off - v.x) * .2; } v.secret = secret;
    const joy = wonAt && now > wonAt + HIT * 1000 && u.side === 0, w = calm || !(go || joy) ? 0 : Math.sin(now / 95 + v.f) * (joy ? 2.6 : 1), pop = calm ? 0 : Math.max(0, 1 - (now - v.born) / 300), hit = Math.max(0, 1 - (now - v.hit) / 180), dir = u.side ? -1 : 1, y = ground(v.lane) - Math.abs(w) * size * .07 - Math.sin(pop * 3.14) * size * .4, x = px(v.x) + (calm ? 0 : hit * dir * size * .14);
    if (secret) { veil(x, y, u.id); continue; }
    put(v, x, y, w * .07 + (calm ? 0 : hit * dir * .22), 1);
    if (u.hp < v.max) { f.strokeStyle = colors[u.side]; f.lineWidth = 2; f.beginPath(); f.moveTo(x - size * .25, y - v.h - 3); f.lineTo(x - size * .25 + size * .5 * u.hp / v.max, y - v.h - 3); f.stroke(); }
  }
  for (const e of fx) {
    const t = (now - e.at) / e.ms; if (t < 0 || t >= 1) continue; f.strokeStyle = colors[e.side]; f.lineWidth = 2.2;
    if (e.kind === 'arrow') arrow(e.x + (e.tx - e.x) * t, e.y + (e.ty - e.y) * t - Math.sin(t * 3.14) * size * .5, Math.sign(e.tx - e.x) || 1, (t - .5) * .9);
    else { const r = (e.kind === 'boom' ? size * 1.1 : size * (e.big ? .42 : .22)) * (.5 + t * .5), n = e.kind === 'boom' ? 12 : 5; f.globalAlpha = 1 - t * t; f.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = i * Math.PI / n, q = i % 2 ? r : r * .55; f.lineTo(e.tx + Math.cos(a) * q, e.ty + Math.sin(a) * q * .85); } f.stroke(); if (e.kind === 'boom') { f.fillStyle = colors[e.side]; f.font = `${size * .6}px ${hand}`; f.textAlign = 'center'; f.fillText(tr('boom'), e.tx, e.ty - size * .9 * t - size * .3); } f.globalAlpha = 1; }
  }
  fx = fx.filter(e => now - e.at < e.ms); burst(now);
}
// 只影响画面：同一方站得太近的小人，后来的往自家方向让一让
function spread(row, unit) {
  const gx = size * .78 / unit, gy = size * .5 / (H * .5 - 8);
  for (const [u, v] of row) {
    let want = 0;
    for (const [o, w] of row) { if (o.side !== u.side || o.id >= u.id || Math.abs(w.lane - v.lane) > gy) continue; const d = Math.abs(o.x + w.off - u.x - v.off); if (d < gx) want += (gx - d) * .5; }
    const dir = u.side ? 1 : -1, room = Math.max(0, u.side ? 1000 - u.x : u.x), now = v.off * dir;
    v.off = dir * Math.min(room, 260, Math.max(0, now + (want ? want * .15 : -gx * .01)));
  }
}
// 把战斗记录变成特效
function react(now) {
  for (; seen < battle.log.length; seen++) {
    const e = battle.log[seen], a = looks.get(e.from), b = looks.get(e.to), ty = b ? ground(b.lane) - size * .5 : H * .62, y = a ? ground(a.lane) - size * .55 : H * .4, tx = px(e.tx);
    if (a) a.hit = now; if (!e.to) shake = 1;
    if (mode === 'play') Sound.play(e.crit && e.to ? 'boom' : !e.to ? 'wall' : e.type === 3 ? 'arrow' : e.type === 1 ? 'clang' : 'hit');
    const far = e.type === 3; if (far && fx.length < 60) fx.push({ kind: 'arrow', at: now, ms: 260, x: a ? px(a.x) : px(e.x), y, tx: b ? px(b.x) : tx, ty, side: e.side });
    if (e.crit && e.to) fx.push({ kind: 'boom', at: now + (far ? 240 : 0), ms: 700, tx, ty, side: e.side }); else if (fx.length < 60) fx.push({ kind: 'hit', at: now + (far ? 240 : 60), ms: e.good ? 300 : 200, big: e.good, tx, ty, side: e.side });
  }
}
let ticked = 0, hinted = 0;
function hud() {
  const t = battle.t, left = Math.ceil(battle.phase === 'muster' ? RULE.muster - t : RULE.muster + RULE.fight - t), [a, b] = battle.castle;
  const key = [mode, left, a, b].join(); if (key === shown) return; shown = key;
  const busy = mode === 'play' || mode === 'won'; $('lang').hidden = busy; $('clock').hidden = !busy;
  if (mode === 'play' && battle.phase === 'muster' && (left === 24 || left === 14) && left !== hinted) { hinted = left; if (left === 24) say('secret'); else say('beats'); }
  if (mode === 'play' && battle.phase === 'muster' && left <= 3 && left !== ticked) { ticked = left; Sound.play('tick'); }
  $('clock').textContent = battle.phase === 'muster' ? tr('muster', { n: left }) : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  [a, b].forEach((v, i) => { $('h' + i).textContent = Math.ceil(v); $('b' + i).style.width = v / battle.castleMax * 100 + '%'; });
}

// ---------- 一局的流程 ----------
function reset() { duel = null; battle = new Battle(Math.random() * 2 ** 31 | 0); looks.clear(); ghosts = []; fx = []; seen = 0; owed = 0; drawn = [0, 0, 0, 0]; wonAt = 0; bits = []; Sound.fresh(); wipe(); }
function demo() { // 菜单背后的演示：两边都是电脑
  reset(); mode = 'menu'; ais = [new AI(2, 5, 0), new AI(2, 8, 1)]; battle.tick = 600; say('');
  for (let i = 0; i < 12; i++) { const u = battle.spawn(i % 2, (i >> 1) % 4); enlist(u, i % 2 ? doodle(u.type) : flip(doodle(u.type))); } for (const a of ais) a.next = 24; battle.tick = 850; show('menu');
}
const flip = s => s.map(k => k.map(([x, y]) => [-x, y]));
function show(id) { for (const i of ['menu', 'stop', 'net', 'end']) $(i).hidden = i !== id; }
function start(l) { level = l; reset(); ais = [new AI(l, Math.random() * 2 ** 31 | 0)]; mode = 'play'; show(''); say('begin'); }
function pause() { if (mode !== 'play' || duel) return; mode = 'pause'; clearTimeout(timer); cur = null; show('stop'); }
function resume() { if (duel && mode !== 'play') return; mode = 'play'; show(''); if (strokes.length) rest(); }
// 赢的那一刻：城堡炸开，孩子们欢呼，小人蹦跳，彩纸撒两轮，庆祝够了再显示成绩
function win() {
  mode = 'won'; wipe(); show(''); say('win'); wonAt = performance.now(); Sound.play('win'); const id = battle, on = f => () => { if (mode === 'won' && battle === id) f(); };
  const toss = (x, y, n, push, up) => { if (!calm) for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (.3 + Math.random()) * H * 2.2; bits.push({ t: performance.now(), x, y, vx: Math.cos(a) * v + push, vy: Math.sin(a) * v * .8 - H * up, a, s: 4 + Math.random() * size * .28, w: (Math.random() - .5) * 14, c: i % 3 ? 1 : 0 }); } };
  setTimeout(on(() => { if (!calm) shake = 2; try { if (!Sound.muted) navigator.vibrate?.([35, 25, 70]); } catch {} toss(W - edge * .5, H * .6, 90, -H * .7, 1.1); }), HIT * 1000);
  setTimeout(on(() => { toss(W * .3, H * .9, 45, 0, 1.6); toss(W * .65, H * .9, 45, 0, 1.6); }), 1600);
  setTimeout(on(finish), 3000);
}
function burst(now) { // 纸屑和碎片，加上从击中点散开的一圈
  const t = (now - wonAt) / 1000 - HIT; if (!wonAt || t < 0) return; const x = W - edge * .5, y = H * .6;
  if (!calm && t < .5) { f.strokeStyle = colors[0]; for (const k of [1, .7, .45]) { f.globalAlpha = Math.max(0, 1 - t * 2); f.lineWidth = 5 * k; f.beginPath(); for (let i = 0; i <= 28; i++) { const a = i * Math.PI / 14, q = H * 2.4 * Math.sqrt(t) * k * (i % 2 ? 1 : .8); f.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } f.stroke(); } }
  f.lineWidth = 2.6; for (const b of bits) { const t = (now - b.t) / 1000; if (t > 3) continue; f.globalAlpha = Math.min(1, 3 - t); const X = b.x + b.vx * t * .8, Y = b.y + b.vy * t + H * 1.3 * t * t, a = b.a + b.w * t; if (Y > H + 20) continue; f.strokeStyle = colors[b.c]; f.beginPath(); f.moveTo(X - Math.cos(a) * b.s, Y - Math.sin(a) * b.s); f.lineTo(X + Math.cos(a) * b.s, Y + Math.sin(a) * b.s); f.stroke(); } f.globalAlpha = 1;
}
function finish() {
  mode = 'end'; wipe(); const w = battle.winner, n = drawn.reduce((a, b) => a + b), [a, b] = battle.castle.map(Math.ceil);
  $('et').textContent = tr(w === 0 ? 'win' : w === -1 ? 'draw' : a > 0 ? 'lose' : 'fallen');
  $('ep').textContent = tr('result', { n, m: duel ? duel.count[duel.host ? 1 : 0] : ais[0].count, a, b }); say(''); show('end'); if (w !== 0) Sound.play(w === 1 ? 'lose' : 'draw');
}
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
  if (mode === 'play' || mode === 'menu') {
    owed += dt;
    const was = battle.phase;
    if (duel) duel.advance(online.clock());
    else while (owed >= RULE.dt && !battle.over) {
      owed -= RULE.dt;
      for (const a of ais) { const u = a.step(battle); if (u) enlist(u, u.side ? doodle(u.type) : flip(doodle(u.type))); }
      battle.step();
    }
    if (mode === 'play' && was === 'muster' && battle.phase === 'fight') { say('fight'); Sound.play('charge'); }
    react(now); if (battle.over) { owed = 0; if (mode === 'play') { hud(); battle.winner === 0 ? win() : finish(); } else if (!battle.done) { battle.done = 1; setTimeout(() => mode === 'menu' && demo(), 2500); } }
  }
  shake = Math.max(0, shake - dt * 5); paint(now); hud(); requestAnimationFrame(frame);
}
$('lv').onclick = e => { const l = e.target.dataset?.l; if (l !== undefined) start(+l); };
$('goon').onclick = resume; $('exit').onclick = $('home').onclick = () => { online.leave(); demo(); }; $('again').onclick = () => { if (duel) online.again(); else start(level); };
$('clock').onclick = () => { $('st').textContent = tr(duel ? 'leave' : 'paused'); if (duel) { if (mode === 'play') show('stop'); } else pause(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Sound.ctx?.suspend().catch(() => {}); } else if (Sound.ctx) Sound.wake(); });
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(e, () => Sound.wake(), { capture: true, passive: true });
function hush(on) { Sound.mute(on); $('snd').setAttribute('aria-pressed', String(!on)); }
$('snd').onclick = () => { hush(!Sound.muted); try { localStorage.setItem('mute', Sound.muted ? '1' : ''); } catch {} Sound.play('r0'); };
try { hush(localStorage.getItem('mute') === '1'); } catch {}
Sound.load('cheer');
Sound.prepare(Object.keys(SOUNDS).filter(n => !/charge/.test(n)));
// 联机部分在 online.js 里接手；它没加载时这些什么也不做
let saved = null; try { saved = localStorage.getItem('lang'); } catch {}
speak(pick(navigator.languages, saved)); resize(); const ro = new ResizeObserver(resize); ro.observe(pad); ro.observe(field);
demo(); requestAnimationFrame(frame);
