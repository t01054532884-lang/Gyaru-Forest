# 큐빅 얹기 네일(gem_nail, 12/24)
- 관리자 요청: 지금 '큐빅' 아트(흰 점 타일을 screen 으로 얹음)는 하늘 바탕에서 거의 안 보이고 글리터처럼 보임 → 고른 손톱 모양 · 색 위에 뿌리 쪽 큰 알 1 + 작은 알 2~4 를 얹음. 투명 · 은빛만, 실제 브랜드 없음.
- 알 그림: 힉스필드 gpt_image_2_6 투명 1장(1크레딧) → `gpt/hf/N1-gem-crystals.png`, `node cut.cjs` → `src/gem-00~15.png`(큰 둥근 4 · 물방울 · 마퀴즈 · 하트 · 사각 · 작은 둥근 8).
- `node gemnail.cjs` → `out/nail-gem-{short,mid,long}-{round,almond,square,stiletto}-{a,b,c,t}.png` 48장.
  - 512×512 = 손톱 마스크 `public/makeup/nail/mask/nail-mask-{len}-{shape}.png`(128) 의 4배 같은 틀. 마스크를 1px(128 틀) 안쪽으로 줄인 칸 밖은 잘려서 짧은 손톱에서도 안 넘침.
  - a · b · c = 손가락 3가지 배치(a 둥근 큰 알 + 오른쪽 위 대각선, b 왼쪽 큰 알 + 오른쪽 세로 줄, c 하트), t = 엄지(큰 알 26 / 다른 손가락 20~21). 위로 둥글게 늘어놓으면 발바닥 무늬처럼 보여서 비대칭.
  - 알 둘레 1.5px 진한 선(51 선 색) + 아래 옅은 그림자 → 하늘 · 흰 바탕에서도 보임.
- 3팀 연결 제안(코드는 안 건드림): nailPiece 에서 바탕색 · 양옆 그늘 다음, 광택 · 테두리 전에 `drawImage(gem, bx*4, by*4, bw*4, bh*4, 0, 0, W, H)`(마스크와 같은 칸, source-over). 손가락 → 배치: 엄지 t, 검지 a, 중지 b, 약지 c, 새끼 a 처럼. gem_nail 은 지금 손톱 모양이 none 일 때만 적용(paperdoll51 769줄) → 고른 손톱 위에도 얹히게. 작은 캐릭터 손은 반짝임 한 점이면 됨.
- 확인: `node gemsheet.cjs out.png` → `sheets/nail-gem-overlay.webp`(위 밝은 피부 · 아래 어두운 피부 #8a5533, 원래 #8fe8ff · 검정 · 하늘, 줄 길이 × 칸 모양 × 손가락 a · b · c · t).
