// 📱 앱 종류 구분 — iOS 앱(Capacitor, npm run build:ios = vite --mode ios)
// IOS_APP: 앱스토어 심사(2.1 미완성 기능 · 3.1.1 인앱결제 없는 디지털 상품)용 — iOS 1.0 은 코인만, 💎 루비 표시는 전부 숨김
//   웹(test·메인·admin)·토스판은 그대로
import { Capacitor } from '@capacitor/core';
// node 로 읽어도 안 멈추게 (server/tools/check-ruby-sets.mjs 가 rubySets.js → 여기를 읽음) — vite 에선 그대로 import.meta.env
const ENV = import.meta.env || {};

export const IOS_APP = ENV.MODE === 'ios' || (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios');
// 💙 앱인토스 판(vite --mode toss, VITE_FLAVOR=toss): 로그인은 토스 로그인만 (구글·카카오·Apple 숨김)
export const TOSS_APP = ENV.MODE === 'toss' || ENV.VITE_FLAVOR === 'toss';
export const RUBY_SHOWN = !IOS_APP; // 💎 루비 값·버튼·안내를 보여도 되는지
