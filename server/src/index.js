// 갸루의 숲 광장 서버 (Cloudflare Worker + Durable Objects)
// 맵·채널마다 방(Room) 하나. 방이 위치·맵 채팅을 같은 방 사람에게만 뿌린다.
// 'hub' 방(중계소) 하나가 누가 어느 방에 있는지 알고, 귓속말·전체 채팅·친구 접속 표시를 이어 준다.
// 접속: wss://<worker>/ws?map=plaza&ch=1&token=<Supabase 로그인 토큰>&invite=<초대 코드>
// 🏘️ 마을(plaza)은 채널 없이 한 방(plaza:1, 200명) — 같은 방이어도 '친구 + 친구의 친구'(village_circle)끼리만 보이고, 이름표 위에 via(누구의 친구)
import { DurableObject } from 'cloudflare:workers';
import { checkChat } from './filter.js';
export { DmRoom } from './dm.js';
import { tossLogin, tossUnlink } from './tossLogin.js'; // 💙 앱인토스 토스 로그인 (2팀, schema-49)
import { adSsv } from './adSsv.js'; // 📺 iOS AdMob 보상형 광고 서버 확인 (1팀, 기획 44 · schema-58)
import { VILLAGE_MAP, VILLAGE_ROOM, VILLAGE_CAP, CIRCLE_TTL_MS, toCircle, canSee, viaOf, circleDiff } from './village.js';

const MAPS = new Set(['plaza', 'farm', 'mine', 'camp']);
const CHANNELS = 5;
const MAX_PER_ROOM = 30;
const ROOM_CAP = 8; // 리본룸 정원
const KICK_MS = 24 * 60 * 60 * 1000; // 방 주인이 내보내면 24시간 재입장 금지 (기획 10번)
const CHAT_MAX = 40;
const CHAT_GAP_MS = 1500; // 맵 채팅·귓속말
const GLOBAL_GAP_MS = 10000; // 전체 채팅은 10초에 1번
const SPLIT_WINDOW_MS = 60000; // 60초 안에 나눠 보낸 메시지는 이어 붙여 다시 검사

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' },
  });

