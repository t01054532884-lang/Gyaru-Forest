import { defineConfig } from '@apps-in-toss/web-framework/config';

/**
 * 앱인토스(토스 앱 안 미니앱) 판. appName은 앱인토스 콘솔에 등록한 값과 같아야 하고 한 번 정하면 바꿀 수 없다.
 * 빌드: npm run build:toss → gyaru-village.ait 를 콘솔에 올려 토스 앱에서 테스트(QR).
 * 기능: src/features.js 의 toss 판 — 12/8부터 DM·방 말풍선·모임 켬(만 19세 이상). 📷 DM 폰 사진(dm_photo)만 끔.
 * 내비게이션 바는 불투명(기본) → 토스 '더보기·닫기' 버튼과 게임 위쪽 버튼이 겹치지 않는다.
 */
export default defineConfig({
  appName: 'gyaru-village',
  permissions: [], // 사진 올리기(photoUpload)를 토스 판에서 켤 때 { name: 'photos', access: 'read' } 추가
  navigationBar: {
    withBackButton: true,
    withTitle: true,
    transparentBackground: false,
    theme: 'light',
  },
  webView: {
    bounces: false,
    pullToRefreshEnabled: false,
    overScrollMode: 'never',
    allowsInlineMediaPlayback: true,
  },
  webBundleDir: 'dist',
});
