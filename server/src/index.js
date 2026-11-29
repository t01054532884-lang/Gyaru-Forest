// 갸루의 숲 광장 서버 (Cloudflare Worker + Durable Objects)
// 맵·채널마다 방(Room) 하나. 방이 위치·맵 채팅을 같은 방 사람에게만 뿌린다.
// 접속: wss://<worker>/ws?map=plaza&ch=1&token=<Supabase 로그인 토큰>&invite=<초대 코드>
import { DurableObject } from 'cloudflare:workers';
import { checkChat } from './filter.js';

const MAPS = new Set(['plaza', 'farm', 'mine', 'camp']);
const CHANNELS = 5;
const MAX_PER_ROOM = 30;
const CHAT_MAX = 40;
const CHAT_GAP_MS = 1500;

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' },
  });

// Supabase에 토큰을 물어봐서 진짜 로그인한 사람인지 + 닉네임 확인
async function whoIs(env, token) {
  if (!token) return null;
  const h = { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` };
  const u = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: h });
  if (!u.ok) return null;
  const user = await u.json();
  const p = await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${user.id}&select=nickname`, { headers: h });
  if (!p.ok) return null;
  const [row] = await p.json();
  return row ? { uid: user.id, nick: row.nickname } : { uid: user.id, nick: null };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } });
    if (url.pathname === '/health') return json({ ok: true });

    // 휴대폰 문제 진단 기록 (기기 종류·오류·입력 이벤트만, 개인정보·입력 내용은 안 받음)
    if (url.pathname === '/log' && req.method === 'POST') {
      const body = (await req.text()).slice(0, 2000);
      const stub = env.ROOMS.get(env.ROOMS.idFromName('diag:log'));
      await stub.addLog({ at: Date.now(), ua: (req.headers.get('User-Agent') || '').slice(0, 160), body });
      return json({ ok: true });
    }
    if (url.pathname === '/log' && req.method === 'GET') {
      if (!env.INVITE_CODE || url.searchParams.get('key') !== env.INVITE_CODE) return json({ error: 'no' }, 403);
      const stub = env.ROOMS.get(env.ROOMS.idFromName('diag:log'));
      return json(await stub.getLogs());
    }

    // 채널별 인원 (채널 고르기 화면용)
    if (url.pathname === '/channels') {
      const map = url.searchParams.get('map');
      if (!MAPS.has(map)) return json({ error: 'map' }, 400);
      const counts = await Promise.all(
        Array.from({ length: CHANNELS }, (_, i) => env.ROOMS.get(env.ROOMS.idFromName(`${map}:${i + 1}`)).count())
      );
      return json({ map, max: MAX_PER_ROOM, channels: counts.map((n, i) => ({ ch: i + 1, n })) });
    }

    if (url.pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'websocket only' }, 426);
      if (env.INVITE_CODE && url.searchParams.get('invite') !== env.INVITE_CODE) return json({ error: '초대 코드가 달라요' }, 403);
      const map = url.searchParams.get('map');
      const ch = Number(url.searchParams.get('ch') || 1);
      if (!MAPS.has(map) || !(ch >= 1 && ch <= CHANNELS)) return json({ error: 'map/ch' }, 400);
      const me = await whoIs(env, url.searchParams.get('token'));
      if (!me) return json({ error: '로그인이 필요해요' }, 401);
      if (!me.nick) return json({ error: '닉네임을 먼저 정해요' }, 403);
      const headers = new Headers(req.headers);
      headers.set('X-Uid', me.uid);
      headers.set('X-Nick', encodeURIComponent(me.nick));
      const stub = env.ROOMS.get(env.ROOMS.idFromName(`${map}:${ch}`));
      return stub.fetch(new Request(req.url, { headers }));
    }
    return json({ error: 'not found' }, 404);
  },
};

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-60, Math.min(60, v)) : 0);

export class Room extends DurableObject {
  count() {
    return this.ctx.getWebSockets().length;
  }

