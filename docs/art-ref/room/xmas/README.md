# 🎄 46번 1.0.2 그림 — 소품 · 무늬 · 스티커 (관리자팀 12/18)

힉스필드 **GPT Image 2.6 · high · 1k**(1장 1.25크레딧), 투명 배경. `raw/` = GPT 원본. 다듬기는 `server/tools/xmas-art.mjs`(garu-forest/server 에서 실행).
미리보기 시트: `sheet-xmas-props.jpg` (체크무늬 = 투명 확인)

## 소품 6 + 뒷모습 2 → `docs/art-ref/room/xmas/` (2팀 방 등록)
| 파일 | id | 자리 | 크기 (긴 변 512, 투명 둘레 자름) |
|---|---|---|---|
| `xmas_black_tree.png` · `xmas_black_tree_back.png` | 블랙 갸루 트리 | 바닥 2×2 | 321×512 · 317×512 |
| `xmas_gift_pile.png` · `xmas_gift_pile_back.png` | 호피 선물 상자 더미 | 바닥 1×1 | 473×512 · 512×472 |
| `xmas_neon_sign.png` | 'Merry Gyaru' 네온 | 벽 | 512×316 |
| `xmas_silver_wreath.png` | 실버 리스 | 벽 | 422×512 |
| `xmas_disco_ornament.png` | 미러볼 오너먼트 | 위(테이블) | 465×512 |
| `xmas_santa_boot.png` | 산타 부츠 화분 | 위(테이블) | 277×512 |
- 쿼터뷰 각도는 `white-xmas-props/wx_tree_white.png`를 참고 이미지로 맞춤. 게임 크기(room2d/props 300~440)·webp 변환·anchor 는 등록할 때(`winter-props.mjs` 방식).
- 뒷모습은 앞 그림을 참고 이미지로 넣어 '180도 돌린 모습'으로 생성.

## 무늬 타일 4 → `docs/art-ref/patterns/` + `public/doll/pattern-<id>.png` (1팀 무늬 채우기)
- 512×512 불투명, 이어지는 타일. `*-check.jpg` = 반 칸 밀어 깐 이음매 검사.
- 호피·지브라: 그대로 512 (`tile`). 체크: GPT 타일 끝이 안 맞아 반복 주기(256px)를 재서 3×3 주기만 잘라 512 (`period`). 하트: 간격이 불규칙해 GPT 하트 하나를 오려 반 칸 엇갈림 6×6으로 다시 놓음 (`hearts`).

## 스티커 4 → `docs/art-ref/stickers/` (45번 출석판 · 주민 이름표, 1팀)
- 긴 변 256, 투명, 갸루 스티커 스타일(참고서 6-1: 색연필 결 · 흰 테두리 다이컷 · 호피·레이스·진주).
- `att-cell.png` 칸 배경(가운데 비움) · `att-stamp.png` 핫핑크 립 도장 · `att-day7-frame.png` ⭐7일 칸 테두리(가운데 투명) · `resident-nametag.png` 주민 이름표(글자 자리 비움)
- 원본(1024)은 `raw/` — 더 큰 크기가 필요하면 거기서 다시 뽑으면 돼요.

## 크레딧 (46번 그림 22장 전체)
옷 6 × 2 = 12 · 소품 6 × 1.25 = 7.5 · 무늬 4 + 스티커 4 = 10 · 뒷모습 2 × 1.25 = 2.5 → **합계 32크레딧** (다시 생성 0번, 계획 105)
