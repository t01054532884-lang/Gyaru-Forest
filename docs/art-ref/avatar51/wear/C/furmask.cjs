// 퍼 재킷 털만 따로 마스크(12/24 관리자: 무늬를 고르면 털 깃 · 소매에도 하트가 비침) → doll/<layer>_fur_mask.png (앞 · 뒤)
//   털 = 원본에서 크림색(채도 < 0.28, 밝기 > 120) 칸 → 닫기(R=2) · 1200칸 미만 조각(은 단추 · 소매 윤기 줄) 버림 → 바깥으로 1px 넓혀 털 끝 결까지
//   값 = 그 칸의 옷 마스크 값 그대로(회색 · 알파) × 털 몫 — 3팀이 무늬 칠할 때 옷 마스크에서 빼고, 털은 이 마스크로 따로 색칠
//   node furmask.cjs → 숫자
const path = require('path'), sharp = require('sharp'); const W = 1024, H = 1536, N = W * H; const D = path.join(__dirname, 'doll');
(async () => { const rep = {}; for (const name of ['fur_collar_jacket', 'back_fur_collar_jacket']) {
    const o = await sharp(path.join(D, name + '_orig.png')).ensureAlpha().raw().toBuffer(), m = await sharp(path.join(D, name + '_mask.png')).ensureAlpha().raw().toBuffer();
    let F = new Uint8Array(N); for (let k = 0; k < N; k++) { if (o[k * 4 + 3] < 128) continue; const r = o[k * 4], g = o[k * 4 + 1], b = o[k * 4 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = 0.299 * r + 0.587 * g + 0.114 * b; if (mx && (mx - mn) / mx < 0.28 && l > 120) F[k] = 1; }
    const morph = (A, R, dil) => { const B = new Uint8Array(N); for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) { let v = dil ? 0 : 1; for (let dy = -R; dy <= R && v === (dil ? 0 : 1); dy++) for (let dx = -R; dx <= R; dx++) { if (dx * dx + dy * dy > R * R) continue; const a = A[(y + dy) * W + x + dx]; if (dil && a) { v = 1; break; } if (!dil && !a) { v = 0; break; } } B[y * W + x] = v; } return B; };
    F = morph(morph(F, 2, true), 2, false);
    const lab = new Int32Array(N).fill(-1); let dropped = 0; for (let k = 0; k < N; k++) { if (!F[k] || lab[k] >= 0) continue; const st = [k], mem = []; lab[k] = k; while (st.length) { const q = st.pop(); mem.push(q); for (const r of [q - 1, q + 1, q - W, q + W]) if (F[r] && lab[r] < 0) { lab[r] = k; st.push(r); } } if (mem.length < 1200) { for (const q of mem) F[q] = 0; dropped++; } /* 은 단추 · 소매 윤기 줄(크림색이지만 털 아님)은 작은 조각이라 버림 */ }
    F = morph(F, 1, true);
    const out = Buffer.alloc(N * 4); let px = 0; for (let k = 0; k < N; k++) if (F[k] && m[k * 4 + 3]) { m.copy(out, k * 4, k * 4, k * 4 + 4); px++; }
    await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, name + '_fur_mask.png')); rep[name] = { fur_px: px, dropped_small: dropped }; }
  console.log(JSON.stringify(rep)); })();
