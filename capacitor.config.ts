import type { CapacitorConfig } from '@capacitor/cli';

/**
 * 갸루 빌리지 iOS 앱(App Store · TestFlight). 화면 파일(dist)을 앱 안에 넣는다
 * ("웹사이트를 감싼 앱"(심사 4.2)으로 보이지 않게). 서버(Supabase·방 서버)는 웹과 같은 곳을 쓴다.
 * 빌드: npm run build:ios → Codemagic(codemagic.yaml)이 서명·TestFlight 업로드.
 * appId는 Apple Developer에 등록할 Bundle ID와 같아야 하고, 한 번 올리면 바꿀 수 없다.
 */
const config: CapacitorConfig = {
  appId: 'com.gyaruvillage.app',
  appName: '갸루 빌리지',
  webDir: 'dist',
  ios: {
    contentInset: 'always', // 노치·홈 바 영역은 iOS가 비워 줌 → 위쪽 상태 카드·버튼이 노치에 안 가림
    backgroundColor: '#ffe4f1',
    scrollEnabled: false,
  },
};

export default config;
