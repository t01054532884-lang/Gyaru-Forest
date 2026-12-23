# 길 안내 화살표·목적지 핀 (12/23, 크레딧 0)
- `public/ui/guide-arrow.webp` 256² 투명 · 바닥에 눕혀 쓰는 화살표, **위 = 앞**. 핫핑크 에나멜 + 블랙 선 + 실버 안쪽 테, 큐빅 5개, 몸통에 블랙 리본·실버 하트
- `public/ui/guide-pin.webp` 256² 투명 · 목적지 위에 뜨는 하트 핀, **아래 뾰족한 끝 = 목적지**. 같은 에나멜·실버 테, 가운데 블랙 원 안 핫핑크 하트, 위에 블랙 리본
- 둘 다 바깥에 흰 테두리 + 블랙 선 → 분홍 보도·검은 도로·흰 횡단보도 모두에서 또렷함
- 시트 `sheets/guide-sheet.png` (세 바닥 × 48·72·110px)
- 다시 만들기: `node tools/guide.cjs` → `node tools/sheet.cjs sheets/guide-sheet.png`
