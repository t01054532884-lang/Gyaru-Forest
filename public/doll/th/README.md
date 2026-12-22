# 옷 썸네일 미리 구운 그림 (1팀, 12/23)

꾸미기샵·옷장·가방·에리카 코디 카드의 옷 그림(`src/clothThumb.js` `thumbUrl`)을 빨리 띄우려고 기본 색 그림을 미리 구워 둔 폴더예요.

- 파일: `<옷 id>-<색 hex>.webp` (128px, 투명) + `index.json`(구운 목록)
- 색: 상점 카드 기본 색(`avatar.js` `shopColor`, 색 고정 옷은 `#ffffff`). 다른 색·무늬 카드는 화면이 그때그때 만들어요(지금 보는 탭부터).
- 파일이 없거나 목록에 없으면 예전처럼 화면에서 만들어요. 그래서 굽지 않아도 깨지지는 않아요. 다만 느려요.
- 크기: 옷 116장 약 465KB + 헤어 미리보기 108장(hair-<헤어>-<머리색>.webp, 기본 얼굴 × 머리색 9) 약 591KB = 약 1.06MB (12/23 기준). 앱 크기에 들어가요.
- 헤어 미리보기: 옷장·헤어살롱 헤어 버튼에 내 얼굴 그림이 만들어지기 전까지 먼저 보여요(`faceThumbs.js` `hairStandIn`).
- 헤어만 다시 굽기: `node server/tools/bake-cloth-thumbs.mjs http://localhost:5190 hair`

## 다시 굽기 (옷 그림·기본 색이 바뀌거나 새 옷을 넣었을 때)

1. 개발 서버를 띄워요: `npx vite --port 5190`
2. 전부 다시 굽기: `node server/tools/bake-cloth-thumbs.mjs http://localhost:5190`
   - 목록에 없는 옛 파일은 지워져요.
3. 몇 벌만 다시 굽기: `node server/tools/bake-cloth-thumbs.mjs http://localhost:5190 fur_clutch leopard_ribbon`
4. 끝에 찍힌 장수·용량을 이 README에 고쳐 적고, `public/doll/th/` 를 같이 커밋해요.

- 그림을 고쳤는데 다시 굽지 않으면 카드에는 옛 그림이 나와요. 옷 그림 커밋에는 꼭 다시 굽기를 같이 해 주세요.
- 개발 모드에서 `?nobake` 를 붙이면 구운 그림을 안 쓰고 예전 방식으로 떠요(비교용).
