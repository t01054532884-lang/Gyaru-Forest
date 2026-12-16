// 🧹 어깨선 옆 점선 조각 지우기 (관리자 12/16 2차: off_shoulder·lace_blouse·cardigan_ribbon 앞 얼굴 목 양옆 머리색 점선)
//   node server/tools/shoulder-clean.mjs top-off_shoulder top-lace_blouse ...   (APPLY=1 이면 저장)
// 어깨 띠(Y0~Y1) 안에서 폭 4px 이하 가는 줄·점(열기 r=2)과 작은 조각(<300px)만 지움 — 소매 퍼프처럼 두꺼운 곳은 그대로
import { createRequire } from 'node:module';
import fs from 'node:fs';
const sharp = createRequire(import.meta.url)('sharp');
const W = 1024, H = 1536, Y0 = 590, Y1 = 760, R = 2, APPLY = process.env.APPLY === '1';
const raw = (f) => sharp(f).ensureAlpha().raw().toBuffer();
const morph = (src, keepIf) => { const o = new Uint8Array(W * H); for (let y = Y0 - R; y < Y1 + R; y++) for (let x = R; x < W - R; x++) { let c = 0, t = 0; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { if (dx * dx + dy * dy > R * R + 1) continue; t++; c += src[(y + dy) * W + x + dx]; } o[y * W + x] = keepIf(c, t) ? 1 : 0; } return o; };
for (const id of process.argv.slice(2)) {
  const ex = ['fixed', 'mask', 'mask2', 'skin', 'waist'].map((k) => `public/doll/${id}_${k}.png`).filter((f) => fs.existsSync(f));
  const bufs = await Promise.all(ex.map(raw));
  const on = new Uint8Array(W * H);
  for (const b of bufs) for (let p = (Y0 - 10) * W; p < (Y1 + 10) * W; p++) if (b[p * 4 + 3] > 8) on[p] = 1;
  const opened = morph(morph(on, (c, t) => c === t), (c) => c > 0); // 깎았다 다시 불림 = 가는 줄 사라짐
  const kill = new Uint8Array(W * H); let n = 0;
  for (let y = Y0; y < Y1; y++) for (let x = 0; x < W; x++) { const p = y * W + x; if (on[p] && !opened[p]) { kill[p] = 1; n++; } }
  // 작은 조각 — 맨살(skin) 그림 빼고 옷 그림만으로 이어짐을 봄 (맨살 칸이 조각을 큰 옷에 이어 붙여서 안 지워졌음)
  const cl = new Uint8Array(W * H);
  ex.forEach((f, i) => { if (f.endsWith('_skin.png')) return; const b = bufs[i]; for (let p = (Y0 - 10) * W; p < (Y1 + 10) * W; p++) if (b[p * 4 + 3] > 8) cl[p] = 1; });
  const lab = new Uint8Array(W * H);
  for (let p = Y0 * W; p < Y1 * W; p++) { if (!cl[p] || kill[p] || lab[p]) continue; const st = [p], pix = []; lab[p] = 1; while (st.length) { const q = st.pop(); pix.push(q); const x = q % W, y = (q / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const r = (y + dy) * W + x + dx; if (y + dy < Y0 - 10 || y + dy >= Y1 + 10) continue; if (cl[r] && !kill[r] && !lab[r]) { lab[r] = 1; st.push(r); } } } if (pix.length < 300) for (const q of pix) { kill[q] = 1; n++; } }
  console.log(id, 'remove px', n);
  if (APPLY && n) for (let i = 0; i < ex.length; i++) { const b = bufs[i]; for (let p = 0; p < W * H; p++) if (kill[p]) b[p * 4 + 3] = 0; await sharp(b, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(ex[i] + '.tmp'); fs.renameSync(ex[i] + '.tmp', ex[i]); }
}
