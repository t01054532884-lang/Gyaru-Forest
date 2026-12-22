# 갸루 작은 그림 세트 (이모지 대신) — 12/23

자체 제작 SVG로 그렸어요 (크레딧 0). 호피는 리본 때 통과한 침대 담요(`bed_heart.webp`) 질감을 타일로 씀.
색: 핫핑크 `#ff2d8a` · 블랙 `#1d1418` · 실버 크롬 + 호피 · 글리터, 외곽선 `#2a0f1c`.

## ① 방 사진 스티커 10개 — `public/icons/ph-<이름>.webp` (256 투명, 흰 스티커 테두리)
heart · sparkle · ribbon · star · flower · lipstick · bear · crown · strawberry · nail
- 도구: `tools/stickers.cjs` (`node stickers.cjs public/icons [이름...]`), 공용 `tools/lib.cjs`
- 시트: `sheets/ph-stickers-256.png` (원본 크기), `sheets/ph-stickers-qa.png` (16·20·32px, 밝은 배경·핫핑크 버튼 배경)

## ② 글 속 작은 그림 — `public/icons/e-<이름>.webp` (96 투명)
16~20px로 줄여도 보이게 굵은 외곽선·적은 색·얇은 흰 테두리. 핫핑크 버튼 위에서도 테두리로 구분돼요.
- 도구: `tools/e-icons.cjs` (`node e-icons.cjs public/icons [이름...]`)
- 시트: `sheets/e-icons-qa-1.png`, `sheets/e-icons-qa-2.png` (새로 그린 것), `sheets/e-icons-qa-existing.png` (기존 것 사용, 16·20·32px)
- **기존 것 사용**: 줄여도 알아보이는 것만 남겼어요. `face-*`, `ui-roomsave`, `ui-guestbook`, `ui-buff-sparkle`, `ui-hello`, `ui-closet`은 작게 줄이면 뭉개져서 작은 판(e-*)을 새로 만들었어요. `ui-dm`(말풍선)은 연핑크라 핫핑크 버튼 위 16px에서는 약해요 — 그때만 필요하면 말해 주세요.

## ③ 크레인 곰인형·음표
- `e-crane-bear.webp` (128, 호피 곰 + 핑크 리본, 얇은 흰 테두리) — 도구 `tools/crane-bear.cjs` (스티커 곰 그림 재사용)
- `e-note.webp` (♪), `e-notes.webp` (♫) (96)

## 이모지 → 파일 표
| 이모지 | 파일 | 비고 |
|---|---|---|
| 💖 ❤️ 💗 | ui-heart.webp | 기존 것 사용 |
| ✨ | e-sparkle.webp | 새로 |
| 🎀 | e-ribbon.webp | 새로 |
| ⭐ 🌟 | e-star.webp | 새로 |
| 🌸 🌺 | e-flower.webp | 새로 |
| 🌷 | item-tulip.webp | 기존 것 사용 |
| ✏️ | e-pencil.webp | 새로 |
| 💾 | e-save.webp | 새로 |
| 📝 | e-memo.webp | 새로 |
| ✅ ✔️ | e-check.webp | 새로 |
| ⚠️ | e-warning.webp | 새로 |
| 🎁 | gift-box-closed.webp | 기존 것 사용 |
| 🔒 | ui-lock.webp | 기존 것 사용 |
| 👑 | e-crown.webp | 새로 |
| 🔥 | map-icon-camp-fire.webp | 기존 것 사용 |
| 💬 | ui-dm.webp | 기존 것 사용 |
| 💌 ✉️ | e-letter.webp | 새로 |
| 📺 (광고) | ui-ad-reward.webp | 기존 것 사용 |
| 📷 📸 | ui-camera.webp | 기존 것 사용 |
| 👗 👚 | e-clothes.webp | 새로 |
| 💋 | e-lip.webp | 새로 |
| 💅 | e-nail.webp | 새로 |
| 🌙 | e-moon.webp | 새로 |
| 💧 | e-drop.webp | 새로 |
| ☕ | e-coffee.webp | 새로 |
| 🖼️ | e-frame.webp | 새로 |
| 🏆 | e-trophy.webp | 새로 |
| 🎉 🎊 | e-party.webp | 새로 |
| 📍 | ui-pin.webp | 기존 것 사용 |
| 🎨 | e-palette.webp | 새로 |
| 🙂 😊 | e-face-basic.webp | 새로 |
| 😆 😄 | e-face-smile.webp | 새로 |
| 😉 | e-face-wink.webp | 새로 |
| 👋 | e-wave.webp | 새로 |
| 🎣 | map-icon-camp-fishing.webp | 기존 것 사용 |
| 💐 | e-bouquet.webp | 새로 |
| 🧪 | e-testtube.webp | 새로 |
| 🎵 | e-note.webp | 새로 |
| 🎶 | e-notes.webp | 새로 |
| 🧸 (크레인) | e-crane-bear.webp | 새로, 128 |

방 사진 스티커(ph-*)는 ①의 10개.