  // 진단 기록 (최근 300개만)
  async addLog(entry) {
    const list = (await this.ctx.storage.get('logs')) || [];
    list.push(entry);
    await this.ctx.storage.put('logs', list.slice(-300));
  }
  async getLogs() {
    return (await this.ctx.storage.get('logs')) || [];
  }

  broadcast(obj, except) {
    const s = JSON.stringify(obj);
    for (const w of this.ctx.getWebSockets()) {
      if (w === except) continue;
      try {
        w.send(s);
      } catch {
        /* 끊긴 연결 */
      }
    }
  }

  peers(except) {
    const out = [];
    for (const w of this.ctx.getWebSockets()) {
      if (w === except) continue;
      const a = w.deserializeAttachment();
      if (a) out.push({ uid: a.uid, nick: a.nick, x: a.x, z: a.z, rot: a.rot, outfit: a.outfit });
    }
    return out;
  }

  async fetch(req) {
    const uid = req.headers.get('X-Uid');
    const nick = decodeURIComponent(req.headers.get('X-Nick') || '');
    // 같은 계정이 이미 이 방에 있으면 예전 연결을 끊는다
    for (const w of this.ctx.getWebSockets()) {
      if (w.deserializeAttachment()?.uid === uid) {
        try {
          w.close(4000, '다른 곳에서 접속했어요');
        } catch {}
      }
    }
    const live = this.ctx.getWebSockets().filter((w) => w.deserializeAttachment()?.uid !== uid);
    if (live.length >= MAX_PER_ROOM) return new Response('이 채널은 꽉 찼어요', { status: 429 });

    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    const me = { uid, nick, x: 0, z: 4.5, rot: 0, outfit: null, win: 0, cnt: 0, lastChat: 0 };
    server.serializeAttachment(me);
    server.send(JSON.stringify({ type: 'welcome', uid, peers: this.peers(server) }));
    this.broadcast({ type: 'join', peer: { uid, nick, x: me.x, z: me.z, rot: 0, outfit: null } }, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 6000) return;
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    const a = ws.deserializeAttachment();
    if (!a) return;
    const now = Date.now();
    if (now - a.win > 1000) {
      a.win = now;
      a.cnt = 0;
    }
    if (++a.cnt > 20) return; // 초당 20개 넘으면 무시

    if (m.type === 'state') {
      a.x = num(m.x);
      a.z = num(m.z);
      a.rot = typeof m.rot === 'number' ? m.rot : 0;
      const out = { type: 'state', uid: a.uid, x: a.x, z: a.z, rot: a.rot, moving: !!m.moving };
      if (m.outfit && typeof m.outfit === 'object' && JSON.stringify(m.outfit).length < 3000) {
        a.outfit = m.outfit;
        out.outfit = m.outfit;
      }
      ws.serializeAttachment(a);
      this.broadcast(out, ws);
    } else if (m.type === 'chat') {
      const text = String(m.text || '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
      if (!text) return;
      if (now - a.lastChat < CHAT_GAP_MS) {
        ws.send(JSON.stringify({ type: 'chat-blocked', reason: 'fast' }));
        return;
      }
      const bad = checkChat(text);
      if (bad) {
        ws.send(JSON.stringify({ type: 'chat-blocked', reason: bad }));
        return;
      }
      a.lastChat = now;
      ws.serializeAttachment(a);
      const msg = { type: 'chat', uid: a.uid, nick: a.nick, text, at: now };
      this.broadcast(msg);
      // 관리자 검토용 7일 보관 (방 저장소)
      const key = `chat:${now}:${a.uid}`;
      await this.ctx.storage.put(key, msg);
      const old = await this.ctx.storage.list({ prefix: 'chat:', end: `chat:${now - 7 * 864e5}` });
      if (old.size) await this.ctx.storage.delete([...old.keys()]);
    } else if (m.type === 'ping') {
      ws.send('{"type":"pong"}');
    }
  }

  async webSocketClose(ws) {
    const a = ws.deserializeAttachment();
    if (a) this.broadcast({ type: 'leave', uid: a.uid }, ws);
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }
}
