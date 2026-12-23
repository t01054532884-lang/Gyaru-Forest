# 51 새 기본 얼굴 연결 (3팀 12/24)

관리자팀 요청: 통과한 새 기본 얼굴(face/doll2)을 test 에 연결함. **A51 이 켜질 때만** 새 얼굴로 바뀜 (`?a51=1` · test/qa 주소). 꺼지면 지금과 같음.
그림 기준: 82979b8 + 그림 세션 고침 1f395aa (귀 위 이음매 · 좁은 얼굴형 턱 옆 점) + 7da7cde (얼굴형 baby · slim · heart · square 귀를 기본 귀로 얼굴 뒤에 붙임, hair_back) + cab733a (기본 얼굴 귀와 턱선 사이 1px 틈). 고침이 더 올라오면 `doll51-build.cjs` 만 다시 돌리면 됨.

## 바뀐 파일
| 파일 | 내용 |
|---|---|
| `docs/art-ref/avatar51/tools/doll51-build.cjs` | bun 의 얼굴·머리 층(hair_back · hair_front · face · blush · brows · lips · eyes_*)은 빼고 몸·옷만 씀. 얼굴·머리는 doll2 새 층으로 만듦. `public/doll51/nail/` 은 지우지 않음 |
| `public/doll51/` | 다시 만듦. **1,891KB, 파일 117개** (+ `layers51.json`). 전에는 1,912KB · 55개였음. 옛 얼굴·머리 층 21개는 지움. 네일 손 `nail/` 206KB 는 따로임 |
| `src/paperdoll51.js` | 새 쌓는 순서, 얼굴형·눈 id 짝, 눈썹·볼터치·립·렌즈 연결 |

## 쌓는 순서 (compose2.cjs 와 같음)
hair_back → 몸·옷 → `neck_<얼굴형>` → hair_behind → `face_base_<얼굴형>` → (얼굴 안 화장: 셰이딩 · 하이라이트 · 다른 볼터치 · 섀도 · 애굣살) → `blush_<얼굴형>` → hair_shade → nose → mouth → brows → 눈 → (눈 위 화장: 라인 · 속눈썹 · 점 · 스티커) → hair_front → eyes_over

- `eyes_over` 는 기본 눈일 때만 그림. 지금은 모든 머리 모양을 번헤어로 대신 그리므로 머리 조건은 따로 보지 않음.
- 눈은 흰자 → 눈동자 → 눈 선 순서로 그림. 눈동자는 `eyes_clip`(눈 뜬 칸) 안에만 그림. 렌즈 색이 있으면 눈동자를 mask × 렌즈색 → fixed → gloss 로 다시 칠함.

## 색 바꾸기
- doll2 층은 색이 칠해진 `_orig` 한 장뿐임. 그래서 빌드할 때 두 장으로 나눔:
  - **톤 마스크**(`_mask`): 바탕색 = 회색 200, 밝기 비율 그대로.
  - **선**(`_fixed`): 밝기가 바탕색의 45% 아래인 점, 원래 색 그대로.
- 게임에서는 지금 옷·몸과 같은 `ramp()` 로 칠함. 머리 선은 깊은 그늘 쪽으로 60% 섞음.
- 바탕색:
  - 머리 = `hair_front` 에 가장 많은 색 `#74344c`. hair_back · hair_behind · hair_front 가 이 바탕색 하나를 같이 써서, 머리색을 바꾸면 세 층이 같은 색이 됨.
  - 피부 = `face_base_default` 의 `#fc9c7c`. 얼굴 5장 · 목 5장이 같이 씀.
- 눈썹·입은 색을 바꿀 때만 다시 칠하고, 기본이면 원본 그대로 그림.

## 저장 id → 새 그림 (저장 값은 안 바꿈)
| 눈 (관리자팀 지정) | 새 그림 |
|---|---|
| normal | default |
| cat | cat |
| clear | dolly |
| big | bigglam |
| droopy | sleepy |
| small | foxy |

- puppy 는 파일만 있고 쓰지 않음.

| 얼굴형 (관리자팀 확정 12/24) | 새 그림 |
|---|---|
| round 동글 (기본) | default |
| oval 계란형 | baby |
| vline V라인 | heart |
| long 긴 얼굴 | slim |
| square 각진 | square |

- 짝은 `paperdoll51.js` 의 `SHAPE51` 한 곳에서 바꾸면 됨.

## 기능 확인
| 기능 | 결과 |
|---|---|
| 피부색 5 | 얼굴 · 목 · 몸 · 귀가 같은 색 |
| 머리색 | 세 층이 같은 색 (`face51-hair`, `face51-hair-ear`) |
| 렌즈 | 눈 6종 모두 색이 바뀌고 눈 뜬 칸 밖으로 나가지 않음 |
| 볼터치 | 기본은 새 그림 `blush_<얼굴형>`. 끄기 = 안 그림. 다른 볼터치를 고르면 새 그림 대신 화장(drawFace)으로 그림 |
| 립 색 | 입을 그 색으로 다시 칠함 |
| 눈썹 | 아래 따로 적음 |

