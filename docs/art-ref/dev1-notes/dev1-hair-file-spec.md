# 헤어 그림 파일 규칙 (개발 1팀, 2026-12-14) — 새 헤어 GPT 요청서용

## 한 단락 요약
헤어 1종 = 그림 2장(앞모습 1장 + 뒷모습 1장)을 받아서 개발팀이 레이어로 나눠요. 앞모습 그림은 기본 몸 'nana-base-blank-v1'(정면, 흰 배경, 1024×1536) 위에 머리만 바꿔 그린 편집본이에요. 몸·옷·얼굴 위치·크기는 기본 몸과 똑같아야 해요(발 사이 바닥 (512,1480), 머리 꼭대기 y≈196, 턱 y≈668). 뒷모습 그림은 기본 뒷몸(B2, 같은 비율) 위에 같은 머리를 뒤에서 본 모습으로 그린 편집본이에요. 머리색은 노랑~주황 계열 밝은 단색으로 그려 주세요. 게임에서 밝기만 뽑아 9색으로 염색해요. 리본·핀처럼 염색되면 안 되는 장식은 다른 색(갈색·검정 등)으로 그리면 고정 색(fixed)으로 떼어 내요. 가르마 선은 넣지 말고, 머리끝 컬 안쪽에 맨살이 비치지 않게 해 주세요. 결과 파일(개발팀이 만듦, 모두 1024×1536 투명 PNG, 같은 좌표)은 hair_<id>_front_mask/fixed(앞에서 본 앞머리, 얼굴 위), hair_<id>_back_mask/fixed(앞에서 본 뒷머리, 어깨·팔 뒤), hair_<id>_backview_mask/fixed(뒤에서 본 머리 전체), hair_<id>.json·hair_<id>_backview.json(정렬 기록)이에요. mask = 염색할 밝기 회색, fixed = 선·장식 고정 색이에요.

## 자세히
- 템플릿: 1024×1536, 발 (512,1480), 머리 위 y 196, 몸 배율 0.542 (paperdoll BIG)
- 앞모습 → `server/tools/extract-layer.mjs --kind hair [--ribbon yes]`
  - 기본 몸 머리 실루엣(턱까지) 안 = 앞머리(front), 밖(어깨·팔·몸통 뒤) = 뒷머리(back) → 긴 머리는 팔 뒤로 감
- 뒷모습 → `server/tools/back-hair.mjs --edit <파일> --style <id> [--part yes] [--fit yes]`
  - 머리통이 기본 뒷몸 머리보다 좁으면 맨머리가 비침 → 머리통을 넉넉하게
- 게임 쪽 등록: src/avatar.js HAIR_STYLES(이름·가격) + src/paperdoll.js REAL(hair_<id>: RH) · BACKVIEW 목록 + 서버 catalog `hairstyle:<id>`(gen-catalog → catalog.sql 적용)
- 지금 5종: long(롱 웨이브) · bob(단발 보브) · twin(트윈테일) · bun(똥머리) · updo(올림머리, 12/14 판매 끝)
- 요청서에 넣으면 좋은 것: 정면 1장 + 뒷모습 1장 / 흰 배경 / 기본 몸 그대로 (옷·자세·크기 바꾸지 않기) / 머리는 밝은 노랑 단색 + 진한 선 / 장식은 다른 색
