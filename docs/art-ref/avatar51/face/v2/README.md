# 얼굴 v2 — 부품마다 온전한 한 장 (12/24 관리자 지시)

01-a 는 자리 · 비율 · 선 굵기 · 색 기준으로만 씀. 결과는 `../doll2/<이름>_orig.png` (1024×1536 인형 좌표).

| 파일 | 하는 일 |
|---|---|
| `faces.cjs` | 맨얼굴 `face_base_{default,baby,slim,heart,square}` — 07 머리 윤곽(볼록 껍질) · 08 얼굴형 열, 4배 크기 SVG 곡선(선 5.6px) → lanczos 축소, 귀는 07 |
| `hf0.cjs` | **기본 얼굴(12/24 3차, 지금 쓰는 판)**: 새 그림 `gpt/hf/H0-bun-front` 를 1024 폭으로 줄여(위 맞춤) 01-a 머리색으로 맞추고 → `hair_front` · `hair_behind`(귀를 덮는 안쪽 면 + 옆 가닥 바깥 선보다 바깥에서 귀를 덮는 머리, 줄마다 찾은 가닥 선을 중앙값으로 다듬음). `E0-eyes-default` 를 폭 300 으로 (360,313) → `eyes_default`(흰자 보랏빛 덜어 냄), 머리 위 날개 · 속눈썹 → `eyes_over`. 볼터치는 얼굴형마다 그 얼굴 안쪽 피부에만 → `blush_<얼굴형>`(원본 `blush_orig` 그대로). 귀 옆 경계는 옆 가닥 바깥 선을 곡선 하나로 정해 4배로 나누고(hair_behind 는 경계 안쪽으로 4px 겹쳐 이음매가 비치지 않게), 6px 머리 선은 귀가 보이는 높이에서만 그리고 위아래 끝은 가늘게 뺌. `hair_shade` 는 새 앞머리 알파를 3px 내려 흐린 그늘(얼굴 안쪽만). 설정 `hf0` |
| `browsmooth.cjs` | 눈썹 가장자리 곡선: 세로줄마다 가운데 · 두께를 이동 평균해 4배로 채워 줄임, 끝은 뾰족하게. 원본은 `brows_src_orig.png`(다시 돌려도 겹쳐 깎이지 않음). 설정 `browSmooth` |
| `eyefmt.cjs` | 눈 7종(기본 + 6종)을 게임 형식으로 → `doll2/eyes51/<set>/` 에 doll51 이름 그대로: `eyes_white_{orig,mask}` · `eyes_iris_{orig,mask,gloss,fixed}` · `eyes_line_orig` + `eyes_clip`. 홍채 = 밝은 아래쪽 덩어리 폭으로 잡은 원 ∩ 눈 뜬 칸. mask 가운데값 200. 쌓기: white → iris(mask × 렌즈색, clip 안) → fixed → gloss → line |
| `earfill_default.cjs` | 기본 얼굴은 귀 모양 · 자리 그대로, 귀와 턱선 사이 1~2px 틈만 메움: 줄마다 처음 나오는 불투명한 귀 점의 색으로 윤곽선 밑 4px 까지 밑칠을 얼굴 뒤에 깜. 원본 `face_base_default_src_orig.png` |
| `earfit.cjs` | 얼굴형 4종(slim · square · heart · baby)의 귀를 기본 얼굴의 온전한 왼귀로 바꿈(오른귀는 좌우 대칭). 귀가 붙는 자리 기울기를 그 얼굴 윤곽선에 맞춰 돌리고(slim 15° · heart 14° · square −4° · baby 0°), 붙는 자리 전부가 윤곽선 밑으로 4px 들어가게 옮겨 얼굴 뒤에 깜 → 귀와 턱 사이 틈 없음. 원본은 `face_base_<shape>_src_orig.png`. 설정 `earFit`. 검수 시트 `earsheet.cjs` → `sheets/face-v2-ears.png` |
| `hairback_trim.cjs` · `hairback_clean.cjs` | 좁은 얼굴형(slim · heart)에서 턱 옆에 드러나던 점 정리: 기본 얼굴에선 가려지고 다른 얼굴형에선 보이는 hair_back 을 지우고(원본 `hair_back_src_orig.png`), 턱 옆 칸의 1~2px 실선과 옆 가닥 밖으로 나온 뒷머리, slim · heart 귀 끝이 가닥 옆으로 삐져나온 2~3px 를 지움. hf0 다음에 돌림 |
| `exprA4.cjs` | 표정 4종(A4: 윙크 · 웃음 · 당황 · 심쿵) → `expr_<name>_orig.png`(눈 · 눈썹 · 입) + `expr_<name>_eyes_orig.png`(눈만). 당황 칸 두 홍채 → 기본 눈 자리(509.5 ± 61.5, y360), 홍채 넓이를 기본 눈에 맞춰 눈만 0.94배. 눈썹 · 입은 심쿵 칸 가운데를 기본 brows · mouth 가운데에 맞춤. 피부색 거리로 알파 · 피부 빼고 색 되돌림, 얼굴 윤곽선은 줄마다 따라가며 뺌. 설정 `exprA4`. 홍채 나누기: `node eyefmt.cjs expr_wink:expr_wink_eyes expr_panic:expr_panic_eyes` → `eyes51/expr_wink · expr_panic`(웃음은 감은 눈, 심쿵 하트 눈은 그대로). 시트 `exprsheet.cjs` → `sheets/face-v2-expr.png` |
| `exprmouth.cjs` | 표정 입(A5 시트): 윙크 = 기본 입, 활짝 = 벌린 D자 입 + 혀, 메롱 = 웃는 선 + 내민 혀(가운데 홈), 심쿵 = A4 웃는 입(윗니)을 폭 0.85 · 높이 0.72 로. 새 입은 SVG 4배 → 줄임. → `expr_<이름>_orig`(기본 눈썹 + 입), `expr_<이름>_mouth_orig` |
| `expreyes.cjs` | 표정 눈을 확정 기본 눈(E0)으로: 당황 = 기본 눈, 윙크 = 기본 눈 + 오른쪽 감은 눈, 웃음 = 감은 눈 둘, 메롱 = 윙크와 같은 눈, 심쿵 = A5 시트처럼 큰 하트(뜬 칸 폭 × 0.9, SVG 4배)가 눈 자리를 덮음(쌍꺼풀 선 뺌). 옛 작은 하트(heart2, 홍채 98%)는 코드에 남김. 감은 눈 아래 가장자리는 눈 앞머리 → 날개 끝 3차 곡선(베지어) 하나, 위쪽은 선 색 34,4,17 한 색(가운데 8px → 끝 1.2px), 4×4 표본. 하트: 흰자는 뜬 칸 전체 한 덩어리 + 위 그늘 띠 하나, 하트 폭 = 홍채 지름 × 0.98, 분홍 그라데이션 + 자두색 테두리 + 광택 하나, 4배로 그려 줄임, 홍채 고리 지우고 윗 · 아랫눈꺼풀 경계를 매끈한 띠로 덮음 |
| `exprcheck.cjs` | 표정 눈 숫자 검사: 떨어진 조각 · 점, 선 색, 날개 끝 위치를 기본 눈과 비교 + 눈꺼풀 아래 보라색 점 수(윙크 · 웃음 · 심쿵) |
| `holefill.cjs` | 얼굴 바탕 귀 · 얼굴선 만나는 곳 작은 틈(알파 구멍) 메우기, 5모양. earfit 다음 |
| `backhair.cjs` | 뒷모습 번헤어(H0-bun-back 오른쪽) → `doll2/back_hair_orig.png`(01-a 틀). 머리통 폭(y300)을 옛 뒷머리 341px 에, 가운데 아래 끝을 y435 에 맞춤(배율 0.451), 색은 hairRef. 번은 돋보기 변형(`backHair.bun`: 가운데 · 배율 sx 1.12 / sy 1.045 · R1 95 / R2 175)으로 앞모습 번과 폭 · 높이 3% 안. 가닥 사이 반투명 구멍 메움 |
| `backbase.cjs` | 뒷모습 바탕(옷 입은 몸): `gpt/02-back-fit` 에서 옛 번헤어를 지운 몸 · 목 · 귀 → `doll2/back_base_orig.png`. 목 · 어깨 · 목둘레 선은 남김(피부 3px · 흰 티 8px 안 선). 귀는 피부 점에서 새로 그림(머리 쪽으로 16px + 머리 밑 8px 이어 붙임, 4배 표본 매끈한 선 3.6px). 목은 y446 줄을 y416 까지 올림. backhair 다음에 돌림 — 합친 모습의 쐐기 틈을 뒷머리 · 바탕에 나눠 메움 목 양옆 바깥 끝(y 426~470)은 가우스로 골라 계단 없앰. |
| `backbody.cjs` | 옷 없는 뒷몸(마네킹): 몸통 · 팔 · 손 · 다리 = 앞 몸(`bun/doll/body_orig`)을 좌우로 뒤집은 것(앞뒤 돌 때 어깨 · 손 · 허리 같은 자리), 머리 · 목(y<472) = `gpt/04-body-back-fit`, 발(y≥1300) = 04 의 뒤꿈치 발을 앞 몸 발목 폭에 맞춰 늘림. 몸통 안은 크게 흐려 밋밋하게(엉덩이 선 · 옷 주름 · 민소매 자국 없음), 몸통 옆선은 가우스로 고르고, 모양을 3×3 두 번 흐린 뒤 4배 표본 거리로 바깥선 LW 5.6 을 새로 그림. 피부색 = 앞 몸 피부 → `doll2/back_body_orig.png` |
| `bunmeasure.cjs` | 번 폭 · 높이 재기(앞 · 뒤 같은 방법): `node bunmeasure.cjs ../doll2/hair_front_orig.png ../doll2/back_hair_orig.png` |
| `edgecheck.cjs` | 층 검사 숫자: 떨어진 조각 수 · 바깥 가장자리 중 3px 안에 선(밝기 < 70)이 있는 비율. `node edgecheck.cjs <png...>` |
| `backsheet.cjs` | 뒷모습 시트 → `sheets/back-H0.png` (옛 통 그림 · 바탕 · 바탕 + 머리 · 뒷몸 + 머리 · 귀 / 목 4배). 뒷모습 순서: backhair → backbase → backbody → backsheet |
| `eyes6.cjs` | 눈매 6종(`gpt/hf/A3-eyes6`): 눈마다 따서 폭 · 눈동자 크기를 기본 눈에 가깝게 줄이고 눈동자 가운데를 기본 눈과 같은 자리(448 / 571, y 360)에 → `eyes6_<puppy·cat·dolly·bigglam·sleepy·foxy>`. compose2 에서 `eyes: 'eyes6_<id>'`. 설정 `eyes6` |
| `from01a.cjs` | **기본 얼굴(12/24 2차 지시)** — ⚠ 0b98d92 이후 눈썹 조각 빼기 · 앞머리 끝 이어 붙이기가 바뀌어 다시 돌리면 208f1e3 층과 달라짐(층은 208f1e3 판을 씀): 01-a 에서 그대로 따기 → `hair_front`(앞머리 + 옆 가닥, 날개 · 속눈썹에 가린 곳은 위아래 결로 메움, 이마 쪽 피부로 잡힌 머리 · 앞머리 끝 이어 붙임, 가닥 안쪽 선 포함) · `hair_behind`(얼굴 다각형에 닿는 가닥에서 이어진 것 말고 귀 쪽 고리, 가로로 자르지 않음) · `hair_back`(01-a 얼굴 선 안 + 3px, 귀 아랫줄 위 + 가닥 가장자리 뒤, 머리색) · `hair_shade`(이마 머리 그늘, 피부색 점의 어두움을 흐려 펼침) · `eyes_default`(날개 · 위아래 속눈썹 · 쌍꺼풀 통째, 피부는 색 차이로 투명) · `eyes_over`(앞머리 · 옆 가닥 위로 나온 속눈썹 · 날개) · `brows`(07 눈썹 모양을 01-a 보이는 눈썹 조각에 좌우 따로 맞추고 01-a 눈썹 색) · `nose` · `mouth` |
| `features.cjs` | 07 의 `eyes_07`(+눈썹) · `nose_07` · `mouth_07` (다른 눈 고르기용) · `blush`(가중 흐림) |
| `expr2.cjs` | 05-06-12 표정 `expr_{wink,laugh,panic,heart}` — 같은 방법, 눈은 한쪽씩 새 눈동자 자리로, 시트 머리에 잘린 눈꼬리는 끝을 가늘게 |
| `smooth01a.cjs` | **(쓰지 않음, 12/24 관리자 결정)** 01-a 자르기 방식의 한계로 중단 — 지금 층(hair_front · hair_shade · eyes_default · eyes_over)은 208f1e3 판. 새 번헤어 그림 · 눈 그림(A3)이 오면 그걸로 다시 함. 참고용 설명: 잘린 가장자리를 곡선으로 다시 그림. 앞머리 · 옆 가닥 외곽선을 따서 4배 크기 곡선(Douglas-Peucker + Chaikin)으로 채우고, 이마 틈(주머니) 벽은 줄마다 x 를 이동 중앙값 · 평균으로 다듬은 곡선, 앞머리 끝은 한 줄 직선(01-a 일자), 가장자리 안쪽 3px 은 머리 선 색(54,14,28). 날개 · 속눈썹이 덮던 옆 머리 자리는 닫힘으로 메움(다른 눈을 골라도 구멍 없음). 눈은 위 선 + 날개(눈꼬리 T · 위 U · 흰자 끝 C 를 잇는 휘어진 삼각형, 끝으로 갈수록 가늘게) + 속눈썹을 한 모양으로, 위로 뜬 조각 제거. `hair_shade` 는 새 앞머리 선에서 흐려 떨어지는 그늘로 다시 그림. 설정 `v2Smooth` |
| `hair2.cjs` | (은퇴) 시트 번헤어 옮기기 — 기본 머리는 from01a 가 만듦. 다시 돌리면 덮어쓰므로 `--force` 없이는 안 돌아감 |
| `neck.cjs` | `neck_<얼굴형>`: 맨피부 목 + 옆선 + 턱 밑 둥근 그늘(티 안 살색 점 덮음) |
| `compose2.cjs` | 쌓기: 뒷머리 → 몸 · 옷(bun) → 목 → 귀 뒤 머리 → 맨얼굴(귀) → 볼터치(선 안 피부만) → 이마 머리 그늘 → 코 → 입 → 눈썹 → 눈(기본) → 앞머리 · 옆 가닥 → 머리 위 속눈썹(eyes_over). 옵션 `eyes:'07'`(07 눈 · 눈썹, eyes_over 없음), `hair:false`(머리 뺌) |
| `sheet2.cjs` | 검수 시트 `../../sheets/face-v2.png` (기본 · 베이비 · 슬림 · 윙크, 3배) |
| `sheet3.cjs` | 나란히 시트 `../../sheets/face-v2-side.png` (왼쪽 01-a · 오른쪽 v2, 5형, 3배) |
| `sheet4.cjs` | 기본 얼굴 검수 `../../sheets/face-v2-default.png`: 01-a | v2 | 색 차이(3배) · 왼쪽 눈꼬리 + 옆 가닥 + 귀 7배 · 머리 뺀 얼굴 · 07 눈(머리 있음 / 뺌). 얼굴 칸 평균 색 차이 출력 |
| `side.cjs` | 빠른 나란히 미리보기(작업용) |
| `check2.cjs` | 기준 검사 → `../work/v2-check.json` (윤곽 겹침 · 선 굵기 · 떨어진 점) |

