// 빌드 전 확인: 이모지 표가 올바른 JSON 이고 그림 파일이 다 있는지 (12/23 충돌 표시가 main 에 올라간 일 뒤로 — 관리자팀)
import fs from 'fs';
const { map } = JSON.parse(fs.readFileSync('public/icons/emoji-map.json', 'utf8'));
const bad = Object.entries(map).filter(([, v]) => !fs.existsSync('public' + v));
if (bad.length) {
  console.error('emoji-map: 없는 그림', bad);
  process.exit(1);
}
console.log('emoji-map ok', Object.keys(map).length);
