# 확인 도구

모두 저장소 루트에서 실행해요. 크롬은 `C:/Program Files/Google/Chrome/Application/chrome.exe`를 쓰고, 스스로 켠 크롬만 닫아요.

- `shot.mjs`: 화면 한 장 찍기. `node docs/tools/shot.mjs <주소> <저장.png> <장면.js> [너비] [높이]`. 장면.js는 페이지 안에서 돌릴 코드예요. 14초 기다린 뒤 실행해요.
- `loadcheck.cjs`: 정식 주소와 test 주소가 열리는지 보기. `node docs/tools/loadcheck.cjs <저장 폴더>` → `ld0.png`(정식), `ld1.png`(test). 배포한 뒤에 써요. 실제 폰 성능을 재는 도구는 아니에요.
- `holes.cjs`: 그림 안쪽에 뚫린 구멍 세기. `NODE_PATH=server/node_modules node docs/tools/holes.cjs public/nature/*.webp`. 가지 사이처럼 원래 비어 있는 곳도 세니 눈으로 같이 봐야 해요.
