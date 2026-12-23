# 아바타 51 얼굴 부품 (face/)

01-a(bun/) 위에 얼굴 부품을 갈아 끼우는 레이어. 그림 원본은 `../gpt/` (07-face, 08-faceshapes, 09-parts-sheet).
파일 꼴은 bun/doll 과 같음: `_orig`(기본 색 그대로) · `_mask`(회색 3단계, 색 바꿀 때) · `_gloss` · `_fixed`(선, 색 안 바뀜). 목록은 `doll/layers.json`.

## 다시 만들기
`node tools/run.cjs` (NODE_PATH 에 sharp 있는 garu-forest/server/node_modules). 숫자는 모두 `config.json`.

| 도구 | 하는 일 | 만드는 레이어 |
|---|---|---|
| base.cjs | 07 을 01-a 눈 · 코 · 입에 맞춰 줄임(fit07), 앞머리 밑 이마 · 눈썹 채움 | face_base(07 이마), face_fill(01-a 얼굴, 눈 · 입 · 코 자리 메움), brows_full(07 눈썹), bangs_edge(앞머리 끝 그림자 · 01-a 앞머리 틈 점), nose_default, eye_puppy_around, lip_default_around, eyes_tail |
| eyes.cjs | 09 눈 12칸 체크무늬 떼기 → 흰자 · 홍채 · 속눈썹 · 아이라인 · 쌍꺼풀 | eye_<퍼피|cats|dolly|bigglam|sleepy|foxy|puppy09>_<white|iris|lash|liner|lid> |
| mouth.cjs | 09 입술 5 · 코 4, 01-a 입 폭 47px · 코 폭에 맞춤, 코 그늘 연하게(noseSoft) | lip_<glossy|heart|cherry|sexy|lovely>, nose_<button|upturn|highbridge|dot> |
| shapes.cjs | 08 볼 · 턱 선 재서 01-a 얼굴을 늘이고 줄임(귀 가운데 y365 위는 그대로) | face_<baby|heart|square|slim>, face_<형>_blush |
| hair.cjs | 앞머리 끔용: hair_front 에서 앞머리만(머리선 반타원) 뺌 | hair_side |
| expr.cjs | 05-06-12 시트 표정 4개(윙크 · 웃음 · 당황 · 심쿵)에서 눈 · 눈썹 · 입만 떼어 눈은 한쪽씩 01-a 동공 자리, 입은 01-a 입 선 자리로 (배율 1.53 · 1.43 × featScale 0.92) | expr_<wink|laugh|panic|heart> |
| exprsheet.cjs | 표정 확대 시트 `../sheets/face-expr.png` | — |
| compose.cjs | 부품 골라 쌓기 + 색 바꾸기. 인자 없이 돌리면 기본과 01-a 차이 출력 | — |
| sheet.cjs | 시트 ① `../sheets/face-parts.png` | — |

## 쌓는 순서 (compose.cjs order)
face_base → (bun) hair_back · body · toenail · innerwear · nails → face_fill 또는 face_<형> → blush 또는 face_<형>_blush → brows_full → (앞머리 켬) bun brows → 코 → 입(기본은 lip_default_around + bun lips) → 눈(퍼피는 eye_puppy_around 먼저) lid · white · iris · liner · lash → (bun) 신발 · 레그워머 · 치마 · 티 → 앞머리 켬: bangs_edge + hair_front / 끔: hair_side

- 기본(퍼피 눈 · 01-a 입 · 코 · 퍼피 형 · 앞머리 켬) = 01-a: 평균 차이 0.66/255, 24 넘는 점 0.11% (눈 둘레 메운 자리 경계).
- 앞머리 끔 + 퍼피 → 09 퍼피 눈(eye_puppy09_*): 01-a 눈은 위 속눈썹이 앞머리에 잘려 있어서.
- 표정(expr)을 켜면 눈매 · 눈썹 · 입술 레이어 대신 expr_<이름>. 앞머리 켬일 때는 bangs_edge 위 · 앞머리 아래에 그림.
- 앞머리 틈 01-a 점: 앞머리 끝 4px 안은 bangs_edge, 나머지는 bangs_eye(퍼피일 때) / bangs_eye_clean(다른 눈 · 표정, 눈 선을 피부로 메운 것). 퍼피가 아닐 때는 face_soft 로 눈 자리 경계를 부드럽게.
- 색 이름: skin(body · face_*), hair(hair_*), lips(lips · lip_*), eyes_iris(eye_*_iris), 그 밖은 레이어 이름 그대로.

## 남은 약한 곳
- 표정 · 다른 눈매에서 01-a 눈꼬리 속눈썹이 덮고 있던 옆머리 가닥 안쪽 끝이 각지게 보임 → 번헤어 시트로 머리 경계를 고칠 때 같이 고침.
- 09 눈의 아래 속눈썹이 0.66배로 줄면 점처럼 보임(그림 그대로).
- 앞머리 끔의 머리선은 반타원으로 자른 것이라 머리끝 선이 단정하게 끊김. 새 번 머리 그림이 오면 그걸로 바꿈.
- 얼굴형 하트 · 슬림은 티 목선(y469)에 닿지 않게 턱 길이를 08 의 절반만 늘이고 y463 에서 멈춤.