const sbHeaders = (env, token) => ({ apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

// Supabase에 토큰을 물어봐서 진짜 로그인한 사람인지 + 닉네임 확인
async function whoIs(env, token) {
  if (!token) return null;
  const h = sbHeaders(env, token);
  const u = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: h });
  if (!u.ok) return null;
  const user = await u.json();
  const p = await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${user.id}&select=nickname`, { headers: h });
  if (!p.ok) return null;
  const [row] = await p.json();
  return row ? { uid: user.id, nick: row.nickname } : { uid: user.id, nick: null };
}

// 보내는 사람 토큰으로 Supabase 함수 호출 (권한 확인은 DB가 한다)
async function rpc(env, token, fn, body = {}) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: sbHeaders(env, token), body: JSON.stringify(body) });
  if (!r.ok) return { error: 'server' };
  return r.json();
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } });
    if (url.pathname === '/health') return json({ ok: true });
    if (url.pathname === '/auth/toss' && req.method === 'POST') return tossLogin(req, env);
    if (url.pathname === '/auth/toss/unlink' && (req.method === 'GET' || req.method === 'POST')) return tossUnlink(req, env);
    if (url.pathname === '/ads/ssv' && req.method === 'GET') return adSsv(req, env);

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
      if (map === VILLAGE_MAP) return json({ map, max: VILLAGE_CAP, channels: [{ ch: 1, n: counts[0] }] }); // 마을은 한 방
      return json({ map, max: MAX_PER_ROOM, channels: counts.map((n, i) => ({ ch: i + 1, n })) });
    }

    // 지금 사람이 있는 방들 (방 구경 '지금 대화 중' 탭용): {room:<owner>: 인원}
    if (url.pathname === '/rooms-online') {
      const rooms = await env.ROOMS.get(env.ROOMS.idFromName('hub')).hubRooms();
      const out = {};
      for (const [k, n] of Object.entries(rooms)) if (k.startsWith('room:')) out[k.slice(5)] = n;
      return json(out);
    }

    // 💬 DM 대화방: wss://<worker>/dm/<thread_id>?token=&invite= (멤버·단짝·차단은 Supabase dm_member_check가 판단)
    const dmm = url.pathname.match(/^\/dm\/([0-9a-f-]{36})$/);
    if (dmm) {
      if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'websocket only' }, 426);
      if (env.INVITE_CODE && url.searchParams.get('invite') !== env.INVITE_CODE) return json({ error: '초대 코드가 달라요' }, 403);
      const token = url.searchParams.get('token');
      const me = await whoIs(env, token);
      if (!me) return json({ error: '로그인이 필요해요' }, 401);
      if (!me.nick) return json({ error: '닉네임을 먼저 정해요' }, 403);
      const chk = await rpc(env, token, 'dm_member_check', { thread_id: dmm[1] });
      if (!chk || chk.error) return json({ error: chk?.error || 'server' }, 403);
      const headers = new Headers(req.headers);
      headers.set('X-Thread', dmm[1]);
      headers.set('X-Uid', me.uid);
      headers.set('X-Nick', encodeURIComponent(me.nick));
      headers.set('X-Token', token);
      headers.set('X-Meta', JSON.stringify({ can_send: chk.can_send, me: chk.me, members: chk.members }));
      return env.DMS.get(env.DMS.idFromName('dm:' + dmm[1])).fetch(new Request(req.url, { headers }));
    }

    // 🎀 운영자 답장: admin 💌 문의함에서 쓴 답을 공식 계정 이름으로 그 대화방에 (기획 28번 4-7 ⑥)
    // POST { thread_id, text, inbox_id? } · Authorization: Bearer <공식 계정 토큰> — 공식 계정·멤버 확인은 Supabase official_reply_check
    if (url.pathname === '/admin/official-reply' && req.method === 'POST') {
      const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      const me = await whoIs(env, token);
      if (!me) return json({ error: 'login' }, 401);
      let body;
      try { body = await req.json(); } catch { return json({ error: 'bad' }, 400); }
      const thread = String(body?.thread_id || '');
      if (!/^[0-9a-f-]{36}$/.test(thread)) return json({ error: 'bad' }, 400);
      const chk = await rpc(env, token, 'official_reply_check', { thread_id: thread });
      if (!chk?.ok) return json({ error: chk?.error || 'not_official' }, 403);
      const stub = env.DMS.get(env.DMS.idFromName('dm:' + thread));
      const r = await stub.officialReply({ thread, uid: me.uid, nick: me.nick || '갸루', token, text: String(body.text || '') });
      if (r?.error) return json(r, 400);
      if (body.inbox_id) await rpc(env, token, 'admin_official_replied', { inbox_id: Number(body.inbox_id), reply: String(body.text || '').slice(0, 600) });
      return json(r);
    }

    if (url.pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'websocket only' }, 426);
      if (env.INVITE_CODE && url.searchParams.get('invite') !== env.INVITE_CODE) return json({ error: '초대 코드가 달라요' }, 403);
      const map = url.searchParams.get('map');
      const chRaw = url.searchParams.get('ch') || '1';
      const token = url.searchParams.get('token');
      const me = await whoIs(env, token);
      if (!me) return json({ error: '로그인이 필요해요' }, 401);
      if (!me.nick) return json({ error: '닉네임을 먼저 정해요' }, 403);
      let room;
      const headers = new Headers(req.headers);
      if (map === 'room') {
        // 리본룸: ch = 방 주인 uid. 공개 범위·친구·차단은 DB가 판단
        if (!/^[0-9a-f-]{36}$/.test(chRaw)) return json({ error: 'room' }, 400);
        const ok = await rpc(env, token, 'can_enter_room', { o: chRaw });
        if (!ok || ok.error) return json({ error: ok?.error || 'server' }, 403);
        room = `room:${chRaw}`;
        headers.set('X-Owner', chRaw);
        headers.set('X-Talk', ok.can_talk === false ? '0' : '1'); // 방 말풍선: 방 주인·주인 친구만 (1차 범위)
      } else {
        const ch = Number(chRaw);
        if (!MAPS.has(map) || !(ch >= 1 && ch <= CHANNELS)) return json({ error: 'map/ch' }, 400);
        room = map === VILLAGE_MAP ? VILLAGE_ROOM : `${map}:${ch}`; // 마을은 채널 무시하고 한 방
        if (map === VILLAGE_MAP) headers.set('X-Village', '1');
      }
      headers.set('X-Uid', me.uid);
      headers.set('X-Nick', encodeURIComponent(me.nick));
      headers.set('X-Room', room);
      headers.set('X-Token', token);
      return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(new Request(req.url, { headers }));
    }
    return json({ error: 'not found' }, 404);
  },
};

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-60, Math.min(60, v)) : 0);
const cleanText = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
const mapOf = (room) => (room || '').split(':')[0];

export class Room extends DurableObject {
  hub() {
    return this.env.ROOMS.get(this.env.ROOMS.idFromName('hub'));
  }

  count() {
    return this.ctx.getWebSockets().length;
  }

  // ── 진단 기록 (diag:log 방에서만 씀) ──
  async addLog(entry) {
    const list = (await this.ctx.storage.get('logs')) || [];
    list.push(entry);
    await this.ctx.storage.put('logs', list.slice(-300));
  }
  async getLogs() {
    return (await this.ctx.storage.get('logs')) || [];
  }

  // ── 중계소(hub 방에서만 씀): 누가 어느 방에 있는지 ──
  async hubJoin(uid, nick, room) {
    const prev = await this.ctx.storage.get(`u:${uid}`);
    await this.ctx.storage.put(`u:${uid}`, { nick, room, at: Date.now() });
    if (prev && prev.room === room) return; // 같은 방에 다시 접속한 거면 인원 그대로
    if (prev && prev.room !== room) {
      // 다른 방에 있던 기록이 남아 있으면 그 방 인원을 빼 줌
      const rs = (await this.ctx.storage.get('rooms')) || {};
      if (rs[prev.room]) {
        rs[prev.room]--;
        if (rs[prev.room] <= 0) delete rs[prev.room];
        await this.ctx.storage.put('rooms', rs);
      }
    }
    const rooms = (await this.ctx.storage.get('rooms')) || {};
    rooms[room] = (rooms[room] || 0) + 1;
    await this.ctx.storage.put('rooms', rooms);
  }
  async hubLeave(uid, room) {
    const cur = await this.ctx.storage.get(`u:${uid}`);
    if (!cur || cur.room !== room) return; // 이미 다른 방으로 옮겼으면 hubJoin이 정리함
    await this.ctx.storage.delete(`u:${uid}`);
    const rooms = (await this.ctx.storage.get('rooms')) || {};
    if (rooms[room]) {
      rooms[room]--;
      if (rooms[room] <= 0) delete rooms[room];
      await this.ctx.storage.put('rooms', rooms);
    }
  }
  async hubRooms() {
    return (await this.ctx.storage.get('rooms')) || {};
  }
  async hubWhere(uids) {
    const out = {};
    for (const uid of uids.slice(0, 120)) {
      const v = await this.ctx.storage.get(`u:${uid}`);
      if (v) out[uid] = v;
    }
    return out;
  }
  async hubGlobal(msg) {
    const rooms = Object.keys((await this.ctx.storage.get('rooms')) || {});
    await Promise.all(rooms.map((r) => this.env.ROOMS.get(this.env.ROOMS.idFromName(r)).pushAll(msg).catch(() => {})));
  }
  async hubWhisper(toUid, msg) {
    const v = await this.ctx.storage.get(`u:${toUid}`);
    if (!v) return false;
    return this.env.ROOMS.get(this.env.ROOMS.idFromName(v.room)).pushTo(toUid, msg);
  }

  // ── 다른 방에서 보내 주는 메시지 ──
  pushAll(msg) {
    this.broadcast(msg);
  }
  pushTo(uid, msg) {
    for (const w of this.ctx.getWebSockets()) {
      if (w.deserializeAttachment()?.uid === uid) {
        try {
          w.send(JSON.stringify(msg));
          return true;
        } catch {}
      }
    }
    return false;
  }

  // ── 🏘️ 마을 circle (연결마다 '보여도 되는 사람' 목록, 저장소 c:<uid> + 메모리) ──
  async circleOf(uid) {
    this.circles ||= new Map();
    let c = this.circles.get(uid);
    if (!c) {
      c = await this.ctx.storage.get(`c:${uid}`);
      if (c) this.circles.set(uid, c);
    }
    return c || null;
  }
  async loadCircle(uid, token) {
    const r = await rpc(this.env, token, 'village_circle');
    if (!Array.isArray(r)) return (await this.circleOf(uid)) || { at: Date.now(), m: toCircle([]) }; // 실패하면 있던 것 유지 (없으면 아무도 안 보임)
    const c = { at: Date.now(), m: toCircle(r) };
    this.circles ||= new Map();
    this.circles.set(uid, c);
    await this.ctx.storage.put(`c:${uid}`, c);
    return c;
  }
  // from 이 보낸 것을, from 과 서로 보이는 사람에게만. objFor(via) = 받는 사람 기준 메시지
  async villageSend(fromUid, objFor, except) {
    const cf = (await this.circleOf(fromUid))?.m;
    for (const w of this.ctx.getWebSockets()) {
      if (w === except) continue;
      const b = w.deserializeAttachment();
      if (!b || b.uid === fromUid) continue;
      const cb = (await this.circleOf(b.uid))?.m;
      if (!canSee(cf, fromUid, cb, b.uid)) continue;
      try {
        w.send(JSON.stringify(objFor(viaOf(cb, fromUid))));
      } catch {}
    }
  }
  // 5분 지나면 circle 새로 받기 → 새로 보이게 된/안 보이게 된 사람끼리 join·leave
  async refreshCircle(ws, a) {
    const old = await this.circleOf(a.uid);
    if (old && Date.now() - old.at < CIRCLE_TTL_MS) return;
    if (this.refreshing?.has(a.uid)) return;
    (this.refreshing ||= new Set()).add(a.uid);
    try {
      const token = await this.ctx.storage.get(`t:${a.uid}`);
      const now = await this.loadCircle(a.uid, token);
      const others = [];
      const sockets = new Map();
      for (const w of this.ctx.getWebSockets()) {
        const b = w.deserializeAttachment();
        if (!b || b.uid === a.uid) continue;
        others.push({ uid: b.uid, circle: (await this.circleOf(b.uid))?.m });
        sockets.set(b.uid, [w, b]);
      }
      const { shown, hidden } = circleDiff(old?.m, now.m, a.uid, others);
      for (const uid of shown) {
        const [w, b] = sockets.get(uid);
        const cb = others.find((o) => o.uid === uid).circle;
        ws.send(JSON.stringify({ type: 'join', peer: { ...(await this.peerOf(b)), via: viaOf(now.m, uid) } }));
        w.send(JSON.stringify({ type: 'join', peer: { ...(await this.peerOf(a)), via: viaOf(cb, a.uid) } }));
      }
      for (const uid of hidden) {
        const [w] = sockets.get(uid);
        ws.send(JSON.stringify({ type: 'leave', uid }));
        w.send(JSON.stringify({ type: 'leave', uid: a.uid }));
      }
    } catch {
    } finally {
      this.refreshing.delete(a.uid);
    }
  }
  async peerOf(a) {
    return { uid: a.uid, nick: a.nick, x: a.x, z: a.z, rot: a.rot, outfit: (await this.ctx.storage.get(`o:${a.uid}`)) || null };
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

  // 처음 접속한 사람에게 줄 사람 목록. 마을이면 서로 보이는 사람만 + via (viewer 기준)
  async peers(except, viewer) {
    const out = [];
    const cv = viewer ? (await this.circleOf(viewer))?.m : null;
    for (const w of this.ctx.getWebSockets()) {
      if (w === except) continue;
      const a = w.deserializeAttachment();
      if (!a) continue;
      if (viewer) {
        if (!canSee(cv, viewer, (await this.circleOf(a.uid))?.m, a.uid)) continue;
        out.push({ ...(await this.peerOf(a)), via: viaOf(cv, a.uid) });
      } else out.push(await this.peerOf(a));
    }
    return out;
  }

  async fetch(req) {
    const uid = req.headers.get('X-Uid');
    const nick = decodeURIComponent(req.headers.get('X-Nick') || '');
    const room = req.headers.get('X-Room');
    const owner = req.headers.get('X-Owner'); // 리본룸이면 방 주인
    if (owner) {
      await this.ctx.storage.put('owner', owner);
      // 방 주인에게 내보내진 사람은 24시간 동안 다시 못 들어옴
      const ban = await this.ctx.storage.get(`kick:${uid}`);
      if (ban && ban > Date.now()) return new Response('방 주인이 잠시 입장을 막았어요', { status: 403 });
    }
    // 같은 계정이 이미 이 방에 있으면 예전 연결을 끊는다
    for (const w of this.ctx.getWebSockets()) {
      if (w.deserializeAttachment()?.uid === uid) {
        try {
          w.close(4000, '다른 곳에서 접속했어요');
        } catch {}
      }
    }
    const live = this.ctx.getWebSockets().filter((w) => w.deserializeAttachment()?.uid !== uid);
    const village = req.headers.get('X-Village') === '1';
    const cap = owner ? ROOM_CAP : village ? VILLAGE_CAP : MAX_PER_ROOM;
    if (live.length >= cap) return new Response(owner ? '방이 꽉 찼어요 (8명)' : '이 채널은 꽉 찼어요', { status: 429 });

    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    // 연결에 붙는 정보는 2KB 제한이라 작게. 옷·토큰은 방 저장소에 따로.
    const me = { uid, nick, room, x: 0, z: 4.5, rot: 0, win: 0, cnt: 0, lastChat: 0, lastGlobal: 0, recent: [], talk: req.headers.get('X-Talk') !== '0', v: village ? 1 : 0 };
    server.serializeAttachment(me);
    await this.ctx.storage.put(`t:${uid}`, req.headers.get('X-Token'));
    if (village) {
      const c = await this.loadCircle(uid, req.headers.get('X-Token'));
      server.send(JSON.stringify({ type: 'welcome', uid, village: true, circle: Object.keys(c.m).length, peers: await this.peers(server, uid) }));
      await this.villageSend(uid, (via) => ({ type: 'join', peer: { uid, nick, x: me.x, z: me.z, rot: 0, outfit: null, via } }), server);
    } else {
      server.send(JSON.stringify({ type: 'welcome', uid, peers: await this.peers(server) }));
      this.broadcast({ type: 'join', peer: { uid, nick, x: me.x, z: me.z, rot: 0, outfit: null } }, server);
    }
    await this.hub().hubJoin(uid, nick, room);
    return new Response(null, { status: 101, webSocket: client });
  }

  // 글자 검사 + 60초 안에 나눠 보낸 메시지 이어 붙여 다시 검사. 막히면 이유, 통과면 null
  async screen(ws, a, text, kind) {
    const now = Date.now();
    a.recent = (a.recent || []).filter((r) => now - r.t < SPLIT_WINDOW_MS).slice(-3);
    let bad = checkChat(text);
    if (!bad && a.recent.length) {
      const joined = a.recent.map((r) => r.s).join(' ') + ' ' + text;
      if (checkChat(joined) === 'private') bad = 'private';
    }
    if (bad) {
      // 막힌 기록: 내용은 안 남기고 종류·시각만 (하루 3번 넘으면 관리자 검토 대상)
      const day = new Date(now).toISOString().slice(0, 10);
      const key = `pii:${day}:${a.uid}`;
      const n = ((await this.ctx.storage.get(key)) || 0) + 1;
      await this.ctx.storage.put(key, n);
      if (n > 3) await this.ctx.storage.put(`review:${day}:${a.uid}`, { nick: a.nick, kind: bad, n, chat: kind });
      ws.serializeAttachment(a);
      ws.send(JSON.stringify({ type: 'chat-blocked', reason: bad, chat: kind }));
      return bad;
    }
    a.recent.push({ t: now, s: text });
    return null;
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
        await this.ctx.storage.put(`o:${a.uid}`, m.outfit);
        out.outfit = m.outfit;
      }
      ws.serializeAttachment(a);
      if (a.v) {
        await this.villageSend(a.uid, () => out, ws);
        await this.refreshCircle(ws, a);
      } else this.broadcast(out, ws);
    } else if (m.type === 'auth' && typeof m.token === 'string' && m.token.length < 4000) {
      // 클라이언트가 30분마다 새 토큰을 보내 줌 (귓속말·친구 확인에 씀)
      await this.ctx.storage.put(`t:${a.uid}`, m.token);
    } else if (m.type === 'chat') {
      // 맵 채팅: 이 방 사람에게만
      const text = cleanText(m.text);
      if (!text) return;
      if (a.talk === false) return ws.send(JSON.stringify({ type: 'chat-blocked', reason: 'friends_only', chat: 'map' }));
      if (now - a.lastChat < CHAT_GAP_MS) return ws.send(JSON.stringify({ type: 'chat-blocked', reason: 'fast', chat: 'map' }));
      if (await this.screen(ws, a, text, 'map')) return;
      a.lastChat = now;
      ws.serializeAttachment(a);
      const msg = { type: 'chat', uid: a.uid, nick: a.nick, text, at: now };
      if (a.v) {
        ws.send(JSON.stringify(msg));
        await this.villageSend(a.uid, () => msg, ws);
      } else this.broadcast(msg);
      await this.keepLog(msg);
    } else if (m.type === 'global') {
      // 전체 채팅: 모든 맵·채널
      const text = cleanText(m.text);
      if (!text) return;
      if (now - a.lastGlobal < GLOBAL_GAP_MS) return ws.send(JSON.stringify({ type: 'chat-blocked', reason: 'fast-global', chat: 'global' }));
      if (await this.screen(ws, a, text, 'global')) return;
      a.lastGlobal = now;
      ws.serializeAttachment(a);
      const msg = { type: 'global', uid: a.uid, nick: a.nick, map: mapOf(a.room), text, at: now };
      await this.hub().hubGlobal(msg);
      await this.keepLog(msg);
    } else if (m.type === 'whisper') {
      // 귓속말: 상대 설정(친구만/모두/안 받음)·차단은 DB 함수가 판단
      const text = cleanText(m.text);
      if (!text || typeof m.to !== 'string') return;
      if (now - a.lastChat < CHAT_GAP_MS) return ws.send(JSON.stringify({ type: 'chat-blocked', reason: 'fast', chat: 'whisper' }));
      if (await this.screen(ws, a, text, 'whisper')) return;
      a.lastChat = now;
      ws.serializeAttachment(a);
      const token = await this.ctx.storage.get(`t:${a.uid}`);
      const t = await rpc(this.env, token, 'whisper_target', { target_nick: m.to.slice(0, 20) });
      if (!t || t.error) return ws.send(JSON.stringify({ type: 'whisper-fail', to: m.to, reason: t?.error || 'server' }));
      const msg = { type: 'whisper', from: a.uid, fromNick: a.nick, to: t.uid, toNick: t.nick, text, at: now };
      const ok = await this.hub().hubWhisper(t.uid, msg);
      ws.send(JSON.stringify(ok ? { ...msg, mine: true } : { type: 'whisper-fail', to: t.nick, reason: 'offline' }));
    } else if (m.type === 'presence') {
      // 친구 접속 상태: 친구 목록은 DB, 지금 어디 있는지는 중계소
      const token = await this.ctx.storage.get(`t:${a.uid}`);
      const friends = await rpc(this.env, token, 'my_friends');
      if (!Array.isArray(friends)) return ws.send(JSON.stringify({ type: 'presence', list: [], error: 'server' }));
      const where = await this.hub().hubWhere(friends.map((f) => f.uid));
      const list = friends.map((f) => {
        const w = f.presence !== 'hidden' && where[f.uid];
        return { uid: f.uid, nick: f.nickname, online: !!w, map: w && f.presence === 'map' ? mapOf(w.room) : null };
      });
      ws.send(JSON.stringify({ type: 'presence', list }));
    } else if (m.type === 'kick' && typeof m.uid === 'string') {
      // 방 주인만: 내보내고 24시간 재입장 금지
      const owner = await this.ctx.storage.get('owner');
      if (!owner || owner !== a.uid || m.uid === a.uid) return;
      await this.ctx.storage.put(`kick:${m.uid}`, Date.now() + KICK_MS);
      for (const w of this.ctx.getWebSockets()) {
        if (w.deserializeAttachment()?.uid === m.uid) {
          try {
            w.send(JSON.stringify({ type: 'kicked' }));
            w.close(4001, '방 주인이 내보냈어요');
          } catch {}
        }
      }
    } else if (m.type === 'room-updated') {
      // 방 주인이 꾸미기를 저장하면 방 안 사람들에게 새로 불러오라고 알림
      const owner = await this.ctx.storage.get('owner');
      if (owner && owner === a.uid) this.broadcast({ type: 'room-updated', version: m.version }, ws);
    } else if (m.type === 'ping') {
      ws.send('{"type":"pong"}');
    }
  }

  // 관리자 검토용 7일 보관 (방 저장소)
  async keepLog(msg) {
    const now = msg.at;
    await this.ctx.storage.put(`chat:${now}:${msg.uid}`, msg);
    const old = await this.ctx.storage.list({ prefix: 'chat:', end: `chat:${now - 7 * 864e5}` });
    if (old.size) await this.ctx.storage.delete([...old.keys()]);
  }

  async webSocketClose(ws) {
    const a = ws.deserializeAttachment();
    if (!a) return;
    // 같은 계정이 새로 접속해서 옛 연결이 닫힌 거면 정리하지 않음
    const again = this.ctx.getWebSockets().some((w) => w !== ws && w.deserializeAttachment()?.uid === a.uid);
    if (again) return;
    if (a.v) {
      await this.villageSend(a.uid, () => ({ type: 'leave', uid: a.uid }), ws);
      this.circles?.delete(a.uid);
      await this.ctx.storage.delete(`c:${a.uid}`);
    } else this.broadcast({ type: 'leave', uid: a.uid }, ws);
    await this.ctx.storage.delete(`t:${a.uid}`);
    if (a.room) await this.hub().hubLeave(a.uid, a.room);
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }
}
