// 표정: 05-06-12-sheet 오른쪽 아래 얼굴 5개 (위줄 기본 · 윙크 · 웃음, 아래줄 당황 · 심쿵). 기본은 01-a 그대로라 안 씀
//   얼굴 안의 구멍(피부가 아닌 곳 = 눈 · 눈썹 · 입)만 떼어 냄. 크기 1.53배(아래줄 1.43배)
//   시트 얼굴은 01-a 보다 두 눈 사이가 넓어서 눈(+눈썹)은 한쪽씩 01-a 동공 자리로, 입은 01-a 입 선 가운데로 옮김
//   자리 기준점(눈 · 입)은 기본 얼굴에서 재고, 다른 얼굴은 머리 상자 크기 비율로 같은 자리를 씀
//   레이어 expr_<이름> 하나(색 고정). 켜면 눈매 · 눈썹 · 입술 레이어는 꺼짐 (compose.cjs)
const path = require('path'), fs = require('fs');
const { L, FACE, BUN, REPO, W, H, N, med, read, hsvAt, place, saveLayer } = require('./flib.cjs');
const C = JSON.parse(fs.readFileSync(path.join(FACE, 'config.json'), 'utf8')), X = C.expr;
(async () => {
  const sh = await read(path.join(REPO, X.src)); const w = sh.w, h = sh.h, b = sh.b;
  const isSkin = (j) => { const [hh, s, v] = hsvAt(b, j); return v > 150 && ((s > 0.15 && hh < 45) || (hh > 330 && s < 0.45 && v > 215)); };
  const rep = [], info = { cells: {} };
  const n0 = X.cells[0], ref = X.ref; // ref: 기본 얼굴(칸 0) 안의 눈 · 입 기준점 (시트 px)
  const rel = (c, p) => [c.box[0] + (p[0] - n0.box[0]) * (c.box[2] - c.box[0]) / (n0.box[2] - n0.box[0]), c.box[1] + (p[1] - n0.box[1]) * (c.box[3] - c.box[1]) / (n0.box[3] - n0.box[1])];
  for (const [ci, c] of X.cells.entries()) { if (!c.name || c.name === 'default') continue; const x0 = c.box[0] - X.pad, y0 = c.box[1] - X.pad, x1 = c.box[2] + X.pad, y1 = c.box[3] + X.pad; const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    // 머리 피부 덩어리 → 구멍 메운 안쪽 − 피부 = 눈 · 눈썹 · 입 (코는 상자로 뺌)
    const sk = new Uint8Array(cw * ch); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (isSkin((y0 + y) * w + x0 + x)) sk[y * cw + x] = 1;
    // 머리 전체(흰 배경이 아닌 곳, 구멍 메움)에서 바깥 선 6px 를 빼고, 줄마다 얼굴 피부 폭(위아래 15줄 중 가장 넓은 것) 안의 피부 아닌 점 = 눈 · 눈썹 · 입. 귀는 폭 밖이라 빠짐
    const face = L.largest(sk, cw, ch); const nb = new Uint8Array(cw * ch); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const [, ss, vv] = hsvAt(b, (y0 + y) * w + x0 + x); if (!(vv > 238 && ss < 0.08)) nb[y * cw + x] = 1; }
    const head = L.fillHoles(L.largest(nb, cw, ch), cw, ch), inner = L.erode(head, cw, ch, 6); const rmin = new Array(ch).fill(1e9), rmax = new Array(ch).fill(-1); for (let j = 0; j < cw * ch; j++) if (face[j]) { const y = (j / cw) | 0, x = j % cw; rmin[y] = Math.min(rmin[y], x); rmax[y] = Math.max(rmax[y], x); }
    const feat = new Uint8Array(cw * ch); for (let y = 0; y < ch; y++) { let lo = 1e9, hi = -1; for (let d = -15; d <= 15; d++) { const yy = y + d; if (yy < 0 || yy >= ch) continue; lo = Math.min(lo, rmin[yy]); hi = Math.max(hi, rmax[yy]); } for (let x = Math.max(0, lo); x <= Math.min(cw - 1, hi); x++) { const j = y * cw + x; if (inner[j] && !sk[j]) feat[j] = 1; } }
    // 바깥 선 찌꺼기 빼기: 덩어리 중 점의 60% 넘게가 머리 가장자리 12px 안에 있는 것
    { const deep = L.erode(head, cw, ch, 12), fl = L.dilate(feat, cw, ch, 1), lab = new Int32Array(cw * ch).fill(-1); for (let s0 = 0; s0 < cw * ch; s0++) { if (!fl[s0] || lab[s0] >= 0) continue; const q = [s0]; lab[s0] = s0; let n = 0, edge = 0; for (let i = 0; i < q.length; i++) { const j = q[i]; if (feat[j]) { n++; if (!deep[j]) edge++; } const x = j % cw; for (const d of [x > 0 ? -1 : 0, x < cw - 1 ? 1 : 0, -cw, cw]) { const t = j + d; if (d && t >= 0 && t < cw * ch && fl[t] && lab[t] < 0) { lab[t] = s0; q.push(t); } } } if (n < 12 || edge > 0.6 * n) for (const j of q) feat[j] = 0; } }
    // 가장자리 12px 안은 눈 상자 안만 남김(눈꼬리 속눈썹), 나머지(턱선 · 머리선)는 버림
    { const deep = L.erode(head, cw, ch, 12), k = (c.box[2] - c.box[0]) / (n0.box[2] - n0.box[0]), hard = L.erode(head, cw, ch, 10); const eyes = [rel(c, ref.eyes[0]), rel(c, ref.eyes[1])]; for (let j = 0; j < cw * ch; j++) { if (!feat[j] || deep[j]) continue; if (!hard[j]) { feat[j] = 0; continue; } const x = x0 + (j % cw), y = y0 + ((j / cw) | 0); if (!eyes.some((e) => Math.abs(x - e[0]) < 48 * k && y > e[1] - 45 * k && y < e[1] + 22 * k)) feat[j] = 0; } }
    // 끝으로 눈 상자 두 개 · 입 상자 밖은 모두 버림 (얼굴과 귀 사이 선, 턱선)
    { const k = (c.box[2] - c.box[0]) / (n0.box[2] - n0.box[0]), Z = X.zones; const eyes = [rel(c, ref.eyes[0]), rel(c, ref.eyes[1])], m = rel(c, ref.mouth); for (let j = 0; j < cw * ch; j++) { if (!feat[j]) continue; const x = x0 + (j % cw), y = y0 + ((j / cw) | 0); const inE = eyes.some((e, ei) => Math.abs(x - e[0]) < Z.eye[0] * k && y > e[1] - Z.eye[1] * k && y < e[1] + ((ei === 0 ? e[0] - x : x - e[0]) > Z.eyeOuter[0] * k ? Z.eyeOuter[1] : Z.eye[2]) * k), inM = Math.abs(x - m[0]) < Z.mouth[0] * k && y > m[1] - Z.mouth[1] * k && y < m[1] + Z.mouth[2] * k; if (!inE && !inM) feat[j] = 0; } }
    // 떨어진 작은 조각(선 끝) 빼기
    { const fl = L.dilate(feat, cw, ch, 2), lab = new Int32Array(cw * ch).fill(-1); for (let s0 = 0; s0 < cw * ch; s0++) { if (!fl[s0] || lab[s0] >= 0) continue; const q = [s0]; lab[s0] = s0; let n = 0; for (let i = 0; i < q.length; i++) { const j = q[i]; if (feat[j]) n++; const x = j % cw; for (const d of [x > 0 ? -1 : 0, x < cw - 1 ? 1 : 0, -cw, cw]) { const t = j + d; if (d && t >= 0 && t < cw * ch && fl[t] && lab[t] < 0) { lab[t] = s0; q.push(t); } } } if (n < X.minPiece) for (const j of q) feat[j] = 0; } }
    const fd = L.dilate(feat, cw, ch, 1); for (let j = 0; j < cw * ch; j++) if (!inner[j]) fd[j] = 0;
    const skinC = [0, 1, 2].map((q) => { const a = []; for (let j = 0; j < cw * ch; j++) if (face[j] && inner[j]) a.push(b[((y0 + ((j / cw) | 0)) * w + x0 + (j % cw)) * 4 + q]); return med(a); });
    const crop = Buffer.alloc(cw * ch * 4); for (let j = 0; j < cw * ch; j++) { if (!fd[j]) continue; const s = ((y0 + ((j / cw) | 0)) * w + x0 + (j % cw)) * 4; let d = 0; for (let q = 0; q < 3; q++) d = Math.max(d, Math.abs(b[s + q] - skinC[q])); const a = Math.min(1, Math.max(0, (d - X.alpha[0]) / X.alpha[1])); if (a < 0.08) continue;
      for (let q = 0; q < 3; q++) crop[j * 4 + q] = Math.max(0, Math.min(255, Math.round((b[s + q] - (1 - a) * skinC[q]) / a))); crop[j * 4 + 3] = Math.round(a * 255); }
    // 코 자리(눈과 입 사이 가운데 상자)는 뺌 → 01-a 코를 그대로 씀
    const nose = rel(c, ref.nose); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (Math.abs(x0 + x - nose[0]) < X.noseHalf[0] * (c.box[2] - c.box[0]) / (n0.box[2] - n0.box[0]) && Math.abs(y0 + y - nose[1]) < X.noseHalf[1] * (c.box[3] - c.box[1]) / (n0.box[3] - n0.box[1])) crop[(y * cw + x) * 4 + 3] = 0;
    await L.save(path.join(FACE, 'work', `expr-cell-${c.name}.png`), crop, cw, ch);
    // 세 조각: 왼눈(+눈썹) · 오른눈(+눈썹) · 입 — 가운데 세로선과 입 위 가로선으로 나눔
    const out = Buffer.alloc(N * 4); const eL = rel(c, ref.eyes[0]), eR = rel(c, ref.eyes[1]), mo = rel(c, ref.mouth); const midX = (eL[0] + eR[0]) / 2, cutY = (Math.max(eL[1], eR[1]) + mo[1]) / 2 + X.mouthCutDy * (c.box[3] - c.box[1]) / (n0.box[3] - n0.box[1]);
    const part = (pred) => { const p = Buffer.alloc(cw * ch * 4); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (pred(x0 + x, y0 + y)) crop.copy(p, (y * cw + x) * 4, (y * cw + x) * 4, (y * cw + x) * 4 + 4); return p; };
    const s = c.scale * X.featScale, tg = X.target;
    for (const [pred, from, to] of [[(x, y) => y < cutY && x < midX, eL, tg.eyes[0]], [(x, y) => y < cutY && x >= midX, eR, tg.eyes[1]], [(x, y) => y >= cutY, mo, tg.mouth]]) { const p = part(pred); const P = place(p, cw, ch, { sx: s, sy: s, cx0: from[0] - x0, cy0: from[1] - y0, cx1: to[0], cy1: to[1] });
      for (let j = 0; j < N; j++) { const a = P[j * 4 + 3] / 255; if (!a) continue; const ia = out[j * 4 + 3] / 255 * (1 - a); const na = a + ia; for (let q = 0; q < 3; q++) out[j * 4 + q] = Math.round((P[j * 4 + q] * a + out[j * 4 + q] * ia) / na); out[j * 4 + 3] = Math.round(na * 255); } }
    rep.push(await saveLayer(path.join(FACE, 'doll'), `expr_${c.name}`, out)); info.cells[c.name] = { scale: s, eyes: [eL, eR].map((p) => p.map((v) => +v.toFixed(1))), mouth: mo.map((v) => +v.toFixed(1)) }; }
  info.rep = rep; fs.writeFileSync(path.join(FACE, 'work/expr.json'), JSON.stringify(info, null, 1)); console.log(JSON.stringify(info.cells));
})();
