# 새 캐릭터 상품 그림 미리 구운 것 (12/31)

새 캐릭터(`?a51=1`, `src/avatar51Flag.js` `A51`)의 옷가게·가방·출석 카드 상품 그림을 빨리 띄우려고 기본 색 그림을 미리 구워 둔 폴더예요.
지금 캐릭터 그림(`public/doll/th`)과 따로 두고, 파일 이름·색 규칙은 그쪽 README 와 같아요.

- 크기: 옷 116장 약 443KB (128px webp). 그림이 없는 `gem_nail` 은 빠져요.
- 헤어 미리보기는 여기 없어요.
- 전부 다시 굽기: `npx vite --port 5190` 을 띄우고 `node server/tools/bake-cloth-thumbs.mjs a51 http://localhost:5190`
- 몇 벌만: `node server/tools/bake-cloth-thumbs.mjs a51 http://localhost:5190 gem_earring xmas_ornament_ear`
- 새 캐릭터 옷 그림(`public/doll` 의 51 그림, `src/paperdoll51.js` `product51`)을 고치면 꼭 다시 구워서 같이 커밋해요. 안 그러면 카드에 옛 그림이 나와요.
