const test = require('node:test'), assert = require('node:assert');
const { SHOUT, SOUNDS, render, RATE, HIT } = require('../sound.js');
const rms = (a, s, e) => { let v = 0; const i = s * RATE | 0, j = Math.min(a.length, e * RATE | 0); for (let k = i; k < j; k++) v += a[k] * a[k]; return Math.sqrt(v / (j - i)); };
const peak = a => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const all = Object.fromEntries(Object.keys(SOUNDS).map(n => [n, render(n)]));
test('G1 每种声音都有内容、不爆音、收尾干净', () => {
  for (const [n, ch] of Object.entries(all)) for (const a of ch) {
    assert.ok(a.every(Number.isFinite), n); const p = peak(a); assert.ok(p > .1 && p <= 1, `${n} 峰值 ${p}`);
    assert.ok(Math.abs(a[a.length - 1]) < .01, n + ' 结尾有咔哒声'); assert.ok(a.length / RATE < 4.5, n);
  }
});
for (const n of ['win', 'win2', 'win3']) test('G3 胜利：先绷紧，再一声落下，之后有余韵 ' + n, () => {
  const a = all[n][0], before = rms(a, 0, HIT - .02), hit = rms(a, HIT, HIT + .06), tail = rms(a, HIT + .5, HIT + 1.5);
  console.log('  绷紧/落下/余韵 响度', before.toFixed(3), hit.toFixed(3), tail.toFixed(3));
  assert.ok(hit > before * 6, '落下要远比前面响'); assert.ok(tail > .03 && tail < hit * .6);
  assert.ok(rms(a, HIT - .05, HIT - .005) < hit * .06, '落下前要有一瞬间的空');
  const at = a.reduce((m, v, i) => Math.abs(v) > Math.abs(a[m]) ? i : m, 0) / RATE; assert.ok(at >= HIT && at < HIT + .05, '最响的一刻就是落下那一下 ' + at);
});
test('G3 胜利落下的一刻比任何战斗声都响', () => { const w = rms(all.win[0], HIT, HIT + .06); for (const n of Object.keys(all)) if (!n.startsWith('win')) for (let t = 0; t < all[n][0].length / RATE - .06; t += .03) assert.ok(rms(all[n][0], t, t + .06) * (SOUNDS[n].vol ?? 1) < w * .6, n); });

test('G4 每种界面语言都有自己的喊声，且同样合格', () => {
  const { TEXT } = require('../i18n.js');
  for (const c of Object.keys(TEXT)) { assert.ok(SHOUT[c], c); for (const n of ['win', 'charge']) for (const a of render(n, c)) { assert.ok(a.every(Number.isFinite), c + n); const p = peak(a); assert.ok(p > .5 && p <= 1, `${c} ${n} ${p}`); } const a = render('win', c)[0]; assert.ok(rms(a, HIT, HIT + .06) > rms(a, HIT + .5, HIT + 1.5) * 1.8, c + ' 击中要压过欢呼'); }
  const d = (x, y) => { const p = render('win', x)[0], q = render('win', y)[0]; return p.some((v, i) => Math.abs(v - q[i]) > .05); };
  assert.ok(d('zh', 'fr') && d('de', 'ja'));
});
