# 🎄 46번 갸루 크리스마스 옷 6벌 (1.0.2) — 관리자팀 12/18

- 그림: 힉스필드 **GPT Image 2.6 · high · 2k** (1376×2048), 기본 몸 `nana-base-blank-v1.png` + 예시 `wear-54/dress/edit-wear-dress-santa_dress.png`를 참고 이미지로 넣고 "몸·자리 그대로, 옷만" 편집. 1장 2크레딧.
- `raw/` = GPT 원본(흰 배경) · `edit-wear-<id>.png` = 다듬은 편집본(투명 배경) · `sheets/` = 조합 시트(헤어 12 × 피부 5, 진짜 `renderDoll`)
- 검수 페이지: dev 서버에서 `/docs/art-ref/edits-xmas/qa-xmas.html` → 콘솔 `await sheet("xmas_black_santa")` (등록 전이라 같은 칸 기존 옷 자리에 끼워 그림)
- 레이어: `public/doll/<칸>-<id>_{mask,skin,fixed,erase}.png` (이미 뽑아 둠 → 1팀은 `src/paperdoll.js` WEAR 목록에 id만 넣으면 됨)

| id | 칸 | 이름 |
|---|---|---|
| `xmas_black_santa` | dress | 블랙 산타 미니 원피스 (출석 7일째 선물) |
| `xmas_silver_crop` | top | 실버 글리터 산타 크롭 |
| `xmas_pink_coat` | top | 핫핑크 퍼 산타 코트 |
| `xmas_fur_warmer` | legs | 호피 퍼 레그워머 (신발 아래 칸이라 롱부츠면 가려짐 — 시트는 메리제인) |
| `xmas_star_band` | acc | 실버 별 머리띠 |
| `xmas_ornament_ear` | acc | 오너먼트 귀걸이 (머리카락 위로 보임 확인) |

## 다시 만들기 (garu-forest/server 에서, sharp)
```sh
G=C:/Users/t0105/garu-app; T=$G/server/tools; E=$G/docs/art-ref/edits-xmas
# 원피스·레그워머·머리띠·귀걸이: 흰 배경만 투명
node $T/xmas-art.mjs bg $E/raw/xmas_black_santa.png $E/edit-wear-xmas_black_santa.png
# 두 상의: GPT 가 기본 몸 쇼츠를 허리까지 길게 다시 그려서, 밑단 아래 몸통을 맨살 + 기본 몸 쇼츠로 되돌림 (안 하면 쇼츠가 상의에 붙음)
node $T/xmas-art.mjs hybrid $E/raw/xmas_silver_crop.png $E/edit-wear-xmas_silver_crop.png 1395
node $T/xmas-art.mjs hybrid $E/raw/xmas_pink_coat.png $E/edit-wear-xmas_pink_coat.png 1395
# 레이어
node $T/wear-layer.mjs --kind dress --edit $E/edit-wear-xmas_black_santa.png --name dress-xmas_black_santa --base $G/docs/art-ref/nana-base-blank-v1.png --out $G/public/doll
#   top: xmas_silver_crop · xmas_pink_coat / legs: xmas_fur_warmer / acc: xmas_star_band · xmas_ornament_ear
```
- 등록 메모(1팀): 6벌 모두 **색 고정**(fixedColor) — 흰·실버 퍼/글리터가 mask 로 빠져 있어 흰색(#ffffff)으로 그리면 그림 그대로. 뒷모습 그림은 아직 없음(앞 그림 뒷머리 규칙대로 보임).
