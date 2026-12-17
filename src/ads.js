// 📺 보상형 광고 (기획 44, 제작자 12/17 확정) — '광고 보고 ~얻기'. 사용자가 버튼을 눌러 끝까지 본 경우에만 보상, 전면·배너 광고 없음
// 자리(place): 'shop' 상점 100💰 하루 5번 · 'boost' 가든 영양제 1개 하루 2번 · 'daily2x' 오늘 첫 활동 보상 한 번 더 하루 1번 (합계 8)
// 보상은 서버가 줌 (schema-58): ad_start(place) → 표 번호(nonce) → 광고 → 토스: ad_claim(nonce) / iOS: AdMob 서버 확인(SSV) → Worker /ads/ssv → ad_ssv
//
// 판마다 광고 회사 (드래곤 포스 src/systems/Ads.ts 구조를 따름 · 키·광고 단위 ID 값은 여기 안 씀)
//  - 💙 토스: 앱인토스 인앱 광고 (@apps-in-toss/web-framework loadFullScreenAd/showFullScreenAd, userEarnedReward 일 때만 보상)
//      광고 그룹 ID = 빌드 환경 변수 VITE_TOSS_AD_SHOP / VITE_TOSS_AD_BOOST / VITE_TOSS_AD_DAILY (없으면 VITE_TOSS_AD_REWARDED 하나를 같이)
//      ID 가 없으면 그 자리 광고 버튼 안 보임. 시험 광고 그룹 = VITE_TOSS_AD_TEST_ID (개발 빌드·VITE_TOSS_AD_TEST=1 일 때만 — 실제 ID 로 시험하면 제재)
//  - 📱 iOS: Google AdMob (@capacitor-community/admob 네이티브 플러그인 — 관리자팀이 설치·Info.plist·ATT. 없으면 버튼 안 보임)
//      광고 단위 = 빌드 환경 변수 VITE_ADMOB_SHOP_IOS / _BOOST_IOS / _DAILY_IOS (하나만이면 VITE_ADMOB_REWARDED_IOS) · 시험 = VITE_ADMOB_TEST=1 + VITE_ADMOB_TEST_UNIT_IOS (Google 공식 시험 단위) · 맞춤 광고 끔(npa)
//      SSV: options.ssv = { userId, customData: nonce } → AdMob 이 Worker 로 직접 알림
//  - 🌐 웹: 광고 없음 (제작자 확정). 개발 서버(npm run dev)나 test 사이트의 ?adtest=1 에서만 가짜 광고(1초 뒤 보상) — 서버는 catalog_meta 'ads_web_test' 가 켜져 있어야 줌
import { Capacitor, registerPlugin } from '@capacitor/core';
import { FLAVOR } from './features.js';

export const AD_PLACES = {
  shop: { max: 5, label: '📺 광고 보고 100💰', done: '📺 광고 보상 +100💰' },
  boost: { max: 2, label: '📺 광고 보고 영양제 +1', done: '📺 광고 보상 🧪+1' },
  daily2x: { max: 1, label: '📺 광고 보고 한 번 더 받기', done: '📺 오늘 첫 활동 보상 한 번 더!' },
};
const PLACES = Object.keys(AD_PLACES);
const env = import.meta.env || {};
const DEV = !!env.DEV;
const PLAT = FLAVOR === 'toss' ? 'toss' : Capacitor.getPlatform?.() === 'ios' ? 'ios' : 'web';
// 이 판 이 자리에 광고가 있는지
const none = { ready: () => false, show: async () => 'unavailable' };
const impls = Object.fromEntries(PLACES.map((p) => [p, none]));
let showing = false;

// 🌐 개발용 가짜 광고
const fake = () => ({ ready: () => true, show: () => new Promise((r) => setTimeout(() => r('rewarded'), 1000)) });

// 💙 토스: 자리마다 광고 그룹 (같은 그룹은 창구 하나를 같이 씀 — 같은 그룹을 두 번 미리 불러오지 않게)
export function tossAdGroupIds(e = env, devBuild = DEV) {
  const test = devBuild || e.VITE_TOSS_AD_TEST === '1' ? e.VITE_TOSS_AD_TEST_ID || '' : '';
  const one = e.VITE_TOSS_AD_REWARDED || test;
  return { shop: e.VITE_TOSS_AD_SHOP || one, boost: e.VITE_TOSS_AD_BOOST || one, daily2x: e.VITE_TOSS_AD_DAILY || one };
}
async function tossAds(adGroupId) {
  const { loadFullScreenAd, showFullScreenAd } = await import('@apps-in-toss/web-framework');
  if (!loadFullScreenAd?.isSupported?.() || !showFullScreenAd?.isSupported?.()) return none;
  let loaded = false, retry = 0;
  const load = () => {
    loaded = false;
    loadFullScreenAd({
      options: { adGroupId },
      onEvent: (e) => { if (e.type === 'loaded') { loaded = true; retry = 0; } },
      onError: () => setTimeout(load, Math.min(10, 2 ** retry++) * 60_000), // 1분 → 2분 → … 10분 (브리지 과다 호출 금지)
    });
  };
  load();
  return {
    ready: () => loaded,
    show: () => new Promise((resolve) => {
      let earned = false, finished = false;
      const done = (r) => { if (finished) return; finished = true; load(); resolve(r); };
      loaded = false;
      try {
        showFullScreenAd({
          options: { adGroupId },
          onEvent: (e) => {
            if (e.type === 'userEarnedReward') earned = true;
            else if (e.type === 'dismissed') done(earned ? 'rewarded' : 'cancelled');
            else if (e.type === 'failedToShow') done('unavailable');
          },
          onError: () => done(earned ? 'rewarded' : 'unavailable'),
        });
      } catch {
        done('unavailable');
      }
    }),
  };
}

