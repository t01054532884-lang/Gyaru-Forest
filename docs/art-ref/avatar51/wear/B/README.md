# B 머리 · 귀 소품 (12/24)

**12/24 머리 크기 맞춤판(두피 97) · 틀 1024×1686**: 모든 B 소품 그림은 1024×1686, 그림 줄 r = 틀 y (r − 150) — 머리(1536)는 줄 150 에 놓고 합성. 그림은 틀 y −45(줄 105) 아래만.
- 만들기: `node ../C/fitC.cjs <id,...>` → `node pad.cjs <id,...>` (propsB 가 틀 y 를 +150 내려 맞추고 pad 가 아래 150 줄을 붙임)
- `arc.cjs`: 머리띠 4종 · 고양이 귀(앞 · 뒤)를 헤어 5종 평균 윤곽에 휘어 붙이는 점 짝 → `pairs-band.json`(propsB 가 덮어씀). 루돌프는 뿔 · 하트 · 방울 · 귀 묶음을 휘지 않고 통째로(rig), 뒤 그림은 12° 바깥으로 눕힘. 맨 위: 별 −22 · 루돌프 앞 −15 / 뒤 −31
- 귀마개 띠는 꼭대기 104 · 옆 (333, 280)/(691, 280)
- 띠 끝(고양이 귀 · 별 · 루돌프, 앞 · 뒤): 묶은 머리에서 머리 밖으로 떠서 틀 y 228~255 에서 알파 0 으로(pad.cjs FADE). 선글라스는 38px 내려 앞머리 위(맨 위 y 106)
- 시트: `node sheetB.cjs front|back [all]` → 12 머리(맞춘 판) × 대표 소품, 빨간 줄 = y −45, 파란 점선 = 두피 97

`wear/C/fitC.cjs` 가 `propsB.cjs` 를 같이 읽어 `wear/B/doll/<id>_{orig,mask,gloss,fixed}.png` 로 저장 (`node ../C/fitC.cjs <id,...>`). 틀 1024×1536 · 01-a 좌표.
색 고정 층: `<id>_metal_orig.png`(은 · 진주 · 흰 큐빅), 선글라스는 `<id>_lens_orig.png`(반투명 렌즈, 알파 0.72).

| 묶음 | id | 자리 |
|---|---|---|
| 리본 4 | big_ribbon · leopard_ribbon · ribbon · ribbon_brown | 오른쪽 위 머리 |
| 핀 4 | hair_clips · heart(왼쪽 옆머리) · snow_pin · star_clip(오른쪽) | 앞머리 가장자리 |
| 티아라 3 · 꽃왕관 | tiara · tiara_heart · ruby_tiara · flower | 앞머리 위 |
| 머리띠 4 · 귀마개 | headband_pearl · cat_ears · xmas_star_band · rudolph_band · fur_earmuff (+ back_*) | 띠 끝은 귀 위 옆머리 속, 귀마개 털 방울은 귀 위 |
| 선글라스 2 | sunglasses · sunglasses_pink | 머리 위(이름에 '눈'이 없어서) |
| 귀걸이 2 | gem_earring · xmas_ornament_ear | 귓불 아래, **앞머리 위 층**(긴 머리가 귀를 덮음) |

- `brown.cjs`: B7 아래 오른쪽 분홍 → 초콜릿 갈색(`gpt/hf/B7-brown.png`)
- `fillholes.cjs`: 티아라 · 똑딱핀 · 눈꽃핀의 작은 구멍 메우기(`*-filled.png`) — 게임 크기에서 구멍 둘레 선이 검게 뭉치지 않게
- `glasses.cjs`: 선글라스 테 / 렌즈 나누기, 렌즈 너머 다리 지우기(`B9-glasses-frame.png` · `B9-glasses-lens.png`)
- `head.cjs`: 검사용 머리 합성(헤어 12종 · 어두운 피부 · 뒷모습), `sheetB.cjs front|back` → `sheets/wear-B-head-{front,back}.png`
- 남음(관리자 답 기다림, 틀 위 y<0 자리): knit_beanie · leopard_trapper · santa_hat · bandana

