// 🎀 DM 방 서버(DmRoom) + 에리카 자동 답장 흐름 시험 — node server/test-dm-erika.mjs
// 진짜 dm.js 를 임시 폴더에 복사(cloudflare:workers 만 가짜로)해서, 가짜 저장소·가짜 Supabase 로 돌림. 배포·서버 접속 없음.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-erika-'));
fs.writeFileSync(path.join(dir, 'dm.js'), fs.readFileSync(path.join(here, 'src/dm.js'), 'utf8').replace("from 'cloudflare:workers'", "from './cfstub.js'"));
for (const f of ['filter.js', 'official.js']) fs.copyFileSync(path.join(here, 'src', f), path.join(dir, f));
fs.writeFileSync(path.join(dir, 'cfstub.js'), 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }\n');
const { DmRoom } = await import(pathToFileURL(path.join(dir, 'dm.js')).href);
let NOW = Date.parse('2026-12-14T03:00:00Z'); Date.now = () => NOW;
const OFF = '00000000-0000-0000-0000-0000000000ff', U = '00000000-0000-0000-0000-000000000001', T = '11111111-1111-1111-1111-111111111111';
const calls = [];
globalThis.fetch = async (url, o) => { const fn = url.split('/rpc/')[1]; const b = JSON.parse(o.body || '{}'); calls.push({ fn, b, auth: o.headers.Authorization });
  const R = { official_account: { uid: OFF, nick: '갸루' }, official_faq_list: { error: 'x' }, dm_after_send: { ok: true, notify: [] }, dm_after_auto: { ok: true }, official_inbox_add: { ok: true, id: 1 } };
  return { ok: fn !== 'official_faq_list', json: async () => R[fn] }; };
const store = new Map(); let alarmAt = 0;
const storage = { async get(k) { if (Array.isArray(k)) return new Map(k.filter((x) => store.has(x)).map((x) => [x, structuredClone(store.get(x))])); return structuredClone(store.get(k)); },
  async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) store.set(a, structuredClone(b)); else store.set(k, structuredClone(v)); },
  async delete(k) { store.delete(k); }, async setAlarm(t) { alarmAt = t; } };
