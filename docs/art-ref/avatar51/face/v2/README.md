# 얼굴 v2 — 부품마다 온전한 한 장 (12/24 관리자 지시)

01-a 는 자리 · 비율 · 선 굵기 · 색 기준으로만 씀. 결과는 `../doll2/<이름>_orig.png` (1024×1536 인형 좌표).

| 파일 | 하는 일 |
|---|---|
| `faces.cjs` | 맨얼굴 `face_base_{default,baby,slim,heart,square}` — 07 머리 윤곽(볼록 껍질) · 08 얼굴형 열, 4배 크기 SVG 곡선(선 5.6px) → lanczos 축소, 귀는 07 |
| `features.cjs` | 07 의 눈(+눈썹) `eyes` · `nose` · `mouth` — 둘레 피부와의 색 거리로 부드러운 알파, 닫힌 구멍 메움, 40px 미만 조각 지움 · `blush` 따로(가중 흐림) |
| `expr2.cjs` | 05-06-12 표정 `expr_{wink,laugh,panic,heart}` — 같은 방법, 눈은 한쪽씩 새 눈동자 자리로, 시트 머리에 잘린 눈꼬리는 끝을 가늘게 |
| `hair2.cjs` | 05-06-12 번헤어 → `hair_front`(앞머리 + 옆 가닥) · `hair_behind`(귀 뒤 고리) · `hair_back`. 옆 가닥은 01-a 자리(가운데에서 112~142)로 부드럽게 옮김, 뒷머리 끝은 귀 뒤로 둥글게, 가장자리는 머리 선 색 |
| `wing.cjs` | 07 눈 끊긴 눈꼬리를 01-a 날개 끝까지 그린 날개로 → `eyes` · `eyes_wing`(옆머리 위) |
| `neck.cjs` | `neck_<얼굴형>`: 맨피부 목 + 옆선 + 턱 밑 둥근 그늘(티 안 살색 점 덮음) |
| `compose2.cjs` | 쌓기: 뒷머리 → 몸 · 옷(bun) → 목 → 귀 뒤 머리 → 맨얼굴(귀) → 볼터치(선 안 피부만) → 코 · 입 → 눈 · 눈썹 → 앞머리 · 옆 가닥 → 눈꼬리 날개 |
| `sheet2.cjs` | 검수 시트 `../../sheets/face-v2.png` (기본 · 베이비 · 슬림 · 윙크, 3배) |
| `sheet3.cjs` | 나란히 시트 `../../sheets/face-v2-side.png` (왼쪽 01-a · 오른쪽 v2, 5형, 3배) |
| `side.cjs` | 빠른 나란히 미리보기(작업용) |
| `check2.cjs` | 기준 검사 → `../work/v2-check.json` (윤곽 겹침 · 선 굵기 · 떨어진 점) |

설정은 `../config.json` 의 `v2*`, `fit07`, `expr` 키. 실행 순서: faces → features → wing → expr2 → hair2 → neck → sheet2 · sheet3 → check2.
