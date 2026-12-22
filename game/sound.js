// 音效：全部由代码合成，没有音频文件。风格是孩子玩打仗时嘴里的配音。
// render(名字) 只算波形，返回 [左, 右] 两个声道；Sound 负责播放和静音。
const { SHOUT, SOUNDS, render, RATE, HIT, Sound } = (() => {
const RATE = 44100, TAU = Math.PI * 2, HIT = .45; // HIT：胜利音效里「落下」那一刻的时间，画面按它对齐
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// 按时间点连线取值：at([[0,1],[.2,0]], t)
function at(p, t) { if (t <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (t < p[i][0]) return lerp(p[i - 1][1], p[i][1], (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return p[p.length - 1][1]; }
function noiseOf(seed) { let a = seed | 0 || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 2147483648 - 1; }; }
// 会变频的带通滤波器
function band() { let l = 0, b = 0; return (x, f, q) => { const k = 2 * Math.sin(Math.PI * Math.min(f, RATE / 6.5) / RATE); l += k * b; const h = x - l - b / q; b += k * h; return b / q; }; }
class Mix {
  constructor(sec) { this.n = Math.ceil(sec * RATE); this.L = new Float32Array(this.n); this.R = new Float32Array(this.n); }
  add(start, dur, fn, pan = 0) { // pan：-1 左，1 右，也可以是随时间变化的函数
    const s = Math.round(start * RATE), n = Math.round(dur * RATE), fixed = typeof pan === 'number';
    for (let i = 0; i < n && s + i < this.n; i++) { const t = i / RATE, v = fn(t, i) * Math.min(1, (n - i) / 200), p = fixed ? pan : pan(t); this.L[s + i] += v * Math.min(1, 1 - p); this.R[s + i] += v * Math.min(1, 1 + p); }
  }
  // 扫频的嘘声：咻、呼
  hiss(start, dur, freq, q, amp, pan, seed = 7) { const r = noiseOf(seed), f = band(); this.add(start, dur, t => f(r(), at(freq, t), q) * at(amp, t), pan); }
  // 正弦滑音：鼓、哨音
  tone(start, dur, freq, amp, pan) { let p = 0; this.add(start, dur, t => { p += TAU * at(freq, t) / RATE; return Math.sin(p) * at(amp, t); }, pan); }
  // 敲击物体的一组共振：[频率, 音量, 衰减秒数]
  knock(start, modes, amp, pan) { for (const [f, a, d] of modes) this.add(start, d * 7, t => Math.sin(TAU * f * t) * a * amp * Math.exp(-t / d) * Math.min(1, t * 6000), pan); }
  // 孩子的嗓音：声带的锯齿波加气声，经过三个会移动的共振峰。vowel 是 [时间, 元音] 的列表
  voice(start, dur, pitch, vowel, amp, { pan = 0, seed = 3, breath = .25 } = {}) {
    const r = noiseOf(seed), F = [band(), band(), band()], tr = [0, 1, 2].map(k => vowel.map(([t, v]) => [t, VOWEL[v][k]])); let p = 0;
    this.add(start, dur, t => { p += at(pitch, t) * (1 + .012 * Math.sin(TAU * 6 * t + seed)) / RATE; const x = (1 - 2 * (p % 1)) + r() * breath; return (F[0](x, at(tr[0], t), 6) + F[1](x, at(tr[1], t), 9) * .7 + F[2](x, at(tr[2], t), 10) * .4) * at(amp, t) * 1.6; }, pan);
  }
  // 小房间回声
  room(wet, len = .5) { for (const [c, taps] of [[this.L, [1187, 1609, 2053, 2503]], [this.R, [1259, 1693, 2129, 2411]]]) { const out = new Float32Array(this.n); for (const d of taps) { const b = new Float32Array(d), g = Math.pow(.001, d / RATE / len); let j = 0, lp = 0; for (let i = 0; i < this.n; i++) { const y = b[j]; lp += (y - lp) * .45; b[j] = c[i] + lp * g; out[i] += y; j = (j + 1) % d; } } for (let i = 0; i < this.n; i++) c[i] += out[i] * wet * .25; } return this; }
  done(gain) { const f = 900; let m = 0; for (const c of [this.L, this.R]) for (let i = 0; i < this.n; i++) { c[i] = Math.tanh(c[i] * 1.15) * Math.min(1, (this.n - 1 - i) / f); m = Math.max(m, Math.abs(c[i])); } for (const c of [this.L, this.R]) for (let i = 0; i < this.n; i++) c[i] *= gain / m; return [this.L, this.R]; }
}
const VOWEL = { a: [1000, 1550, 3300], e: [650, 2300, 3300], i: [400, 2900, 3600], o: [600, 1050, 3100], u: [430, 1000, 3000] };
// 各地孩子的喊法，用元音和音调模仿：每个音节是 [开始, 时长, 元音滑动, 音高滑动]。模仿的是腔调，不是清楚的词。
const SHOUT = {
  zh: { charge: [[0, .3, 'ou', 300, 380], [.3, .95, 'aa', 470, 400]], cheer: [[0, 1.5, 'iee', 340, 500]] }, // 冲啊 / 耶
  en: { charge: [[0, 1.2, 'aaa', 330, 440]], cheer: [[0, 1.5, 'iei', 360, 520]] }, // chaaarge / yaaay
  fr: { charge: [[0, .18, 'a', 330, 330], [.22, .2, 'a', 370, 370], [.46, .75, 'aa', 470, 420]], cheer: [[0, 1.5, 'uee', 330, 490]] }, // à l'attaque / ouais
  es: { charge: [[0, .18, 'a', 330, 330], [.22, .5, 'aa', 470, 460], [.76, .45, 'e', 430, 380]], cheer: [[0, .3, 'ie', 420, 480], [.34, 1.2, 'ee', 520, 460]] }, // al ataque / ¡bieeen!
  de: { charge: [[0, .2, 'a', 340, 340], [.24, .6, 'aa', 470, 450], [.88, .35, 'e', 390, 350]], cheer: [[0, .35, 'iu', 400, 420], [.4, 1.1, 'uu', 560, 500]] }, // Attacke / juhu
  pt: { charge: [[0, .25, 'au', 330, 340], [.28, .5, 'aa', 470, 450], [.82, .4, 'i', 400, 360]], cheer: [[0, .7, 'ee', 480, 500], [.74, .8, 'aa', 440, 400]] }, // ao ataque / eeeba
  ja: { charge: [[0, .25, 'i', 340, 360], [.3, .95, 'ee', 470, 420]], cheer: [[0, .22, 'ia', 380, 420], [.36, 1.15, 'aa', 540, 470]] }, // 行けー / やったー
  ko: { charge: [[0, .32, 'o', 350, 370], [.36, .9, 'ie', 470, 410]], cheer: [[0, 1.5, 'uaa', 340, 500]] }, // 돌격 / 와아
};
SHOUT['zh-Hant'] = SHOUT.zh;
function kids(m, start, n, syllables, amp) { // 一群孩子一起喊，每人的音高和时间都差一点
  const r = noiseOf(91 + n);
  for (let i = 0; i < n; i++) {
    const k = 1 + r() * .16, late = Math.abs(r()) * .09, pan = r() * .7, a = amp / Math.sqrt(n);
    for (const [s, d, v, p, q] of syllables) m.voice(start + late + s, d, [[0, p * k * .92], [Math.min(.2, d * .4), Math.max(p, q) * k], [d, q * k * .9]], [...v].map((c, x) => [v.length > 1 ? x / (v.length - 1) * Math.min(d, .5) : 0, c]), [[0, 0], [Math.min(.08, d * .3), a], [d * .65, a * .9], [d, 0]], { pan, seed: 11 + i * 37, breath: .5 });
  }
}
const horn = (m, start, dur, f, a) => m.voice(start, dur, [[0, f * .94], [.03, f]], [[0, 'u'], [.05, 'o']], [[0, 0], [.015, a], [dur * .7, a * .8], [dur, 0]], { breath: .1, seed: 5 });

// 胜利。要的感觉：先绷紧，留一瞬间的空，然后所有声音在同一刻正正好好落下（HIT），再彻底释放。
const bars = (m, start, notes, amp, len = .6) => notes.forEach((f, i) => m.knock(start + i * .004, [[f, 1, len], [f * 2, .35, len * .5], [f * 3.01, .14, len * .25]], amp, (i / (notes.length - 1 || 1) - .5) * .9)); // 玩具琴
const drum = (m, start, amp) => { const r = noiseOf(77); m.tone(start, .75, [[0, 170], [.05, 88], [.75, 46]], [[0, 0], [.003, amp], [.16, amp * .6], [.75, 0]]); m.knock(start, [[196, .5, .09], [294, .35, .07], [431, .22, .05]], amp); m.add(start, .05, t => r() * amp * .8 * Math.exp(-t / .009)); }; // 大鼓
const choir = (m, start, dur, notes, amp) => notes.forEach((f, i) => horn(m, start, dur, f, amp / Math.sqrt(notes.length))); // 嘴巴吹的号，几个人齐吹
const C = [261.63, 392, 523.25, 659.25, 783.99, 1046.5];
const VICTORY = {
  // 轰塌：鼓点越滚越急，「哒——」一声齐奏，城堡轰然倒下，积木哗啦啦落地
  crash(m, T) {
    for (let i = 0, t = 0; t < T - .09; i++, t += lerp(.07, .035, t / T)) m.knock(t, [[180, .7, .02], [330, .4, .014]], lerp(.04, .2, t / T));
    drum(m, T, 1.15); choir(m, T, 1, C.slice(1, 5), .55); bars(m, T, C, .16);
    m.hiss(T, .9, [[0, 1800], [.15, 700], [.9, 220]], .9, [[0, .55], [.1, .4], [.9, 0]]);
    const r = noiseOf(5); for (let i = 0; i < 22; i++) { const t = .16 + Math.pow(i / 22, 1.3) * .95, f = 520 + Math.abs(r()) * 900; m.knock(T + t, [[f, .7, .02], [f * 2.3, .35, .01]], .3 * (1 - i / 26), r() * .8); }
  },
  // 绽放：小琴一溜上行，停一下，整个和弦稳稳落下，越亮越开
  bloom(m, T) {
    [392, 440, 493.88, 587.33, 698.46].forEach((f, i) => bars(m, i * .062, [f], .07 + i * .012, .05));
    drum(m, T, .95); bars(m, T, [130.81, ...C, 1318.5], .3, .95); choir(m, T, 1.1, [392, 523.25, 659.25], .4);
    [1046.5, 1318.5, 1568, 2093, 2637, 3136].forEach((f, i) => bars(m, T + .12 + i * .055, [f], .075, .45));
  },
  // 定音：铅笔「唰」地划出最后一笔，盖章一样「咚」地落定，叮的一声亮起来
  stamp(m, T) {
    m.hiss(.06, T - .13, [[0, 1700], [T - .13, 5200]], 1.4, [[0, 0], [.08, .1], [T - .2, .22], [T - .13, 0]], t => lerp(-.8, .5, t / T));
    drum(m, T, 1.2); m.knock(T, [[620, .5, .02], [980, .35, .014]], .9); bars(m, T + .01, [523.25, 783.99, 1046.5], .2, .5);
    bars(m, T + .2, [1568, 2093], .16, .8); choir(m, T + .2, .7, [523.25, 659.25, 783.99], .42);
  },
};
function victory(kind, lang) {
  const m = new Mix(3.8), T = HIT; VICTORY[kind](m, T);
  kids(m, T + .5, 10, SHOUT[lang].cheer, .38); // 欢呼
  return m.room(.18, 1).done(.98);
}
const SOUNDS = {
  // 造兵
  r0: { vol: .5, make() { const m = new Mix(.3); m.voice(0, .2, [[0, 330], [.06, 460], [.2, 380]], [[0, 'e'], [.2, 'i']], [[0, 0], [.02, .8], [.1, .6], [.2, 0]]); return m.done(.8); } }, // 嘿
  r1: { vol: .45, make() { const m = new Mix(.7); m.hiss(0, .12, [[0, 2500], [.12, 6000]], 3, [[0, 0], [.08, .5], [.12, 0]]); m.knock(.07, [[2210, .6, .1], [3370, .5, .09], [4980, .35, .06], [6100, .2, .04]], .7); return m.done(.7); } }, // 锵
  r2: { vol: .55, make() { const m = new Mix(.5); m.tone(0, .22, [[0, 210], [.2, 95]], [[0, 0], [.004, .9], [.22, 0]]); m.knock(0, [[430, .6, .05], [710, .4, .035], [1130, .2, .02]], .8); return m.done(.8); } }, // 咚
  r3: { vol: .5, make() { const m = new Mix(.4); m.knock(0, [[240, .7, .05], [480, .4, .03]], .6); m.hiss(.03, .24, [[0, 1500], [.24, 4500]], 3, [[0, 0], [.04, .7], [.24, 0]]); return m.done(.7); } }, // 嘣——嗖
  miss: { vol: .4, make() { const m = new Mix(.5); m.voice(0, .15, [[0, 300], [.15, 280]], [[0, 'u']], [[0, 0], [.02, .7], [.15, 0]]); m.voice(.2, .2, [[0, 235], [.2, 205]], [[0, 'u']], [[0, 0], [.02, .7], [.2, 0]]); return m.done(.7); } }, // 嗯哼
  // 开战
  tick: { vol: .4, make() { const m = new Mix(.12); m.knock(0, [[880, .7, .015], [1760, .3, .01]], .8); return m.done(.7); } },
  charge: { vol: .75, make(lang) { const m = new Mix(2); [[0, 392], [.12, 523.25], [.24, 659.25]].forEach(([s, f]) => horn(m, s, .1, f, .5)); horn(m, .36, .42, 783.99, .5); kids(m, .62, 7, SHOUT[lang].charge, .5); return m.room(.1, .5).done(.75); } }, // 嘟嘟嘟嘟——冲啊
  // 交战
  hit: { vol: .22, gap: 70, vary: .25, make() { const m = new Mix(.12); m.knock(0, [[620, .7, .014], [1240, .5, .01], [2100, .3, .006]], .9); return m.done(.7); } }, // 木棍相碰
  clang: { vol: .2, gap: 90, vary: .2, make() { const m = new Mix(.3); m.knock(0, [[2480, .6, .035], [3710, .5, .03], [5230, .3, .02]], .8); return m.done(.6); } },
  arrow: { vol: .2, gap: 90, vary: .25, make() { const m = new Mix(.26); m.tone(0, .2, [[0, 2300], [.2, 750]], [[0, 0], [.015, .35], [.2, 0]]); m.hiss(0, .24, [[0, 4500], [.24, 1500]], 3, [[0, 0], [.02, .6], [.24, 0]]); return m.done(.6); } }, // 咻
  fall: { vol: .25, gap: 160, vary: .3, make() { const m = new Mix(.36); m.voice(0, .32, [[0, 520], [.32, 230]], [[0, 'a'], [.32, 'u']], [[0, 0], [.02, .7], [.32, 0]]); return m.done(.6); } }, // 啊~
  wall: { vol: .35, gap: 180, vary: .15, make() { const m = new Mix(.3); m.tone(0, .2, [[0, 150], [.2, 70]], [[0, 0], [.004, 1], [.2, 0]]); m.hiss(0, .14, [[0, 900], [.14, 300]], 1, [[0, .6], [.14, 0]]); return m.done(.75); } },
  boom: { vol: .6, gap: 250, vary: .1, make() { const m = new Mix(.9); m.tone(0, .5, [[0, 170], [.1, 80], [.5, 42]], [[0, 0], [.004, 1], [.15, .6], [.5, 0]]); m.hiss(0, .6, [[0, 2600], [.1, 900], [.6, 250]], .9, [[0, 1], [.08, .6], [.6, 0]]); m.voice(.01, .35, [[0, 260], [.35, 120]], [[0, 'a'], [.35, 'o']], [[0, 0], [.01, .6], [.35, 0]], { breath: 1 }); return m.room(.12, .5).done(.8); } }, // 砰
  // 结果
  lose: { vol: .6, make() { const m = new Mix(1.9); [[0, 392, .25], [.3, 370, .25], [.6, 349.2, .25], [.9, 329.6, .8]].forEach(([s, f, d]) => m.voice(s, d, d > .5 ? [[0, f], [.3, f], [.8, f * .8]] : [[0, f]], [[0, 'u'], [d * .5, 'a'], [d, 'u']], [[0, 0], [.04, .6], [d * .7, .5], [d, 0]], { breath: .1 })); return m.room(.1, .5).done(.7); } }, // 哇哇哇哇~
  draw: { vol: .5, make() { const m = new Mix(.9); horn(m, 0, .2, 523.25, .5); horn(m, .25, .5, 523.25, .5); return m.room(.1, .4).done(.7); } },
  win: { make: lang => victory('crash', lang) },
  win2: { make: lang => victory('bloom', lang) },
  win3: { make: lang => victory('stamp', lang) },
};
const render = (name, lang = 'zh') => SOUNDS[name].make(SHOUT[lang] ? lang : 'en');

const Sound = {
  ctx: null, muted: false, lang: 'zh', wave: {}, buf: {}, last: {}, count: {},
  // 浏览器要求先有点击才能出声
  wake() {
    const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return;
    try {
      if (!this.ctx) { this.ctx = new A(); const c = this.ctx, k = c.createDynamicsCompressor(); k.threshold.value = -12; k.ratio.value = 6; this.out = c.createGain(); this.fight = c.createGain(); this.fight.connect(k); k.connect(this.out); this.out.connect(c.destination); this.out.gain.value = this.muted ? 0 : 1; }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch {}
  },
  // 喊声分语言，其余通用
  key(n) { return SOUNDS[n].make.length ? n + '/' + this.lang : n; },
  // 趁空闲一个个算好，免得第一次播放时卡住
  prepare(names) { const l = [...names]; const go = () => { const n = l.shift(); if (!n) return; this.wave[this.key(n)] ||= render(n, this.lang); setTimeout(go, 15); }; setTimeout(go, 200); },
  mute(on) { this.muted = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, .015); },
  play(name) {
    const c = this.ctx, s = SOUNDS[name]; if (this.muted || !c || c.state !== 'running') return;
    const now = performance.now(); if (s.gap && now - (this.last[name] ?? -1e9) < s.gap) return; this.last[name] = now;
    const key = this.key(name); if (!this.buf[key]) { const w = this.wave[key] ||= render(name, this.lang), b = this.buf[key] = c.createBuffer(2, w[0].length, RATE); b.getChannelData(0).set(w[0]); b.getChannelData(1).set(w[1]); }
    const src = c.createBufferSource(), g = c.createGain(), big = name.startsWith('win'); src.buffer = this.buf[key]; g.gain.value = s.vol ?? 1; if (s.vary) src.playbackRate.value = 1 + (Math.random() * 2 - 1) * s.vary;
    // 胜利时先把战场的声音压下去，再直接输出，不过压缩器，保住那一下的冲击力
    if (big) { const t = c.currentTime; this.fight.gain.cancelScheduledValues(t); this.fight.gain.setTargetAtTime(0, t, .03); }
    src.connect(g); g.connect(big ? this.out : this.fight); src.start(); this.count[name] = (this.count[name] || 0) + 1;
  },
  fresh() { if (this.ctx) { this.fight.gain.cancelScheduledValues(0); this.fight.gain.setTargetAtTime(1, this.ctx.currentTime, .02); } },
};
return { SHOUT, SOUNDS, render, RATE, HIT, Sound };
})();
if (typeof module !== 'undefined') module.exports = { SHOUT, SOUNDS, render, RATE, HIT, Sound };
