# 📅 출석판 · 🎁 졸업 선물 — 그림 자리 (1팀, 12/18)

새 그림 목록은 **기획 45a 그림 요청서**(`docs/plan/45a-그림요청-출석·졸업·튜토리얼.md`)가 기준이에요. 코드는 그 파일 이름을 그대로 써요.
`public/icons/<이름>.webp` 에 넣기만 하면 코드 수정 없이 바뀌어요.

| 45a | 파일 | 코드에서 | 없을 때 |
|---|---|---|---|
| (있음) | `ui-attendance` | 출석판 제목 앞 | — |
| (있음) | `public/ui/sticker-lip` | 찍은 칸 도장 · [도장 찍기] · 도장 문구 | — |
| A1 | `ui-boost` | 영양제 개수 앞 (칸 · 문구 · 졸업 선물) | '영양제' 글자 |
| A2 | `ui-star7` | 7일째 칸 '7일' 앞 | `group-badge-star` |
| A3 | `ui-badge-newbie` | 제목 '신규 판' 앞 | 글자만 |
| A4~A6 | `att-cell` · `att-cell-today` · `att-cell-day7` | 칸 틀 (셋 다 있어야 켜짐) | 지금 CSS 칸 |
| B3 | `ui-graduation` | 졸업 선물 제목 앞 | 글자만 |
| D1 · D2 | `ui-shop-gxmas` · `ui-shop-gwinter` | 상점 줄 (`gyaruRow().icon` = xmas / winter) | 46번 등록 때 붙임 |

옷 · 소품은 상점 · 옷장 그림 그대로 (clothThumb · 팬시숍 썸네일). 4일째 소품 = 보석함(관리자팀 승인 12/18).
확인 시트: `5-attendance7-no-emoji-phone.jpg`
