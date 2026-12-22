const test = require('node:test'), assert = require('node:assert');
const { TEXT, pick } = require('../i18n.js');
const codes = Object.keys(TEXT);
test('F1 至少有中英法西', () => { for (const c of ['zh', 'en', 'fr', 'es']) assert.ok(TEXT[c]); });
test('F1 每种语言的条目和占位符都齐全', () => {
  const keys = Object.keys(TEXT.zh).sort(), holes = s => (JSON.stringify(s).match(/\{\w+\}/g) || []).sort().join();
  for (const c of codes) {
    assert.deepEqual(Object.keys(TEXT[c]).sort(), keys, c);
    for (const k of keys) { assert.ok(JSON.stringify(TEXT[c][k]).length > 2, c + k); assert.equal(holes(TEXT[c][k]), holes(TEXT.zh[k]), `${c} ${k}`); }
    assert.equal(TEXT[c].units.length, 4); assert.equal(TEXT[c].levels.length, 3);
  }
});
test('F1 按浏览器语言选择', () => {
  const f = (...l) => pick(l, null);
  assert.equal(f('zh-CN', 'en'), 'zh'); assert.equal(f('zh-TW'), 'zh-Hant'); assert.equal(f('zh-Hant-HK'), 'zh-Hant'); assert.equal(f('zh-HK'), 'zh-Hant');
  assert.equal(f('en-CA'), 'en'); assert.equal(f('fr-CA', 'en'), 'fr'); assert.equal(f('es-MX'), 'es'); assert.equal(f('PT-br'), 'pt');
  assert.equal(f('sw', 'fr-FR'), 'fr', '第一种不支持时看下一种'); assert.equal(f('sw'), 'en', '都不支持时用英文'); assert.equal(f(), 'en');
});
test('F2 手动选过的优先；存坏了就忽略', () => { assert.equal(pick(['zh-CN'], 'es'), 'es'); assert.equal(pick(['zh-CN'], 'xx'), 'zh'); assert.equal(pick(['fr'], 'toString'), 'fr'); });
