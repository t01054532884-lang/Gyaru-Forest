# 51 확인 시트 도구 (3팀, 12/25)

`docs/art-ref/avatar51/face51/*.png` 확인 시트(수건 · 큐빅 네일 · 손 소품 · shorts 등)를 뽑는 도구예요. 게임 코드는 바꾸지 않고, 개발 서버 화면에서 `renderDoll51` 로 그려 PNG 로 저장만 해요.

## 켜는 순서
1. 저장 서버: 저장소 맨 위에서 `node docs/art-ref/avatar51/tools/sheet51/saver.cjs` (127.0.0.1:5199 에서만 받음, 저장 위치 = `docs/art-ref/avatar51/<p>`). 포트 · 기준 폴더는 인자로 바꿀 수 있어요: `saver.cjs 5199 docs/art-ref/avatar51`
2. 개발 서버: `npm run dev` (또는 `.claude/launch.json` 의 garu-forest, 5190) → 브라우저에서 `http://localhost:5190/?a51=1` 를 열고 몇 초 기다림 (첫 접속에 응답이 없으면 한 번 더 열기)
3. 브라우저 콘솔에 `sheet51.js` 내용을 붙여 넣기 → `'sheet51 ready'` (새로고침하면 다시 붙여 넣기)

## 시트 하나 뽑는 예
```js
// 머리 3종 × 앞 · 뒤, 수건, 어두운 피부 → face51/towel51-try.png
const c = [];
for (const hs of ['bun', 'long', 'twin']) for (const dir of ['front', 'back']) c.push([{ hairStyle: hs, skin: '#8a5533', towel: true }, { dir }]);
await __S('towel51-try', c, 6, [212, 40, 600, 560], 200, 187);
```
- 잘라 올 칸(큰 그림 1024×1536 기준): 얼굴 · 머리 `[212, 40, 600, 560]`, 왼손(앞) `[90, 720, 280, 300]`, 뒤 손 `[654, 720, 280, 300]`, 허리 `[300, 560, 424, 520]`
- 작은 그림 · 네일숍 손은 `sheet51.js` 아래 주석대로 캔버스를 직접 그린 뒤 `__P(name, canvas)`

## 주의
- 색은 6자리 hex (`#fff` 는 기본색으로 바뀜)
- 시트는 `face51/` 에 저장돼요. 커밋할 때는 `git add -A -- <시트 경로>` 처럼 경로를 지정
- 다 쓰면 saver · 개발 서버를 끄기 (띄운 것만)
