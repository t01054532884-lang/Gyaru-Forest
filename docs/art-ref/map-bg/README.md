# 큰 지도 바탕 그림 (12/23, 크레딧 0)

2팀 가이드(garu-forest-dev2 `docs/art-ref/dev2-notes/map-bg/`, dev2-dm a52a497) 좌표 그대로 그렸어요. 글자 없음, 바탕 조금 연하게(흰색 12~16%).

| 파일 | 범위 | 크기 |
|---|---|---|
| `public/map/bg-village.webp` | x −29~29, z −26.5~31.5 (1칸 17.66px, 위 = −z) | 1024², 약 85KB |
| `public/map/bg-camp.webp` | x −13.95~16.75, z −17.5~13.2 (1칸 33.36px) | 1024², 약 68KB |

- 마을: 실제 마을 바닥 그림(`public/city`: 분홍 벽돌 보도·아스팔트·횡단보도·스크램블·화분 나무·하트 가로등·꽃 화단)을 줄여 깔고, 길(x·z −3~3)·횡단보도(z ±18, x ±11)·분수(−7, 15)·모모 동상(−4.6, 7.4)을 가이드 자리에. 가게 10곳은 분홍 원 자리에 위에서 본 박공 지붕(비늘 기와·차양)을 그림. 마을 밖(x ±18 바깥)은 잔디와 나무.
- 캠프: 잔디 원(안쪽 9칸 밝은 공터, 바깥 18.3칸), 모닥불(0, 0)과 통나무 4개(±2, ±2), 흙길로 각 자리 연결. 별 보기(−1, −10.5) 밤하늘 원 + 돗자리, 베이스캠프 텐트, 해먹, 낚시터 호수(9.6, 3) + 나무 데크, 소라 매점, 온천(−9, 0.85, 3D 바닥 위치). 실제 캠프 그림(`public/camp`, `public/nature`) 재사용.
- 가게 스티커(검정 원 40px) 자리: 지붕·소품 가운데라 스티커가 얹혀도 가장자리만 보이게 단순하게 둠.
- 도구: `tools/village.cjs`, `tools/camp.cjs` (`node village.cjs public/map/bg-village.webp`)
- 검수: `sheets/village-vs-guide.png`, `sheets/camp-vs-guide.png` (왼쪽 완성본, 오른쪽 가이드 겹침 — 분홍 원이 지붕·소품 위에 맞는지)

## 12/23 관리자 요청 반영 (v2)
- 마을: 잔디 빼고 실제처럼 분홍 벽돌 보도가 끝까지, 가로 길도 끝까지 (캡처 기준). 가게는 위에서 살짝 비스듬히 본 **눈 덮인 지붕 건물**(블랙·차콜·핫핑크·네온 띠, 줄무늬 차양, 빛나는 간판). 양옆은 빽빽한 시부야풍 건물(옥상 네온 간판·세로 간판·불 켜진 창). 연석 따라 눈 더미, 화분·가로등은 눈 버전. 대비 낮춤(흰 덮개 14% + 채도 85%).
- 가게 자리 둘레 약 60px은 눈 지붕 한 면이라 단순 → 검정 아이콘·글씨·얼굴이 잘 보임
- 폰 크기 시트: `sheets/village-360.png` (360px · 가이드 아이콘 자리 겹침 · 1024 겹침), 만드는 도구 `tools/sheet360.cjs`
- 캠프 v2: **밤 숲**(남색 곱하기, 흰 덮개 10%, 채도 90%), 모닥불 주황 불빛, 텐트·매점·해먹 창 불빛, 온천 청록 김, 호수에 달 비침, 반딧불, 모닥불 둘레 **전구 줄**(9구간). 텐트·매점·해먹은 아이콘 자리 바로 위(북쪽)로 올리고, 아이콘 자리에는 단순한 흙 원 → 아이콘에 안 가려짐. 시트 `sheets/camp-360.png`

## 12/23 마을 v3 (관리자 고침 반영)
- 건물은 새로 그리지 않고 **게임 실제 그림을 줄여 놓음**: 가게 public/bld/<이름>-snow (꾸미기 wear-mina, 팬시 fancy-lulu, 메이크업 makeup-sera, 헤어 hair, 태닝 tanning, 클리닉 clinic, 네일 nail, 내 방 home), 레트로 카페 city/bld-cafe-sunja-snow, 하우스 메이커 city/bld-realty-snow, 분수 bld/fountain-heart-snow, 모모 동상 shibuya/dog-statue
- 가게 폭 약 112px, 그림 아래 가운데 = 아이콘 자리 +6px → 지붕·간판이 아이콘 위로 보임
- 바깥 줄 bld-filler-{cafe,neon,office,shop}-snow를 섞고(같은 것 옆에 안 옴) 22% 연하게. 잔디·나무 줄 없음, 보도 끝까지
- 바닥 city-sidewalk/asphalt/crosswalk/scramble-center (-snow), 소품 st-tree-pot·st-lamp-heart·st-bench, 길 위 st-car-sports-pink·whitegold
- **눈 없는 판**: `node tools/village.cjs public/map/bg-village-plain.webp plain` (같은 도구, 스위치만)
- 캠프: 텐트·매점·해먹을 밤 덮개 위에 살짝 푸른 톤으로 다시 얹어 더 선명하게
