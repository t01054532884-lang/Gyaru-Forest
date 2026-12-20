# 처음 방(ribbon_pink) 그림 고침 — 12/21 관리자 피드백

파일 이름·크기·기준점은 그대로 → 코드·등록 변경 없음.

| 파일 | 크기 | 바뀐 것 |
|---|---|---|
| public/room2d/room-shell-ribbon-pink.webp / -10 / -12 | 1024² · 1280² · 1536² | 웨인스코팅 양쪽 벽 같은 높이·같은 패널(리본 가운데), 모서리에서 딱 만남 · 문틀 두께 일정(12px) · 액자 6개 같은 크기·같은 간격·은색 테두리·얇은 그림자(벽 원근 따라) · 마루 판자 폭 32px 일정 + 이음매 엇갈림 · 하트 네온 주변 벽에 핑크 빛 · 창문 안쪽 깊이 그림자 · 12칸은 옛 그림이 좌표보다 아래까지 그려져 있던 바닥 띠를 마루로 |
| public/room2d/props/bed_heart.webp | 456×411 | 대칭 직사각 틀, 다리 바닥에 닿음, 매트리스·틀 경계선, 호피 담요는 천처럼 덮이고 모서리 접힘·그림자 (GPT Image 2.6 1장, 1 크레딧) |
| public/room2d/props/rug_heart.webp | 440×267 | 아래로 두께 4px(옆면) + 부드러운 그림자 |

- 원본: `before/`
- 도구: `tools/shell-fix.cjs`(방 껍데기, 0 크레딧), `tools/rect.cjs`(벽·바닥 펼쳐 보기), `tools/rug-fix.cjs`, `tools/sheet.cjs`(360×640 시트)
- 시트: `sheets/room-8-before-after-360x640.png`, `room-8-wall-before-after-360x640.png`, `props-before-after-360x640.png`
  - 방 시트의 소품 위치·크기는 room2d 앵커 공식 근사라 실제 화면과 약간 다를 수 있음
- 못 한 것: 커튼 봉과 주름 연결(4번 일부) — 그림 새로 그려야 해서 이번엔 손대지 않음
