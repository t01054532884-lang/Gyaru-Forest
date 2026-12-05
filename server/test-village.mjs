// 🏘️ 마을 '친구 + 친구의 친구' 시험 (계정 없이): node test-village.mjs
// 1) village.js 순수 함수  2) 진짜 Room 클래스를 가짜 소켓·저장소·village_circle 로 돌려 보기
// 관계: A–B 친구, B–C 친구, D 친구 없음 → A·B·C 는 서로 보이고(A↔C 는 'B의 친구'), D 는 아무도 안 보임
import { register } from 'node:module';
import assert from 'node:assert/strict';
import { toCircle, canSee, viaOf, circleDiff } from './src/village.js';

let fails = 0;
const ok = (name, fn) => {
  try {
    fn();
    console.log('✅', name);
  } catch (e) {
    fails++;
    console.log('❌', name, '\n   ', e.message);
  }
};

// ── 1) 순수 함수 ──
const NICK = { A: '에이', B: '비비', C: '씨씨', D: '디디' };
const CIRCLES = {
  A: [{ uid: 'B', via: null }, { uid: 'C', via: NICK.B }],
  B: [{ uid: 'A', via: null }, { uid: 'C', via: null }],
  C: [{ uid: 'B', via: null }, { uid: 'A', via: NICK.B }],
  D: [],
};
const c = Object.fromEntries(Object.entries(CIRCLES).map(([k, v]) => [k, toCircle(v)]));
ok('A↔B 친구끼리 보임, via 없음', () => {
  assert.equal(canSee(c.A, 'A', c.B, 'B'), true);
  assert.equal(viaOf(c.A, 'B'), null);
});
ok("A↔C 친구의 친구: 보임 + 'B의 친구'", () => {
  assert.equal(canSee(c.A, 'A', c.C, 'C'), true);
  assert.equal(viaOf(c.A, 'C'), NICK.B);
  assert.equal(viaOf(c.C, 'A'), NICK.B);
});
ok('D 는 아무와도 안 보임', () => {
  for (const x of ['A', 'B', 'C']) assert.equal(canSee(c.D, 'D', c[x], x), false);
});
ok('한쪽 목록에만 있으면 안 보임 (대칭)', () => {
  assert.equal(canSee(toCircle([{ uid: 'D', via: null }]), 'A', c.D, 'D'), false);
});
ok('circleDiff: A 가 D 와 새로 친구 → D 쪽 목록도 새로우면 보임', () => {
  const newA = toCircle([...CIRCLES.A, { uid: 'D', via: null }]);
  const dNew = toCircle([{ uid: 'A', via: null }]);
  const d = circleDiff(c.A, newA, 'A', [{ uid: 'D', circle: dNew }, { uid: 'B', circle: c.B }]);
  assert.deepEqual(d, { shown: ['D'], hidden: [] });
});
ok('circleDiff: A 가 B 를 차단 → B·C(B 경유) 안 보이게', () => {
  const d = circleDiff(c.A, toCircle([]), 'A', [{ uid: 'B', circle: c.B }, { uid: 'C', circle: c.C }]);
  assert.deepEqual(d, { shown: [], hidden: ['B', 'C'] });
});
ok('toCircle: 이상한 값은 버림', () => {
  const m = toCircle([null, { uid: 5 }, { uid: 'x', via: 3 }, { uid: '__proto__', via: 'q' }]);
  assert.equal(viaOf(m, 'x'), null);
  assert.equal('x' in m, true);
});

