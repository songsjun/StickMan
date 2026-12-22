// 识别：笔画 -> 48x48 灰度图 -> 小型卷积网络 -> 五类概率（小兵 剑兵 盾兵 弓兵 都不是）
const SIZE = 48;
const NET = MODEL.map(l => {
  const raw = atob(l.w), w = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) w[i] = (raw.charCodeAt(i) << 24 >> 24) * l.s;
  return { w, b: l.b, sh: l.sh };
});
function rasterize(strokes) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (const s of strokes) for (const [x, y] of s) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  const k = (SIZE - 6) / Math.max(c - a, d - b, 1e-4), ox = SIZE / 2 - (a + c) / 2 * k, oy = SIZE / 2 - (b + d) / 2 * k;
  const f = new Float32Array(SIZE * SIZE);
  for (const s of strokes) for (let j = 0; j < Math.max(1, s.length - 1); j++) {
    const p = s[j], q = s[j + 1] || p, x0 = p[0] * k + ox, y0 = p[1] * k + oy, dx = q[0] * k + ox - x0, dy = q[1] * k + oy - y0, L = dx * dx + dy * dy;
    const xa = Math.max(0, Math.floor(Math.min(x0, x0 + dx) - 2)), xb = Math.min(SIZE - 1, Math.ceil(Math.max(x0, x0 + dx) + 2));
    const ya = Math.max(0, Math.floor(Math.min(y0, y0 + dy) - 2)), yb = Math.min(SIZE - 1, Math.ceil(Math.max(y0, y0 + dy) + 2));
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const px = x + .5 - x0, py = y + .5 - y0, t = L > 0 ? Math.min(1, Math.max(0, (px * dx + py * dy) / L)) : 0;
      const v = Math.min(1, Math.max(0, 1.5 - Math.hypot(px - t * dx, py - t * dy)));
      if (v > f[y * SIZE + x]) f[y * SIZE + x] = v;
    }
  }
  return f;
}
function classify(strokes) {
  let x = rasterize(strokes), n = SIZE;
  NET.forEach((l, li) => {
    let y;
    if (l.sh.length === 4) {
      const [O, I, K] = l.sh, m = Math.ceil(n / 2), pad = K >> 1;
      y = new Float32Array(O * m * m);
      for (let o = 0; o < O; o++) for (let r = 0; r < m; r++) for (let c = 0; c < m; c++) {
        let v = l.b[o];
        for (let i = 0; i < I; i++) for (let u = 0; u < K; u++) {
          const yy = r * 2 + u - pad; if (yy < 0 || yy >= n) continue;
          for (let t = 0; t < K; t++) { const xx = c * 2 + t - pad; if (xx >= 0 && xx < n) v += l.w[((o * I + i) * K + u) * K + t] * x[(i * n + yy) * n + xx]; }
        }
        y[(o * m + r) * m + c] = v;
      }
      n = m;
    } else {
      const [O, I] = l.sh; y = new Float32Array(O);
      for (let o = 0; o < O; o++) { let v = l.b[o]; for (let i = 0; i < I; i++) v += l.w[o * I + i] * x[i]; y[o] = v; }
    }
    if (li < NET.length - 1) for (let i = 0; i < y.length; i++) if (y[i] < 0) y[i] = 0;
    x = y;
  });
  const mx = Math.max(...x), e = [...x].map(v => Math.exp(v - mx)), s = e.reduce((p, q) => p + q);
  return e.map(v => v / s);
}
// 把握不足 65% 一律算「没认出」
function recognize(strokes) {
  const p = classify(strokes), i = p.indexOf(Math.max(...p));
  return { type: p[i] < .65 ? 4 : i, conf: p[i] };
}
