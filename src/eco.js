// 💰 돈은 서버 함수로만 (docs/server-api.md 6번). 화면은 결과의 coins·item·body·makeup 으로 맞춘다.
// - 온라인: eco_* 호출 → 성공하면 state.coins = 서버 값
// - 혼자 하기(서버 없음): local() 로 브라우저 저장에서만 계산 (예전 방식)
import { getSession, rpc } from './auth.js';
import { RUBY_SHOWN } from './platform.js';
import { normalizeMakeup } from './face.js';

const ECO_ERR = {
  no_money: '💸 돈이 모자라요!',
  unknown_item: '🙈 아직 서버 가격표에 없는 물건이에요',
  owned: '이미 가방에 있어요',
  qty: '개수가 이상해요',
  fish_cap: '🐟 오늘은 생선을 더 팔 수 없어요 (내일 다시!)',
  daily_cap: '💰 오늘은 더 팔 수 없어요 (하루 8,000💰까지)',
  already: '이미 받았어요',
  not_yet: '아직 조건이 안 됐어요',
  not_started: '캐릭터를 먼저 만들어요',
  login: '서버에 연결되면 할 수 있어요',
  wrong_step: '📐 방은 순서대로만 넓힐 수 있어요',
  no_ruby: '💎 루비가 모자라요',
  not_for_sale: '지금은 살 수 없는 물건이에요',
  bad_pay: '결제 방법이 이상해요 · 다시 해 주세요',
  ruby_not_ready: RUBY_SHOWN ? '💎 루비 결제는 곧 열려요' : '지금은 💰 코인으로 살 수 있어요', // 📱 iOS 앱은 루비 말 안 함
  need_online: '서버에 연결되면 할 수 있어요',
  limit: '오늘 이 광고 보상은 다 받았어요 · 내일 또 만나요 🌙', // 📺 기획 44
  expired: '광고 시간이 지났어요 · 다시 눌러 봐요',
  color: '이 색은 이제 안 팔아요 · 다른 색을 골라 주세요', // 🎨 기획 41: 목록 밖 색 (schema-53)
};
// 💎 루비로 사기 스위치 (기획 47번 · 관리자팀 12/18) — 서버 schema-64(eco_buy_theme·eco_room_expand pay · ruby_shop_buy) 적용 전에는 false
//   true 로 바꾸면 테마 상점 [💎 구매] · 키라 방 넓히기 [💎 루비로 넓히기] 가 켜짐. 📱 iOS 앱은 RUBY_SHOWN=false 라 항상 꺼짐
//   개발 서버에서만 ?rubybuy=1 로 버튼 모양 미리 보기 (서버 함수가 없으면 '곧 열려요'로 끝남)
const RUBY_SERVER_READY = true; // 12/18 관리자팀 schema-64 운영 적용 확인 · 차감 순서 A(무료 먼저)
const DEV_RUBY = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('rubybuy');
export const RUBY_BUY = RUBY_SHOWN && (RUBY_SERVER_READY || DEV_RUBY);
// 서버 함수가 아직 없을 때(적용 전) 나는 오류인지
export const notDeployed = (r) => /function|schema|does not exist|PGRST/i.test(String(r?.error || ''));

export const ecoErrText = (e) => ECO_ERR[e] || '잠시 뒤 다시 해 주세요 🥲';

export const isOnline = (game) => !!game.net?.opts; // OnlineNet 에 연결 정보가 있으면 온라인

async function rawCall(fn, body) {
  const s = await getSession();
  if (!s) return { error: 'login' };
  try {
    const r = await rpc(s, fn, body);
    if (r && typeof r === 'object' && !Array.isArray(r)) return r;
    return { error: String(r || 'empty') };
  } catch (e) {
    return { error: String(e?.message || 'server') };
  }
}

// 서버 결과를 화면 상태에 반영
export function applyEco(game, r) {
  const s = game.state;
  if (typeof r.coins === 'number') s.coins = r.coins;
  if (r.body && typeof r.body === 'object') s.look = { ...s.look, ...r.body };
  if (r.makeup && typeof r.makeup === 'object') s.makeup = normalizeMakeup({ ...s.makeup, draw: '', stickerAt: null, stickerSize: 0, ...r.makeup }); // 🖌️ 서버 결과에 그림이 없으면 지워진 것 // 서버가 예전 모양이어도 맞춤
}

