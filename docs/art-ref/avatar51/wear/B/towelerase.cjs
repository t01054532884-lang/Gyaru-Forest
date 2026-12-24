// 온천 수건 머리별 erase(12/24 관리자: 게임 시트에서 수건 밖 잘린 머리 조각 · 비스듬히 잘린 트윈 꼬리)
//   towel.cjs 다음에 node towelerase.cjs → doll/onsen_towel_erase_<머리>_orig.png · back_onsen_towel_erase_<머리>_orig.png (1686 틀, 머리 = default · bob · … · wolf)
//   기본 = towel.cjs 의 onsen_towel_erase(수건 있는 열은 수건 위 끝 위, 수건 밖은 비스듬한 선 위) 에서 머리마다:
//     twin: 수건 밖은 안 지움, 수건 위 정수리 칠만(가운데에서 채우듯) 지움 → 꼬리가 원래 둥근 윗면 · 안쪽 외곽선 그대로 수건 뒤에서 나옴(번짐 없음)
//     two_side_up: 수건 밖은 수건 옆 끝 아래 끝 위를 모두(위 묶음이 짧은 뿔처럼 남지 않게)
//     default: 수건 밖은 틀 y 249 위를 모두(옆 가운데 높이 회색 자국 없음)
//     side_wave: 수건 밖은 수건 아래 모서리에서 바깥으로 내려가는 선(기울기 1.1) 위를 지움 → 옆 웨이브가 수건 모서리 밑으로 들어간 듯(각진 조각 없음)
//   그다음 모든 머리: 보이는 머리(머리 층 × (1 − erase) × (1 − 수건)) 덩어리 중 작은 것(< 500px)이 수건 옆 끝 아래 끝 + 40 보다 위에 있으면 지움(떠 있는 점 · 뿔 조각 · 각진 조각)
const sharp = require('sharp'), path = require('path'), fs = require('fs'); const { STYLES } = require('./head.cjs'); const D = path.join(__dirname, 'doll'), HD = path.join(__dirname, '../../face/hairfit/doll2'), D2 = path.join(__dirname, '../../face/doll2');
const W = 1024, H = 1536, N = W * H, OFF = 150;
const fr = async (f) => sharp(f).extract({ left: 0, top: OFF, width: W, height: H }).ensureAlpha().raw().toBuffer();
const rd = async (f) => (fs.existsSync(f) ? sharp(f).ensureAlpha().raw().toBuffer() : null);
const hairFile = (n) => { for (const d of [HD, D2]) { const f = path.join(d, n + '_orig.png'); if (fs.existsSync(f)) return f; } return null; };
(async () => { const rep = {};
  for (const back of [false, true]) { const P = back ? 'back_' : ''; const E0 = await fr(path.join(D, P + 'onsen_towel_erase_orig.png')), T = await fr(path.join(D, P + 'onsen_towel_orig.png'));
    const topY = new Int32Array(W).fill(-1), botY = new Int32Array(W).fill(-1); for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) if (T[(y * W + x) * 4 + 3] > 128) { if (topY[x] < 0) topY[x] = y; botY[x] = y; } } let xl = 0; while (topY[xl] < 0) xl++; let xr = W - 1; while (topY[xr] < 0) xr--; const sideBot = Math.min(botY[xl + 4], botY[xr - 4]); const TL = 401, TR = 623;
    for (const st of STYLES) { const id = st || 'default'; const names = back ? [st ? 'back_hair_' + st : 'back_hair'] : (st ? ['hair_back_' + st, 'hair_front_' + st, 'hair_shade_' + st] : ['hair_back', 'hair_front', 'hair_shade', 'hair_behind']);
      const HA = new Float32Array(N); for (const n of names) { const f = hairFile(n); if (!f) continue; const b = await rd(f); for (let i = 0; i < N; i++) HA[i] = Math.max(HA[i], b[i * 4 + 3] / 255); }
      const E = new Float32Array(N); for (let i = 0; i < N; i++) E[i] = E0[i * 4 + 3] / 255;
      if (st === 'twin') for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (topY[x] < 0) { E[i] = 0; continue; } E[i] *= Math.max(0, Math.min(1, Math.min(x - TL, TR - x) + 0.5)); } /* 1px 로 또렷하게 끊음, 끊는 열 = 꼬리 안쪽 끝(TL · TR) */
      if (st === 'side_wave') for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (topY[x] >= 0 && x >= xl + 6 && x <= xr - 6) continue; const d = x < xl + 6 ? xl + 6 - x : x - (xr - 6), cut = sideBot - 4 + d * 1.1; const a = Math.max(0, Math.min(1, (cut - y) / 4 + 0.5)); E[y * W + x] = Math.max(E[y * W + x], a); }
      if (st === '') for (let y = 0; y < 249; y++) for (let x = 0; x < W; x++) if (topY[x] < 0 || x < xl + 4 || x > xr - 4) E[y * W + x] = Math.max(E[y * W + x], Math.max(0, Math.min(1, (249 - y) / 3))); /* 기본 머리: 수건 옆 가운데 높이의 반쯤 지워진 회색 자국 없앰 */
      if (st === 'two_side_up') for (let y = 0; y < sideBot; y++) for (let x = 0; x < W; x++) if (topY[x] < 0 || x < xl + 6 || x > xr - 6) E[y * W + x] = Math.max(E[y * W + x], Math.max(0, Math.min(1, (sideBot - y) / 6))); 
      // 작은 덩어리 지우기
      const V = new Uint8Array(N); for (let i = 0; i < N; i++) V[i] = HA[i] * (1 - E[i]) * (1 - T[i * 4 + 3] / 255) > 0.04 ? 1 : 0; const lab = new Int32Array(N); let nl = 0, killed = 0;
      for (let i = 0; i < N; i++) { if (!V[i] || lab[i]) continue; nl++; const st2 = [i], mem = []; lab[i] = nl; let ymax = 0; while (st2.length) { const j = st2.pop(); mem.push(j); const y = (j / W) | 0; if (y > ymax) ymax = y; for (const q of [j - 1, j + 1, j - W, j + W, j - W - 1, j - W + 1, j + W - 1, j + W + 1]) if (q >= 0 && q < N && V[q] && !lab[q]) { lab[q] = nl; st2.push(q); } }
        if (mem.length < 500 && ymax < sideBot + 40) { killed += mem.length; for (const j of mem) { const x = j % W, y = (j / W) | 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const q = (y + dy) * W + x + dx; if (q >= 0 && q < N) E[q] = 1; } } } }
      const o = Buffer.alloc(W * (H + OFF) * 4); for (let i = 0; i < N; i++) { const a = Math.round(E[i] * 255); if (!a) continue; const j = (i + OFF * W) * 4; o[j] = o[j + 1] = o[j + 2] = 255; o[j + 3] = a; }
      await sharp(o, { raw: { width: W, height: H + OFF, channels: 4 } }).png().toFile(path.join(D, `${P}onsen_towel_erase_${id}_orig.png`)); rep[P + id] = killed; } }
  console.log(JSON.stringify(rep)); })();
