// 앞머리 끔용 hair_side: bun hair_front 에서 앞머리(01-a 얼굴 칸 안 · y < bangsBottom)만 뺀 것. 옆머리 · 정수리는 그대로
// (옆머리까지 빼면 그 밑에 01-a 얼굴 옆선 · 귀 사이가 비어 있어서 앞머리만 뺌)
const path = require('path'), fs = require('fs'); const { L, FACE, BUN, W, H, N, read } = require('./flib.cjs');
const C = JSON.parse(fs.readFileSync(path.join(FACE, 'config.json'), 'utf8')), R = JSON.parse(fs.readFileSync(path.join(BUN, 'config.json'), 'utf8')).regions;
(async () => { // 머리선: 관자놀이 두 점(hairline.l · r)과 이마 꼭대기(hairline.top)를 지나는 반타원. 그 안의 앞머리만 뺌, 가장자리 feather px 부드럽게
  const HL = C.hairline, hcx = (HL.l[0] + HL.r[0]) / 2, ax = (HL.r[0] - HL.l[0]) / 2, by = HL.l[1] - HL.top; const cut = new Float32Array(N);
  for (let y = HL.top - 4; y < C.bangsBottom; y++) for (let x = HL.l[0] - 6; x <= HL.r[0] + 6; x++) { const u = (x - hcx) / ax, v = y >= HL.l[1] ? 0 : (HL.l[1] - y) / by; const r = Math.sqrt(u * u + v * v); const dpx = (1 - r) * Math.min(ax, by); cut[y * W + x] = Math.max(0, Math.min(1, dpx / HL.feather + 0.5)); }
  const meta = JSON.parse(fs.readFileSync(path.join(BUN, 'doll/layers.json'), 'utf8')).layers.find((l) => l.name === 'hair_front'); let n = 0;
  for (const k of ['orig', 'mask', 'gloss', 'fixed']) { const f = path.join(BUN, 'doll', `hair_front_${k}.png`); if (!fs.existsSync(f)) continue; const b = Buffer.from((await read(f)).b); for (let j = 0; j < N; j++) if (cut[j] > 0 && b[j * 4 + 3]) { b[j * 4 + 3] = Math.round(b[j * 4 + 3] * (1 - cut[j])); if (k === 'orig' && cut[j] > 0.5) n++; } await L.save(path.join(FACE, 'doll', `hair_side_${k}.png`), b, W, H); }
  const info = { rep: [{ ...meta, name: 'hair_side', note: 'hair_front - 앞머리 (앞머리 끔일 때 hair_front 대신)', removed: n }] }; fs.writeFileSync(path.join(FACE, 'work/hair.json'), JSON.stringify(info, null, 1)); console.log('앞머리로 뺀 점', n); })();
