// 💬 DM 대화방 서버 (대화방 하나 = DmRoom 하나, 이름 dm:<thread_id>) — 기획 19번 · 2팀 요청서 docs/dev2-api-request.md 3장
// 글 본문은 여기(Durable Object 저장소)에만 둔다. DB엔 미리보기·읽음만 (dm_after_send · dm_mark_read).
// 권한은 Supabase가 판단: 접속 때 dm_member_check, 보낼 때마다 dm_after_send (차단·단짝 끊김·나감 → unavailable)
import { DurableObject } from 'cloudflare:workers';
import { checkChat } from './filter.js';

const TEXT_MAX = 300;
const GAP_MS = 1000; // 1초에 1개
const HISTORY = 50;
const REACTIONS = new Set(['💗', '😂', '😮', '😢', '👏', '🔥']);
const UNSENT_KEEP_MS = 7 * 24 * 3600 * 1000; // 보내기 취소한 것은 7일 숨겨 두었다 삭제
const PHOTO_DAYS = 90;
const PROTECT_MS = 3600 * 1000; // 임시 보호 1시간 (18번 ①)
const pad = (n) => String(n).padStart(9, '0');

async function rpc(env, token, fn, body = {}) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) return { error: 'server' };
  return r.json();
}

export class DmRoom extends DurableObject {
  // 연결 정보: { uid, nick, token, rr(읽음 표시 켬), ty(입력 중 켬), last, recent[] }
  async fetch(req) {
    const thread = req.headers.get('X-Thread');
    const uid = req.headers.get('X-Uid');
    const meta = JSON.parse(req.headers.get('X-Meta') || '{}');
    await this.ctx.storage.put('thread', thread);
    if (meta.members) await this.ctx.storage.put('members', meta.members); // 멤버별 읽음 설정·읽은 번호
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      uid, nick: decodeURIComponent(req.headers.get('X-Nick') || ''), token: req.headers.get('X-Token'),
      rr: meta.me?.read_receipts !== false, ty: meta.me?.typing !== false, can: meta.can_send !== false, last: 0, recent: [],
    });
    return new Response(null, { status: 101, webSocket: client });
  }

  view(m, uid) {
    if (!m || m.unsent) return null;
    const counts = {};
    for (const e of Object.values(m.rx || {})) counts[e] = (counts[e] || 0) + 1;
    const old = m.photo && Date.now() - m.at > PHOTO_DAYS * 86400000;
    return {
      seq: m.seq, cid: m.cid, from: m.from, nick: m.nick, at: m.at, kind: m.kind, text: m.text, sticker: m.sticker,
      photo: m.photo ? (old || m.removed ? { path: null, url: null, w: m.photo.w, h: m.photo.h, expired: true } : { ...m.photo, url: null, expired: false }) : undefined,
      room: m.room, reactions: counts, mine_reaction: (m.rx || {})[uid] || null,
    };
  }

  async history(uid, before, limit) {
    const top = (await this.ctx.storage.get('seq')) || 0;
    const end = Math.min(top, before ? before - 1 : top);
    const start = Math.max(1, end - limit + 1);
    const keys = [];
    for (let s = start; s <= end; s++) keys.push(`m:${pad(s)}`);
    const got = keys.length ? await this.ctx.storage.get(keys) : new Map();
    const msgs = [];
    for (const k of keys) { const v = this.view(got.get(k), uid); if (v) msgs.push(v); }
    return { msgs, more: start > 1 };
  }

  async reads(exceptUid) {
    const members = (await this.ctx.storage.get('members')) || [];
    return members.filter((x) => x.uid !== exceptUid && !x.left && x.read_receipts !== false).map((x) => x.last_read_seq || 0);
  }

  send(ws, obj) { try { ws.send(JSON.stringify(obj)); } catch {} }
  each(fn) { for (const w of this.ctx.getWebSockets()) { const a = w.deserializeAttachment(); if (a) fn(w, a); } }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 4000) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    const a = ws.deserializeAttachment();
    if (!a) return;
    const now = Date.now();
    const thread = await this.ctx.storage.get('thread');

    if (m.type === 'hello' || m.type === 'history') {
      const h = await this.history(a.uid, m.type === 'history' ? Number(m.before) || 0 : 0, Math.min(Number(m.limit) || HISTORY, HISTORY));
      const members = (await this.ctx.storage.get('members')) || [];
      const me = members.find((x) => x.uid === a.uid);
      this.send(ws, { type: 'history', ...h, reads: a.rr ? await this.reads(a.uid) : [], me_read: me?.last_read_seq || 0 });
      const until = (await this.ctx.storage.get('protect')) || 0;
      if (until > now) this.send(ws, { type: 'protect', until });
      return;
    }

    if (m.type === 'send') {
      const cid = String(m.cid || '').slice(0, 40);
      const fail = (reason) => this.send(ws, { type: 'send-fail', cid, reason });
      if ((await this.ctx.storage.get('protect') || 0) > now) return fail('temp_protect');
      if (!a.can) return fail('unavailable');
      if (now - a.last < GAP_MS) return fail('fast');
      const msg = { cid, from: a.uid, nick: a.nick, at: now, kind: m.kind };
      let preview = null;
      if (m.kind === 'text') {
        const text = String(m.text || '').replace(/\s+/g, ' ').trim();
        if (!text) return;
        if (text.length > TEXT_MAX) return fail('too_long');
        a.recent = (a.recent || []).filter((r) => now - r.t < 60000).slice(-3);
        if (a.recent.some((r) => r.s === text)) return fail('repeat');
        let bad = checkChat(text);
        if (!bad && a.recent.length && checkChat(a.recent.map((r) => r.s).join(' ') + ' ' + text) === 'private') bad = 'private';
        if (bad) return fail(bad);
        a.recent.push({ t: now, s: text });
        msg.text = text; preview = text.slice(0, 30);
      } else if (m.kind === 'sticker') {
        const st = String(m.sticker || '');
        if (!/^[a-z0-9_]{1,40}$/.test(st)) return fail('bad');
        msg.sticker = st;
      } else if (m.kind === 'roomshot' || m.kind === 'photo') {
        const p = m.photo || {};
        const path = String(p.path || '');
        // 내 이름 칸 경로만 (사진 올리기 자리는 dm_photo_upload가 예약, 실제 저장은 Storage 규칙이 막음)
        if (!new RegExp(`^${thread}/${a.uid}/[0-9a-f]{32}\\.(jpg|webp)$`).test(path)) return fail('bad');
        msg.photo = { path, w: Math.min(4096, Math.max(1, Number(p.w) || 1)), h: Math.min(4096, Math.max(1, Number(p.h) || 1)) };
        if (m.kind === 'roomshot' && m.room?.owner && /^[0-9a-f-]{36}$/.test(m.room.owner)) msg.room = { owner: m.room.owner, nick: String(m.room.nick || '').slice(0, 20) };
      } else return fail('bad');

      const seq = ((await this.ctx.storage.get('seq')) || 0) + 1;
      const ok = await rpc(this.env, a.token, 'dm_after_send', { thread_id: thread, seq, kind: m.kind, preview });
      if (!ok || ok.error) {
        if (ok?.error === 'unavailable') { a.can = false; ws.serializeAttachment(a); }
        return fail(ok?.error || 'server');
      }
      msg.seq = seq;
      await this.ctx.storage.put({ seq, [`m:${pad(seq)}`]: msg });
      a.last = now; ws.serializeAttachment(a);
      const online = new Set();
      this.each((w, b) => { online.add(b.uid); this.send(w, { type: 'msg', msg: this.view(msg, b.uid) }); });
      // 대화방을 안 열어 둔 사람에게는 지금 있는 맵 방으로 알림 (옛 귓속말 우체국 길)
      const hub = this.env.ROOMS.get(this.env.ROOMS.idFromName('hub'));
      for (const to of ok.notify || []) {
        if (online.has(to)) continue;
        hub.hubWhisper(to, { type: 'dm-notify', thread_id: thread, seq, from_nick: a.nick, kind: m.kind, preview: m.kind === 'text' ? preview : null }).catch(() => {});
      }
      // 보낸 사람은 자기 메시지까지 읽음
      await this.markRead(a.uid, seq, false);
      return;
    }

    if (m.type === 'react') {
      const key = `m:${pad(Number(m.seq) || 0)}`;
      const msg = await this.ctx.storage.get(key);
      if (!msg || msg.unsent) return;
      msg.rx = msg.rx || {};
      if (m.emoji === null || m.emoji === undefined) delete msg.rx[a.uid];
      else if (REACTIONS.has(m.emoji)) msg.rx[a.uid] = m.emoji;
      else return;
      await this.ctx.storage.put(key, msg);
      this.each((w, b) => { const v = this.view(msg, b.uid); this.send(w, { type: 'react', seq: msg.seq, reactions: v.reactions, mine: v.mine_reaction }); });
      return;
    }

    if (m.type === 'unsend') {
      const key = `m:${pad(Number(m.seq) || 0)}`;
      const msg = await this.ctx.storage.get(key);
      if (!msg || msg.from !== a.uid || msg.unsent) return;
      msg.unsent = now;
      await this.ctx.storage.put(key, msg);
      this.each((w) => this.send(w, { type: 'unsent', seq: msg.seq }));
      await this.ctx.storage.setAlarm(now + UNSENT_KEEP_MS);
      return;
    }

    if (m.type === 'read') {
      await this.markRead(a.uid, Number(m.seq) || 0, true, a);
      return;
    }

    if (m.type === 'typing') {
      if (!a.ty) return;
      this.each((w, b) => { if (b.uid !== a.uid && b.ty) this.send(w, { type: 'typing', nick: a.nick, on: !!m.on }); });
      return;
    }

    if (m.type === 'report') {
      const seq = Number(m.seq) || 0;
      const target = await this.ctx.storage.get(`m:${pad(seq)}`);
      if (!target || target.from === a.uid) return;
      const around = [];
      const keys = [];
      for (let s = Math.max(1, seq - 20); s <= seq + 20; s++) keys.push(`m:${pad(s)}`);
      const got = await this.ctx.storage.get(keys);
      for (const k of keys) { const x = got.get(k); if (x) around.push({ seq: x.seq, from: x.from, nick: x.nick, at: x.at, kind: x.kind, text: x.text, photo: x.photo?.path, unsent: !!x.unsent }); }
      const r = await rpc(this.env, a.token, 'dm_report', { thread_id: thread, seq, reason: String(m.reason || 'etc'), detail: String(m.detail || '').slice(0, 100), target: target.from, context: around });
      this.send(ws, { type: 'report-ok', seq, ok: !!r?.ok });
      if (r?.delete_photo && target.photo) { target.removed = true; await this.ctx.storage.put(`m:${pad(seq)}`, target); this.each((w, b) => this.send(w, { type: 'msg', msg: this.view(target, b.uid) })); }
      if (r?.protected) {
        const until = now + PROTECT_MS;
        await this.ctx.storage.put('protect', until);
        this.each((w) => this.send(w, { type: 'protect', until }));
      }
    }
  }

  async markRead(uid, seq, tellOthers, a) {
    const thread = await this.ctx.storage.get('thread');
    const members = (await this.ctx.storage.get('members')) || [];
    const me = members.find((x) => x.uid === uid);
    if (!me || seq <= (me.last_read_seq || 0)) return;
    me.last_read_seq = seq;
    await this.ctx.storage.put('members', members);
    if (a) rpc(this.env, a.token, 'dm_mark_read', { thread_id: thread, seq }).catch(() => {});
    if (!tellOthers || me.read_receipts === false) return;
    for (const w of this.ctx.getWebSockets()) {
      const b = w.deserializeAttachment();
      if (!b || b.uid === uid || !b.rr) continue; // 읽음 표시 끈 사람은 남의 읽음도 못 봄
      this.send(w, { type: 'reads', reads: await this.reads(b.uid) });
    }
  }

  // 보내기 취소한 메시지 7일 뒤 지우기
  async alarm() {
    const top = (await this.ctx.storage.get('seq')) || 0;
    const now = Date.now();
    let next = 0;
    for (let s = Math.max(1, top - 2000); s <= top; s++) {
      const k = `m:${pad(s)}`;
      const m = await this.ctx.storage.get(k);
      if (m?.unsent) {
        if (now - m.unsent >= UNSENT_KEEP_MS) await this.ctx.storage.put(k, { seq: m.seq, unsent: m.unsent, gone: true });
        else next = next ? Math.min(next, m.unsent + UNSENT_KEEP_MS) : m.unsent + UNSENT_KEEP_MS;
      }
    }
    if (next) await this.ctx.storage.setAlarm(next);
  }

  async webSocketClose(ws) { try { ws.close(); } catch {} }
  async webSocketError(ws) { await this.webSocketClose(ws); }
}
