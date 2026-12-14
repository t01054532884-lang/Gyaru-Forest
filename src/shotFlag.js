// 📸 스토어 미리보기 스크린샷 '보여주기 장면' 켜기 조건 (2팀 12/14 — 1팀 장면도 같이 씀)
// ?shot=<이름> — test·admin·개발 서버에서만. 메인(gyaru-forest.pages.dev)·iOS 앱·토스판에서는 늘 꺼짐(null)
// 장면은 가짜 데모 데이터를 화면에만 띄워요 (서버 저장·전송 없음). 2팀: dm · story · story-view (shotMode.js)
import { IOS_APP, TOSS_APP } from './platform.js';

function shotName() {
  if (typeof location === 'undefined' || IOS_APP || TOSS_APP) return null;
  const name = new URLSearchParams(location.search).get('shot');
  if (!name || !/^[a-z0-9-]{1,24}$/.test(name)) return null;
  const h = location.hostname;
  const ok = import.meta.env.DEV || h === 'localhost' || h === '127.0.0.1' || h.startsWith('test.') || h.includes('admin');
  return ok ? name : null;
}
export const SHOT = shotName();
