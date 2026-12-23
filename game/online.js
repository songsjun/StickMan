// 联机的网络和界面：约朋友（发链接）、在线匹配、断线处理。对战逻辑在 duel.js，中转服务器在 ../server。
{
// 中转服务器的地址，见 server/README.md。空着就不显示联机按钮。
const SERVER = 'wss://stickman.filda.workers.dev';
const VERSION = 2; // 战斗规则一改就加一：两边规则不同会算出不同的结果，不能对战
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), base = local ? 'ws://127.0.0.1:8787' : location.hostname.endsWith('github.io') ? SERVER : '';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', newCode = () => [...crypto.getRandomValues(new Uint8Array(7))].map(v => ABC[v % 32]).join('');
const codeInUrl = () => (location.hash.match(/^#r-([A-Z0-9]{6,12})$/i) || [])[1]?.toUpperCase();
const linkOf = c => location.href.split('#')[0] + '#r-' + c;
// kind：friend 约朋友，stranger 陌生人。stage：off / lobby / wait / ready / play / over
let ws = null, kind = '', stage = 'off', code = '', host = false, okMe = false, okYou = false, heard = 0, clockAt = 0, view = null, late = 0, retry = 0, beat = 0;
const tell = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
const url = () => linkOf(code);

function panel(title, text, { link, join, cancel = 'cancel' } = {}) {
  view = [title, text, { link, join, cancel }]; $('nt').textContent = tr(title); $('np').textContent = text ? tr(text) : ''; $('np').hidden = !text;
  $('url').hidden = $('ncopy').hidden = !link; $('url').value = link ? url() : ''; $('nshare').hidden = !link || !navigator.share; $('njoin').hidden = !join; $('ncancel').hidden = !cancel; $('ncopy').textContent = tr('copy'); $('ncopy').classList.toggle('go', !navigator.share); show('net');
}
function hang() { clearTimeout(late); clearTimeout(retry); clearInterval(beat); const w = ws; ws = null; if (w) { w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(); } catch {} } }
function link(path, hear) {
  hang(); const w = ws = new WebSocket(base + path); heard = performance.now();
  w.onmessage = e => { heard = performance.now(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object') hear(m); };
  w.onclose = () => { if (ws !== w) return; ws = null; clearInterval(beat); lost(); };
  beat = setInterval(() => { if (w.readyState === 1) w.send('ping'); }, 8000);
}
// 连接断了：还在等人就自动重连（切去微信发链接时常会断），已经开打就算结束
let tries = 0;
const done = () => stage === 'over' || stage === 'play' && duel?.sim.over; // 这局已经分出胜负，对方走了也不打断庆祝
const alone = () => { $('again').hidden = true; if (mode === 'end') $('ep').textContent = tr('gone'); };
function lost() {
  if (done()) { stage = 'over'; return alone(); }
  if (stage === 'play' || stage === 'ready') return over('neterr');
  if (stage === 'off') return;
  if (++tries > 6 && !document.hidden) { fail('neterr'); return; }
  retry = setTimeout(() => { if (document.hidden) return lost2(); go(); }, Math.min(4000, 400 * tries));
}
const lost2 = () => { tries--; retry = setTimeout(lost, 1000); };
const go = () => { if (stage === 'lobby') lobby(); else if (stage === 'wait') room(); };
function fail(why) { hang(); stage = 'off'; clearHash(); panel(why, ''); }
const clearHash = () => { if (location.hash) history.replaceState(null, '', location.pathname + location.search); };

function lobby() { stage = 'lobby'; kind = 'stranger'; link(`/v${VERSION}/lobby`, m => { tries = 0; if (m.t === 'room') { code = m.id; room(); } }); }
function room() {
  stage = 'wait'; okMe = okYou = false; link(`/v${VERSION}/room/` + code, hear);
  // 配到的人其实已经走了：回大厅重新找
  if (kind === 'stranger') late = setTimeout(() => { if (stage === 'wait') lobby(); }, 7000);
}
function hear(m) {
  tries = 0;
  if (m.t === 'full') return fail('noSelf');
  if (m.t === 'pair') { clearTimeout(late); host = !!m.host; okMe = okYou = false; stage = 'ready'; mode === 'play' && (mode = 'end'); panel('found', '', { cancel: '' }); Sound.play('draw'); setTimeout(ready, 1200); return; }
  if (m.t === 'gone') { if (done()) { alone(); stage = kind === 'friend' ? 'wait' : 'over'; } else if (stage === 'play') over('gone'); else if (stage === 'ready') { if (kind === 'friend') { stage = 'wait'; waiting(); } else lobby(), searching(); } return; }
  if (m.t === 'r') { if (m.v !== VERSION) { tell({ t: 'r', v: VERSION }); setTimeout(() => fail('old'), 200); return; } okYou = true; return begin(); }
  if (m.t === 'go' && !host && Number.isInteger(m.seed)) return launch(m.seed);
  if (duel && (stage === 'play' || m.t === 'e')) duel.receive(m);
}
// 双方都在看着页面才开始
function ready() { if (stage !== 'ready' && stage !== 'over') return; if (document.hidden) return; if (!okMe) { okMe = true; tell({ t: 'r', v: VERSION }); } begin(); }
function begin() { if (host && okMe && okYou && (stage === 'ready' || stage === 'over')) { const seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1; tell({ t: 'go', seed }); launch(seed); } }
function launch(seed) {
  reset(); ais = []; okMe = okYou = false; stage = 'play'; online.open = kind === 'friend';
  duel = new Duel({ host, seed, send: tell, born: (u, art, mine) => { const v = host ? u : battle.unit(u); enlist(v, mine ? art || flip(doodle(u.type)) : art && online.open ? flip(art) : doodle(u.type)); } });
  battle = host ? duel.sim : new Mirror(duel.sim); clockAt = heard = performance.now(); mode = 'play'; $('again').hidden = false; show(''); say('begin');
}
function over(why) { // 中途结束：对方走了或断网
  hang(); stage = 'over'; clearHash(); if (mode === 'play') mode = 'end'; wipe(); say(''); $('et').textContent = tr(why); $('ep').textContent = ''; $('again').hidden = true; show('end'); Sound.play('draw');
}
const waiting = () => panel('waitFriend', 'waitHint', { link: true }), searching = () => panel('searching', 'searchHint');

Object.assign(online, {
  clock() { const n = performance.now(), d = Math.min(5, (n - clockAt) / 1000); clockAt = n; return d; },
  leave() { hang(); stage = 'off'; duel = null; $('again').hidden = false; clearHash(); },
  again() { stage = 'over'; $('ep').textContent = tr('againWait'); $('again').hidden = true; ready(); },
  speak() { if (view && !$('net').hidden) panel(...view); },
});
// 每秒看一次：对方是不是卡住或掉线；自己这边页面在后台时也继续算
setInterval(() => {
  if (stage === 'play' && duel) {
    if (duel.sim.over) { if (mode === 'end') stage = 'over'; return; }
    if (document.hidden) { duel.advance(online.clock()); }
    if (!host || document.hidden) tell({ t: 'p' }); else if (duel.sim.tick < 30) tell({ t: 'p' });
    const quiet = performance.now() - heard; if (quiet > 20000) over('gone'); else if (quiet > 4000 && mode === 'play') say('lag');
  }
}, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && stage === 'ready') ready(); if (!document.hidden && (stage === 'wait' || stage === 'lobby') && (!ws || ws.readyState > 1 || performance.now() - heard > 15000)) { tries = 0; go(); } });

$('friend').onclick = () => { kind = 'friend'; code = newCode(); tries = 0; history.replaceState(null, '', '#r-' + code); room(); waiting(); };
$('online').onclick = () => { tries = 0; lobby(); searching(); };
$('ncancel').onclick = () => { online.leave(); demo(); };
$('njoin').onclick = () => { kind = 'friend'; tries = 0; room(); waiting(); };
$('ncopy').onclick = async () => { try { await navigator.clipboard.writeText(url()); $('ncopy').textContent = tr('copied'); } catch { $('url').focus(); $('url').select(); } };
$('nshare').onclick = () => navigator.share({ title: tr('title'), text: tr('invited'), url: url() }).catch(() => {});
const invited = () => { const c = codeInUrl(); if (!c || !base) return; if (c === code && stage !== 'off') return; if (stage !== 'off') online.leave(), demo(); code = c; panel('invited', 'intro', { join: true }); };
addEventListener('hashchange', invited);
$('vs').hidden = !base; invited();
}
