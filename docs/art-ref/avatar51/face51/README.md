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

## 뒷모습 층 (12/24, 관리자팀 요청 · 그림 6078ca5 마감판)
통 그림 한 장 대신 **바탕 → (옷 뒷그림) → 머리** 로 그림. A51 일 때만 이렇게 그림. 꺼지면 paperdoll.js 가 그대로라 지금과 같음 (확인: A51 false, doll51 요청 0).
- 그림: face/doll2 `back_base` · `back_body` · `back_hair` (_orig.png). 그림이 같은 이름으로 바뀌면 `doll51-build.cjs` 만 다시 돌림.
- `back_base` = 머리 없는 몸 한 장 (흰 티 · 치마 · 레그워머 · 신발까지 그려져 있음, 신발 밑 1517). 빌드가 피부 점만 `_mask`(톤, 피부색으로 칠함)로 떼고 옷 · 선은 `_rest`(원래 색)로 둠 → 피부색을 바꾸면 피부만 바뀜.
- `back_body` = 옷 없는 뒷몸 (회색 속옷 · 손까지 그려져 있음, 맨발 발바닥 1425 = 앞 맨몸과 같음). 피부 나누기는 같음.
  - **쓰는 조건:** 보이는 옷 · 신발 층(tee · skirt · legwarmer · shoes · 장식)이 모두 `back_<층 이름>` 뒷그림을 가졌을 때만 씀. 하나라도 없으면 back_base. 벗은 뒷모습이 나오지 않게 하려는 것. body · toenail · innerwear · nails 는 back_body 에 이미 있어서 조건에서 뺌.
  - 지금 옷 뒷그림이 없어서 back_body 는 맨몸(bare, 속옷만)일 때만 나옴. 신발 뒷그림이 오면 신발 신었을 때 밑을 1517 로 맞춤.
- `back_<층 이름>_orig.png` (예: back_tee · back_skirt · back_legwarmer · back_shoes) = 옷 뒷그림. 오면 빌드가 `back.wear` 에 넣고, 게임이 back_body 위에 앞모습과 같은 보이기 규칙으로 얹음. 옷 뒷그림 색 바꾸기는 그림이 오면 붙임.
- `back_hair` = 번헤어 뒤. 앞머리와 같은 머리 기준색 `#74344c` 로 톤을 나눠서, 머리색을 바꾸면 앞 · 뒤가 같은 색이 됨.
- 머리 id 별: `back_hair_<hairStyle>_orig.png` 가 생기면 `back.hair.<id>` 로 들어가 그 머리에 자동으로 씀. 없으면 back_hair. (twin 을 임시로 넣어 `back_hair_twin_*` 를 부르는 것까지 확인함)
- 옛 통 그림 `back_full.webp` 은 뺌 (그림 세션 도구가 이제 gpt/02-back-fit.webp 를 직접 읽음).
- 시트: `back51-hair-skin` (머리색 5 × 피부 5, 큰 그림 = 프로필 전신 · 뒷모습 보기와 같은 그림), `back51-village` (마을 걷는 그림 256 — 서기 · 왼발 · 오른발 + 앞모습), `back51-body-rule` (back_base / back_body 고르기 · 발 높이).