설정은 `../config.json` 의 `v2*`, `fit07`, `expr` 키. 실행 순서: faces → features → hf0 → earfill_default → earfit → holefill → hairback_trim → hairback_clean → browsmooth → eyes6 → eyefmt → exprA4 → exprmouth → expreyes (expr2 는 예전 05-06-12 표정, 안 씀) → neck → sheet4 (· sheet2 · sheet3 · check2). from01a 설정은 `v2From01a`.

## 새 머리 H1~H6 (12/24, 묶음 1) — `hairfit.cjs` · `hairqa.cjs` · `hairsheet.cjs`

| 파일 | 하는 일 |
|---|---|
| `hairfit.cjs` | `gpt/hf/H*.webp`(왼쪽 앞 · 오른쪽 뒤)를 01-a 틀로: 눈 줄(원본 r → 틀 345)의 얼굴 구멍 폭이 240 이 되게 가로 배율, 세로는 정수리가 틀 y20 밑에 오게(가로/세로 1.08 배까지), 01-a 머리색(hf0.hairRef)으로 채널 곱, 바깥 선 6px(윤곽은 원래 그림 그대로, 선 안쪽을 머리색으로 메움 — thinInner), 100px 밑 부스러기 지움 → 아래 4 층. 뒤 그림은 같은 배율 · 같은 정수리 높이 · 가운데 512. 숫자 → `hairfit-report.json` |
| `hairqa.cjs` | 바깥 선 굵기(옆 가장자리, 알파 가중 · 기울기 보정) · 얼굴형 9종마다 귀 쪽(x<380 · x>644) 맨얼굴이 머리 밖으로 보이는 점 수 → `hairqa-report.json` |
| `hairsheet.cjs` | `sheets/hair-H1-H6.png`: 앞(몸 + 기본 옷 A) · 얼굴 확대 · 뒤(뒷몸) · 머리색 바꿈(금발 · 검정) · 어두운 피부 #8a5533(기본 머리 · 금발). 얼굴 부품은 게임 자리(FACE_UP: 눈 0.87 배 후 12 · 눈썹 12 · 코 7 · 입 1 · 볼 8px 위) |
| `outlinecheck.cjs` | 바깥 윤곽 검사: 알파 128 등고선의 2차 차분 최대 · 99.9%, 톱니 수(2px 안에서 40° 넘게 꺾였다 반대로 꺾임), 흐린 점, 안쪽 면이 바깥(틀 가장자리에서 앞머리 · 맨몸 · 목 · 얼굴을 안 지나 닿는 곳)에 나온 px → `outlinecheck-report.json` |
| `bangcheck.cjs` | 게임 눈 자리에서 앞머리가 눈 · 속눈썹을 가리는 점 수(가운데 / 눈꼬리 쪽), 앞머리 끝 y 를 기본 번헤어와 비교 → `bangcheck-report.json` |

