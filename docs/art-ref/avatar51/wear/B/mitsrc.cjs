// mittens 원본 바꾸기(12/24 관리자 3차: 손목 털 아래 변이 일자로 잘림 · 손끝 잘림) → src/B12-hand4-mitten.png (원본과 같은 크기 · 좌표)
//   왼쪽 장갑은 털 아래에 은 고리 · 하트 · 끈이 겹쳐 칸에서 잘렸음 → 오른쪽 장갑(끈 하나뿐)을 좌우로 뒤집어 왼쪽 장갑 자리에 놓음
//   ① 오른쪽 장갑 털 아래를 지나는 끈(x 1886~1952, y ≥ 596)을 지움: 66px 오른쪽 털(같은 물결 털 끝)을 양옆 털 끝 높이에 맞춰 기울여(dy −17 → −10) 붙이고, 양옆 · 위 8~9px 은 섞음
//   ③ 손목 털(y ≥ 420~500 부드럽게)을 가로 1.2 배 — 팔 바깥 선이 털 속으로
//   ② 위 · 왼쪽 끝을 왼쪽 장갑과 맞춰 x' = A − x 로 뒤집어 붙임(왼쪽 장갑 칸은 먼저 비움)
const sharp = require('sharp'), path = require('path');
const SRC = path.join(__dirname, '../../gpt/hf/B12-hand4.png'), OUT = path.join(__dirname, 'src/B12-hand4-mitten.png');
const R = [1790, 40, 2200, 700], LB = [1380, 40, 1800, 720], YB = 668;
(async () => { const img = sharp(SRC).ensureAlpha(); const { width: W, height: H } = await img.metadata(); const full = await img.raw().toBuffer();
  const bb = (x0, x1, y1) => { let a = 1e9, c = 0; for (let y = 40; y < y1; y++) for (let x = x0; x < x1; x++) if (full[(y * W + x) * 4 + 3] >= 128) { a = Math.min(a, x); c = Math.max(c, x); } return [a, c]; };
  const [l0, l1] = bb(1380, 1800, 560), [r0, r1] = bb(1790, 2250, 560); const A = l0 + r1; // 왼쪽 장갑 왼끝 = 뒤집은 오른쪽 장갑 왼끝
  const w = R[2] - R[0], h = R[3] - R[1]; const b = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) full.copy(b, y * w * 4, ((y + R[1]) * W + R[0]) * 4, ((y + R[1]) * W + R[2]) * 4);
  const X0s = 1886, X1s = 1952, SH = 66, Ys = 596; const ix = (x, y) => ((y - R[1]) * w + (x - R[0])) * 4; let n = 0; const src = Buffer.from(b);
  const dyL = 643 - 660, dyR = 660 - 670; /* 끈 양옆 털 끝 y(1886: 643, 1952: 660) = 66px 오른쪽 털 끝 y(1952: 660, 2018: 670) + 기울인 dy */
  for (let x = X0s - 8; x <= X1s + 8; x++) { const t = Math.max(0, Math.min(1, (x - X0s) / (X1s - X0s))), dy = Math.round(dyL + (dyR - dyL) * t); const f = x < X0s ? (x - X0s + 9) / 9 : x > X1s ? (X1s + 9 - x) / 9 : 1; for (let y = Ys; y <= YB; y++) { const k = ix(x, y), s = ix(x + SH, y - dy); const fy = Math.min(1, (y - Ys) / 8) * f; for (let c = 0; c < 4; c++) b[k + c] = Math.round(src[k + c] * (1 - fy) + src[s + c] * fy); n++; } }
  void src; for (let y = YB + 1; y < R[3]; y++) for (let x = R[0]; x < R[2]; x++) b[((y - R[1]) * w + (x - R[0])) * 4 + 3] = 0;
  for (let y = LB[1]; y < LB[3]; y++) for (let x = LB[0]; x < LB[2]; x++) full[(y * W + x) * 4 + 3] = 0;
  for (let y = R[1]; y < R[3]; y++) for (let x = R[0]; x < R[2]; x++) { const xt = A - x; if (xt < LB[0] || xt >= LB[2]) continue; const s = ((y - R[1]) * w + (x - R[0])) * 4, t = (y * W + xt) * 4; for (let c = 0; c < 4; c++) full[t + c] = b[s + c]; }
  { /* ③ 손목 털 폭 넓힘(12/24 3차: 팔 바깥 선 모서리가 털 위로 나옴) — y 420~500 에서 0 → 1 로 부드럽게, 털 가운데 x CX 기준 가로 SX 배(팔 양옆 ≈ 5px) */ const CX = 1598, SX = 1.2, src = Buffer.from(full); for (let y = 400; y < 720; y++) { const u = Math.max(0, Math.min(1, (y - 420) / 80)), s = 1 + (SX - 1) * u * u * (3 - 2 * u); if (s === 1) continue; for (let x = 1370; x < 1830; x++) { const xs = CX + (x - CX) / s, x0 = Math.floor(xs), f = xs - x0, t = (y * W + x) * 4; for (let c = 0; c < 4; c++) full[t + c] = Math.round(src[(y * W + x0) * 4 + c] * (1 - f) + src[(y * W + x0 + 1) * 4 + c] * f); } } }
  await sharp(full, { raw: { width: W, height: H, channels: 4 } }).png().toFile(OUT); console.log('left', l0, l1, 'right', r0, r1, 'A', A, 'inpaint', n); })();
