// 联机对战的逻辑，不碰画面和网络。两边各自算同一场战斗，只传「第几刻、谁、出了什么兵」。
// 先到的一方是房主，由他决定每个兵出场的时刻；另一方只算到房主确认过的时刻，所以结果完全一致。
const { Duel, Mirror, pack, unpack } = (() => {
// 笔画 <-> 短文字：缩到 0~99 的整数，去掉挨得太近的点
function pack(ss) {
  const a = ss.flat(), x = Math.min(...a.map(p => p[0])), y = Math.min(...a.map(p => p[1])), k = 99 / Math.max(1e-6, ...a.map(p => Math.max(p[0] - x, p[1] - y)));
  for (let gap = 3; ; gap += 2) {
    const s = ss.map(s => { const o = []; s.forEach((p, i) => { const q = [Math.round((p[0] - x) * k), Math.round((p[1] - y) * k)], l = o[o.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) >= (i === s.length - 1 ? 1 : gap)) o.push(q); }); return o.flat().join(' '); }).join('|');
    if (s.length <= 5000) return s; if (gap > 40) return '';
  }
}
// 对方发来的内容不可信：格式不对就当没有
function unpack(s) {
  if (typeof s !== 'string' || !s || s.length > 5000 || !/^\d{1,2}( \d{1,2})+(\|\d{1,2}( \d{1,2})+)*$/.test(s)) return null;
  const out = s.split('|').map(k => { const n = k.split(' ').map(Number), o = []; for (let i = 0; i + 1 < n.length; i += 2) o.push([n[i], n[i + 1]]); return o; });
  return out.length <= 60 ? out : null;
}
const okType = t => Number.isInteger(t) && t >= 0 && t <= 3;
const hash = b => { let h = b.tick * 31 + b.castle[0] * 7 + b.castle[1] * 13; for (const u of b.units) h += u.hp * (u.id % 97 + 1) + u.x; return Math.round(h * 1000); };

class Duel {
  // send(消息) 发给对方；born(兵, 笔画或 null, 是不是我的) 有新兵时调用
  constructor({ host, seed, send, born }) { Object.assign(this, { host, send, born }); this.sim = new Battle(seed); this.limit = host ? Infinity : 0; this.queue = []; this.mine = new Map(); this.n = 0; this.owed = 0; this.count = [0, 0]; this.sums = new Map(); this.desync = false; this.budget = 3; this.budgetAt = 0; }
  spawn(side, type, art, mine) { if (this.sim.over) return; this.count[side]++; this.born(this.sim.spawn(side, type), art, mine); }
  // 我画好了一个兵。art 是原始笔画，d 是要给对方看的（和陌生人对战时不给）
  draw(type, art, d) {
    if (this.sim.over) return;
    if (this.host) { this.send({ t: 's', k: this.sim.tick, s: 0, y: type, d }); this.spawn(0, type, art, true); }
    else { this.mine.set(++this.n, art); this.send({ t: 'd', y: type, d, n: this.n }); }
  }
  receive(m) {
    if (this.host) {
      if (m.t !== 'd' || !okType(m.y) || this.sim.over) return;
      // 再快的手也画不了这么快：攒最多 3 个，之后每 0.7 秒 1 个
      const t = this.sim.t; this.budget = Math.min(3, this.budget + (t - this.budgetAt) / .7); this.budgetAt = t; if (this.budget < 1) return; this.budget--;
      this.send({ t: 's', k: this.sim.tick, s: 1, y: m.y, n: Number.isInteger(m.n) ? m.n : 0 }); this.spawn(1, m.y, unpack(m.d), false);
    } else if (m.t === 's' && okType(m.y) && (m.s === 0 || m.s === 1)) { this.queue.push(m); this.apply(); }
    else if (m.t === 'k' && Number.isInteger(m.k)) { this.limit = Math.max(this.limit, m.k); if (m.h !== undefined) this.sums.set(m.k, m.h); }
    else if (m.t === 'e') this.end = m;
  }
  apply() { while (this.queue.length && this.queue[0].k <= this.sim.tick) { const m = this.queue.shift(), mine = m.s === 1; this.spawn(m.s, m.y, mine ? this.mine.get(m.n) || null : unpack(m.d), mine); if (mine) this.mine.delete(m.n); } }
  advance(sec) {
    const b = this.sim, lag = this.limit - b.tick; // 落后太多就快进追上
    this.owed += sec * (this.host ? 1 : lag > 45 ? 4 : lag > 18 ? 1.5 : 1);
    while (this.owed >= RULE.dt && !b.over && b.tick < this.limit) {
      this.owed -= RULE.dt; b.step();
      if (this.host) { if (b.tick % 6 === 0 || b.over) this.send(b.tick % 150 === 0 ? { t: 'k', k: b.tick, h: hash(b) } : { t: 'k', k: b.tick }); if (b.over) this.send({ t: 'e', w: b.winner, c: b.castle }); }
      else { const h = this.sums.get(b.tick); if (h !== undefined && h !== hash(b)) this.desync = true; this.sums.delete(b.tick); this.apply(); }
    }
    if (b.tick >= this.limit) this.owed = Math.min(this.owed, RULE.dt);
    // 万一两边算得不一样，以房主的结果为准
    if (this.end && !b.over && (this.desync || b.tick >= this.limit)) { b.over = true; b.winner = [0, 1, -1].includes(this.end.w) ? this.end.w : -1; if (Array.isArray(this.end.c)) b.castle = this.end.c.map(v => +v || 0).slice(0, 2); }
  }
}

// 后到的一方在战斗里是右边，但自己的画面上永远在左边：把战场左右对调着看
class Mirror {
  constructor(sim) { this.sim = sim; this.lines = []; this.at = -1; }
  unit(u) { return { ...u, side: 1 - u.side, x: 1000 - u.x }; }
  get units() { if (this.at !== this.sim.tick || this.of !== this.sim.units.length || this.top !== this.sim.id) { this.at = this.sim.tick; this.of = this.sim.units.length; this.top = this.sim.id; this.list = this.sim.units.map(u => this.unit(u)); } return this.list; }
  get log() { const l = this.sim.log; for (let i = this.lines.length; i < l.length; i++) this.lines.push({ ...l[i], side: 1 - l[i].side, x: 1000 - l[i].x, tx: 1000 - l[i].tx }); return this.lines; }
  get castle() { return [this.sim.castle[1], this.sim.castle[0]]; }
  get winner() { const w = this.sim.winner; return w === 0 ? 1 : w === 1 ? 0 : w; }
  get castleMax() { return this.sim.castleMax; } get over() { return this.sim.over; } get t() { return this.sim.t; } get tick() { return this.sim.tick; } get phase() { return this.sim.phase; }
}
return { Duel, Mirror, pack, unpack };
})();
if (typeof module !== 'undefined') module.exports = { Duel, Mirror, pack, unpack };
