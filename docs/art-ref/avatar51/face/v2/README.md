# 얼굴 v2 — 부품마다 온전한 한 장 (12/24 관리자 지시)

01-a 는 자리 · 비율 · 선 굵기 · 색 기준으로만 씀. 결과는 `../doll2/<이름>_orig.png` (1024×1536 인형 좌표).

| 파일 | 하는 일 |
|---|---|
| `faces.cjs` | 맨얼굴 `face_base_{default,baby,slim,heart,square}` — 07 머리 윤곽(볼록 껍질) · 08 얼굴형 열, 4배 크기 SVG 곡선(선 5.6px) → lanczos 축소, 귀는 07 |
| `from01a.cjs` | **기본 얼굴(12/24 2차 지시)**: 01-a 에서 그대로 따기 → `hair_front`(앞머리 + 옆 가닥, 날개 · 속눈썹에 가린 곳은 위아래 결로 메움, 이마 쪽 피부로 잡힌 머리 · 앞머리 끝 이어 붙임, 가닥 안쪽 선 포함) · `hair_behind`(얼굴 다각형에 닿는 가닥에서 이어진 것 말고 귀 쪽 고리, 가로로 자르지 않음) · `hair_back`(01-a 얼굴 선 안 + 3px, 귀 아랫줄 위 + 가닥 가장자리 뒤, 머리색) · `hair_shade`(이마 머리 그늘, 피부색 점의 어두움을 흐려 펼침) · `eyes_default`(날개 · 위아래 속눈썹 · 쌍꺼풀 통째, 피부는 색 차이로 투명) · `eyes_over`(앞머리 · 옆 가닥 위로 나온 속눈썹 · 날개) · `brows`(07 눈썹 모양을 01-a 보이는 눈썹 조각에 좌우 따로 맞추고 01-a 눈썹 색) · `nose` · `mouth` |
| `features.cjs` | 07 의 `eyes_07`(+눈썹) · `nose_07` · `mouth_07` (다른 눈 고르기용) · `blush`(가중 흐림) |
| `expr2.cjs` | 05-06-12 표정 `expr_{wink,laugh,panic,heart}` — 같은 방법, 눈은 한쪽씩 새 눈동자 자리로, 시트 머리에 잘린 눈꼬리는 끝을 가늘게 |
| `hair2.cjs` | (은퇴) 시트 번헤어 옮기기 — 기본 머리는 from01a 가 만듦. 다시 돌리면 덮어쓰므로 `--force` 없이는 안 돌아감 |
| `neck.cjs` | `neck_<얼굴형>`: 맨피부 목 + 옆선 + 턱 밑 둥근 그늘(티 안 살색 점 덮음) |
| `compose2.cjs` | 쌓기: 뒷머리 → 몸 · 옷(bun) → 목 → 귀 뒤 머리 → 맨얼굴(귀) → 볼터치(선 안 피부만) → 이마 머리 그늘 → 코 → 입 → 눈썹 → 눈(기본) → 앞머리 · 옆 가닥 → 머리 위 속눈썹(eyes_over). 옵션 `eyes:'07'`(07 눈 · 눈썹, eyes_over 없음), `hair:false`(머리 뺌) |
| `sheet2.cjs` | 검수 시트 `../../sheets/face-v2.png` (기본 · 베이비 · 슬림 · 윙크, 3배) |
| `sheet3.cjs` | 나란히 시트 `../../sheets/face-v2-side.png` (왼쪽 01-a · 오른쪽 v2, 5형, 3배) |
| `sheet4.cjs` | 기본 얼굴 검수 `../../sheets/face-v2-default.png`: 01-a | v2 | 색 차이(3배) · 왼쪽 눈꼬리 + 옆 가닥 + 귀 7배 · 머리 뺀 얼굴 · 07 눈(머리 있음 / 뺌). 얼굴 칸 평균 색 차이 출력 |
| `side.cjs` | 빠른 나란히 미리보기(작업용) |
| `check2.cjs` | 기준 검사 → `../work/v2-check.json` (윤곽 겹침 · 선 굵기 · 떨어진 점) |

설정은 `../config.json` 의 `v2*`, `fit07`, `expr` 키. 실행 순서: faces → features → from01a → expr2 → neck → sheet4 (· sheet2 · sheet3 · check2). from01a 설정은 `v2From01a`.
