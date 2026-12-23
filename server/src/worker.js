// 联机中转：只负责把两个人配到一起、互相转发消息。不存任何数据，不看内容。
//   /v2/room/房间号   两个人进同一个房间就开打
//   /v2/lobby         先来的等着，后来的一到就给两人发同一个房间号
// 数字是游戏规则的版本，不同版本在大厅里不会配到一起
import { DurableObject } from 'cloudflare:workers';

const MAX_TEXT = 8000, STALE = 25000; // 单条消息上限；等待的人多久没动静就当他走了（毫秒）
const send = (ws, m) => { try { ws.send(JSON.stringify(m)); return true; } catch { return false; } };
const shut = (ws, code, why) => { try { ws.close(code, why); } catch {} };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), room = url.pathname.match(/^\/v\d{1,3}\/room\/([A-Z0-9]{6,12})$/), lobby = url.pathname.match(/^\/(v\d{1,3})\/lobby$/);
    if (url.pathname === '/') return new Response('stickman ok');
    if (!room && !lobby) return new Response('not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
    const from = req.headers.get('Origin') || '';
    if (!env.ORIGINS.split(',').includes(from) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(from)) return new Response('forbidden', { status: 403 });
    const ns = room ? env.ROOM : env.LOBBY;
    return ns.get(ns.idFromName(room ? room[1] : lobby[1])).fetch(req);
  },
};

class Base extends DurableObject {
  constructor(ctx, env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); }
  // 还活着的连接，按加入先后排。心跳由平台自动回应，不唤醒程序
  live(except) {
    const out = [];
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except || ws.readyState !== 1) continue;
      const a = ws.deserializeAttachment(); if (a.out) continue;
      const seen = Math.max(a.at, +(this.ctx.getWebSocketAutoResponseTimestamp(ws) ?? 0), a.msg ?? 0);
      if (Date.now() - seen > STALE) { this.drop(ws); continue; }
      out.push(ws);
    }
    return out.sort((x, y) => x.deserializeAttachment().n - y.deserializeAttachment().n);
  }
  drop(ws) { ws.serializeAttachment({ ...ws.deserializeAttachment(), out: true }); shut(ws, 4000, 'stale'); }
  accept(extra = {}) {
    const [client, server] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ at: Date.now(), n: Date.now() + Math.random(), ...extra }); return [server, new Response(null, { status: 101, webSocket: client })];
  }
}

export class Room extends Base {
  async fetch() {
    const here = this.live(), [ws, res] = this.accept({ out: here.length >= 2 });
    if (here.length >= 2) { send(ws, { t: 'full' }); shut(ws, 4001, 'full'); return res; }
    if (here.length === 1) { send(here[0], { t: 'pair', host: true }); send(ws, { t: 'pair', host: false }); } else send(ws, { t: 'wait' });
    return res;
  }
  webSocketMessage(ws, text) {
    if (typeof text !== 'string' || text.length > MAX_TEXT) return shut(ws, 4002, 'too big');
    const a = ws.deserializeAttachment(); if (a.out) return;
    // 限速：每人每秒最多 40 条
    const sec = Math.floor(Date.now() / 1000), hits = a.sec === sec ? a.hits + 1 : 1; if (hits > 40) return shut(ws, 4003, 'too fast');
    ws.serializeAttachment({ ...a, sec, hits, msg: Date.now() });
    for (const o of this.live(ws)) try { o.send(text); } catch {}
  }
  webSocketClose(ws) { this.left(ws); }
  webSocketError(ws) { this.left(ws); }
  left(ws) { const a = ws.deserializeAttachment(); if (!a.out) { ws.serializeAttachment({ ...a, out: true }); for (const o of this.live(ws)) send(o, { t: 'gone' }); } shut(ws, 1000, 'bye'); }
}

export class Lobby extends Base {
  async fetch() {
    const [first] = this.live(), [ws, res] = this.accept();
    if (!first) { send(ws, { t: 'wait' }); return res; }
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', id = 'L' + [...crypto.getRandomValues(new Uint8Array(9))].map(v => abc[v % 32]).join('');
    for (const w of [first, ws]) { w.serializeAttachment({ ...w.deserializeAttachment(), out: true }); send(w, { t: 'room', id }); shut(w, 1000, 'matched'); }
    return res;
  }
  webSocketMessage() {}
  webSocketClose(ws) { shut(ws, 1000, 'bye'); }
  webSocketError(ws) { shut(ws, 1000, 'bye'); }
}