// 📱 iOS: AdMob (플러그인 이름 'AdMob' — @capacitor-community/admob · 이벤트 이름은 그 플러그인 RewardAdPluginEvents 값)
const EV = { rewarded: 'onRewardedVideoAdReward', dismissed: 'onRewardedVideoAdDismissed', failed: 'onRewardedVideoAdFailedToShow' };
let admobInit = null;
// 자리마다 광고 단위 — 값은 Codemagic 그룹 garu(Secret) 환경 변수로만 (제작자 12/17: 광고 ID 는 저장소·문서·커밋에 안 씀 · 로컬 시험은 gitignore 된 .env.ios.local)
export function admobUnits(e = env) {
  if (e.VITE_ADMOB_TEST === '1') { const t = e.VITE_ADMOB_TEST_UNIT_IOS || ''; return { shop: t, boost: t, daily2x: t }; } // Google 시험 단위도 환경 변수로
  const one = e.VITE_ADMOB_REWARDED_IOS || '';
  return { shop: e.VITE_ADMOB_SHOP_IOS || one, boost: e.VITE_ADMOB_BOOST_IOS || one, daily2x: e.VITE_ADMOB_DAILY_IOS || one };
}
async function admobAds(unit) {
  if (!Capacitor.isPluginAvailable?.('AdMob')) return none; // 네이티브 플러그인 아직 없음 → 버튼 안 보임
  const AdMob = registerPlugin('AdMob');
  const TEST = env.VITE_ADMOB_TEST === '1';
  admobInit ||= AdMob.initialize({ initializeForTesting: TEST }); // 자리가 3개여도 한 번만
  await admobInit;
  return {
    ready: () => true, // SSV 값(nonce)이 광고마다 달라서 누를 때 불러옴
    show: (ssv) => new Promise((resolve) => {
      let earned = false, finished = false;
      const subs = [];
      const done = (r) => { if (finished) return; finished = true; subs.forEach((s) => Promise.resolve(s).then((h) => h?.remove?.())); resolve(r); };
      subs.push(AdMob.addListener(EV.rewarded, () => (earned = true)));
      subs.push(AdMob.addListener(EV.dismissed, () => done(earned ? 'rewarded' : 'cancelled')));
      subs.push(AdMob.addListener(EV.failed, () => done('unavailable')));
      AdMob.prepareRewardVideoAd({ adId: unit, isTesting: TEST, npa: true, ssv })
        .then(() => AdMob.showRewardVideoAd())
        .catch(() => done(earned ? 'rewarded' : 'unavailable'));
    }),
  };
}

// 게임 시작 때 한 번 — 실패해도 게임은 그대로 (광고 버튼만 안 보임)
export async function initAds() {
  try {
    if (PLAT === 'toss') {
      const ids = tossAdGroupIds();
      const made = {};
      for (const p of PLACES) if (ids[p]) impls[p] = made[ids[p]] ||= await tossAds(ids[p]);
    } else if (PLAT === 'ios') {
      const units = admobUnits();
      const made = {};
      for (const p of PLACES) if (units[p]) impls[p] = made[units[p]] ||= await admobAds(units[p]);
    } else if (DEV || (/[?&]adtest=1/.test(location.search) && /^(localhost|127\.0\.0\.1|test\.)/.test(location.hostname))) for (const p of PLACES) impls[p] = fake(); // ?adtest=1 은 test 사이트·내 컴퓨터만 (운영 주소에선 무시)
  } catch (e) {
    console.warn('광고 준비 실패', e);
    for (const p of PLACES) impls[p] = none;
  }
}

export const ads = {
  plat: PLAT,
  supported: (place) => impls[place] !== none, // 버튼을 그릴지
  ready: (place) => !showing && impls[place].ready(), // 지금 볼 광고가 있는지
  async show(place, ssv) {
    if (showing || !impls[place].ready()) return 'unavailable';
    showing = true;
    try {
      return await impls[place].show(ssv);
    } catch {
      return 'unavailable';
    } finally {
      showing = false;
    }
  },
};
