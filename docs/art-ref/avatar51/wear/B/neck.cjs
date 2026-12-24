// 목걸이 · 머플러 · 귀걸이(12/24, B13 · B14 · B15) — 받아 둔 gpt/hf 그림만
//   node neck.cjs prep  → src/ 에 목걸이 앞 고리(자른 줄 아래 + 펜던트) · 뒤 고리(위) 그림을 따로(fitC 가 TPS 로 맞춤)
//   (fitC.cjs ids → pad.cjs ids) → node neck.cjs post → 머플러: 고리 안쪽 뒤 부분 중 얼굴 · 목(얼굴형 9 합) 칸은 지움(앞), 뒤 모습은 뒷머리 · 뒤 몸 칸 지움
//   게임 쌓기 제안: 목걸이 앞 · 뒤 = 앞머리(hair_front) 아래, 머플러 · 귀걸이 앞 = 귀걸이는 앞머리 아래, 머플러는 맨 위(긴 머리 위로 감음), back_ 머플러 = 뒷머리 위
const fs = require('fs'), path = require('path'), sharp = require('sharp');
const HF = path.join(__dirname, '../../gpt/hf'), SRC = path.join(__dirname, 'src'), D = path.join(__dirname, 'doll'), R = path.join(__dirname, '../..');
// 목걸이: 그림 칸, 자르는 줄(가장 넓은 줄 = 목 옆으로 돌아가는 곳)
const NECK = { choker_heart: { f: 'B13-necklaces4.png', box: [210, 137, 1036, 760], cut: 330 }, cross_chain: { f: 'B13-necklaces4.png', box: [1472, 56, 2272, 800], cut: 266 },
  cross_layer: { f: 'B13-necklaces4.png', box: [231, 862, 1016, 1634], cut: 1034 }, pearl_necklace: { f: 'B13-necklaces4.png', box: [1452, 943, 2291, 1554], cut: 1153 } };
// 머플러: 비례 k · 그림 가운데 x · 고리 앞 말림 윗선(구멍 아래) 원본 y → 틀 478(뾰족한 턱 476 아래), 구멍 타원(cx, cy, rx, ry), 뒤 모습은 loopY 위만
const SCARF = { check_scarf: { box: [372, 26, 1001, 808], k: 0.26, cx: 686, front: 259, hole: [680, 155, 95, 48], loopY: 300 },
  fur_muffler: { box: [1445, 45, 2123, 781], k: 0.255, kx: 0.21, cx: 1784, front: 283, hole: [1770, 112, 130, 30], loopY: 262 },
  fur_scarf: { box: [390, 851, 977, 1643], k: 0.26, cx: 683, front: 1077, hole: [642, 1025, 118, 38], loopY: 1190 } };
// 12/24 2차: front 를 올려 앞 말림 윗선이 턱 바로 밑(틀 ~481)에 오게(체크 +14px · 퍼 머플러 +20 · 퍼 스카프 +4). 머플러 앞 위쪽 · 뒤 층은 scarf2.cjs(post 는 목걸이용만)
// 12/24 3차: 퍼 머플러는 가로만 0.82배(kx)로 좁히고 16px 더 올려 안쪽 V 가 목 양옆에 닿게
const sim = (s) => { const ty0 = 478 - (s.front - s.box[1]) * s.k; return { sc: s.cx, tc: 512, k: s.k, kx: s.kx || s.k, sy0: s.box[1], ty0 }; };
module.exports = { NECK, SCARF, sim };
if (require.main === module) (async () => { const mode = process.argv[2];
  if (mode === 'prep') { fs.mkdirSync(SRC, { recursive: true }); for (const [id, n] of Object.entries(NECK)) { const { data, info } = await sharp(path.join(HF, n.f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width, H = info.height;
      for (const side of ['front', 'back']) { const o = Buffer.alloc(W * H * 4); const [x0, y0, x1, y1] = n.box; for (let y = y0; y <= y1; y++) { if (side === 'front' ? y < n.cut : y >= n.cut) continue; data.copy(o, (y * W + x0) * 4, (y * W + x0) * 4, (y * W + x1 + 1) * 4); }
        await sharp(o, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(SRC, id + '-' + side + '.png')); } console.log('prep', id); } return; }
  if (mode === 'post') { const W = 1024, H = 1686, OY = 150; const rd = async (f) => (fs.existsSync(f) ? sharp(f).ensureAlpha().raw().toBuffer() : null);
    const SH = ['baby', 'catwalk', 'default', 'diva', 'heart', 'idol', 'runway', 'slim', 'square'], ST = ['', 'bob', 'high_pony', 'hime', 'long', 'mori_curl', 'side_pony', 'side_wave', 'twin', 'two_side_up', 'updo', 'wolf'];
    const uni = async (files, yMax) => { const u = new Uint8Array(1024 * 1536); for (const f of files) { const b = await rd(f); if (!b) continue; for (let k = 0; k < u.length; k++) if (b[k * 4 + 3] > u[k] && (!yMax || (k / 1024) < yMax)) u[k] = b[k * 4 + 3]; } return u; };
    const F2 = path.join(R, 'face/doll2'), HD = path.join(R, 'face/hairfit/doll2');
    const UF = await uni([...SH.flatMap((s) => [path.join(F2, 'face_base_' + s + '_orig.png'), path.join(F2, 'neck_' + s + '_orig.png')]), path.join(R, 'bun/doll/body_orig.png')], 484);
    const UB = await uni([...ST.map((s) => { const n = 'back_hair' + (s ? '_' + s : '') + '_orig.png'; return fs.existsSync(path.join(HD, n)) ? path.join(HD, n) : path.join(F2, n); }), path.join(F2, 'back_body_orig.png')], 484);
    for (const [id, s] of Object.entries(SCARF)) { const m = sim(s); const [hx, hy, rx, ry] = s.hole; const yCut = (sx) => { const d = (sx - hx) / rx; return Math.abs(d) < 1 ? hy + ry * Math.sqrt(1 - d * d) : hy; };
      for (const [nm, U, loop] of [[id, UF, false], ['back_' + id, UB, true]]) { const fl = fs.readdirSync(D).filter((f) => f.startsWith(nm + '_') && f.endsWith('.png') && !f.startsWith(nm + '_x')); if (!fl.length) continue; let n = 0;
        const bufs = await Promise.all(fl.map((f) => rd(path.join(D, f))));
        for (let y = 0; y < 1536; y++) for (let x = 0; x < W; x++) { const sx = m.sc + (x - m.tc) / m.k, sy = m.sy0 + (y - m.ty0) / m.k; let keep = 1; if (sy < yCut(sx)) keep = 1 - U[y * 1024 + x] / 255; if (loop && sy > s.loopY) keep = 0; if (keep >= 1) continue; const k = ((y + OY) * W + x) * 4; for (const b of bufs) { if (!b[k + 3]) continue; b[k + 3] = Math.round(b[k + 3] * keep); n++; } }
        await Promise.all(fl.map((f, i) => sharp(bufs[i], { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, f + '.tmp.png')).then(() => fs.renameSync(path.join(D, f + '.tmp.png'), path.join(D, f))))); console.log(nm, '지움', n); } } } })();
