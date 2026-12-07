// 📲 앱인토스(토스) 전용: 친구 초대 링크를 토스 안에서 열리는 링크로 만들고 토스 공유 창으로 보냄
// 웹 주소(외부 링크)를 쓰면 앱인토스 정책 위반 → intoss://gyaru-village?friend=<코드> 를 Share.createLink 로 바꿈
// 토스 판에서만 동적 import 로 불러옴 (웹·iOS 번들에는 안 들어가게)
import { Share, getSchemeUri } from '@apps-in-toss/web-framework';

export const TOSS_APP = 'gyaru-village';

export async function tossFriendLink(code) {
  return Share.createLink({ path: `intoss://${TOSS_APP}?friend=${encodeURIComponent(code)}` });
}
export async function tossShareText(message) {
  await Share.sendMessage({ message });
}
// 토스로 처음 들어올 때 쓴 스킴 주소 (intoss://gyaru-village?friend=...) — 웹뷰 주소에 쿼리가 안 붙는 경우 대비
export function tossEntryParams() {
  try {
    const u = getSchemeUri();
    const q = u && u.indexOf('?') >= 0 ? u.slice(u.indexOf('?') + 1) : '';
    return new URLSearchParams(q);
  } catch {
    return new URLSearchParams();
  }
}