const sent = { user: [], off: [] };
const mkWs = (who, att) => { let a = att; return { send: (s) => sent[who].push(JSON.parse(s)), deserializeAttachment: () => a, serializeAttachment: (x) => { a = x; } }; };
const wsU = mkWs('user', { uid: U, nick: '미미', token: 'tokU', rr: true, ty: true, can: true, last: 0, recent: [] });
const wsO = mkWs('off', { uid: OFF, nick: '갸루', token: 'tokO', rr: true, ty: true, can: true, last: 0, recent: [] });
const socks = [wsU, wsO];
const hubCalls = [];
const env = { SUPABASE_URL: 'https://x', SUPABASE_ANON_KEY: 'k', ROOMS: { idFromName: (n) => n, get: () => ({ hubWhisper: async (to, m) => hubCalls.push({ to, m }) }) } };
const room = new DmRoom({ storage, getWebSockets: () => socks, acceptWebSocket() {} }, env);
await storage.put('thread', T); await storage.put('members', [{ uid: U, last_read_seq: 0 }, { uid: OFF, last_read_seq: 0 }]);
const say = async (ws, text) => { NOW += 1500; await room.webSocketMessage(ws, JSON.stringify({ type: 'send', cid: 'c' + NOW, kind: 'text', text })); };
const check = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' — ' + extra : ''}`); if (!ok) process.exitCode = 1; };
const lastMsg = () => store.get('m:' + String(store.get('seq')).padStart(9, '0'));

// 1. 넘기기 두 줄 묶기
await say(wsU, '로그인이 안 돼요');
const e1 = store.get('erika');
const delay = e1.pending.due - NOW;
check('1~3분 뒤로 예약', delay >= 60000 - 2000 && delay <= 180000, `${Math.round(delay / 1000)}초`);
check('알람 = 입력 중 5초 전', alarmAt === e1.pending.due - 5000);
await say(wsU, '계정도 사라졌어');
check('1분 안 두 줄 → 한 번에 묶음', store.get('erika').pending.texts.length === 2);
NOW = alarmAt; await room.alarm();
check('입력 중 표시 (에리카)', sent.user.some((m) => m.type === 'typing' && m.on && m.nick === '에리카' && m.official));
NOW = alarmAt; await room.alarm();
const a1 = lastMsg();
check('자동 답장 저장 (공식 계정 이름 · auto)', a1.from === OFF && a1.auto === true && a1.text.includes('확인 후 답장 도와드릴게요'), a1.text);
check('화면에 auto 표시 보냄', a1.seq > 0 && sent.user.some((m) => m.type === 'msg' && m.msg.auto && m.msg.seq === a1.seq));
const inbox = calls.filter((c) => c.fn === 'official_inbox_add');
check('문의함 1건 (계정, 이용자 토큰, 두 줄 합침)', inbox.length === 1 && inbox[0].b.category === 'account' && inbox[0].auth === 'Bearer tokU' && inbox[0].b.body.includes(' / '), JSON.stringify(inbox[0]?.b));
check('목록 미리보기 dm_after_auto', calls.some((c) => c.fn === 'dm_after_auto' && c.b.seq === a1.seq));
check('입력 중 끔', sent.user.some((m) => m.type === 'typing' && !m.on && m.official));

// 2. 개인정보 → 막지 않고 가려서 저장 + 경고 + 넘기기
NOW += 20 * 60000;
await say(wsU, '제 번호 010-1234-5678 이에요 연락 주세요');
const p = lastMsg();
check('개인정보 가려서 저장 (실패 아님)', p.from === U && !/\d{4}/.test(p.text), p.text);
NOW = store.get('erika').pending.due; await room.alarm();
check('개인정보 경고 답장', lastMsg().text.startsWith('앗 개인정보는 DM에 쓰지 마'));
const inb2 = calls.filter((c) => c.fn === 'official_inbox_add').at(-1);
check('문의함엔 가린 글만', !/\d{4}/.test(inb2.b.body), inb2.b.body);

// 3. 위험 말 → 30초~1분, 109·1388, 긴급
NOW += 60000;
await say(wsU, '요즘 죽고 싶어');
const d3 = store.get('erika').pending.due - NOW;
check('위험 말은 30초~1분', d3 >= 30000 && d3 <= 60000, `${Math.round(d3 / 1000)}초`);
NOW = store.get('erika').pending.due; await room.alarm();
check('109·1388 안내', lastMsg().text.includes('109') && lastMsg().text.includes('1388'));
check('문의함 긴급', calls.filter((c) => c.fn === 'official_inbox_add').at(-1).b.category === 'urgent');

// 4. 욕설 → 가려 저장, 한 번 답, 1시간 멈춤
NOW += 60000;
await say(wsU, '시발 왜 안돼');
check('욕설 가려서 저장', lastMsg().text.startsWith('🙊'));
NOW = store.get('erika').pending.due; await room.alarm();
check('욕설 답장', lastMsg().text.includes('상처받아'));
const seqB = store.get('seq');
NOW += 60000; await say(wsU, '코인 어떻게 모아?');
NOW = store.get('erika').pending.due; await room.alarm();
check('1시간 안엔 자동 답장 멈춤', store.get('seq') === seqB + 1);

// 5. 운영자가 직접 답하면 대기 중 자동 답장 취소
NOW += 2 * 3600000;
await say(wsU, '가든 어떻게 해?');
check('FAQ 예약됨', !!store.get('erika').pending);
await say(wsO, '내가 알려 줄게! 빈 밭을 눌러 봐 💖');
check('사람이 답하면 자동 답장 취소', !store.get('erika').pending);

// 6. /admin/official-reply
const r6 = await room.officialReply({ thread: T, uid: OFF, nick: '갸루', token: 'tokO', text: '확인했어! 다시 해 봐 💖' });
check('운영자 답장 저장 (auto 아님, 운영자 토큰 dm_after_send)', r6.ok && !lastMsg().auto && calls.at(-1).fn === 'dm_after_send' && calls.at(-1).auth === 'Bearer tokO');
const r6b = await room.officialReply({ thread: T, uid: OFF, nick: '갸루', token: 'tokO', text: '내 번호 010-9999-8888' });
check('운영자 답장에 개인정보 막음', r6b.error === 'private');

// 7. 보내기 취소 알람과 같이 써도 안 깨짐
NOW += 1000;
const mySeq = [...store.keys()].filter((k) => k.startsWith('m:')).map((k) => store.get(k)).filter((m) => m.from === U).at(-1).seq;
await room.webSocketMessage(wsU, JSON.stringify({ type: 'unsend', seq: mySeq }));
check('보내기 취소 정리 예약', store.get('unsentNext') > NOW);
NOW = store.get('unsentNext'); await room.alarm();
check('7일 뒤 지움', store.get('m:' + String(mySeq).padStart(9, '0')).gone === true);

// 7b. 📱 iOS 앱(앱스토어 3.1.1): ios 표시로 보내면 에리카 답에서 루비 말 빠짐 · 웹은 그대로
NOW += 11 * 60000; await say(wsU, '루비 충전 어떻게 해?');
NOW = store.get('erika').pending.due; await room.alarm(); NOW = store.get('erika')?.pending?.due ?? NOW; await room.alarm();
check('웹: 루비 FAQ 그대로', /루비/.test(lastMsg().text), lastMsg().text.slice(0, 30));
NOW += 11 * 60000; await room.webSocketMessage(wsU, JSON.stringify({ type: 'send', cid: 'ios1', kind: 'text', text: '루비 충전 어떻게 해?', ios: true }));
check('iOS: 예약에 ios 표시', store.get('erika').pending.ios === true);
NOW = store.get('erika').pending.due; await room.alarm(); NOW = store.get('erika')?.pending?.due ?? NOW; await room.alarm();
check('iOS: 답에 루비 말 없음 · 코인 안내', lastMsg().from === OFF && !/루비|💎/.test(lastMsg().text) && /코인/.test(lastMsg().text), lastMsg().text.slice(0, 40));
const inbIos = calls.filter((c) => c.fn === 'official_inbox_add').at(-1);
check('iOS: 문의함 auto_reply 에도 루비 없음', !inbIos || inbIos.b.faq_id !== 'ruby' || !/루비/.test(inbIos.b.auto_reply || ''));

// 8. 일반 1:1 방(공식 아님)은 지금처럼 막음
await storage.put('members', [{ uid: U }, { uid: '00000000-0000-0000-0000-000000000002' }]);
sent.user.length = 0; NOW += 5000;
await room.webSocketMessage(wsU, JSON.stringify({ type: 'send', cid: 'x1', kind: 'text', text: '내 번호 010-1234-5678' }));
check('일반 방 개인정보는 막힘', sent.user.some((m) => m.type === 'send-fail' && m.reason === 'private'));
NOW += 5000; await say(wsU, '안녕 뭐해');
check('일반 방엔 자동 답장 없음', !store.get('erika')?.pending);
