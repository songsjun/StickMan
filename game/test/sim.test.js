// 预期结果取自 docs/ACCEPTANCE.md
const test = require('node:test'), assert = require('node:assert');
const { Battle, UNITS } = require('../sim.js');
const [小兵, 剑兵, 盾兵, 弓兵] = [0, 1, 2, 3];
const run = (b, sec, each) => { const end = b.t + sec; while (b.t < end - 1e-9 && !b.over) { each && each(b); b.step(); } return b; };
// 双方按固定间隔出兵打完一局；间隔越短兵越多
function match(seed, ga, gb, ta = () => 0, tb = () => 0) {
  const b = new Battle(seed); let na = ga, nb = gb, i = 0, j = 0;
  while (!b.over) { while (b.t >= na) { b.spawn(0, ta(i++)); na += ga; } while (b.t >= nb) { b.spawn(1, tb(j++)); nb += gb; } b.step(); }
  return b.winner;
}
const rate = (n, f) => { let w = 0; for (let s = 1; s <= n; s++) { const r = f(s * 7919); w += r === 0 ? 1 : r === -1 ? .5 : 0; } return w / n; };

test('B1 攒兵 30 秒内不前进不交战', () => {
  const b = new Battle(1); run(b, 10); const u = b.spawn(0, 小兵), v = b.spawn(1, 小兵); run(b, 19);
  assert.ok(u.x < 150 && v.x > 850); assert.equal(u.hp, UNITS[0].hp); assert.equal(b.phase, 'muster');
});
test('B2 时间到全军前进', () => {
  const b = new Battle(1), u = b.spawn(0, 盾兵), v = b.spawn(1, 弓兵); run(b, 30); const a = u.x, c = v.x; run(b, 2);
  assert.equal(b.phase, 'fight'); assert.ok(u.x > a && v.x < c);
});
test('B3 开战后新兵从城堡出来并前进', () => {
  const b = new Battle(1); run(b, 35); const u = b.spawn(0, 弓兵), x = u.x; assert.ok(x < 100); run(b, 1); assert.ok(u.x > x);
});
test('B4 遇敌停下来打，无敌就拆城堡', () => {
  const b = new Battle(3), u = b.spawn(0, 盾兵), v = b.spawn(1, 盾兵); let met = 0;
  run(b, 60, () => { if (u.hp < UNITS[盾兵].hp && v.hp > 0 && u.hp > 0) met = Math.max(met, Math.abs(u.x - v.x)); });
  assert.ok(met > 0 && met < 80, '交战时两人贴近');
  const c = new Battle(4); for (let i = 0; i < 6; i++) c.spawn(0, 剑兵); run(c, 60); assert.ok(c.castle[1] < c.castleMax);
});
test('B5 兵种特点', () => {
  const U = UNITS; assert.ok(U[剑兵].atk > U[小兵].atk);
  for (const t of [小兵, 剑兵, 弓兵]) { assert.ok(U[盾兵].hp > U[t].hp && U[盾兵].speed < U[t].speed); }
  for (const t of [小兵, 剑兵, 盾兵]) assert.ok(U[弓兵].hp < U[t].hp && U[弓兵].range > U[t].range * 2);
});
test('B5 例子：盾在前弓在后，敌人先打盾，弓同时射箭', () => {
  const b = new Battle(5); run(b, 30); const s = b.spawn(0, 盾兵), a = b.spawn(0, 弓兵), e = b.spawn(1, 剑兵); s.x = 500; a.x = 400; e.x = 540;
  run(b, 2); assert.ok(s.hp < UNITS[盾兵].hp); assert.equal(a.hp, UNITS[弓兵].hp); assert.ok(b.log.some(h => h.from === a.id && h.to === e.id));
});
test('A7 同兵种数值相同', () => { const b = new Battle(1), p = b.spawn(0, 剑兵), q = b.spawn(0, 剑兵); assert.equal(p.hp, q.hp); assert.equal(p.type, q.type); });
test('B6 兵数相同，胜率 40%～60%', () => { const r = rate(200, s => match(s, 3, 3)); console.log('  兵数相同，左方胜率', r); assert.ok(r >= .4 && r <= .6); });
test('B6 多 20% 的兵，胜率 65%～90%', () => {
  const r = rate(200, s => match(s, 3, 3.6)), q = 1 - rate(200, s => match(s, 3.6, 3)); console.log('  多 20%，左方/右方胜率', r, q);
  for (const v of [r, q]) assert.ok(v >= .65 && v <= .9);
});
test('B7（可选）单一兵种不超过 70%', () => {
  const T = [2.6, 3.2, 3.6, 3.4], mean = (T[0] + T[1] + T[2] + T[3]) / 4; // 真人作画时间加判定和起笔
  const r = [0, 1, 2, 3].map(t => rate(200, s => match(s, T[t], mean, () => t, i => [2, 1, 3, 0][i % 4]))); console.log('  小/剑/盾/弓 对混编胜率', r.join(' '));
  for (const v of r) assert.ok(v <= .7);
});
// 按真人画每种兵要花的时间来出兵；f(战斗, 第几个, 哪一方, 随机数) 返回要画的兵
const { advise, rng } = require('../sim.js'), COST = [2.6, 3.1, 3.5, 3.3];
function duel(seed, fa, fb, va = 1, vb = 1) {
  const b = new Battle(seed), r = rng(seed ^ 99), p = [[fa, va], [fb, vb]].map(([f, v], k) => { const t = f(b, 0, k, r); return { f, v, i: 0, t, at: COST[t] / v }; });
  while (!b.over) { p.forEach((q, k) => { if (b.t >= q.at) { b.spawn(k, q.t); q.t = q.f(b, ++q.i, k, r); q.at += COST[q.t] / q.v; } }); b.step(); } return b;
}
const only = t => () => t, any = (b, i, k, r) => Math.floor(r() * 4), wise = (b, i, k, r) => advise(b, k, r) ?? any(b, i, k, r);
const biased = () => { const m = new WeakMap(); return (b, i, k, r) => { if (!m.has(b)) m.set(b, any(b, i, k, r)); return r() < .6 ? m.get(b) : any(b, i, k, r); }; };
const share = (n, f) => { let w = 0; for (let s = 1; s <= n; s++) { const x = f(s * 7919).winner; w += x === 0 ? 1 : x === -1 ? .5 : 0; } return w / n; };
test('I1 剑破盾、盾挡箭、弓射剑', () => { for (const [a, b] of [[剑兵, 盾兵], [盾兵, 弓兵], [弓兵, 剑兵]]) assert.ok(share(100, s => duel(s, only(a), only(b))) >= .7); });
test('I1 没有万能兵：只画一种，打不过搭配着画的', () => { const v = [0, 1, 2, 3].map(t => share(200, s => duel(s, only(t), any))); console.log('  只画一种的胜率', v.join(' ')); assert.ok(v.every(x => x < .48)); });
test('I1 会看局势有回报，手快也仍然有用', () => {
  const a = share(200, s => duel(s, wise, biased())), b = share(200, s => duel(s, any, any, 1.2)), c = share(200, s => duel(s, biased(), wise, 1.2)); console.log('  会看局势对偏科', a, ' 手快 20%', b, ' 手快 20% 但偏科，对会看局势', c);
  assert.ok(a >= .65 && a <= .85); assert.ok(b >= .65 && b <= .9); assert.ok(c >= .4 && c <= .7);
});
test('I1 一局长短合适：平均 1.5～2.5 分钟，多数能推倒城堡', () => { let t = 0, full = 0; for (let s = 1; s <= 200; s++) { const b = duel(s * 7919, any, any); t += b.t; full += b.t > 209.9; } console.log('  平均', Math.round(t / 200), '秒，打满时间的占', full / 200); assert.ok(t / 200 >= 90 && t / 200 <= 150 && full / 200 <= .35); });
test('I2 电脑在攒兵时也看不到对方出什么兵', () => { const b = new Battle(1); b.spawn(0, 剑兵); assert.equal(advise(b, 1, Math.random), null); run(b, 31); assert.equal(advise(b, 1, () => .5), 弓兵); });
test('C1 城堡归零立即结束', () => { const b = new Battle(1); run(b, 31); b.castle[1] = 1; const u = b.spawn(0, 剑兵); u.x = 960; run(b, 5); assert.ok(b.over); assert.equal(b.winner, 0); });
test('C2 到时比血量，相同算平局', () => {
  const f = (p, q) => { const b = new Battle(1); b.castle = [p, q]; run(b, 999); assert.ok(Math.abs(b.t - 210) < .1); return b.winner; };
  assert.equal(f(40, 35), 0); assert.equal(f(35, 40), 1); assert.equal(f(40, 40), -1);
});
const { AI } = require('../sim.js');
test('D1 玩家不画，AI 会推倒城堡', () => { for (const lv of [0, 1, 2]) { const b = new Battle(9), a = new AI(lv, 9); run(b, 999, () => a.step(b)); assert.equal(b.winner, 1); assert.equal(b.castle[0], 0); } });
test('D2 难度越高出兵越多', () => { const n = [0, 1, 2].map(lv => { const b = new Battle(9), a = new AI(lv, 9); b.castle = [1e9, 1e9]; run(b, 999, () => a.step(b)); return a.count; }); console.log('  三档一局出兵数', n.join(' ')); assert.ok(n[0] < n[1] && n[1] < n[2]); });
