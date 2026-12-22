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
test('C1 城堡归零立即结束', () => { const b = new Battle(1); run(b, 31); b.castle[1] = 1; const u = b.spawn(0, 剑兵); u.x = 960; run(b, 5); assert.ok(b.over); assert.equal(b.winner, 0); });
test('C2 到时比血量，相同算平局', () => {
  const f = (p, q) => { const b = new Battle(1); b.castle = [p, q]; run(b, 999); assert.ok(Math.abs(b.t - 210) < .1); return b.winner; };
  assert.equal(f(40, 35), 0); assert.equal(f(35, 40), 1); assert.equal(f(40, 40), -1);
});
const { AI } = require('../sim.js');
test('D1 玩家不画，AI 会推倒城堡', () => { for (const lv of [0, 1, 2]) { const b = new Battle(9), a = new AI(lv, 9); run(b, 999, () => a.step(b)); assert.equal(b.winner, 1); assert.equal(b.castle[0], 0); } });
test('D2 难度越高出兵越多', () => { const n = [0, 1, 2].map(lv => { const b = new Battle(9), a = new AI(lv, 9); b.castle = [1e9, 1e9]; run(b, 999, () => a.step(b)); return a.count; }); console.log('  三档一局出兵数', n.join(' ')); assert.ok(n[0] < n[1] && n[1] < n[2]); });
