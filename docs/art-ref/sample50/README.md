# 기획 50 4장 견본 — 가방 1 · 프리미엄 소품 1 (12/22, 생성 0 크레딧)

힉스필드 잔액이 3.45라 생성하지 않고, SVG로 직접 그리거나 기존 그림을 바꿔 만들었어요. 아직 **등록 전**이라 public/ 에 넣지 않았고 코드·등록 목록도 그대로예요.

## ① 에나멜 미니 숄더백 `enamel_mini_shoulder` (hand 칸) — SVG로 직접 그림
- `doll/hand-enamel_mini_shoulder_{mask,fixed,skin,erase,back_mask,back_fixed}.png` (1024×1536, 다른 가방과 같은 칸 규칙)
  - mask = 회색 명암 → 게임이 고른 색을 곱함 (검정·핫핑크·흰 다 됨)
  - fixed = 선(#542b29) · 은색 큰 버클 · D고리 · 하트 참(은 + 핫핑크 큐빅) · 에나멜 흰 반사 줄
  - 뒤 = 앞 그림을 좌우로 뒤집고, 덮개와 버클은 뺐어요 (등 쪽이라 안 보임)
- 도구 `tools/bag-enamel.cjs <outDir>`
- 시트
  - `sheets/bag-enamel-vs-existing.jpg`: 기존 체인백·하트 미니백·퍼백과 진짜 renderDoll 비교 (앞·뒤 + 확대)
  - `sheets/bag-enamel-grid-black.jpg`: 헤어 × 피부 전체 조합
- 등록할 때: 3팀이 `hand` 목록 + REAL hand 경로를 추가하고 1팀이 카탈로그 SQL을 써요. 색 후보 제안은 `['#1c1018','#ff3d9a','#ffffff']`예요.

## ② 전구 거울 화장대 (검정 × 핫핑크) — 기존 neon_vanity 그림을 다시 칠함
- `props/vanity_bulb_black.webp` (353×442, neon_vanity 와 같은 크기 → anchor [177,438], 칸 [2,1] 그대로 써도 됨)
  - 몸통·거울 틀 = 검정 래커, 윗면 = 핫핑크 에나멜, 손잡이 = 은색, 거울 = 은색 + 핑크 비침, 전구 둘레 핑크 빛
  - 윗면 화장품 더미 = 기존 소품 그림(nail_trio·palette·lipstick_trio·perfume_tray)을 줄여서 얹음
- 도구 `tools/vanity-black.cjs <neon_vanity.webp> <out.webp>`, `tools/room-sheet.cjs`
- 시트
  - `sheets/vanity-bulb-black-vs-existing.png`: 기존 화장대 3종과 원래 크기로 나란히
  - `sheets/vanity-bulb-black-in-room.png`: 8칸 방 앞·뒤집기. 위치·크기는 room2d 앵커 공식 근사예요.
- 방향: 바탕 그림(neon_vanity)처럼 뒷모습 그림이 없어서 **2방향(앞·뒤집기)**만 돼요. 4방향이 필요하면 뒷모습을 따로 그려야 해요.

## QA
- `qa-50.html`: dev 서버에서 열고 콘솔에서 `await cmp()` / `await grid('#ff3d9a')`를 실행해요. chain_bag 자리에 새 가방을 끼워 진짜 renderDoll로 그려요.
