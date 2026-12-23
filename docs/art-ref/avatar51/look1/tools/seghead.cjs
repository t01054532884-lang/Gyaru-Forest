// 머리 원본(head_sym, 옛 좌표) → 머리카락(뒤·앞) · 얼굴 피부 · 눈 · 입술 · 리본 · 귀걸이 분류 지도
const path = require('path'); const L = require('./seglib.cjs'); const T = path.resolve(__dirname, '../trace');
// 남길 곳(왼쪽 반, 가운데 x 511 에서 시작·끝) — 옆 인물·몸은 뺌
const KEEP = [[511, 170], [462, 174], [450, 150], [425, 112], [392, 80], [362, 82], [346, 112], [330, 150], [290, 150], [240, 160], [190, 182], [158, 205], [130, 225], [104, 285], [90, 350], [84, 430], [76, 540], [66, 660], [78, 740], [104, 810], [122, 870], [150, 925], [200, 948], [262, 938], [292, 900], [294, 830], [286, 770], [298, 720], [318, 690], [380, 656], [440, 646], [511, 652]];
async function run() {
  const { d, W, H } = await L.load(path.join(T, 'head_sym.png')), N = W * H;
  const keep = L.polyMask(W, H, [L.symP(KEEP)]), G = L.grad(W, H, d);
  const seeds = []; for (let i = 0; i < N; i++) if (!keep[i] || d[i * 4 + 3] < 128) seeds.push(i);
  const bg = L.flood(W, H, seeds, (i) => !keep[i] || d[i * 4 + 3] < 128 || G[i] < +(process.env.THR || 11));
  const sil = new Uint8Array(N); for (let i = 0; i < N; i++) sil[i] = bg[i] ? 0 : 1;
  const silF = L.fillHoles(W, H, L.largest(W, H, sil));
  // 피부: 주황빛 분홍 (머리카락보다 노랗고 채도 낮음)
  const skin = new Uint8Array(N); for (let i = 0; i < N; i++) if (silF[i]) { const [h, s, v] = L.hsv(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); if ((h >= 352 || h <= 32) && s > 0.18 && s < 0.6 && v > 150) skin[i] = 1; }
  const face0 = L.largest(W, H, L.erode(W, H, skin, 1), 580 * W + 440); const face = L.fillHoles(W, H, L.dilate(W, H, face0, 2));
  for (let i = 0; i < N; i++) if (!silF[i]) face[i] = 0;
  const out = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) { const o = i * 4; if (!silF[i]) { out[o + 3] = 0; continue; } const c = face[i] ? [255, 200, 120] : [255, 60, 160]; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255; }
  await L.save(path.join(T, 'head_cls.png'), W, H, out);
  require('fs').writeFileSync(path.join(T, 'head_masks.bin'), Buffer.concat([Buffer.from(silF), Buffer.from(face)]));
}
run();
