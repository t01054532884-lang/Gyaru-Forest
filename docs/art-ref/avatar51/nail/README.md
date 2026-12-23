# 네일 화면 손 (gpt/nail-hands.webp → 레이어)

`hands.cjs` 가 만듦. 모든 층은 원본과 같은 **1536×1024 투명 PNG**(같은 자리에 겹치면 됨).

| 파일 | 담는 것 | 칠하는 법 |
|---|---|---|
| `layers/hands_skin.png` | 두 손 피부 면 (회색 명암, 손톱 밑도 피부로 메움) | **회색 × 피부색 곱하기** (SPEC 의 skin 과 같음). 기본 피부 (252,161,128) 를 흰색 1.0 으로 둠 |
| `layers/hands_fixed.png` | 손 윤곽선 · 손가락 사이 선 + 손등 빛(흰 반투명) | 그린 색 그대로, skin 위에 |
| `layers/nail-{L,R}-{thumb,index,middle,ring,pinky}.png` | 손톱 10개, 손가락마다 따로. 가장자리는 4배 크기로 흐려 다시 줄인 부드러운 반투명 | 그린 분홍 그대로 · 또는 이 알파를 칸으로 네일 색/아트를 칠함. fixed 위에 |
| `layers/nails.json` | 손톱마다 가운데 (cx,cy) · 긴 축 각도(angleDeg, 이미지 x축 기준) · 길이 · 폭 · 칸 | 네일 모양 마스크 · 아트를 손톱에 맞춰 돌려 놓을 때 |

- L / R = 그림에서 왼쪽 손 / 오른쪽 손.
- 겹치는 순서: skin(× 피부색) → fixed → 손톱 10개.
- 검수 시트: `../sheets/nail-hands-skin5.png` — 원본 · 피부색 5종(src/avatar.js `SKIN`) · 손톱 10개 색 구분 · 3배 확대.
- 코드(face.js 네일 미리보기)에는 아직 안 붙임 — 붙이는 것은 3팀.
