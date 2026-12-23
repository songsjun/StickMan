const test = require('node:test'), assert = require('node:assert');
const { Battle, RULE, rng } = require('../sim.js'); Object.assign(globalThis, { Battle, RULE });
const { Duel, Mirror, pack, unpack } = require('../duel.js');
const art = [[[10, 10], [50, 80]], [[0, 40], [90, 45]]];
// 模拟两台设备：消息按先后到达，但每条延迟不同；每台的帧率也不同
function match(seed, delay, { freeze = 0, ga = 3, gb = 3 } = {}) {
  const r = rng(seed), wire = [], born = [[], []]; let now = 0, clear = [0, 0];
  const send = to => m => { const at = Math.max(clear[to] + 1e-7, now + delay * (.5 + r())); clear[to] = at; wire.push({ to, at, m: JSON.parse(JSON.stringify(m)) }); };
  const d = [0, 1].map(i => new Duel({ host: i === 0, seed, send: send(1 - i), born: (u, a, mine) => born[i].push([u.id, u.side, u.type, mine, a]) }));
  const next = [ga, gb], gap = [ga, gb], turn = [0, 0]; let worst = 0;
  while (now < 400 && !(d[0].sim.over && d[1].sim.over)) {
    now += .005;
    wire.sort((x, y) => x.at - y.at); while (wire.length && wire[0].at <= now) { const w = wire.shift(); d[w.to].receive(w.m); }
    [.016, .033].forEach((dt, i) => { turn[i] += .005; if (turn[i] >= dt) { if (!(i === 0 && freeze && now > 33 && now < 33 + freeze)) d[i].advance(turn[i]); turn[i] = 0; } if (now >= next[i]) { next[i] += gap[i] * (.6 + r() * .8); d[i].draw(Math.floor(r() * 4), art, pack(art)); } });
    if (now > 5 && !freeze && !d[0].sim.over) worst = Math.max(worst, d[0].sim.t - d[1].sim.t);
  }
  return { d, born, worst };
}
test('H3 两边算出的战斗完全一样，延迟从 20 到 600 毫秒', () => {
  for (const delay of [.02, .15, .6]) for (let s = 1; s <= 8; s++) {
    const { d: [a, b], born, worst } = match(s * 101, delay); assert.ok(a.sim.over && b.sim.over); assert.equal(b.desync, false);
    assert.deepEqual(a.sim.castle, b.sim.castle); assert.equal(a.sim.winner, b.sim.winner); assert.equal(a.sim.tick, b.sim.tick); assert.deepEqual(born[0].map(x => x.slice(0, 3)), born[1].map(x => x.slice(0, 3)));
    assert.ok(worst < delay * 2 + .6, `落后 ${worst} 秒`);
  }
});
test('H3 房主卡住 5 秒，之后两边仍然一致', () => { const { d: [a, b] } = match(7, .1, { freeze: 5 }); assert.deepEqual(a.sim.castle, b.sim.castle); assert.equal(b.desync, false); });
test('H3 先到后到都公平：画得一样快，房主胜率 40%～60%', () => { let w = 0; for (let s = 1; s <= 200; s++) { const r = match(s * 13, .12).d[0].sim.winner; w += r === 0 ? 1 : r === -1 ? .5 : 0; } console.log('  房主胜率', w / 200); assert.ok(w / 200 >= .4 && w / 200 <= .6); });
test('H1 自己的兵用自己的原画，对方看到的是传过去的画', () => { const { born } = match(5, .1); const mine = born[1].filter(x => x[3]), his = born[1].filter(x => !x[3]); assert.ok(mine.length > 5 && mine.every(x => x[1] === 1 && x[4] === art)); assert.ok(his.every(x => x[1] === 0 && Array.isArray(x[4]))); });
test('后到的人看到的战场左右对调', () => {
  const b = new Battle(3), m = new Mirror(b); b.spawn(0, 1); b.spawn(1, 2); while (b.t < 45) b.step(); b.castle = [10, 200]; b.over = true; b.winner = 1;
  assert.deepEqual(m.castle, [200, 10]); assert.equal(m.winner, 0); b.units.forEach((u, i) => { assert.equal(m.units[i].x, 1000 - u.x); assert.equal(m.units[i].side, 1 - u.side); }); assert.equal(m.log.length, b.log.length);
});
test('对方发来乱七八糟的内容也不会出错', () => {
  const born = [], h = new Duel({ host: true, seed: 1, send() {}, born: (...a) => born.push(a) });
  for (const m of [{}, { t: 'd' }, { t: 'd', y: 9 }, { t: 'd', y: '1' }, { t: 'd', y: 1.5 }, { t: 's', k: 0, s: 0, y: 1 }, { t: 'k', k: 1e9 }, { t: 'e', w: 1 }]) h.receive(m); assert.equal(born.length, 0);
  h.receive({ t: 'd', y: 1, d: '<img src=x>' }); assert.equal(born[0][1], null);
  for (const s of ['1', '1 2 3', 'a b', '100 2', '1 2||3 4', 5, null, '1 2 '.repeat(3000)]) { const u = unpack(s); assert.ok(u === null || u.flat(2).every(v => v >= 0 && v < 100), String(s).slice(0, 20)); }
  for (let i = 0; i < 50; i++) h.receive({ t: 'd', y: 0 }); assert.ok(born.length <= 3, '不能瞬间刷兵');
  assert.deepEqual(unpack(pack(art)).length, 2);
});
