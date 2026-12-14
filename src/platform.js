// 📱 앱 종류 구분 — iOS 앱(Capacitor, npm run build:ios = vite --mode ios)
// IOS_APP: 앱스토어 심사(2.1 미완성 기능 · 3.1.1 인앱결제 없는 디지털 상품)용 — iOS 1.0 은 코인만, 💎 루비 표시는 전부 숨김
//   웹(test·메인·admin)·토스판은 그대로
import { Capacitor } from '@capacitor/core';

export const IOS_APP = import.meta.env.MODE === 'ios' || (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios');
export const RUBY_SHOWN = !IOS_APP; // 💎 루비 값·버튼·안내를 보여도 되는지