// 돈이 바뀌는 행동 하나. 돌려줌: {ok, item?, local?} 또는 {error, msg}
let busy = false;
export async function pay(game, fn, body, local) {
  if (!isOnline(game)) {
    // 서버가 있는 게임(test·공개)에서 아직 닉네임 전이면: 브라우저에서 돈을 계산하지 않고 닉네임부터
    // (전엔 여기서 혼자 하기처럼 깎아서, 연결되면 서버 값으로 덮이고 첫 눈썹 무료도 안 보였음)
    if (game.serverOn) {
      game.nickUI?.open('살 때·결제할 때 돈은 서버에 저장돼서 닉네임이 필요해요 💗');
      return { error: 'login', msg: '✏️ 닉네임을 정하면 결제할 수 있어요 (돈은 서버에 저장돼요)' };
    }
    const r = local ? local() : null;
    if (r?.error) return { ...r, msg: ecoErrText(r.error) };
    game.changed();
    return { ok: true, local: true, ...(r || {}) };
  }
  if (busy) return { error: 'busy', msg: '잠깐만요, 처리 중이에요…' };
  busy = true;
  const r = await rawCall(fn, body);
  busy = false;
  if (r.error) {
    if (typeof r.coins === 'number') game.state.coins = r.coins; // 서버 돈이 기준
    if (r.error === 'no_ruby' && typeof r.ruby === 'number' && RUBY_SHOWN) import('./ruby.js').then((m) => m.setRuby(game, r.ruby));
    game.changed();
    // 🎨 기획 41: 색 있는 옷을 같은 색으로 또 사면 owned = '이미 가진 색'
    return { ...r, msg: r.error === 'owned' && body?.color && String(body?.sku || '').startsWith('cloth:') ? '이미 가진 색이에요 ✅' : ecoErrText(r.error) };
  }
  applyEco(game, r);
  if (typeof r.ruby === 'number' && RUBY_SHOWN) import('./ruby.js').then((m) => m.setRuby(game, r.ruby)); // 💎 루비로 산 뒤 남은 루비
  game.changed();
  if (fn === 'eco_buy') game.claimFirst?.('first_buy'); // 🎁 첫 구매 50 (서버가 eco_log 로 확인)
  return { ok: true, ...r };
}

export const ecoState = () => rawCall('eco_state', {});
export const ecoStart = (body, outfit) => rawCall('eco_start', { body, outfit });
// 처음 꾸민 모습(몸 + 시작 옷 3벌 색)을 서버에 — 계정마다 한 번, 0💰 (schema-52 초안 docs/supabase-schema-52-first-look.sql)
export const ecoFirstLook = (new_body, outfit) => rawCall('eco_first_look', { new_body, outfit });
export const saveProgress = (data) => rawCall('save_progress', { data });
export const loadProgress = () => rawCall('load_progress', {}).then((r) => (r?.error ? null : r));
export const claimAttendance = () => rawCall('claim_attendance', {});
// 🌞 하루 첫 활동 보상 (18번 G, schema-13): kind = 'room_save' | 'harvest' | 'story' → {amount, boosts_added, week_days, week_bonus}
export const claimDailyFirst = (kind) => rawCall('claim_daily_first', { kind });
// 📺 광고 보상 (기획 44, schema-58): place = 'shop' | 'boost' | 'daily2x', plat = 'toss' | 'ios' | 'web'
export const adStart = (place, plat) => rawCall('ad_start', { place, plat });
export const adClaim = (nonce) => rawCall('ad_claim', { nonce });
export const adToday = () => rawCall('ad_today', {});
export const claimFirst = (kind) => rawCall('claim_first', { kind });
// 💤 꿀잠 보너스 (기획 24-4-2, schema-33 초안 — 적용 전엔 error) → {ok, coins, amount, streak}
export const claimSleepBonus = (streak) => rawCall('eco_sleep_bonus', { streak });
// 💗 찜 (schema-14): sku = room:/cloth:/hairstyle:/makeup: (가격표에 있는 것만, 최대 200)
export const wishToggle = (sku) => rawCall('wish_toggle', { sku });
export const myWishes = () => import('./homeNet.js').then((m) => m.callList('my_wishes')); // 배열 응답 (rawCall 은 배열을 오류로 봄)
