const test = require('node:test'), assert = require('node:assert');
const { SHOUT, SOUNDS, render, RATE } = require('../sound.js');
const rms = (a, s, e) => { let v = 0; const i = s * RATE | 0, j = Math.min(a.length, e * RATE | 0); for (let k = i; k < j; k++) v += a[k] * a[k]; return Math.sqrt(v / (j - i)); };
const peak = a => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const all = Object.fromEntries(Object.keys(SOUNDS).map(n => [n, render(n)]));
test('G1 每种声音都有内容、不爆音、收尾干净', () => {
  for (const [n, ch] of Object.entries(all)) for (const a of ch) {
    assert.ok(a.every(Number.isFinite), n); const p = peak(a); assert.ok(p > .1 && p <= 1, `${n} 峰值 ${p}`);
    assert.ok(Math.abs(a[a.length - 1]) < .01, n + ' 结尾有咔哒声'); assert.ok(a.length / RATE < 5, n);
  }
});
test('G3 欢呼录音都在，来源和授权有记录', () => {
  const fs = require('node:fs'), dir = __dirname + '/../audio/', credits = fs.readFileSync(dir + 'CREDITS.md', 'utf8');
  for (const n of ['win', 'win2', 'win3']) assert.ok(fs.statSync(`${dir}cheer-${SOUNDS[n].cheer}.mp3`).size > 3e4, n); assert.match(credits, /CC0/);
});
test('G4 每种界面语言都有自己的冲锋喊声，且同样合格', () => {
  const { TEXT } = require('../i18n.js');
  for (const c of Object.keys(TEXT)) { assert.ok(SHOUT[c], c); for (const a of render('charge', c)) { assert.ok(a.every(Number.isFinite), c); assert.ok(peak(a) > .5 && peak(a) <= 1, c); } }
  const p = render('charge', 'zh')[0], q = render('charge', 'fr')[0]; assert.ok(p.some((v, i) => Math.abs(v - q[i]) > .05));
});