**눈썹**
- 기본 모양이면 새 그림 눈썹을 씀. 색이 바뀌면 그 색으로 칠하고, 진하기는 투명도로 보여 줌.
- 다른 모양(아치 등)이면 화장 눈썹으로 그림.
- 번헤어 앞머리가 눈썹을 덮어서 게임에서는 거의 안 보임 (compose2 와 같음). 그래서 앞머리를 뺀 확인 그림을 따로 만듦: `face51-brow-nobangs`.
- 눈썹 모양에는 '없음'이 없어서 끌 수 없음 (게임 규칙 그대로).

## 확인 그림 (이 폴더)
| 그림 | 내용 |
|---|---|
| `face51-skin-shape` | 피부 5색 × 얼굴형 5 |
| `face51-eyes-lens` | 눈 6종 × 렌즈 3색 (기본 · 스카이블루 · 로즈핑크) |
| `face51-hair` | 머리색 4가지, 머리 전체 |
| `face51-hair-ear` | 머리색 4가지 × 얼굴형 5, 귀 옆 2배 (7da7cde 그림) |
| `face51-ears-nohair` | 머리를 뺀 귀 · 턱, 얼굴형 5 (파란 바탕이 비치면 틈). 확인용 |
| `face51-functions` | 눈썹 · 볼터치 · 립 |
| `face51-brow-nobangs` | 앞머리를 뺀 눈썹 확인 (확인용이고 게임에서는 안 씀) |
| `face51-room-off-on` | 402×874 실제 화면, 방, 끔 / 켬 |
| `face51-village-off-on` | 마을 걷는 그림, 실제로 쓰는 384px (서기 · 왼발), 끔 / 켬 |
| `face51-profile-off-on` | 402×874 실제 화면, 프로필 카드, 끔 / 켬 |

- 그대로 둔 것: 표정 · 뒷모습 (그림 대기 중).
- 지금처럼 화면에 안 나오는 것: 렌즈 '디자인' 무늬. 1차 묶음부터 51 에서는 렌즈 색만 보임.
- 그림 관찰: 귀 뒤 · 번 둘레의 가는 머리 가닥은 원본에서도 머리 선 색으로만 그려져 있음. 그래서 밝은 머리색에서는 갈색 선으로 보임.

## 뒷모습 2층 (12/24, 관리자팀 요청)
통 그림 한 장(back_full) 대신 **바탕 → (옷 뒷그림) → 머리** 로 그림. A51 일 때만 이렇게 그림. 꺼지면 paperdoll.js 가 그대로라 지금과 같음 (확인: A51 false, doll51 요청 0).
- 그림: face/doll2 `back_base_orig.png` · `back_hair_orig.png` (545395b). 그림 세션이 같은 이름으로 다시 올리면 `doll51-build.cjs` 만 다시 돌림.
- `back_base` = 머리 없는 몸 한 장 (옷 · 레그워머 · 신발까지 그려져 있음). 빌드가 피부 점만 `back_base_mask`(톤, 피부색으로 칠함)로 떼고, 옷 · 선은 `back_base_rest`(원래 색)로 둠. 그래서 피부색을 바꾸면 피부만 바뀜.
- `back_hair` = 번헤어 뒤. 앞머리와 같은 머리 기준색 `#74344c` 로 톤을 나눠서, 머리색을 바꾸면 앞 · 뒤가 같은 색이 됨.
- 머리 id 별: doll2 에 `back_hair_<hairStyle>_orig.png` 가 생기면 빌드가 `back.hair.<id>` 로 넣고, 게임이 그 머리에 자동으로 씀. 없으면 `back_hair`(번헤어 뒤). (twin 을 임시로 넣어 `back_hair_twin_*` 를 부르는 것까지 확인함)
- 옷 자리: `back_body_orig.png`(옷 없는 뒷몸)가 오면 back_base 대신 씀. 그 위에 `back_<몸 층 이름>_orig.png`(예: back_tee · back_skirt · back_legwarmer · back_shoes)를 앞모습과 같은 보이기 규칙으로 얹음. 옷 뒷그림 색 바꾸기는 그림이 오면 붙임.
- 알아 둘 것: back_body 가 오기 전에는 바탕에 그려진 옷(흰 티 · 치마 · 핑크 레그워머 · 신발)이 그대로 나와서, 앞모습 옷과 다를 수 있음 (전과 같음).
- `public/doll51/back_full.webp`: 게임은 이제 안 씀. 그림 세션 `face/v2/backbase.cjs` 가 이 파일을 읽어서 빌드가 계속 만듦. backbase.cjs 가 `gpt/02-back-fit.webp` 를 읽게 바뀌면 지워도 됨 (552KB).
- 시트: `back51-hair-skin` (머리색 5 × 피부 5, 큰 그림 = 프로필 전신 · 뒷모습 보기와 같은 그림), `back51-village` (마을 걷는 그림 256 — 뒷모습 서기 · 왼발 · 오른발 + 앞모습 비교).

## 나중 할 일
- 고친 뒷그림(귀 틈 · 톱니 선 · 번 크기)이 오면 다시 빌드하고 시트를 다시 만듦.
- 머리 · 옷 뒷그림이 오면 마을에서 머리 · 옷마다 자기 뒷모습이 나오는지 확인.