## 12/24 모자 4종 · 색 바꾸기 손질
- 모자(앞 · 뒤): knit_beanie · leopard_trapper · santa_hat · bandana (`hat()` — 가로 kx, 세로는 줄마다 [원본 y, 틀 y] TPS). 틀 y −45 ~ 눈썹 위에 넣으려고 비니는 방울 작게 · 몸통 조금 납작(가로 0.6 · 세로 ~0.5), 산타 · 트래퍼 · 반다나는 거의 원래 비율. 맨 위 y −44(반다나 44 · 뒤 35)
- 모자 × 머리 위 묶음 시트: `node hatsheet.cjs` → sheets/wear-B-hats-updo.png (bun · updo · high_pony · long × 모자 4, 앞 · 뒤). 모자가 머리 위(머리 그림 다음)에 그려지고 bun 양쪽 경단은 모자 옆으로 조금 보임
- 색 바꾸기 손질 2판: `node recolorB.cjs` (fitC → pad 로 새로 뽑은 층에서) — 4배 SDF 로 매끈하게(열림으로 부스러기 없앰, 가장자리 0.7px). 선글라스 2: 외곽선 2.6px(fixed) · 테 면 mask(아래 옅은 음영) · 위 하이라이트 한 줄(gloss) · 큐빅 징 둥근 알(metal: 검정 양쪽 3 · 하트 경첩 1) · 렌즈는 테 구멍 안만. 눈꽃 핀: 실루엣 선 2px(fixed) · 은빛 면 + 반짝이(metal) · 핀 막대는 둥근 끝 + 은 줄 새로, 보석(반지름 14.5)은 원래 층. 확인: `node recolorsheet.cjs` → sheets/wear-B-recolor.png
- 순서: fitC.cjs → pad.cjs → recolorB.cjs(선글라스 · 눈꽃 핀을 다시 맞출 때만)

## 목걸이 · 머플러 · 귀걸이 10종(12/24, B13 · B14 · B15)
- 목걸이 4종(choker_heart · cross_chain · cross_layer · pearl_necklace)과 귀걸이 3종(hoop_big · star_drop · star_hoop)은 `jewel.cjs`로 맞춤: 원본을 목표의 4배로 먼저 줄이고 진한 선을 1px 넓힌 뒤 TPS(fitC 선 굵히기는 사슬·진주를 덩어리로 만들어서).
- 머플러 3종(check_scarf · fur_muffler · fur_scarf)은 `neck.cjs` SCARF → fitC → pad → `node neck.cjs post`(앞: 얼굴·목 위로 넘는 부분 지움, back_: 뒷머리 위 고리 부분만).
- 앞뒤 층: 모든 목걸이·머플러에 `back_` 있음. 게임 쌓기 제안: 목걸이·귀걸이 = 앞머리 아래, 머플러 = 맨 위, back_ 목걸이 = 뒷머리 아래, back_ 머플러 = 뒷머리 위.
- 시트: `node necksheet.cjs` → sheets/wear-B-neck-{front,back,tops,color}.png.
- 12/24 3차(머플러): back_ 층은 앞 그림을 뒤집지 않고 새로 그림. 양 끝이 반원인 도톰한 띠이고 가운데가 7px 처지며, 폭은 앞 바깥 폭과 같음. 면은 앞 자락 속 결(퍼 머플러는 퍼 스카프 털결)을 깔아서 채움. scarf2.cjs가 1536으로 저장하므로 다음에 `node pad.cjs back_check_scarf,back_fur_muffler,back_fur_scarf`. 퍼 머플러 앞은 가로 0.82배(kx) + 16px 위. 체크 부스러기·퍼 스카프 이음 자국 정리.
- 12/24 2차(머플러): 순서는 fitC → pad → `node scarf2.cjs`(한 번만. 다시 하려면 fitC부터). 앞 층은 목 칸을 앞 말림 윗선까지 두고 바깥은 턱 밑에서 둥근 어깨로 잘라 선을 새로 그음(뿔·안쪽 띠·살 구멍 없앰). fur_scarf는 끈·집게를 지움. back_ 층은 고리 윗부분을 뒤집은 완성된 띠로, 목덜미~어깨에 오고 **뒷머리 아래**에 그림. neck.cjs post는 이제 쓰지 않음. 3배 확대 시트: `ONLY=check_scarf,fur_muffler,fur_scarf node necksheet.cjs zoom`.