// ── 2) 진짜 Room 클래스 ──
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if (spec === 'cloudflare:workers') return { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true };
  return next(spec, ctx);
}`));
globalThis.Response = class { constructor(body, init = {}) { this.body = body; this.status = init.status ?? 200; } };
let pairN = 0;
globalThis.WebSocketPair = class {
  constructor() {
    const server = { id: ++pairN, sent: [], att: null, send(s) { this.sent.push(JSON.parse(s)); }, serializeAttachment(a) { this.att = structuredClone(a); }, deserializeAttachment() { return this.att && structuredClone(this.att); }, close() { this.closed = true; } };
    return { 0: {}, 1: server };
  }
};
// village_circle: 토큰 = 사용자 이름
globalThis.fetch = async (url, opt) => {
  const token = opt.headers.Authorization.replace('Bearer ', '');
  if (String(url).endsWith('/rpc/village_circle')) return { ok: true, json: async () => CIRCLES[token] };
  return { ok: true, json: async () => ({}) };
};
const { Room } = await import('./src/index.js');
const store = new Map();
const sockets = [];
const ctx = {
  storage: {
    get: async (k) => (Array.isArray(k) ? new Map(k.filter((x) => store.has(x)).map((x) => [x, store.get(x)])) : structuredClone(store.get(k))),
    put: async (k, v) => (typeof k === 'object' ? Object.entries(k).forEach(([a, b]) => store.set(a, b)) : store.set(k, structuredClone(v))),
    delete: async (k) => store.delete(k),
    list: async () => new Map(),
  },
  getWebSockets: () => sockets.filter((w) => !w.closed),
  acceptWebSocket: (w) => sockets.push(w),
};
const hub = { hubJoin: async () => {}, hubLeave: async () => {} };
const env = { ROOMS: { idFromName: (n) => n, get: () => hub }, SUPABASE_URL: 'https://x', SUPABASE_ANON_KEY: 'k' };
const room = new Room(ctx, env);
const join = async (u) => {
  const headers = new Map([['X-Uid', u], ['X-Nick', encodeURIComponent(NICK[u])], ['X-Room', 'plaza:1'], ['X-Token', u], ['X-Village', '1']]);
  await room.fetch({ headers: { get: (k) => headers.get(k) ?? null } });
  return sockets.at(-1);
};
const wsA = await join('A');
const wsD = await join('D');
const wsC = await join('C');
const wsB = await join('B');
const msgs = (ws, type) => ws.sent.filter((m) => m.type === type);
ok('welcome: 마을 표시 + circle 크기 (D 는 0)', () => {
  assert.equal(msgs(wsA, 'welcome')[0].village, true);
  assert.equal(msgs(wsA, 'welcome')[0].circle, 2);
  assert.equal(msgs(wsD, 'welcome')[0].circle, 0);
});
ok('C 가 들어올 때 A 는 C 를 B 경유로 받음, D 는 못 받음', () => {
  const j = msgs(wsA, 'join').find((m) => m.peer.uid === 'C');
  assert.ok(j, 'A 가 C join 을 못 받음');
  assert.equal(j.peer.via, NICK.B);
  assert.equal(msgs(wsD, 'join').length, 0);
});
ok('B 의 welcome 목록 = A·C (via 없음), D 빠짐', () => {
  const ps = msgs(wsB, 'welcome')[0].peers;
  assert.deepEqual(ps.map((p) => p.uid).sort(), ['A', 'C']);
  assert.ok(ps.every((p) => p.via === null));
});
ok('C 의 welcome 목록 = A(B의 친구) — B 는 아직 없었음', () => {
  const ps = msgs(wsC, 'welcome')[0].peers;
  assert.deepEqual(ps.map((p) => [p.uid, p.via]), [['A', NICK.B]]);
});
await room.webSocketMessage(wsA, JSON.stringify({ type: 'state', x: 1, z: 2, rot: 0 }));
ok('A 가 움직이면 B·C 만 받고 D 는 안 받음', () => {
  assert.equal(msgs(wsB, 'state').length, 1);
  assert.equal(msgs(wsC, 'state').length, 1);
  assert.equal(msgs(wsD, 'state').length, 0);
});
await room.webSocketMessage(wsD, JSON.stringify({ type: 'state', x: 3, z: 3, rot: 0 }));
ok('D 가 움직여도 아무도 안 받음', () => {
  for (const w of [wsA, wsB, wsC]) assert.equal(msgs(w, 'state').filter((m) => m.uid === 'D').length, 0);
});
await room.webSocketMessage(wsC, JSON.stringify({ type: 'chat', text: '안녕' }));
ok('C 맵 채팅: 나·A·B 는 받고 D 는 못 받음', () => {
  assert.equal(msgs(wsC, 'chat').length, 1);
  assert.equal(msgs(wsA, 'chat').length, 1);
  assert.equal(msgs(wsB, 'chat').length, 1);
  assert.equal(msgs(wsD, 'chat').length, 0);
});
wsB.closed = true;
await room.webSocketClose(wsB);
ok('B 가 나가면 A·C 만 leave 받음, D 는 아님', () => {
  assert.equal(msgs(wsA, 'leave').length, 1);
  assert.equal(msgs(wsC, 'leave').length, 1);
  assert.equal(msgs(wsD, 'leave').length, 0);
});
// 5분 뒤 새 목록: D 가 A 와 친구가 됨 → 서로 join
CIRCLES.A = [...CIRCLES.A, { uid: 'D', via: null }];
CIRCLES.D = [{ uid: 'A', via: null }];
store.set('c:D', { at: 0, m: toCircle(CIRCLES.D) });
room.circles.delete('D');
const aC = store.get('c:A'); aC.at = 0; store.set('c:A', aC); room.circles.delete('A');
await room.webSocketMessage(wsA, JSON.stringify({ type: 'state', x: 1, z: 2, rot: 0 }));
ok('5분 뒤 새로 받은 목록으로 A↔D 서로 join (via 없음)', () => {
  assert.ok(msgs(wsA, 'join').some((m) => m.peer.uid === 'D' && m.peer.via === null), 'A 가 D join 못 받음');
  assert.ok(msgs(wsD, 'join').some((m) => m.peer.uid === 'A'), 'D 가 A join 못 받음');
});

console.log(fails ? `\n❌ ${fails}개 실패` : '\n✅ 모두 통과');
process.exit(fails ? 1 : 0);