### 저장 id ↔ 새 그림 파일 (3팀 연결용, 모두 `face/doll2/`, 01-a 틀 1024×1536)

| 그림 | 게임 hairStyle id | 앞머리 · 늘어진 머리 (옷 위) | 뒷머리 안쪽 면 (몸 뒤) | 이마 그늘 | 뒷모습 |
|---|---|---|---|---|---|
| H1-hime | `hime` | `hair_front_hime_orig.png` | `hair_back_hime_orig.png` | `hair_shade_hime_orig.png` | `back_hair_hime_orig.png` |
| H2-highpony | `high_pony` | `hair_front_high_pony_orig.png` | `hair_back_high_pony_orig.png` | `hair_shade_high_pony_orig.png` | `back_hair_high_pony_orig.png` |
| H3-sidewave | `side_wave` | `hair_front_side_wave_orig.png` | `hair_back_side_wave_orig.png` | `hair_shade_side_wave_orig.png` | `back_hair_side_wave_orig.png` |
| H4-twosideup | `two_side_up` | `hair_front_two_side_up_orig.png` | `hair_back_two_side_up_orig.png` | `hair_shade_two_side_up_orig.png` | `back_hair_two_side_up_orig.png` |
| H5-wolfcut | `wolf` | `hair_front_wolf_orig.png` | `hair_back_wolf_orig.png` | `hair_shade_wolf_orig.png` | `back_hair_wolf_orig.png` |
| H6-bigcurl | `mori_curl` | `hair_front_mori_curl_orig.png` | `hair_back_mori_curl_orig.png` | `hair_shade_mori_curl_orig.png` | `back_hair_mori_curl_orig.png` |
| H7-lowside | `side_pony` | `hair_front_side_pony_orig.png` | `hair_back_side_pony_orig.png` | `hair_shade_side_pony_orig.png` | `back_hair_side_pony_orig.png` |
| H8-longwave | `long` | `hair_front_long_orig.png` | `hair_back_long_orig.png` | `hair_shade_long_orig.png` | `back_hair_long_orig.png` |
| H9-twintail | `twin` | `hair_front_twin_orig.png` | `hair_back_twin_orig.png` | `hair_shade_twin_orig.png` | `back_hair_twin_orig.png` |
| H10-roundbob | `bob` | `hair_front_bob_orig.png` | `hair_back_bob_orig.png` | `hair_shade_bob_orig.png` | `back_hair_bob_orig.png` |
| H11-partyupdo | `updo` | `hair_front_updo_orig.png` | `hair_back_updo_orig.png` | `hair_shade_updo_orig.png` | `back_hair_updo_orig.png` |