## 표정 (12/24, 관리자팀 요청)
게임 표정 버튼 · 저장 id 는 그대로 (기본 basic · 웃음 smile · 윙크 wink). 짝은 `paperdoll51.js` 의 `EXPR51`.
| 게임 id | 새 그림 | 그리는 법 |
|---|---|---|
| basic 기본 | 기본 얼굴 | 그대로 |
| smile 웃음 | 활짝 (expr_laugh) | 눈 = `expr_laugh_eyes`(감은 눈 둘), 입 = `expr_laugh_mouth`(벌린 입). 감은 눈이라 라인 · 속눈썹 화장 · eyes_over 는 안 그림 |
| wink 윙크 | 윙크 (expr_wink) | 그림 왼쪽 눈 = 고른 눈 모양 · 렌즈 색 · 눈 화장 그대로, 오른쪽 = `expr_wink_eyes` 의 감은 눈. 입은 기본 입 (립 색 그대로) |
- 짝이 없는 것: **메롱(expr_tongue) · 심쿵(expr_heart)** — 게임에 표정 id · 버튼이 없음. 그림(eyes · mouth · hearts)은 빌드에 넣어 두었고, id 가 생기면 `EXPR51` 에 한 줄 + 그리는 법만 붙이면 됨. expr_panic 도 같음.
- 눈 쪽(감은 눈 포함)은 모두 `eyeFit`(눈마다 제자리 0.87배)를 거침. 윙크는 eyeFit 를 한쪽만 (half L/R).
- 활짝 입은 원본 색 그대로 (립 색을 바꿔도 벌린 입은 안 바뀜).
- 시트: `expr51-eyes` (표정 3 × 눈 6, 렌즈 스카이블루), `expr51-lens-makeup` (표정 × 렌즈 3 · 눈 화장).

## 판 번호 (12/24)
- `doll51-build.cjs` · `nail51-build.cjs` 가 그림 파일마다 내용 sha1 앞 8자리를 json 의 `v` 에 넣음 (`layers51.json`, `nail/nail51.json`).
- 게임은 json 을 `cache: 'no-cache'` 로 받고, 그림은 `파일?v=<해시>` 로 부름. 그림이 바뀌면 주소가 바뀌어서, 배포 직후 새 json 과 옛 그림이 섞이지 않음.
- 그림이 같으면 해시도 같아서, 다시 빌드해도 캐시는 그대로 씀.

## 새 머리 연결 준비 (12/24, H1~H6)
코드만 준비됨. **그림은 아직 public/doll51 에 안 묶음** (30ed4d3 바깥선 불합격, 그림 세션이 다시 그리는 중).
- 짝 표: face/v2/README.md 맨 아래 (hime · high_pony · side_wave · two_side_up · wolf · mori_curl). 저장 id = HAIR_STYLES id 그대로.
- 빌드: `hair_front_<id>` · `hair_back_<id>` 는 톤 나눔(바탕 HAIR0, 히메만 선 기준 62%), `hair_shade_<id>` 는 그대로, `back_hair_<id>` 는 뒷모습. 뒷머리 정규식 `[a-z0-9_]+` 로 고침.
- **묶는 법:** `doll51-build.cjs` 의 `HAIR51_READY` 에 검수 통과한 id 를 넣고 다시 빌드. 시험만 할 때는 `HAIR51=all` (또는 `HAIR51=hime,wolf`) 로 실행하고, 끝나면 그냥 다시 빌드해서 되돌림.
- 게임: `hair_front_<hairStyle>` 이 빌드에 있으면 그 머리의 hair_back_<id> → … → hair_shade_<id> → … → hair_front_<id> 로 그리고, 기본 hair_behind · hair_back · eyes_over 는 안 그림. 없는 머리는 지금처럼 번헤어.
- 크기: 6개를 다 묶으면 doll51 이 약 2.0MB → 4.1MB.
- 시험 시트 `hair51-test` (30ed4d3 그림, 기본 + 6개 × 금발 · 블랙/피부 5 · 뒷모습).

