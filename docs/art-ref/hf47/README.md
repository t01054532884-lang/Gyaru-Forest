# 기획 47번 그림 (12/18) — 힉스필드 GPT Image 2.6

요청: `docs/plan/47-갸루상점·출석NPC·설정정리·도움말.md` 6장 · 원본 `raw/` · 다듬은 투명 PNG 이 폴더

| # | 이름 | 게임 파일 | 크기 |
|---|---|---|---|
| P1 | prop-shop-booth (+ `_back`) | `public/room2d/props/prop-shop-booth.webp` · `_back.webp` | 원본 868×1023 (앞·뒤 같은 캔버스, 바닥 맞춤) · 게임용 434×512 |
| P2 | prop-attend-board | `public/room2d/props/prop-attend-board.webp` | 414×512 |
| I1 | ui-ruby-pack-1~4 | `public/icons/` | 256 · 주머니 → 하트 병 → 보석 상자 → 왕관 보물상자 (한 장에 같이 그려 잘라 세트로 맞춤, `raw/ruby-packs.png`) |
| I2 | ui-shop-bella | `public/icons/` | 256 · 루비 참 블랙 쇼핑백 |
| I3 | ui-ad-reward | `public/icons/` | 256 · 리본 감은 핑크 재생 화면 (동그란 틀 없음) |
| I4 | ui-stamp-bubble | `public/icons/` | 128 · 말풍선 안 립 도장 + 느낌표 |

- 부스·게시판은 광장 트리(`xmas_black_tree`)와 같은 쿼터뷰·그림체. 부스 뒷모습은 앞을 뒤집은 게 아니라 등쪽(진열대 뒤·뒤판)을 그림. 36번 규칙처럼 4방향 = 앞 · 앞 뒤집기 · 뒤 · 뒤 뒤집기.
- 검수: `sheet-47-props.jpg`(체크무늬 투명 확인 · 앞/뒤/게시판/앞 뒤집기) · `sheet-47-icons-24-48.jpg`(24·48·96px, 흰·검·분홍)
- 글자·브랜드·로고 없음.
- 크레딧: 1k 7장 × 1.25 + 루비 묶음 2k 1장 × 2 = 10.75 · 누적 86.5 / 승인 한도 250