- H7~H11(12/24, 관리자팀 그림): id 는 기존 HAIR_STYLES 에 맞춤 — 사이드 포니 `side_pony` · 롱 웨이브 `long` · 트윈테일 `twin` · 단발 보브 `bob` · 고리 올림머리 `updo`(지금 retired 인 "올림머리" 자리, 다시 팔지 · 새 id 로 할지는 관리자 결정). H7 · H11 은 크게 줄여서 선이 5px 언저리라 `thick`(바깥 선 6px 까지 굵게). 시트 `sheets/hair-H7-H11.png` (`H0=7 node hairsheet.cjs side_pony,long,twin,bob,updo hair-H7-H11.png`)
- twin · updo 고침(12/24 3차): `backEnd: 450` — 묶은 머리라 hair_back(안쪽 면)은 턱선까지만(목 옆으로 배경 · 어깨가 보임, twin 엉덩이까지 내려오던 안쪽 면 없어짐). `nape: { yc, half: 92 }` — 뒷모습 목덜미 끝을 가운데가 가장 낮은 곡선으로(twin 500 · updo 466, 박쥐 날개 두 갈래 없앰, 곡선 위 45px 띠를 띠 위 머리색으로 다시 칠하고 6px 선). `thickenOuter` 는 4배 표본으로 재서 updo 고리 안쪽 선이 계단처럼 안 끊김. 검사: 11종 모두 조각 1 · 바깥 선 100% · 흐린 점 0, back_hair twin · updo 톱니 0, 선 updo 5.99/6.05
- 쌓는 자리: `hair_back_<id>` = 기본 `hair_back` 자리(몸 밑), `hair_shade_<id>` = 기본 `hair_shade` 자리, `hair_front_<id>` = 기본 `hair_front` 자리. 이 머리들은 귀를 다 덮어서 **`hair_behind` 가 없음** → 이 머리를 고르면 기본 `hair_behind` · `hair_back` 은 그리지 않음.
- 머리색 바꾸기 바탕색 = 기본 머리와 같은 01-a 머리색(hairRef 124,56,77) → doll51-build 의 HAIR0 그대로 써도 됨. 선 = 밝기가 바탕의 45% 밑(히메만 그림 선이 밝아 62%).
- ⚠ `tools/doll51-build.cjs` 의 뒷머리 파일 정규식이 `back_hair(?:_([a-z0-9]+))?` 라 `_` 가 든 id(high_pony · side_wave · two_side_up · mori_curl)는 안 잡힘 → `[a-z0-9_]+` 로 바꿔야 함.

