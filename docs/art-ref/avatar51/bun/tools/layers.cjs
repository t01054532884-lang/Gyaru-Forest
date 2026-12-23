// 3) 레이어 나누기 (clean.png → ../doll/*.png). 색 + 자리(config.json 의 regions)로 나누고, 어두운 선은 가장 가까운 칸으로 보냄
// 출력: <이름>_mask.png(회색, 고른 색을 곱함) · <이름>_fixed.png(선·고정색) — 이름: hair_back · hair_front · face · eyes_* · nose · lips · tee · skirt · legwarmer · shoes · body_vis
// 원본이 바뀌면 regions 좌표만 다시 재서 고침
const path = require('path'), fs = require('fs'); const L = require('./lib.cjs'); const sharp = L.sharp;
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'doll'), W = 1024, H = 1536, N = W * H;
const C = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')), R = C.regions;
const CLS = ['none', 'hair', 'skin', 'tee', 'skirt', 'legwarmer', 'shoes', 'eye', 'lips', 'nose', 'silver', 'brow', 'pearl'];
const K = Object.fromEntries(CLS.map((c, i) => [c, i]));
(async () => {
  const p = await sharp(path.join(ROOT, 'work/clean.png')).ensureAlpha().raw().toBuffer();
  const A = (j) => p[j * 4 + 3];
  const hs = new Float32Array(N * 3); for (let j = 0; j < N; j++) { const [h, s, v] = L.hsv(p[j * 4], p[j * 4 + 1], p[j * 4 + 2]); hs[j * 3] = h; hs[j * 3 + 1] = s; hs[j * 3 + 2] = v; }
  const poly = (k) => L.polyMask(W, H, R[k]);
  const face = poly('face'), eyes = poly('eyes'), lips = poly('lips'), nose = poly('nose'), hairZone = poly('hairZone');
  // 씨앗에서 동시에 자라기: 어두운 선은 못 넘고, 칸마다 맞는 색만 지남 → 경계가 원본 선을 따라감
  const cls = new Uint8Array(N), dist = new Int32Array(N).fill(-1);
  const isDark = (j) => hs[j * 3 + 2] < (R.darkV ?? 95);
  const skinC = (j) => { const h = hs[j * 3], s = hs[j * 3 + 1], v = hs[j * 3 + 2]; return h >= 6 && h <= 38 && s > 0.25 && v > 105; };
  const light = (j) => hs[j * 3 + 1] < 0.26 && hs[j * 3 + 2] > 150;
  const pinkC = (j) => { const h = hs[j * 3], s = hs[j * 3 + 1]; return (h >= 290 || h <= 22) && s > 0.12; };
  const ok = { hair: (j) => !skinC(j) && !light(j) || (hs[j * 3] >= 300 || hs[j * 3] <= 20), skin: (j) => skinC(j) || (face[j] && pinkC(j) && hs[j * 3 + 2] > 175), tee: light, skirt: light, legwarmer: (j) => pinkC(j) || light(j), shoes: (j) => pinkC(j) || light(j) };
  const faceD = L.dilate(face, W, H, 8);
  const q = [];
  for (const [name, pts] of Object.entries(R.seeds)) for (const [x, y] of pts) { const j = y * W + x; if (A(j) < 8) { console.log('씨앗이 그림 밖', name, x, y); continue; } cls[j] = K[name]; q.push(j); }
  for (let h0 = 0; h0 < q.length; h0++) { const j = q[h0], x = j % W, c = cls[j], f = ok[CLS[c]]; for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) if (k >= 0 && k < N && !cls[k] && A(k) >= 8 && (!isDark(k) || (c === K.hair && hairZone[k] && !faceD[k])) && f(k)) { cls[k] = c; q.push(k); } }
  // 눈 · 입 · 코: 상자 안에서 피부색이 아닌 점 (선 포함)
  for (let j = 0; j < N; j++) { if (A(j) < 8) continue; if (eyes[j] && !skinC(j) && !(face[j] && pinkC(j) && hs[j * 3 + 2] > 165 && hs[j * 3 + 1] < 0.62)) cls[j] = K.eye; else if (lips[j] && (pinkC(j) || isDark(j)) && !skinC(j)) cls[j] = K.lips; }
  { const vs = []; for (let j = 0; j < N; j++) if (face[j] && cls[j] === K.skin) vs.push(hs[j * 3 + 2]); vs.sort((a, b) => a - b); const med = vs[vs.length >> 1] || 200; for (let j = 0; j < N; j++) if (nose[j] && A(j) >= 8 && hs[j * 3 + 2] < med - 18) cls[j] = K.nose; }
  // 치마 주름 판 아래쪽 연살구 그늘이 피부로 잡히는 것 → 치마 (skirtSkinFix = [x0, x1, y0, y1], 팔·손 밖)
  if (R.skirtSkinFix) { const [x0, x1, y0, y1] = R.skirtSkinFix; for (let y = y0; y < y1; y++) for (let x = x0; x <= x1; x++) { const j = y * W + x; if (cls[j] === K.skin) cls[j] = K.skirt; } }
  // 앞머리 가닥 사이로 보이는 이마: face 안 피부색 점은 피부 (선으로 막혀 씨앗이 못 가도)
  for (let j = 0; j < N; j++) if (face[j] && A(j) >= 8 && cls[j] === K.hair && skinC(j) && hs[j * 3 + 2] > 150) cls[j] = K.skin;
  // 앞머리 덮인 이마 (bangSolidY 위) 는 머리
  for (let j = 0; j < (R.bangSolidY || 0) * W; j++) if (cls[j] === K.skin && face[j]) cls[j] = K.hair;
  // 신발 안 밝은 회색 = 버클(은색)
  for (let j = 0; j < N; j++) if (cls[j] === K.shoes && light(j) && hs[j * 3 + 1] < 0.12) cls[j] = K.silver;
  const line = new Uint8Array(N); for (let j = 0; j < N; j++) if (A(j) >= 8 && !cls[j]) line[j] = 1;
  // 선 · 남은 점 → 가장 가까운 칸
  const q2 = []; for (let j = 0; j < N; j++) if (cls[j]) q2.push(j);
  for (let h0 = 0; h0 < q2.length; h0++) { const j = q2[h0], x = j % W; for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) if (k >= 0 && k < N && !cls[k] && A(k) >= 8) { cls[k] = cls[j]; q2.push(k); } }
  if (R.skirtSkinFix) { const [x0, x1, y0, y1] = R.skirtSkinFix; for (let y = y0; y < y1; y++) for (let x = x0; x <= x1; x++) { const j = y * W + x; if (cls[j] === K.skin) cls[j] = K.skirt; } }
  // 나눈 뒤 고치기 (선까지 붙인 다음):
  // 1) 이마(앞머리 틈) · 귀 안쪽 피부색 → 얼굴 살
  const ears = L.polyMask(W, H, R.ears || []);
  for (let j = 0; j < N; j++) if ((face[j] || ears[j]) && cls[j] === K.hair && skinC(j)) cls[j] = K.skin;
  // 2) 신발 끈 윗단(strapTop) 아래 레그워머 → 신발 (끈 · 버클 · 발등 · 밑창 · 굽 전부 신발)
  if (R.strapTop) for (let j = R.strapTop * W; j < N; j++) if (cls[j] === K.legwarmer) cls[j] = K.shoes;
  // 3) 레그워머 방울 = 진주 (고정색): 상자 안 밝은 회색 점 → 5px 넓혀 테두리까지
  { const pm = new Uint8Array(N); for (const [x0, y0, x1, y1] of R.pearlZones || []) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const j = y * W + x; if (A(j) >= 8 && hs[j * 3 + 1] < 0.16 && hs[j * 3 + 2] > 175) pm[j] = 1; }
    let cur = pm; for (let it = 0; it < 10; it++) { const nx = L.dilate(cur, W, H, 1); for (let j = 0; j < N; j++) if (nx[j] && !cur[j] && !(A(j) >= 8 && (hs[j * 3 + 1] < 0.32 || hs[j * 3 + 2] < 110))) nx[j] = 0; cur = nx; }
    const zm = new Uint8Array(N); for (const [x0, y0, x1, y1] of R.pearlZones || []) for (let y = y0 - 4; y <= y1 + 4; y++) for (let x = x0 - 4; x <= x1 + 4; x++) zm[y * W + x] = 1;
    for (let j = 0; j < N; j++) if (cur[j] && zm[j] && A(j) >= 8 && (cls[j] === K.legwarmer || pm[j])) cls[j] = K.pearl; }
  // 4) 눈썹: 상자 안에서 둘레 피부보다 확실히 어두운 점 (눈 칸 제외)
  { const bm = L.polyMask(W, H, R.brows || []); const vs = []; for (let j = 0; j < N; j++) if (bm[j] && cls[j] === K.skin) vs.push(hs[j * 3 + 2]); vs.sort((x, y) => x - y); const md = vs[vs.length >> 1] || 220;
    for (let j = 0; j < N; j++) if (bm[j] && A(j) >= 8 && cls[j] !== K.hair && hs[j * 3 + 2] < md - 28) { let nh = false; for (let d = -2; d <= 2 && !nh; d++) for (let e = -2; e <= 2; e++) if (cls[j + d * W + e] === K.hair) { nh = true; break; } if (!nh) cls[j] = K.brow; } }
  fs.writeFileSync(path.join(ROOT, 'work/line.bin'), Buffer.from(line));
  // 한 줄 색 지도 (검수용)
  const PAL = { 0: [0, 0, 0, 0], 1: [120, 40, 70, 255], 2: [240, 170, 120, 255], 3: [250, 250, 250, 255], 4: [200, 210, 255, 255], 5: [255, 120, 180, 255], 6: [200, 40, 120, 255], 7: [60, 160, 255, 255], 8: [255, 0, 90, 255], 9: [255, 220, 0, 255], 10: [160, 160, 160, 255], 11: [0, 200, 0, 255], 12: [0, 255, 255, 255] };
  const map = Buffer.alloc(N * 4); for (let j = 0; j < N; j++) { const c = PAL[cls[j]]; for (let k = 0; k < 4; k++) map[j * 4 + k] = c[k]; }
  await L.save(path.join(ROOT, 'work/classes.png'), map, W, H);
  fs.writeFileSync(path.join(ROOT, 'work/classes.bin'), Buffer.from(cls));
  const cnt = {}; for (let j = 0; j < N; j++) if (cls[j]) cnt[CLS[cls[j]]] = (cnt[CLS[cls[j]]] || 0) + 1; console.log('classes', cnt);
})();
