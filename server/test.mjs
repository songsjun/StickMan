// 联机中转的测试。先运行 npx wrangler dev --port 8787，再运行 node test.mjs（需要 ws 包）
import assert from 'node:assert';
import { createRequire } from 'node:module';
const WebSocket = createRequire(process.env.WS_FROM || import.meta.url)('ws');
const U = process.env.SERVER || 'ws://127.0.0.1:8787', nap = ms => new Promise(r => setTimeout(r, ms));
const join = (path, origin = 'http://localhost:8000') => new Promise((ok, no) => {
  const ws = new WebSocket(U + path, { origin }), got = []; ws.on('message', m => got.push(String(m) === 'pong' ? 'pong' : JSON.parse(m))); ws.on('close', c => { ws.code = c; }); ws.got = got;
  ws.next = async t => { for (let i = 0; i < 100; i++) { const k = got.findIndex(m => m.t === t || m === t); if (k >= 0) return got.splice(k, 1)[0]; await nap(20); } throw Error('没等到 ' + t + '，收到 ' + JSON.stringify(got)); };
  ws.on('open', () => ok(ws)); ws.on('error', no);
});
const id = () => 'T' + Math.random().toString(36).slice(2, 9).toUpperCase().padEnd(7, 'A');
const run = async (name, f) => { await f(); console.log('通过', name); };
await run('先来的等，后来的一到就配对，先来的是房主', async () => { const r = id(), a = await join('/v2/room/' + r); await a.next('wait'); const b = await join('/v2/room/' + r); assert.equal((await a.next('pair')).host, true); assert.equal((await b.next('pair')).host, false); a.send('{"t":"x","v":1}'); assert.equal((await b.next('x')).v, 1); b.send('{"t":"y"}'); await a.next('y'); a.close(); await b.next('gone'); b.close(); });
await run('第三个人进不来，也听不到', async () => { const r = id(), a = await join('/v2/room/' + r), b = await join('/v2/room/' + r), c = await join('/v2/room/' + r); await c.next('full'); a.send('{"t":"x"}'); await b.next('x'); assert.ok(!c.got.length); a.close(); b.close(); });
await run('房主切出去断线，回来后还能等到朋友', async () => { const r = id(), a = await join('/v2/room/' + r); a.close(); await nap(100); const b = await join('/v2/room/' + r); await b.next('wait'); const a2 = await join('/v2/room/' + r); await a2.next('pair'); await b.next('pair'); a2.close(); b.close(); });
await run('大厅：三个人来，前两个配成一对，第三个继续等，第四个和他配', async () => { const a = await join('/v2/lobby'); await a.next('wait'); const b = await join('/v2/lobby'), x = await a.next('room'), y = await b.next('room'); assert.equal(x.id, y.id); const c = await join('/v2/lobby'); await c.next('wait'); const d = await join('/v2/lobby'), z = await c.next('room'); assert.equal(z.id, (await d.next('room')).id); assert.notEqual(z.id, x.id); });
await run('大厅：等的人走了，不会和他配对', async () => { const a = await join('/v2/lobby'); await a.next('wait'); a.close(); await nap(150); const b = await join('/v2/lobby'); await b.next('wait'); b.close(); });
await run('大厅：规则版本不同的人不会配到一起', async () => { const a = await join('/v2/lobby'); await a.next('wait'); const b = await join('/v3/lobby'); await b.next('wait'); a.close(); b.close(); });
await run('心跳有回应', async () => { const a = await join('/v2/room/' + id()); a.send('ping'); await a.next('pong'); a.close(); });
await run('别的网站连不上，太大和太快的消息会断开', async () => { await assert.rejects(join('/v2/lobby', 'https://evil.example')); const a = await join('/v2/room/' + id()); a.send('x'.repeat(9000)); await nap(200); assert.equal(a.code, 4002); const b = await join('/v2/room/' + id()); for (let i = 0; i < 90; i++) b.send('{}'); await nap(400); assert.equal(b.code, 4003); });
process.exit(0);