## 손 · 가방 15종(12/24, bags.cjs · bagprev.cjs)
- `node bags.cjs id,…` → `node pad.cjs id,under_id,back_id,back_under_id …` 순서. 원본은 gpt/hf B2 · B10 · B11 · B12 · B17 · B18(새로 생성 안 함).
- 층: `<id>_*` = 맨 위(지금 손 칸 자리), `under_<id>_*` = **몸보다 아래**에 그릴 칸(왼팔 · 왼손과 겹친 곳: 어깨끈은 팔 안쪽, 손잡이는 손가락 뒤). 뒷모습은 `back_<id>` · `back_under_<id>`(좌우 거울). under 층이 없으면 파일 없음.
- 어깨 가방(chain_bag · mini_bag_heart · plush_bag_bunny · bear_bag): 몸통은 닮은꼴, 끈은 원본 사슬 한 고리 간격을 어깨 → 겨드랑이 옆 → 가방 꺾은선으로 이어 그림(사슬이 늘어나지 않음). 금속 층 = 그려 넣은 끈 + 원본 몸통의 무채색 칸, 인형 두 종은 얼굴 가운데 띠를 빼서 흰 털이 금속으로 안 잡힘.
- 가죽 끈 어깨 가방(enamel_mini_shoulder · fur_bag): 점 짝 TPS로 끈 끝을 어깨에 걸침.
- 손에 드는 것(leopard_tote · stud_box · zebra_bowling · gift_box_bag · fur_clutch · phone_pouch · hotpack · phone_deco): 손잡이 · 물건을 왼손 쥔 자리에, 손가락과 겹친 칸은 under 로. fur_clutch 는 손목 고리라 under 없음.
- mittens: 손 방향으로 돌려 양손(오른손 = 거울), 맨 위 한 층.
- zebra_bowling 금속 층에 지브라 흑백 무늬가 같이 잡힘(색 바꿔도 지브라 무늬 유지 — 의도).
- 시트: sheets/wear-B-bags-shoulder.png · wear-B-bags-hand.png (under → 몸 → 앞 순서로 쌓은 앞 · 뒤).

### 손 · 가방 2차(12/24, 관리자 검토 반영)
- 어깨 가방 6종은 under 층 없이 전부 맨 위. 사슬 4종: 어깨선 위(434,495) → 몸 앞 가슴 옆(449,560 · 457,640 · 450,705) → 골반 옆 가방 고리, 두 줄 간격 위 1.6px → 7px(Catmull-Rom). 가죽 2종(enamel_mini_shoulder · fur_bag): 어깨에서 좁은 ∧ 로 양 고리까지, 가방은 허리 옆.
- 토끼 · 곰: 머리 위 잘림 없게 몸통 칸을 머리 위(300 · 1078)부터, 토끼 끈 굵기 = 곰.
- fur_clutch: 고리 가운데 = 손목(305,772), 팔과 겹친 칸 중 팔꿈치 쪽 줄만 under.
- hotpack · phone_pouch · phone_deco: 물건은 손가락 앞(맨 위), 엄지(THUMB 다각형)와 겹친 칸만 under → 엄지만 물건 위.
- mittens: 손끝 둥글게(원본 위 잘림 없음), 손 전체를 덮게 키움, 끈 · 하트 조각은 가장 큰 덩어리만 남겨 지움. `mittens_erase_orig` · `back_mittens_erase_orig` = 손목부터 손끝까지 몸을 지울 칸(양손, 흰색 알파).
- 시트: `node bagsheet.cjs id,… out.png` = 어깨~무릎, 티+치마 / +퍼 코트 × 앞 · 뒤(ZOOM · BOX 로 확대). sheets/wear-B-bags-{shoulder,hand,hand-zoom}.png

### 손 · 가방 3차(12/24)
- 사슬 4종도 apex(좁은 ∧): 어깨 위 한 점(434,495)에서 양 고리까지 곧은 두 줄. 가방은 치마 허리선 바로 아래로 25px 올림. chain_bag · mini_bag_heart 사슬은 sk(끈 비) = k × 0.7.
- fur_clutch: kind 'hang' — 엄지 · 검지 사이(222,834)에서 곧게 40px 늘어진 고리 두 줄 끝에 클러치, 손가락과 겹친 칸은 under.
- mittens: 82%(ka 0.262 · kp 0.213), 엄지 점을 닮은꼴 위치로 둬서 손끝 찌그러짐 없음, 원본 아래 636에서 잘라 끈 조각 없음. erase 는 앞 · 뒤 몸 알파 각각으로.
- 시트: sheets/wear-B-bags-r3.png · wear-B-bags-r3-zoom.png

