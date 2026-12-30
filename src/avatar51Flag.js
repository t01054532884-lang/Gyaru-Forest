// 51 새 아바타 스위치 (3팀 12/23, 제작자 "test에 연결해") — 기본값 꺼짐
// 켜지는 곳: 주소에 ?a51=1 이 있고, test · qa-a · qa-b 사이트나 개발 서버(localhost)일 때만.
//   + iOS 테스트판(Codemagic 'iOS TestFlight 테스트판', VITE_A51_IOS=1)은 늘 켜짐 (관리자팀 12/30). 정식 iOS 빌드엔 이 값이 없음
// 기본 주소 · admin 주소 · 토스판 · 정식 iOS 앱에서는 ?a51=1 을 붙여도 꺼짐. 저장 데이터는 바꾸지 않음 (이 기기에서 보이는 모습만)
import { IOS_APP, TOSS_APP } from './platform.js';

function on51() {
  if (typeof location === 'undefined' || TOSS_APP) return false;
  if (IOS_APP) return (import.meta.env || {}).VITE_A51_IOS === '1';
  if (new URLSearchParams(location.search).get('a51') !== '1') return false;
  const h = location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h.startsWith('test.') || h.startsWith('qa-a.') || h.startsWith('qa-b.');
}
export const A51 = on51();

// ── 새 인형 크기에 맞춘 값 (2차, 12/24) — 다른 팀 파일에서 쓰는 값. 꺼짐이면 0 · 지금 값 그대로 ──
// 새 인형은 번헤어 꼭대기가 큰 그림 틀 y 63 (지금 인형 196) → 133px 더 높음 (K 0.94, paperdoll51.js)
// 3D 머리 위 것(이름표 · 말풍선 · 관계 표시)의 로컬 높이에 더함. 그룹 배율(주민 1.35 · 나 0.68)은 자동으로 곱해짐
//   마을에서 잼: +0.4 일 때 이름표 아래 끝 ↔ 머리 꼭대기 사이가 지금 인형과 비슷 (주민 · 나 · 코코 화면에서 13~18px)
export const A51_LIFT = A51 ? 0.4 : 0;
// 2D(방) 이름표: 큰 그림 틀 px 로 이만큼 더 위로 (방의 큰 그림 1px → 화면 배율을 곱해서 씀)
export const A51_TOP_GAIN = A51 ? 133 : 0;
// 방 눕기 자세 (room2d HEAD_Y · HIP_Y, 큰 그림 틀 좌표): HEAD_Y 가 베개 자리에 놓이고, HIP_Y 아래는 이불 밑이라 안 그림
//   12/24 1팀 시트(a51-tags/402-bed-lie-off-on.png): 173 · 650 은 머리가 작아 베개보다 아래 · 상의가 조금만 보임
//   → 머리 꼭대기 ↔ HEAD_Y 사이를 지금 인형과 같게 (196→330 = 134px → 63+134 = 197), 허리는 상의 밑단(650) 조금 아래 치마 위쪽 700 까지 보이게
export const A51_HEAD_Y = A51 ? 197 : 330, A51_HIP_Y = A51 ? 700 : 905;
// 기본 니트 레그워머를 함께 보여 주는 신발 (제작자 12/29, paperdoll51 · 옷가게가 같이 씀)
export const WARMER_SHOES51 = new Set(['maryjane_platform', 'chunky_sneakers', 'fur_ugg']);
// 위 규칙을 따르는 레그워머 (12/31: 니트에만 있던 것을 털 레그워머 3종에도)
export const WARMERS51 = new Set(['leg_warmer_knit', 'xmas_fur_warmer', 'fur_warmer', 'fur_warmer_lux']);
// 루즈삭스를 함께 보여 주는 신발 (12/31): 낮은 신발 위에 덮임. 부츠를 신으면 레그워머처럼 숨김
export const SOCK_SHOES51 = new Set([...WARMER_SHOES51, 'heart_heels', 'ribbon_loafer', 'clear_heels']);
// 이 다리 옷이 이 신발과 함께 보이는지
export const legsWith51 = (legs, shoes) => !shoes || (WARMERS51.has(legs) ? WARMER_SHOES51.has(shoes) : legs === 'loose_socks' ? SOCK_SHOES51.has(shoes) : true);