```json
{
  "base": "/icons/",
  "inline": {
    "💖": "ui-heart.webp", "❤️": "ui-heart.webp", "💗": "ui-heart.webp",
    "✨": "e-sparkle.webp", "🎀": "e-ribbon.webp", "⭐": "e-star.webp", "🌟": "e-star.webp",
    "🌸": "e-flower.webp", "🌺": "e-flower.webp", "🌷": "item-tulip.webp",
    "✏️": "e-pencil.webp", "💾": "e-save.webp", "📝": "e-memo.webp", "✅": "e-check.webp", "✔️": "e-check.webp",
    "⚠️": "e-warning.webp", "🎁": "gift-box-closed.webp", "🔒": "ui-lock.webp", "👑": "e-crown.webp",
    "🔥": "map-icon-camp-fire.webp", "💬": "ui-dm.webp", "💌": "e-letter.webp", "✉️": "e-letter.webp",
    "📺": "ui-ad-reward.webp", "📷": "ui-camera.webp", "📸": "ui-camera.webp",
    "👗": "e-clothes.webp", "👚": "e-clothes.webp", "💋": "e-lip.webp", "💅": "e-nail.webp",
    "🌙": "e-moon.webp", "💧": "e-drop.webp", "☕": "e-coffee.webp", "🖼️": "e-frame.webp",
    "🏆": "e-trophy.webp", "🎉": "e-party.webp", "🎊": "e-party.webp", "📍": "ui-pin.webp", "🎨": "e-palette.webp",
    "🙂": "e-face-basic.webp", "😊": "e-face-basic.webp", "😆": "e-face-smile.webp", "😄": "e-face-smile.webp", "😉": "e-face-wink.webp",
    "👋": "e-wave.webp", "🎣": "map-icon-camp-fishing.webp", "💐": "e-bouquet.webp", "🧪": "e-testtube.webp",
    "🎵": "e-note.webp", "🎶": "e-notes.webp"
  },
  "photoStickers": {
    "heart": "ph-heart.webp", "sparkle": "ph-sparkle.webp", "ribbon": "ph-ribbon.webp", "star": "ph-star.webp", "flower": "ph-flower.webp",
    "lipstick": "ph-lipstick.webp", "bear": "ph-bear.webp", "crown": "ph-crown.webp", "strawberry": "ph-strawberry.webp", "nail": "ph-nail.webp"
  },
  "crane": { "bear": "e-crane-bear.webp", "note": "e-note.webp", "notes": "e-notes.webp" }
}
```

## ④ 12/23 고침 (관리자 검수 반영)
- `ph-nail`: 손을 살짝 기울이고 손가락을 모아 긴 아몬드 네일이 돋보이게 다시 그림 (장갑 느낌 없앰). 이어서 손가락·손등 살색을 한 가지로 이어 이음선 없앰, 엄지 밑동을 줄여 손목 쪽 삐져나온 선 정리
- 스티커 곁 작은 흰 반짝이: 하트·별·왕관만 남기고 뺌 (반짝이 스티커는 반짝이가 주제라 그대로)
- 글 속 작은 그림(e-*): 곁 반짝이·잔무늬(글리터·흔들기 선·폭죽 조각) 빼고 한 덩어리 모양으로, 흰 테두리를 2배로 → 16px 핫핑크 버튼에서도 구분됨

## ⑤ 가든 작물 10종 + 새싹 (12/23, 크레딧 0)
- `public/icons/item-<id>.webp` + `item-<id>-shiny.webp` (128 투명, 기존 item-tulip·hibiscus 화풍: 갈색 외곽선·그라데이션·잎, 밤 배경 뱃지용 얇은 크림색 테두리, 반짝은 금색 반짝이)
  - id (src/garden.js 그대로): daisy · mint · rose · lavender · aloe · sakura · cherry · sunflower · greentea · hydrangea
- `public/icons/e-sprout.webp` (96, e-* 규칙: 한 덩어리·흰 테두리) — 칸 수 표시 옆
- 도구: `tools/crops.cjs` (`node crops.cjs public/icons [id...]`)
- 시트: `sheets/garden-crops-night.png` (밤 배경, 20px 뱃지)
- `public/icons/emoji-map.json`에 더한 줄: 🌼 daisy · 🌿 mint · 🌹 rose · 🪻 lavender · 🌵 aloe · 🍒 cherry · 🌻 sunflower · 🍵 greentea · 🌱 e-sprout
  - 🌸은 이미 e-flower라 그대로, 💜(라벤더)·💙(수국)은 토스 등 다른 곳에도 쓰여서 표에 안 넣음 → 가든 화면은 `itemIcon(id)`로 그림을 찾게 해야 함
- **코드 쪽 할 일 (그림 세션은 안 고침)**: `src/icons.js` NAMES 목록에 새 이름 20개 등록, `gardenUI.js` `cIc`가 딸기·복숭아만 그림을 쓰는 조건 풀기

## ⑥ 12/23 e-* 14개 (관리자팀 7 + 1팀 우선)
| 이모지 | 그림 |
|---|---|
| 🤍 | e-heart-empty (속 빈 하트, ui-heart와 16px에서 켜짐/꺼짐 구분) |
| 🖤 | e-heart-black |
| 💔 | e-heart-broken |
| 🥇🥈🥉 | e-medal-1 · 2 · 3 (금·은·동 + 숫자) |
| 🔓 | e-unlock |
| ⏳⌛ | e-hourglass |
| ✂ | e-scissors |
| 🚪 | e-door |
| 📏📐 | e-ruler |
| 💇 | e-hair (헤어드라이어) |
| 😴💤 | e-sleep |
| 🚫📵 | e-no |
- 👢🐆🚨🪑는 이미 표에 있어서(e-boots, e-leopard, e-warning, chair_heart) 새로 안 그림
- 시트 sheets/e-icons-1223.png (맨 위 ui-heart와 나란히)

## ⑦ 12/23 1팀 최종 20개 중 남은 8개
| 이모지 | 그림 |
|---|---|
| 👁👀 | e-eye |
| 🙈 | e-hide |
| ⛲ | e-fountain |
| 💉 | e-clinic (주사 대신 반짝이는 앰플) |
| 🗑 | e-trash |
| 🧱 | e-tile (방 바닥 타일) |
| 📂📋 | e-folder |
| 😵 | e-dizzy |
- 시트 sheets/e-icons-1223b.png. 나머지 12개는 ⑥(aff71fd)