- 12/24 고침: 눈이 12px 올라가서(paperdoll51 FACE_UP) 머리 6종 모두 12px 위로(`LIFT0`). 이마 그늘은 밝은 붉은색(196,96,92) 대신 반투명 어두운 자두색(58,14,26)으로 바꿈. 알파는 밝은 피부에서 어두워지는 정도가 전과 같게 맞춤. 어두운 피부에서 그늘이 뜨지 않음

### 검사 숫자 (12/24)
- 조각: 24 층 모두 1개(떨어진 조각 0), 바깥 가장자리 선 100%
- 바깥 선 굵기 중앙값(앞 / 뒤): 히메 5.7/5.7 · 하이포니 5.7/5.8 · 사이드웨이브 5.8/5.8 · 투사이드업 5.8/5.8 · 울프 5.7/5.8 · 모리컬 5.7/5.7
- 얼굴형 9종에서 귀 쪽 맨얼굴이 보이는 점: 하이포니 1474px(묶은 머리라 귀가 보임, 의도), 사이드웨이브 75px(넘긴 쪽 귀 끝), 나머지 0
- 앞머리 끝 y(게임 눈 위 끝 307, 번헤어 322): 히메 311 · 하이포니 313 · 사이드웨이브 316 · 투사이드업 288 · 울프 306 · 모리컬 321 → 모두 번헤어보다 위
- 가운데에서 속눈썹을 가리는 점(번헤어 69): 히메 29 · 하이포니 2 · 사이드웨이브 11 · 투사이드업 0 · 울프 0 · 모리컬 46. 눈꼬리 쪽 옆머리(번헤어 307): 히메 393 · 하이포니 208 · 사이드웨이브 250 · 투사이드업 49 · 울프 22 · 모리컬 96
- 배율(가로 × 세로) · 정수리 y: 히메 0.778×0.72 · 75, 하이포니 0.482×0.48 · 20, 사이드웨이브 0.72 · 73, 투사이드업 0.683 · 20, 울프 0.645 · 20, 모리컬 0.678 · 20

