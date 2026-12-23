// 새 기본 몸 (기획 51 6절: 머리 : 전체 = 1 : 3.3) — 옷 자국에서 따지 않고 새로 그림, 맨발 포함, 외곽선 같은 굵기
// 최종 좌표 1024×1536, 가운데 x 511. 머리카락 맨 위 90 · 턱 511 (머리 421) · 발바닥 1480 (전체 1390 = 421 × 3.30)
// 머리 묶음(옛 좌표)은 k 0.805, 기준점 (511, −91.8) → 눈 가운데 (511, 397.5)
// 출력: ../doll2/body_mask.png · body_fixed.png · hands_mask.png · hands_fixed.png · nails_clip.png
const path = require('path'), sharp = require('sharp'); const { smooth, LN } = require('./lib.cjs');
const D = path.resolve(__dirname, '../doll2'), W = 1024, H = 1536, AX = 511, SS = 2; // 2배로 그려 선을 매끈하게
const mir = (P) => P.map(([x, y]) => [2 * AX - x, y]);
const mirD = (d) => d.replace(/(-?\d+\.?\d*),(-?\d+\.?\d*)/g, (m, x, y) => `${(2 * AX - +x).toFixed(1)},${y}`);
const RATIO = { hairTop: 90, chin: 511, sole: 1480, head: 421, total: 1390, ratio: 3.30, headK: 0.805, headPivot: [511, -91.8], eyesMid: [511, 397.5] };
// ── 몸통 (왼쪽 반, 가운데 위 → 왼쪽 → 가운데 아래)
const TORSO = [[511, 496], [477, 498], [475, 528], [471, 543], [446, 552], [418, 560], [399, 569], [387, 584], [389, 602], [413, 613], [416, 640], [426, 690], [439, 735], [433, 780], [414, 826], [397, 860], [397, 896], [440, 912], [490, 920], [511, 922]];
// ── 다리 (왼쪽): 바깥 위 → 무릎 → 발목 → 발 → 안쪽 위
const LEG = [[418, 818], [401, 858], [391, 900], [391, 960], [394, 1020], [394, 1062], [392, 1102], [396, 1162], [404, 1262], [410, 1352], [412, 1398], [404, 1418], [394, 1446], [396, 1470], [416, 1482], [466, 1482], [480, 1472], [478, 1444], [466, 1414], [458, 1398], [456, 1352], [460, 1262], [466, 1162], [468, 1102], [470, 1062], [476, 1004], [487, 956], [499, 937], [508, 912], [452, 850]];
// ── 팔 (왼쪽): 어깨 바깥 → 팔꿈치 → 손목 바깥 → 손목 안 → 겨드랑이
const ARM = [[392, 574], [380, 604], [372, 650], [366, 700], [362, 722], [352, 770], [341, 814], [355, 822], [367, 818], [378, 772], [388, 726], [398, 682], [408, 636], [414, 612], [404, 586]];
const WRIST = [354, 818];
function shapes() {
  const torso = smooth([...TORSO, ...mir(TORSO).reverse()], true, 0.42);
  const leg = smooth(LEG, true, 0.42), arm = smooth(ARM, true, 0.42);
  return { torso, legs: [leg, mirD(leg)], arms: [arm, mirD(arm)] };
}
// 손 (손등, 손가락 4개 + 엄지, 네일 자리) — 손목 가운데 기준 지역 좌표
function handSvg(side, mode) { // mode: 'fill' | 'line' | 'nail'
  const cap = ([x1, y1], [x2, y2], w) => { const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy), nx = -dy / l * w / 2, ny = dx / l * w / 2; return `M${x1 + nx},${y1 + ny} L${x2 + nx},${y2 + ny} A${w / 2},${w / 2} 0 0 0 ${x2 - nx},${y2 - ny} L${x1 - nx},${y1 - ny} Z`; };
  const F = [[[-17, 31], [-19, 50], 7], [[-8, 34], [-8.5, 59], 7.6], [[1, 35], [1.5, 62], 8], [[10, 34], [11.5, 58], 7.6]];
  const TH = [[15, 16], [23, 40], 8];
  const PALM = smooth([[-19, 0], [-22, 16], [-21, 31], [-16, 38], [0, 40], [16, 37], [22, 24], [21, 6], [19, 0]], true, 0.4);
  const st = `stroke="${LN}" stroke-width="2.2" stroke-linejoin="round"`;
  let body;
  if (mode === 'nail') body = [...F, TH].map(([p, q, w]) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / l, uy = (q[1] - p[1]) / l; const cx = q[0] - ux * 4, cy = q[1] - uy * 4; return `<ellipse cx="${cx}" cy="${cy}" rx="${w * 0.3}" ry="${w * 0.45}" transform="rotate(${Math.atan2(uy, ux) * 180 / Math.PI - 90} ${cx} ${cy})" fill="#fff"/>`; }).join('');
  else body = `<path d="${cap(...TH)}" fill="#fff" ${mode === 'line' ? st : ''}/><path d="${PALM}" fill="#fff" ${mode === 'line' ? st : ''}/>${F.map(([p, q, w]) => `<path d="${cap(p, q, w)}" fill="#fff" ${mode === 'line' ? st : ''}/>`).join('')}<rect x="-18" y="22" width="35" height="16.5" fill="#fff"/><rect x="-17.5" y="-3" width="35" height="8" fill="#fff"/>`;
  const [wx, wy] = side ? [2 * AX - WRIST[0], WRIST[1]] : WRIST;
  return `<g transform="translate(${wx} ${wy}) ${side ? 'scale(-1 1) ' : ''}rotate(14) scale(0.95)">${body}</g>`;
}
const svgDoc = (body, s = SS) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * s}" height="${H * s}" viewBox="0 0 ${W} ${H}">${body}</svg>`);
async function raw(buf) { return (await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data; }
async function down(rgba, w, h) { return sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).resize(W, H, { kernel: 'lanczos3' }).png().toBuffer(); }
(async () => {
  const S = shapes(), W2 = W * SS, H2 = H * SS, N2 = W2 * H2;
  const all = [S.torso, ...S.legs, ...S.arms].map((d) => `<path d="${d}" fill="#fff"/>`).join('');
  const A = await raw(svgDoc(all));
  const inside = (i) => A[i * 4 + 3] > 127;
  // 바깥까지 거리(2배 픽셀, 최대 40) — 외곽선·셀 그늘에 씀
  const dist = new Uint8Array(N2).fill(255); const q = [];
  for (let i = 0; i < N2; i++) if (!inside(i)) { dist[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) { const i = q[h], d = dist[i]; if (d >= 40) continue; const x = i % W2; for (const j of [x > 0 ? i - 1 : -1, x < W2 - 1 ? i + 1 : -1, i - W2, i + W2]) if (j >= 0 && j < N2 && dist[j] > d + 1) { dist[j] = d + 1; q.push(j); } }
  // 셀 그늘: 그림자 모양(목 밑·겨드랑이·허리 옆·허벅지 안쪽·무릎 아래)
  const shadeShapes = [
    `<path d="M470,505 Q511,540 552,505 L552,532 Q511,552 470,532 Z"/>`, // 턱 밑 목 그늘
    `<path d="${smooth([[414, 612], [420, 650], [432, 700], [440, 736], [452, 700], [436, 650], [422, 615]], true)}"/>`, `<path d="${mirD(smooth([[414, 612], [420, 650], [432, 700], [440, 736], [452, 700], [436, 650], [422, 615]], true))}"/>`,
    `<path d="${smooth([[500, 916], [488, 952], [478, 1000], [470, 1060], [458, 1050], [466, 990], [480, 940]], true)}"/>`, `<path d="${mirD(smooth([[500, 916], [488, 952], [478, 1000], [470, 1060], [458, 1050], [466, 990], [480, 940]], true))}"/>`,
    `<path d="${smooth([[384, 600], [398, 640], [400, 700], [390, 700], [380, 640]], true)}"/>`, `<path d="${mirD(smooth([[384, 600], [398, 640], [400, 700], [390, 700], [380, 640]], true))}"/>`,
  ];
  const SH = await raw(svgDoc(`<g fill="#fff">${shadeShapes.join('')}</g>`));
  const M = Buffer.alloc(N2 * 4), F = Buffer.alloc(N2 * 4); const lc = [0x4a, 0x1d, 0x3a];
  for (let i = 0; i < N2; i++) { if (!inside(i)) continue; const d = dist[i] / SS; // 실제 픽셀
    let g = 252; if (d < 7) g = 230 + (d / 7) * 22; if (SH[i * 4 + 3] > 127) g = Math.min(g, 222);
    M[i * 4] = M[i * 4 + 1] = M[i * 4 + 2] = Math.round(g); M[i * 4 + 3] = A[i * 4 + 3];
    if (dist[i] <= 3 * SS) { F[i * 4] = lc[0]; F[i * 4 + 1] = lc[1]; F[i * 4 + 2] = lc[2]; F[i * 4 + 3] = 255; } }
  // 안쪽 선: 쇄골·배꼽·무릎·발가락·발목 (외곽선보다 가늘게)
  const inner = [smooth([[470, 562], [486, 566], [500, 562]]), mirD(smooth([[470, 562], [486, 566], [500, 562]])), `M511,766 L511,776`, smooth([[414, 1066], [432, 1074], [450, 1066]]), mirD(smooth([[414, 1066], [432, 1074], [450, 1066]])),
    `M434,1462 L434,1480 M448,1460 L448,1480 M460,1458 L461,1478`, mirD(`M434,1462 L434,1480 M448,1460 L448,1480 M460,1458 L461,1478`), smooth([[408, 1412], [432, 1420], [458, 1412]]), mirD(smooth([[408, 1412], [432, 1420], [458, 1412]])),
    smooth([[388, 586], [396, 600], [410, 610]]), mirD(smooth([[388, 586], [396, 600], [410, 610]]))];
  const IL = await raw(svgDoc(`<g fill="none" stroke="${LN}" stroke-width="2" stroke-linecap="round">${inner.map((d) => `<path d="${d}"/>`).join('')}</g>`));
  for (let i = 0; i < N2; i++) { const a = IL[i * 4 + 3]; if (a && inside(i)) { const t = a / 255; F[i * 4] = lc[0]; F[i * 4 + 1] = lc[1]; F[i * 4 + 2] = lc[2]; F[i * 4 + 3] = Math.max(F[i * 4 + 3], Math.round(255 * t * 0.8)); } }
  await sharp(await down(M, W2, H2)).toFile(path.join(D, 'body_mask.png'));
  await sharp(await down(F, W2, H2)).toFile(path.join(D, 'body_fixed.png'));
  // 손 (치마 위에 따로)
  const hf = await raw(svgDoc(handSvg(0, 'fill') + handSvg(1, 'fill'))), hl = await raw(svgDoc(handSvg(0, 'line') + handSvg(1, 'line')));
  const HM = Buffer.alloc(N2 * 4), HF = Buffer.alloc(N2 * 4);
  for (let i = 0; i < N2; i++) { const a = hf[i * 4 + 3]; if (!a) continue; HM[i * 4] = HM[i * 4 + 1] = HM[i * 4 + 2] = 246; HM[i * 4 + 3] = a; const o = i * 4, lum = (hl[o] + hl[o + 1] + hl[o + 2]) / 3, la = hl[o + 3] ? Math.max(0, Math.min(1, (250 - lum) / 170)) : 0; if (la > 0.02) { HF[o] = lc[0]; HF[o + 1] = lc[1]; HF[o + 2] = lc[2]; HF[o + 3] = Math.round(la * 255); } }
  await sharp(await down(HM, W2, H2)).toFile(path.join(D, 'hands_mask.png'));
  await sharp(await down(HF, W2, H2)).toFile(path.join(D, 'hands_fixed.png'));
  await sharp(svgDoc(handSvg(0, 'nail') + handSvg(1, 'nail'), 1)).png().toFile(path.join(D, 'nails_clip.png'));
  require('fs').writeFileSync(path.join(D, 'ratio.json'), JSON.stringify({ ...RATIO, note: '기획 51 6절: 머리카락 맨 위(리본 제외)~턱 : 머리카락 맨 위~발바닥 = 1 : 3.30. 통굽 신발은 발바닥 아래로 더 내려감(신발 밑 1530).', landmarks: { neck: [[477, 498], [545, 543]], shoulderTip: [387, 584], armpit: [413, 613], waist: [439, 735], hip: [397, 860], crotch: 938, kneeCenter: [432, 1080], kneeWidth: 76, ankle: [435, 1398], ankleWidth: 46, sole: 1480, arm: { shoulder: [396, 592], elbow: [377, 724], wrist: WRIST, fingertip: [340, 880] } } }, null, 1));
  console.log('new body ok', RATIO);
})();