## 손·가방 4차 — mittens(12/24)
- 손끝이 사선으로 잘림 → 칸 위를 55 로(원본 장갑 맨 위 65).
- 손목 털 팔 쪽 변이 일자로 잘림: 왼쪽 장갑은 털 아래에 은 고리 · 하트 · 끈이 겹침 → `mitsrc.cjs`가 오른쪽 장갑(끈 하나)을 좌우로 뒤집어 왼쪽 장갑 자리에 놓은 `src/B12-hand4-mitten.png`(원본과 같은 크기 · 좌표)를 만듦. 끈 자리는 66px 오른쪽 털을 털 끝 높이에 맞춰 기울여 붙임(양옆 섞음).
- 팔 바깥 선 모서리가 털 위로 나옴 → 같은 파일에서 손목 털(y 420~500 부드럽게)을 가로 1.2 배(팔 양옆 ≈ 5px). erase 는 그대로(-10).
- 순서: `node mitsrc.cjs` → `node bags.cjs mittens` → `node pad.cjs mittens,back_mittens`. 확인 `sheets/wear-B-mittens-r4.png`(5배, 위 앞 · 아래 뒤, 왼손 · 오른손).

## 가죽 끈 색 따라가기(12/24)
- enamel_mini_shoulder · fur_bag: 끈이 `_metal_orig`(색 고정)에 있어 색을 바꿔도 분홍/보라로 남음 → `strapmask.cjs`가 끈 픽셀을 metal 에서 빼고 mask(면) · gloss · fixed(선)로. 은 고리 · 하트 · 흰 바늘땀은 metal 에 남김. 확인 `sheets/wear-B-strap-recolor.png`(검정 · 파랑 · 베이지, 위 앞 · 아래 뒤). 순서: pad.cjs → strapmask.cjs.