## 속눈썹 · 아이라인을 51 눈에 맞춤 (12/24)
- 원인: 51 화장(drawFace)이 눈 자리 없이 그려져서, 옛 코드 눈(둥근 42×52) 곡선을 따라감 → 51 눈보다 위 · 밖으로 막대처럼 튐.
- 고침: `doll51-build` 가 눈 모양마다 눈 뜬 칸(eyes51/<set>/eyes_clip)의 윗 · 아래 가장자리 15점(눈 앞머리 → 눈꼬리)을 `eyes[set].lids` 에 넣음. 게임(`eyeGeo51`)이 얼굴 좌표로 바꿔 눈 화장(섀도 · 애교살 · 라인 · 속눈썹)에 `opts.eye` 로 넘김 → face.js 의 눈꺼풀 곡선(lids) 그리기를 그대로 씀. 눈 줄이기(eyeFit)는 그림 눈과 같이 거침.
- 시트: `lash51-before` / `lash51-after` (속눈썹 8 · 라인 7 × 기본 · cat · sleepy), `lash51-zoom` (2.2배, 피부 #8a5533, 기본 · sleepy · dolly · foxy).
- 남은 것: 그래픽(빈 윙) 라인은 이제 자리는 맞지만 가늘어서 잘 안 보임. 더 굵고 진한 모양이 필요하면 그림(눈 모양마다 윙 한 장)이 있으면 좋음.

## 머리 H1~H6 · 옷 C1~C8 · 기본 옷 A 묶음 (12/24)
- 머리: `doll51-build` HAIR51_READY 6개 (ec727bf). 시트 `hair51-bundle` · `hair51-neck`.
- 옷: WEAR51_READY 20개 = 기본 옷 A 4(tee · skirt · leg_warmer_knit · maryjane_platform) + C1~C8 16벌. 파일 `w_<그림>_*` (앞) · `wb_<그림>_*` (뒤), json `wear`(게임 id → kind · layer · parts · back · backParts · over · accent · fixedColor) · `wl`(층 자리).
- 게임(`paperdoll51.js bodySteps51`): 몸 · 발톱 · 속옷 · 손톱 → 양말 · 워머 → 신발 → 덧신는 워머(over = fur_warmer) → 하의 → 상의, 원피스는 하의 · 상의 대신. 기본 레그워머 A 는 신발 입구가 덮음(51 에서만, avatar.js overShoe 와 다름). 그림 없는 옷은 같은 칸의 A 로.
- 색 고정 층(하트 프린트 · 지퍼 · 체인 · 훅 · 아일릿 · 버클 · 참 · 진주 · 버클)은 그 옷 바로 위 원래 색. 밝은 옷색(밝기 > 200): 하트 프린트 → 핫핑크(#ff3d9a), 저지 흰 줄(마스크 회색 ≥ 232) → 핫핑크. 블랙 원피스는 색 안 바뀜.
- 뒷모습: 보이는 옷이 모두 뒷그림을 가지면 옷 없는 뒷몸(back_body) + 옷 뒷그림(같은 색). 신발 신으면 앞과 같은 높이(전에는 6px 떴음).
- 시트: `wear51-each-1/2`(옷마다: 색1 · 흰색 · 검정+어두운 피부 · 뒤 · 뒤 흰색+어두운 · 걷기), `wear51-mix`(섞어 입기 11가지 × 앞 · 어두운 · 뒤 · 걷기 L · 걷기 R 뒤), `wear51-teeneck`(티 A 목 안쪽 2배).
- 속눈썹 v2(`face.js lashes51`, 51 눈에서만): 뿌리 = 굵은 윗선 바깥(빌드 lids.ln), 바깥 · 위로만, 색 = 눈선 색, 종류마다 가닥 수 · 길이 · 꼬리 각도 다르게. 시트 `lash51-v2`. 게임 크기에서 종류 차이는 아직 작음 → 그림 필요.
- 크기: doll51 약 11MB(옷 묶기 전 4MB). 옷 _orig 를 손실 webp 로 줄이는 것은 관리자 결정 뒤.

## 나중 할 일
- 옷 · 신발 뒷그림이 오면: 색 바꾸기 붙이기, 신발 밑 1517 맞추기, 마을에서 옷마다 자기 뒷모습이 나오는지 확인.
- 머리 뒷그림(back_hair_<id>)이 오면 마을에서 머리마다 자기 뒷모습이 나오는지 확인.