## 뒷몸 손 (12/24 관리자 검수) — `backbody.cjs` 7b
- 손목에서 손등까지 회색으로 탁하고 손가락이 뭉쳐 보이던 것을 고침. 손목 바깥(x<262 · x>761, y 660~940)은 뒤집은 앞 손 점을 그대로 쓰고, 10px 에 걸쳐 섞음
- 손톱 분홍빛(손바닥 쪽이라 뒤에서는 안 보임)은 피부색으로 바꿈(409px). 앞 손 손톱 광택 자리의 작은 구멍은 메움(8px)
- back_body: 조각 1개, 바깥 선 100%

## 머리 바깥선 다시 (12/24 관리자 검수 2차)
- 안쪽 면(hair_back): 가닥 사이를 줄 단위로 바깥 끝까지 채워 네모가 밖으로 나오던 것을 고침. 이제 양쪽 가닥의 안쪽 가장자리 사이(목 · 어깨 뒤)만 채우고 6px 를 가닥 밑으로 겹침. 바깥에 닿는 곳은 지움. 안쪽 면 가장자리가 가닥 사이 주머니에 가로로 드러나면 그 주머니를 통째로 채움(아치 위만)
- 바깥선: 전에는 선 바깥쪽을 깎아 윤곽이 톱니 · 덧댄 조각 · 끊긴 끝이 됐음. 이제 윤곽은 원래 그림 그대로(줄일 때 lanczos), 선 안쪽만 머리색으로 메워 6px. 메움 경계는 4배 알파의 정확한 거리(펠젠슈발브)로 계산해 매끈하고, 메우는 색은 채움 점에서 안으로 번지게 해서 얼룩지지 않음. 되살리기(덧댄 조각)는 뺌. 흐린 점(알파 < 128, 2px 안에 진한 점 없음)은 지움
- 숫자(outlinecheck-report.json): 안쪽 면 바깥 0px(6종 모두), 흐린 점 0, 2차 차분 최대 3.2~3.7(뾰족한 끝 자리), 톱니 hair_front: 히메 3 · 사이드웨이브 2 · 나머지 0(히메는 앞머리 끝 갈라진 자리, 사이드웨이브는 가르마 — 그림 모양), back_hair 0. hair_back 톱니 2~8 은 가닥 밑에 겹쳐 안 보이는 옆 가장자리
- 선 굵기 중앙값 5.7~5.9, 조각 1개 · 바깥 선 100%(18층), 앞머리 끝 · 속눈썹 숫자는 그대로

