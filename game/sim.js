// 战斗规则。只算数，不碰画面；同一个种子加同样的出兵，结果完全相同，方便以后做真人对战。
// 战场是一条 0～1000 的线：0 是玩家城堡，1000 是对手城堡。
const UNITS = [
  { name: '小兵', hp: 45, atk: 6.4, cd: .8, speed: 62, range: 55 },
  { name: '剑兵', hp: 35, atk: 11.8, cd: .85, speed: 60, range: 60 },
  { name: '盾兵', hp: 110, atk: 6, cd: 1, speed: 42, range: 55 },
  { name: '弓兵', hp: 20, atk: 4.6, cd: 1.1, speed: 54, range: 200 },
];
const RULE = { muster: 30, fight: 180, castle: 300, dt: 1 / 30, spread: .6, crit: .035, critX: 5, splash: 90, arrow: 12, arrowCd: .8, arrowRange: 240 };
function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

class Battle {
  constructor(seed) {
    this.rand = rng(seed); this.tick = 0; this.units = []; this.castleMax = RULE.castle; this.castle = [RULE.castle, RULE.castle];
    this.over = false; this.winner = null; this.id = 0; this.bow = [0, .4]; this.log = []; // log：这一局的每次攻击，画面用它放特效
  }
  get t() { return this.tick * RULE.dt; }
  get phase() { return this.over ? 'over' : this.t < RULE.muster ? 'muster' : 'fight'; }
  spawn(side, type) {
    // 攒兵时按兵种排好队：盾在前，弓在后；开战后从城堡门口出来
    const d = this.phase === 'muster' ? [85, 100, 125, 55][type] + this.rand() * 20 : 30;
    const u = { id: ++this.id, side, type, hp: UNITS[type].hp, x: side ? 1000 - d : d, wait: this.rand() * .4, busy: false };
    this.units.push(u); return u;
  }
  step() {
    if (this.over) return;
    this.tick++;
    if (this.phase === 'muster') return;
    const dt = RULE.dt, hits = [];
    for (const u of this.units) {
      const k = UNITS[u.type], dir = u.side ? -1 : 1; let foe = null, best = k.range;
      for (const v of this.units) if (v.side !== u.side) { const d = Math.abs(v.x - u.x); if (d <= best) { best = d; foe = v; } }
      const gate = Math.abs((u.side ? 0 : 1000) - u.x);
      u.wait -= dt; u.busy = !!foe || gate <= k.range;
      if (!u.busy) u.move = dir * k.speed * dt; else { u.move = 0; if (u.wait <= 0) { u.wait = k.cd; hits.push([u, foe]); } }
    }
    // 城堡自己也射箭：专射靠得最近的敌人，让落后的一方有机会缓过来
    const shots = [];
    for (const side of [0, 1]) {
      this.bow[side] -= dt; if (this.bow[side] > 0) continue;
      const home = side ? 1000 : 0; let foe = null, best = RULE.arrowRange;
      for (const v of this.units) if (v.side !== side) { const d = Math.abs(v.x - home); if (d <= best) { best = d; foe = v; } }
      if (foe) { this.bow[side] = RULE.arrowCd; shots.push([side, home, foe]); }
    }
    for (const u of this.units) u.x += u.move;
    // 同一刻的攻击同时生效，避免哪一方占先手便宜
    for (const [u, foe] of hits) {
      const crit = this.rand() < RULE.crit, dmg = UNITS[u.type].atk * (1 + (this.rand() * 2 - 1) * RULE.spread) * (crit ? RULE.critX : 1);
      // 暴击很少见，但会掀翻目标周围一片，这是落后一方翻盘的机会
      if (foe && crit) { for (const v of this.units) if (v.side !== u.side && Math.abs(v.x - foe.x) <= RULE.splash) v.hp -= dmg; }
      else if (foe) foe.hp -= dmg; else this.castle[1 - u.side] = Math.max(0, this.castle[1 - u.side] - dmg);
      this.log.push({ tick: this.tick, from: u.id, to: foe ? foe.id : 0, x: u.x, tx: foe ? foe.x : u.side ? 0 : 1000, type: u.type, side: u.side, crit });
    }
    for (const [side, home, foe] of shots) { foe.hp -= RULE.arrow * (.6 + this.rand() * .8); this.log.push({ tick: this.tick, from: 0, to: foe.id, x: home, tx: foe.x, type: 3, side, crit: false }); }
    this.units = this.units.filter(u => u.hp > 0);
    const [a, b] = this.castle;
    if (a <= 0 || b <= 0 || this.t >= RULE.muster + RULE.fight - 1e-9) { this.over = true; this.winner = Math.abs(a - b) < .5 ? -1 : a > b ? 0 : 1; }
  }
}

// AI 对手：隔一段时间「画」好一个兵。三档只差手速。
const LEVELS = [{ name: '简单', gap: 5.6 }, { name: '普通', gap: 3.9 }, { name: '困难', gap: 2.9 }];
class AI {
  constructor(level, seed, side = 1) { this.side = side; this.gap = LEVELS[level].gap; this.rand = rng(seed ^ 0x5bd1e995); this.next = this.gap; this.count = 0; }
  step(b) {
    if (b.over || b.t < this.next) return null;
    this.next += this.gap * (.7 + this.rand() * .6); this.count++;
    const r = this.rand(); return b.spawn(this.side, r < .34 ? 0 : r < .58 ? 1 : r < .78 ? 2 : 3);
  }
}
if (typeof module !== 'undefined') module.exports = { Battle, AI, UNITS, RULE, LEVELS, rng };
