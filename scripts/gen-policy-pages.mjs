// 앱스토어용 공개 페이지: public/privacy.html (약관·운영 정책·개인정보) + public/support.html (문의)
// 원문은 src/policyText.js — 고치면 이 스크립트를 다시 돌린다: node scripts/gen-policy-pages.mjs
import { writeFileSync } from 'node:fs';
import { POLICY, POLICY_DATE } from '../src/policyText.js';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SUPPORT_EMAIL = 'dragonforce.help@gmail.com';
const page = (title, body) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · 갸루 빌리지</title>
<style>body{margin:0;background:#120811;color:#f6e9f2;font:16px/1.7 -apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif}main{max-width:720px;margin:0 auto;padding:32px 20px 64px}h1{color:#ff4fa3;font-size:26px;margin:0 0 4px}h2{color:#ff8cc6;font-size:19px;margin:28px 0 8px;border-bottom:1px solid #4a2340;padding-bottom:6px}ul{padding-left:20px}li{margin:6px 0}a{color:#ff8cc6}.sub{color:#bba3b5;font-size:14px}</style></head><body><main>${body}</main></body></html>`;
const sections = POLICY.map(([h, items]) => `<h2>${esc(h)}</h2><ul>${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`).join('');
writeFileSync('public/privacy.html', page('이용약관·개인정보 처리방침', `<h1>갸루 빌리지 이용약관·운영 정책·개인정보 처리방침</h1><p class="sub">시행일 ${POLICY_DATE}</p>${sections}<h2>📮 이메일 문의</h2><ul><li><a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a></li></ul>`));
writeFileSync('public/support.html', page('고객 지원', `<h1>갸루 빌리지 고객 지원</h1><p class="sub">내 방을 꾸미고 친구와 놀러 다니는 소셜 꾸미기 게임</p><h2>💌 문의하기</h2><ul><li>게임 안: 친구 목록 맨 위 <b>공식 갸루</b>에게 DM으로 문의·이의 신청을 보내 주세요.</li><li>이메일: <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> (보통 1~2일 안에 답장해요)</li></ul><h2>🙋 자주 묻는 질문</h2><ul><li><b>계정을 지우고 싶어요</b> — ⚙️ 설정 › 내 계정 › [회원 탈퇴]에서 바로 지울 수 있어요.</li><li><b>불쾌한 메시지를 받았어요</b> — 메시지나 사용자를 길게 눌러 [🚨 신고], [🚫 차단] 해 주세요. 운영자가 보통 24시간 안에 확인해요.</li><li><b>제재를 받았어요</b> — ⚙️ 설정 › 제재·이의 신청에서 이유를 보고 이의 신청할 수 있어요.</li></ul><p><a href="./privacy.html">이용약관·운영 정책·개인정보 처리방침 보기</a></p>`));
console.log('ok');
