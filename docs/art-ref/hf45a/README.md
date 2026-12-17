# 45a 그림 17장 (출석·졸업·튜토리얼) — 힉스필드 GPT Image 2.6

- 요청: `docs/plan/45a-그림요청-출석·졸업·튜토리얼.md`
- 원본: `raw/` · 다듬은 투명 PNG: 이 폴더 (`server/tools/xmas-art.mjs prop`)
- 게임용: `public/icons/<이름>.webp` 16장 (아래 att-cell 제외)
- 크기: 아이콘 긴 변 256 · 칸·상자·꽃가루 512 · 콕 점 128
- 검수: `sheet-45a-24-48.jpg` — 24·48·96px, 흰/검정/분홍 바탕. 전부 알아볼 수 있고 흰 테두리 유지
- 스타일 참고: `public/ui/group-badge-ribbon` (스티커 그림체)

## att-cell 주의
`public/icons/att-cell.webp`는 이미 게임에 들어가 있는 그림(dd9b3ee, 분홍 종이+호피)이라 덮어쓰지 않았어요.
45a의 att-cell(흰 종이+핫핑크 레이스·검정 리본)은 `att-cell.png`로만 있어요. 바꿀지는 1팀이 정해요.
지금 `src/attendance7.js`는 att-cell + att-day7-frame만 읽어요. att-cell-today·att-cell-day7 webp는 넣어 두었지만 코드가 읽어야 보여요.

## 크레딧
17장 × 1.25 (1k, high) = 21.25 · 46번(32)과 합계 53.25 / 승인 한도 250

## kok-finger 다시 그림 (12/18)
첫 그림(손등·검지 하나)이 가운뎃손가락 욕처럼 읽혀 반려(1fec8ff에서 webp 내림). 손바닥 쪽 👆 모양으로 다시 만듦: 검지 위로, 엄지 앞쪽으로 분명히, 나머지 세 손가락은 접혀 네일이 보임.
코드(kokGuide.js)가 위를 가리키는 그림을 기준으로 `.down`에서 뒤집으므로 대각선 대신 위쪽 방향으로 함.
후보 2장 중 B 채택 · 비교 `sheet-kok-finger-redo.jpg` · 크레딧 2.5 (45a 합계 23.75)

## ui-newcloth 추가 (12/18)
졸업 선물 "옷 1개 고르기" 아이콘: 옷걸이에 건 블랙·핫핑크 미니 원피스 + 호피 리본 태그. 256 투명 · 시트 `sheet-ui-newcloth.jpg` · 1.25크레딧