## 기본 이마 그늘 색 (12/24) — `shadedark.cjs`
- `doll2/hair_shade_orig.png`: 색 (196,96,92) → 반투명 어두운 자두색 (58,14,26), 알파 최대 122 → 42. 모양 그대로, 밝은 피부(밝기 177)에서 어두워지는 정도는 전과 같음(가장 진한 점 밝기 153 → 155)
- 어두운 피부 #8a5533 위 가장 진한 점: 전 166,90,71(피부보다 밝게 떠 얼룩) → 125,73,47(피부보다 조금 어둡게)
- `hf0.cjs` 그늘 쓰는 줄도 같은 색 · 알파 배율로 바꿈(다시 돌려도 같은 결과)

## 12/24 속눈썹 11장(`lash51.cjs`, 시트 `lashsheet.cjs` → sheets/lash51-11.png)
- 기본 눈(eyes51/default) 위에 놓는 층만 있어요. 틀은 1024×1536, 배경은 투명, 색은 눈선 색(34,4,17)이에요. colortip만 끝 42%가 핫핑크(255,45,149)예요.
- 파일: `face/doll2/eyes51/lash/lash_<id>_L|R_orig.png`(위 8종), `lashlow_<id>_L|R_orig.png`(아래 3종). L은 그림 왼쪽 눈(x < 512), R은 오른쪽 눈이에요.
- 뿌리: 눈 칸(흰자+눈동자) 위로 이어지는 굵은 윗선의 위 가장자리를 2차 곡선으로 맞춘 뒤, 그 곡선보다 4px 안쪽에 묻었어요. 아래 3종은 아랫선의 아래 가장자리에서 시작해요.
- 가닥: 끝이 뾰족한 굵은 가닥(2차 베지어)이고, 4배 표본으로 그렸어요. 흰자·눈동자 위는 0px예요. 흐린 점은 0이에요(진한 칸 2px 안에 없는 옅은 끝은 버림).
- 종류:
  - basic: 짧고 고른 술 9가닥
  - volume: 긴 가닥 12개
  - doll: 가운데가 길고 부채꼴
  - fox: 눈꼬리로 갈수록 길게, 꼬리선 밖까지
  - cluster: 뿌리를 벌리고 끝을 모은 3가닥 묶음 6개
  - zigzag: 긴 가닥·짧은 가닥 번갈아
  - gyarufull: 가장 길고 굵은 13가닥
  - colortip: volume만큼 12가닥, 한 가닥 안에서 뿌리 검정 → 위 40% 핫핑크(경계 ±6% 그라데이션)
  - 아래 natural: 가는 7가닥
  - 아래 dolllow: 굵은 가닥 5개, 띄엄띄엄
  - 아래 drawn: 굵기가 고른 또렷한 선 7개
- 숫자는 `lash/lash-report.json`(가닥 수, 칸 수, 눈 위에서 잘라 낸 칸)에 있어요.