## 온천 수건 머리(12/24)
- 옛 그림은 양 옆 아래가 세로로 잘려 있었음(옛 칸이 원본을 자름) → 잘린 면을 둘레와 같은 굵기(4px) 선으로 닫고 아래 모서리를 둥글게(R 16).
- `towel.cjs`: 옛 그림 C-3(`public/doll/onsen-towel.webp`)을 그대로 옮김(새로 생성 없음). 가로 0.88 · 세로 0.93배, 가운데 x 512, 수건 아래 가운데 끝 = 틀 y 262(눈썹 278 바로 위 → 앞머리 끝이 수건 밑으로 보임), 선 갈색 → 51 선 색(56,16,32), 가장자리 1.5px 는 선 색 fixed(검정 · 하늘에서 흰 테 없게).
- 층(1686 틀): `onsen_towel_{orig,mask,gloss,fixed}` · `onsen_towel_erase_orig`, 뒤 `back_` 같은 그림. erase = 머리 층(hair_*)만 지울 칸: 수건 있는 열은 수건 위 끝 + 3 위, 수건 밖 열은 수건 끝 위 끝 + 6 에서 바깥으로 0.7 기울기로 내려가는 선 위(10px 부드럽게 — 번 · 올림머리 · 묶음 위쪽, 트윈 꼬리는 수건 끝 옆에서 나옴). 수건 밑 머리는 지우지 않음(아래 끝 살 비침 없게). 얼굴 · 귀 · 귀걸이는 안 지움.
- 시트 `towelsheet.cjs` → `sheets/wear-B-onsen-towel-1~4.webp`(머리 12종 앞 · 뒤 4종, 어두운 피부 #8a5533, 큰 링 귀걸이, 원래색 · 검정 · 하늘, 3배). `head.cjs` 에 `eraseHair` 옵션 더함.

## 반짝 폰 스트랩 gem_strap(12/24)
- 옛 그림(`public/doll/hand-gem_strap` mask + fixed: 검은 폰 + 핫핑크 구슬 끈 + 하트 · 은 별 참)을 옛 칸에서 잘라 `src/gem_strap-old.png` 로 두고 `bags.cjs` 의 sim(phone_deco 와 같은 왼손 쥔 자리 to [236,826], 0.88배)으로 옮김. 새로 생성 없음.
- 엄지 칸(THUMB)과 겹친 곳 중 폰 몸통(`underPoly`, 원본 좌표 사각형)만 under → 엄지가 폰 위, 구슬 끈 · 하트 · 별은 엄지 위로 보임.
- 층: `gem_strap_*` · `under_gem_strap_*` · `back_gem_strap_*` · `back_under_gem_strap_*`(1686, pad.cjs). 구슬 · 하트는 mask(색 바꿈), 폰 · 선은 fixed, 은 별은 metal.
- 순서: `node bags.cjs gem_strap` → `node pad.cjs gem_strap,under_gem_strap,back_gem_strap,back_under_gem_strap` → `node gemstrapfix.cjs`(한 번).
- 2판 손질 `gemstrapfix.cjs`: 폰은 빛 줄까지 전부 fixed(색 바꿔도 안 변함), 폰 둘레 2.5px · 구슬 갈색 외곽 = 51 선 색, 합친 알파를 매끈하게(톱니 없앰), 엄지 위 폰 조각은 under 로.
- 엄지손톱 가운데 검은 점: 스트랩 그림이 아니라 `bun/doll/body_orig.png` 엄지 안 투명 구멍 4칸(틀 x 247~249, y 849~852)으로 under 층(폰)이 비친 것. 몸 그림 몫.
- 시트: `node strapsheet.cjs gem_strap out.webp` → `sheets/wear-B-gem_strap.webp`(손 3배, 원래색 · 검정 · 하늘 × 밝은 · 어두운 피부 앞 · 뒤; 뒤 몸은 mask 가 없어 밝은 피부 그대로).
- 머리별 erase(12/24 2판, `towelerase.cjs`, towel.cjs 다음): `doll/onsen_towel_erase_<머리>_orig.png` · `back_onsen_towel_erase_<머리>_orig.png`, 머리 = default · bob · high_pony · hime · long · mori_curl · side_pony · side_wave · twin · two_side_up · updo · wolf. 게임은 고른 머리의 파일을 씀(옛 `onsen_towel_erase_orig` 는 기본판으로 남김).
  - twin: 수건 밖은 안 지우고 수건 열 x 401~623 만 1px 로 또렷하게(꼬리 안쪽 끝 번짐 없음). default: 수건 밖 틀 y 249 위를 모두(옆 회색 자국 없음). two_side_up: 수건 밖은 수건 옆 끝 아래 끝 위를 모두(뿔 조각 없음). side_wave: 수건 아래 모서리에서 바깥으로 내려가는 선 위(각진 조각 없음).
  - 모든 머리: 지우고 남은 보이는 머리 덩어리 중 500px 보다 작고 수건 옆 아래 끝 + 40 보다 위인 것(떠 있는 점 · 조각)은 지움.
  - 확인: `node towelsheet2.cjs` → `sheets/wear-B-onsen-towel-hairs.webp`(12종 × 앞 · 뒤, 넓은 칸 2배).

## 손에 쥐는 소품 앞 · under 경계(12/24, `heldfix.cjs`)
- 순서: bags.cjs → pad.cjs (→ gemstrapfix.cjs) → `node heldfix.cjs` (인자 없으면 under 층이 있는 12종 모두, 앞 · 뒤).
- 1) 엄지 칸 안 앞 층의 외톨이 진한 점(12px 이하)은 under 로 옮기고 앞에서는 지움 — 옛 몸 엄지 구멍 모양대로 남았던 폰 점(gem_strap · phone_deco · phone_pouch 각 3~4px, gift_box_bag 1px, 뒤는 거울 자리).
- 2) under 를 앞 층 쪽으로 3px 넓혀 겹침 → 장갑을 껴도 엄지 윤곽 옅은 선이 안 남음. 평소 모습은 앞 층이 덮어 같음.
- 확인: `sheets/wear-B-held-under-overlap.png`(왼쪽 전 · 가운데 후, 단색 위 under+앞 / 오른쪽 후 under 만).
