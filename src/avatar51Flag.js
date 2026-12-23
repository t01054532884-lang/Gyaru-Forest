// 51 새 아바타 스위치 (3팀 12/23, 제작자 "test에 연결해") — 기본값 꺼짐
// 켜지는 곳: 주소에 ?a51=1 이 있고, test · qa-a · qa-b 사이트나 개발 서버(localhost)일 때만.
// 기본 주소 · admin 주소 · 토스판 · iOS 앱에서는 ?a51=1 을 붙여도 꺼짐. 저장 데이터는 바꾸지 않음 (이 기기에서 보이는 모습만)
import { IOS_APP, TOSS_APP } from './platform.js';

function on51() {
  if (typeof location === 'undefined' || IOS_APP || TOSS_APP) return false;
  if (new URLSearchParams(location.search).get('a51') !== '1') return false;
  const h = location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h.startsWith('test.') || h.startsWith('qa-a.') || h.startsWith('qa-b.');
}
export const A51 = on51();
