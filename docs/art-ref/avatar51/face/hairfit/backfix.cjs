// 뒤 층(hair_back) 손질(12/24 3팀 시트: 밝은 머리 #ffe38a · 갸름한 얼굴 catwalk 에서 볼 · 옆머리 사이로 보이는 곳) — hairfit.cjs 다음에: node backfix.cjs
//   CLIP: 얼굴형 9종 모두에서 몸 · 목 · 맨얼굴 · 앞머리 · 그늘에 덮이는 칸만 남김 → 턱 옆 외곽선 없는 쐐기 없앰(updo · twin)
//   FILL: 귀 아래 틈(배경이 보이던 곳)을 뒤 층 색으로 메움 — 뒤 층은 몸 · 얼굴 · 귀 아래라 틈에만 보임(high_pony 오른쪽 귀 아래, 앞머리 속 뒷머리 면이 y 418 에서 일자로 끝남)
const fs = require('fs'), path = require('path'), sharp = require('sharp'); const W = 1024, H = 1536, N = W * H;
const D2 = path.join(__dirname, '../doll2'), HD = path.join(__dirname, 'doll2'), BODY = path.join(__dirname, '../../bun/doll/body_orig.png');
const SHAPES = ['baby', 'catwalk', 'default', 'diva', 'heart', 'idol', 'runway', 'slim', 'square'];
const JOB = { updo: { clip: true }, twin: { clip: true }, high_pony: { fill: [[615, 330, 700, 430]] } };
const rd = async (f) => (fs.existsSync(f) ? sharp(f).ensureAlpha().raw().toBuffer() : null);
(async () => { const body = await rd(BODY); const shp = []; for (const s of SHAPES) shp.push([await rd(path.join(D2, 'neck_' + s + '_orig.png')), await rd(path.join(D2, 'face_base_' + s + '_orig.png'))]);
  for (const [st, job] of Object.entries(JOB)) { const f = path.join(HD, 'hair_back_' + st + '_orig.png'); const b = await rd(f); const fr = await rd(path.join(HD, 'hair_front_' + st + '_orig.png')), sh = await rd(path.join(HD, 'hair_shade_' + st + '_orig.png')); let cut = 0, add = 0;
    if (job.clip) for (let k = 0; k < N; k++) { if (!b[k * 4 + 3]) continue; const base = Math.max(body[k * 4 + 3], fr[k * 4 + 3], sh ? sh[k * 4 + 3] : 0); let ok = true; for (const [nk, fb] of shp) { const c = Math.max(base, nk ? nk[k * 4 + 3] : 0, fb ? fb[k * 4 + 3] : 0); if (c < 250) { ok = false; break; } } if (!ok) { b[k * 4 + 3] = 0; cut++; } }
    if (job.fill) { const cols = []; for (let k = 0; k < N; k++) if (b[k * 4 + 3] === 255) cols.push(k); const ref = cols[Math.floor(cols.length / 2)]; for (const [x0, y0, x1, y1] of job.fill) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = y * W + x; if (b[k * 4 + 3] === 255) continue; for (let c = 0; c < 3; c++) b[k * 4 + c] = b[ref * 4 + c]; b[k * 4 + 3] = 255; add++; } }
    await sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(f); console.log(st, '지움', cut, '메움', add); } })();
