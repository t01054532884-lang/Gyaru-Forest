# 51 시범 한 벌 (look1) — 4-style-intro 핑크 트윈테일 기준, 자체 제작 SVG (크레딧 0)
기획: `docs/plan/51-아바타-리디자인.md` 5장. 옛 1024×1536 캔버스 좌표로 그림(3팀 변형 틀을 같이 통과하게). `public/doll` 은 안 건드림.

## 파일 (`doll/`)
| 파일 | 내용 | 게임에서 |
|---|---|---|
| head_mask / head_fixed | 갸름·뾰족 턱 얼굴형(턱 끝 511,684) + 작은 귀 + 가는 목(489~533) · 음영은 mask 회색 | 피부색 곱하기 / 선 |
| eyes_clip · eyes_white · eyes_fixed · eyes_skin | 반쯤 감긴 눈(윗눈꺼풀 거의 수평, 홍채 위 약 1/4), 윙 아이라인, 반짝임(흰색 알파 1) · 스모키 그늘 | 시안 4와 같은 4장 구성 |
| eyes_lash | 속눈썹 — **앞머리 위**에 그림 (기준 그림처럼 앞머리에 겹침) | 3팀: 앞머리 위 레이어 필요 |
| brows_fixed | 가는 눈썹 — 미리보기는 앞머리 위에 알파 0.65 | 3팀: 눈썹 코드 대신/위치 |
| iris.json | 미리보기 홍채 원 (606,512)/(416,512) r 38.5 | 게임은 코드 홍채 |
| hair-twin_back_mask/fixed | 머리 뒤 + 트윈테일(웨이브 다발 5개 × 2) | 머리색 곱하기 / 선·윤기 |
| hair-twin_front_mask/fixed | 일자 앞머리(가는 V 틈) · 정수리 윤기 띠 · 옆 가닥 · 검정 리본(fixed, 고정색) | 머리색 곱하기 / 선·윤기·리본 |
- 코·입은 시안 4 (`../doll/face-nose-button_*`, `face-lips-full_*`)

## 도구 (`tools/`, NODE_PATH = garu-forest/server/node_modules)
- `face.cjs` · `hair.cjs` → doll/ 다시 그림
- `compose.cjs` → 미리보기 합성(게임 코드 안 씀): 옛 몸은 머리 위쪽(y<704)을 지우고 씀, k·legs 는 3팀 headscale 과 같은 방식
- `sheetmid.cjs` → `../sheets/look1-mid.png` (얼굴·머리 중간 시트)
- `grid.cjs` → 좌표 격자 보기
