// 작은 장신구 맞춤(12/24) — 목이 54px 라 목걸이는 원본의 0.07 ~ 0.15배: fitC 선 굵히기는 사슬 · 진주를 검은 덩어리로 만듦 → 이 도구로
//   node jewel.cjs id,id … (propsB 의 src · parts[0].clip · pairs 그대로) → doll/<id>_orig · _mask · _gloss · _fixed · _metal_orig (1536, 다음에 pad.cjs)
//   1) 원본 칸을 목표의 4배 크기로 먼저 줄임(lanczos) 2) 그 크기에서 진한 선(최대 채널 < 100)을 그림 안쪽으로 1px 넓힘 → 1배에서 선 1px 이상
//   3) TPS(A/warp.cjs, 4×4 표본)로 1배 틀에 4) 층 나누기는 fitC 와 같은 line.cjs(splitTone · splitMetal 전체 칸)
const fs = require('fs'), path = require('path'), sharp = require('sharp');
const { warp } = require('../A/warp.cjs'); const L = require('../C/line.cjs'); const P = require('./propsB.cjs');
const HF = path.join(__dirname, '../../gpt/hf'), D = path.join(__dirname, 'doll'), RP = path.join(__dirname, '../C/doll/fit-report.json'); const W = 1024, H = 1536, N = W * H;
const save = (f, b) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D, f));
(async () => { const rep = fs.existsSync(RP) ? JSON.parse(fs.readFileSync(RP, 'utf8')) : {};
  for (const id of process.argv[2].split(',')) { const e = P[id]; const o = Buffer.alloc(N * 4); const r = { tool: 'jewel.cjs' };
    for (const pt of e.parts) { const [cx0, cy0, cx1, cy1] = pt.clip; const tx = pt.pairs.map((p) => p[0]), ty = pt.pairs.map((p) => p[1]), sx = pt.pairs.map((p) => p[2]), sy = pt.pairs.map((p) => p[3]);
      const k = Math.max((Math.max(...tx) - Math.min(...tx)) / Math.max(1, Math.max(...sx) - Math.min(...sx)), (Math.max(...ty) - Math.min(...ty)) / Math.max(1, Math.max(...sy) - Math.min(...sy))); const f = Math.min(1, 4 * k);
      const cw = cx1 - cx0 + 1, ch = cy1 - cy0 + 1, nw = Math.max(2, Math.round(cw * f)), nh = Math.max(2, Math.round(ch * f));
      const crop = await sharp(path.join(HF, e.src)).ensureAlpha().extract({ left: cx0, top: cy0, width: cw, height: ch }).resize(nw, nh, { kernel: 'lanczos3' }).raw().toBuffer();
      // 진한 선 1px 넓힘(그림 안쪽 · 반투명 가장자리까지만)
      const d = Buffer.from(crop); let th = 0; for (let y = 1; y < nh - 1; y++) for (let x = 1; x < nw - 1; x++) { const j = (y * nw + x) * 4; if (crop[j + 3] < 60) continue; if (Math.max(crop[j], crop[j + 1], crop[j + 2]) < 100) continue; let best = -1, bm = 999; for (const q of [j - 4, j + 4, j - nw * 4, j + nw * 4]) { if (crop[q + 3] < 200) continue; const m = Math.max(crop[q], crop[q + 1], crop[q + 2]); if (m < 100 && m < bm) { bm = m; best = q; } } if (best >= 0) { const t = 0.75; for (let c = 0; c < 3; c++) d[j + c] = Math.round(crop[j + c] * (1 - t) + crop[best + c] * t); th++; } }
      r.f = +f.toFixed(3); r.thick = (r.thick || 0) + th;
      const src = { data: d, width: nw, height: nh }; const pairs = pt.pairs.map(([a, b, c, g]) => [a, b, (c - cx0) * f, (g - cy0) * f]);
      const xs = tx, ys = ty; const box = [Math.max(0, Math.floor(Math.min(...xs) - 60)), Math.max(0, Math.floor(Math.min(...ys) - 60)), Math.min(W - 1, Math.ceil(Math.max(...xs) + 60)), Math.min(H - 1, Math.ceil(Math.max(...ys) + 60))];
      const q = warp(src, pairs, box, [0, 0, nw - 1, nh - 1]); for (let i = 0; i < N; i++) { const a = q[i * 4 + 3] / 255; if (!a) continue; const b0 = o[i * 4 + 3] / 255, oa = a + b0 * (1 - a); for (let c = 0; c < 3; c++) o[i * 4 + c] = Math.round((q[i * 4 + c] * a + o[i * 4 + c] * b0 * (1 - a)) / oa); o[i * 4 + 3] = Math.round(oa * 255); } }
    // 조각 · 흐린 점 정리: 알파 < 24 버림
    for (let i = 0; i < N; i++) if (o[i * 4 + 3] < 24) o[i * 4 + 3] = 0;
    let base; try { base = L.baseColor(o); } catch { base = [128, 128, 128]; } await save(id + '_orig.png', o);
    if (e.sub) { const { sub, n } = L.splitMetal(o, e.sub.zone, e.sub.edge); r[e.sub.name] = n; await save(id + '_' + e.sub.name + '_orig.png', sub); }
    const { mask, gloss, fixed, mid } = L.splitTone(o, base); await save(id + '_mask.png', mask); await save(id + '_gloss.png', gloss); await save(id + '_fixed.png', fixed);
    r.base = '#' + base.map((v) => v.toString(16).padStart(2, '0')).join(''); r.mid = isFinite(mid) ? mid : 1; r.line_rgb = '62,17,36'; rep[id] = r; console.log(id, JSON.stringify(r)); }
  fs.writeFileSync(RP, JSON.stringify(rep, null, 1)); })();
