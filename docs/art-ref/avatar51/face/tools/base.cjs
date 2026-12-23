// 1) 얼굴 밑바탕: 07-face(머리카락 없는 얼굴)를 01-a 의 눈 · 코 · 입 자리에 맞춰 줄여 앞머리에 가린 이마 · 눈썹 · 눈꼬리를 채움
//    01-a 에서 보이는 점은 그대로 (밑바탕은 맨 아래, 01-a 실루엣 안에서만)
//    결과 (face/doll): face_base(이마 피부) · brows_full(07 눈썹 전체) · face_fill(01-a 얼굴 + 눈 · 코 · 입 구멍 메움) · nose_default(01-a 코) · eyes_tail(가려진 눈꼬리)
const path = require('path'), fs = require('fs');
const { L, FACE, BUN, REPO, W, H, N, med, read, hsvAt, inpaint, smoothIn, place, saveLayer, baseHi } = require('./flib.cjs');
const C = JSON.parse(fs.readFileSync(path.join(FACE, 'config.json'), 'utf8')), BC = JSON.parse(fs.readFileSync(path.join(BUN, 'config.json'), 'utf8')), R = BC.regions;
const K = { hair: 1, skin: 2, eye: 7, lips: 8, nose: 9, brow: 11 };
(async () => {
  const OUT = path.join(FACE, 'doll'), WK = path.join(FACE, 'work'); fs.mkdirSync(WK, { recursive: true });
  const p = (await read(path.join(BUN, 'work/clean.png'))).b, cls = fs.readFileSync(path.join(BUN, 'work/classes.bin'));
  const face0 = (await read(path.join(BUN, 'doll/face_orig.png'))).b; const LAY = JSON.parse(fs.readFileSync(path.join(BUN, 'doll/layers.json'), 'utf8'));
  const SK = LAY.skinBase, LN = LAY.line, skinBase = LAY.layers.find((l) => l.name === 'face').base.match(/\w\w/g).map((h) => parseInt(h, 16));
  // 07 → 01-a 틀 (C.fit07: 가로 배율 = 얼굴 폭, 세로 배율 = 눈 → 코 → 입 거리)
  const f7 = await read(path.join(REPO, C.src.face)); const F = place(f7.b, f7.w, f7.h, C.fit07);
  // 07 피부 · 선 색을 01-a 쪽으로
  const a1 = [[], [], []], a7 = [[], [], []]; for (let j = 0; j < N; j++) { const y = (j / W) | 0; if (y < 380 || y > 440) continue; if (face0[j * 4 + 3] > 250 && hsvAt(face0, j)[2] > 160) for (let c = 0; c < 3; c++) a1[c].push(face0[j * 4 + c]); if (F[j * 4 + 3] > 250 && hsvAt(F, j)[2] > 160 && hsvAt(F, j)[1] < 0.6) for (let c = 0; c < 3; c++) a7[c].push(F[j * 4 + c]); }
  const rs = [0, 1, 2].map((c) => med(a1[c]) / med(a7[c])); for (let j = 0; j < N; j++) if (F[j * 4 + 3]) for (let c = 0; c < 3; c++) F[j * 4 + c] = Math.min(255, Math.round(F[j * 4 + c] * rs[c]));
  const isSkin = (b, j) => { const [h, s, v] = hsvAt(b, j); return h >= 4 && h <= 38 && s >= 0.2 && s <= 0.62 && v > 150; };
  // 눈썹 (07): 눈썹 칸에서 피부보다 확실히 어두운 점, 알파 = 어두운 정도
  const [bx0, by0, bx1, by1] = C.brow07Box; const skL = L.lum(...SK); const brow = Buffer.alloc(N * 4);
  const bc = [[], [], []]; for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) { const j = y * W + x; if (F[j * 4 + 3] > 200 && hsvAt(F, j)[2] < 110) for (let c = 0; c < 3; c++) bc[c].push(F[j * 4 + c]); } const BRC = bc.map(med), brL = L.lum(...BRC);
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) { const j = y * W + x; if (F[j * 4 + 3] < 200) continue; const a = Math.max(0, Math.min(1, (skL * 0.97 - L.lum(F[j * 4], F[j * 4 + 1], F[j * 4 + 2])) / (skL * 0.97 - brL))); if (a < 0.08) continue; for (let c = 0; c < 3; c++) brow[j * 4 + c] = BRC[c]; brow[j * 4 + 3] = Math.round(a * 255); }
  // 밑바탕 피부: 07 의 눈썹 · 눈 · 코 · 입 · 볼터치 자리(피부가 아닌 안쪽 점)를 메움
  const fm = new Uint8Array(N); const inner = L.erode((() => { const m = new Uint8Array(N); for (let j = 0; j < N; j++) m[j] = F[j * 4 + 3] > 200 ? 1 : 0; return L.fillHoles(m, W, H); })(), W, H, 9);
  for (let j = 0; j < N; j++) if (inner[j] && (!isSkin(F, j) || brow[j * 4 + 3])) fm[j] = 1; const fm2 = L.dilate(fm, W, H, 2); for (let j = 0; j < N; j++) fm2[j] = fm2[j] && inner[j] ? 1 : 0;
  const base = Buffer.from(F); inpaint(base, fm2); smoothIn(base, L.dilate(fm2, W, H, 2), 5, 4);
  // 01-a 실루엣(알파 250↑) 안, 귀 위쪽(baseBottom 위)만 — 얼굴형을 바꿔도 볼 · 턱 쪽에서 안 보이게
  const fpW = L.dilate(L.polyMask(W, H, R.face), W, H, 3);
  for (let j = 0; j < N; j++) { const y = (j / W) | 0; if (!(p[j * 4 + 3] >= 250 && y < C.baseBottom && base[j * 4 + 3] >= 128 && (y < C.baseFreeTop || fpW[j]))) base[j * 4 + 3] = 0; else base[j * 4 + 3] = 255; }
  // (이마 위쪽 baseFreeTop 아래로는 01-a 얼굴 칸 안에서만 → 귀 옆 · 볼에 07 피부가 비치지 않게)
  // 01-a 얼굴 채우기: 눈 · 입 · 코 구멍 메움 (새 눈 · 입 · 코를 얹어도 밑에 피부가 있게)
  const ff = Buffer.from(face0); const hole = new Uint8Array(N); const fpoly = L.polyMask(W, H, R.face);
  for (let j = 0; j < N; j++) if (fpoly[j] && (cls[j] === K.eye || cls[j] === K.lips || cls[j] === K.brow || face0[j * 4 + 3] < 250)) hole[j] = 1;
  // 앞머리 틈으로 보이던 01-a 이마 점(앞머리 그림자 · 끝선 포함) → bangs_edge 레이어(앞머리와 같이 켜고 끔). 앞머리를 빼면 07 이마 + 07 눈썹이 보임
  const hm = new Uint8Array(N); for (let j = 0; j < N; j++) if (cls[j] === K.hair) hm[j] = 1; const hn = L.dilate(hm, W, H, C.bangEdgePx);
  // 앞머리 끝에 붙은 것(bangEdgePx 안)은 bangs_edge, 나머지 틈 점(01-a 눈 위 그늘 · 속눈썹 끝 등)은 bangs_eye — bangs_eye 는 퍼피 눈일 때만 그림
  const edge = Buffer.alloc(N * 4), bEye = Buffer.alloc(N * 4); for (let j = 0; j < N; j++) { const y = (j / W) | 0; if (y >= C.bangEdgeBottom || !fpoly[j] || face0[j * 4 + 3] < 8) continue; { const t = hn[j] ? edge : bEye; for (let c = 0; c < 4; c++) t[j * 4 + c] = face0[j * 4 + c]; hole[j] = 1; } }
  const nb = L.polyMask(W, H, [C.noseBox]); for (let j = 0; j < N; j++) if (nb[j]) hole[j] = 1;
  // 입 둘레(입꼬리 점 · 입술 밑 그늘)도 메움 → 01-a 입과 같이 다니는 lip_default_around 로
  const mb = L.polyMask(W, H, [C.mouthBox]); for (let j = 0; j < N; j++) if (mb[j]) hole[j] = 1;
  const em = L.dilate(L.polyMask(W, H, R.eyes), W, H, 4); for (let j = 0; j < N; j++) if (em[j] && ((j / W) | 0) >= C.bangEdgeBottom) hole[j] = 1;
  // 눈 밑 속눈썹 끝 점(눈 칸 밖 10px 안의 어두운 점)도 눈과 같이 다니게 → 메우고 eye_puppy_around 로
  const spk = new Uint8Array(N); { const fin = L.erode(fpoly, W, H, 8), em2 = L.dilate(em, W, H, 10); for (let j = 0; j < N; j++) if (em2[j] && !em[j] && ((j / W) | 0) >= C.bangEdgeBottom && fpoly[j] && face0[j * 4 + 3] > 60 && hsvAt(face0, j)[2] < 170 && fin[j]) { hole[j] = 1; em[j] = 1; spk[j] = 1; } }
  const hole2 = L.dilate(hole, W, H, 1); for (let j = 0; j < N; j++) hole2[j] = hole2[j] && fpoly[j] && !(face0[j * 4 + 3] >= 250 && L.lum(face0[j * 4], face0[j * 4 + 1], face0[j * 4 + 2]) < 90 && !nb[j] && !mb[j] && !spk[j] && !edge[j * 4 + 3]) ? 1 : 0;
  // 얼굴 바깥선(어두운 선)은 메우지 않음
  for (let j = 0; j < N; j++) if (hole2[j] && face0[j * 4 + 3] < 8 && !(cls[j] === K.eye || cls[j] === K.lips || cls[j] === K.brow) && !nb[j] && !mb[j] && !em[j]) hole2[j] = 0;
  // 이마(앞머리 밑)는 메우지 않고 비워 둠 → 밑바탕(07 이마)이 보임
  for (let j = 0; j < N; j++) if (hole2[j] && ((j / W) | 0) < C.bangEdgeBottom) hole2[j] = 0;
  for (let j = 0; j < N; j++) if (edge[j * 4 + 3]) ff[j * 4 + 3] = 0;
  // 눈 자리: 같은 줄(왼 · 오른 반쪽) 피부의 가운데 색으로 먼저 칠하고 (눈 둘레 색 점이 번지지 않게), 나머지는 둘레에서 메움
  const hole0 = Uint8Array.from(hole2);
  // 눈 둘레에 그려진 01-a 점(눈 칸 밖 그늘 · 속눈썹 끝)은 퍼피 눈과 같이 다님 → eye_puppy_around
  const around = Buffer.alloc(N * 4); for (let j = 0; j < N; j++) if (hole0[j] && em[j] && face0[j * 4 + 3] > 0 && cls[j] !== K.lips && !nb[j]) for (let c = 0; c < 4; c++) around[j * 4 + c] = face0[j * 4 + c];
  // 눈 자리: 같은 줄(왼 · 오른 반쪽) 피부의 가운데 색으로 먼저 칠하고 (눈 둘레 색 점이 번지지 않게), 나머지는 둘레에서 메움
  { const rowMed = {}; for (let y = C.bangEdgeBottom; y < 400; y++) for (const side of [0, 1]) { const a = [[], [], []]; for (let x = side ? 512 : 380; x < (side ? 650 : 512); x++) { const j = y * W + x; if (!fpoly[j] || em[j] || face0[j * 4 + 3] < 250 || !isSkin(face0, j)) continue; for (let c = 0; c < 3; c++) a[c].push(face0[j * 4 + c]); } if (a[0].length > 4) rowMed[y * 2 + side] = a.map(med); }
    // 줄마다 구멍 구간의 왼쪽 · 오른쪽 끝 바로 바깥 피부색(3px 평균) 사이를 이어 칠함 → 둘레와 색이 이어짐. 한쪽이 없으면 다른 쪽, 둘 다 없으면 줄 가운데 색
    const edgeCol = (y, x, dir) => { const acc = [0, 0, 0]; let n = 0; for (let k = 1; k <= 12 && n < 3; k++) { const xx = x + dir * k, j = y * W + xx; if (xx < 0 || xx >= W || hole2[j] || em[j]) continue; if (face0[j * 4 + 3] < 250 || !isSkin(face0, j)) continue; for (let c = 0; c < 3; c++) acc[c] += face0[j * 4 + c]; n++; } return n ? acc.map((v) => v / n) : null; };
    for (let y = C.bangEdgeBottom; y < 420; y++) { let x = 0; while (x < W) { const j = y * W + x; if (!(hole2[j] && em[j])) { x++; continue; } let x2 = x; while (x2 + 1 < W && hole2[y * W + x2 + 1] && em[y * W + x2 + 1]) x2++;
      const side = x >= 512 ? 1 : 0; let m = null; for (let d = 0; d < 30 && !m; d++) m = rowMed[(y + d) * 2 + side] || rowMed[(y - d) * 2 + side]; const cl = edgeCol(y, x, -1) || m, cr = edgeCol(y, x2, 1) || m;
      if (cl && cr) for (let xx = x; xx <= x2; xx++) { const t = x2 > x ? (xx - x) / (x2 - x) : 0.5, q = y * W + xx; for (let c = 0; c < 3; c++) ff[q * 4 + c] = Math.round(cl[c] * (1 - t) + cr[c] * t); ff[q * 4 + 3] = 255; hole2[q] = 0; } x = x2 + 1; } } }
  inpaint(ff, hole2); smoothIn(ff, hole0, 4, 3); smoothIn(ff, hole0, 8, 3);
  // 01-a 눈꼬리가 얼굴 칸 밖(옆머리 자리)까지 나와 있던 곳은 피부로 칠하지 않고 비움(fpoly 밖) — 기본에서는 eye_puppy_around 가 되살림
  for (let j = 0; j < N; j++) if (hole0[j] && !fpoly[j]) ff[j * 4 + 3] = 0;
  // 01-a 코 = 메운 피부와 6 넘게 다른 점 (2px 부드럽게)
  const nose = Buffer.alloc(N * 4); { const dm = new Uint8Array(N); for (let j = 0; j < N; j++) if (nb[j] && face0[j * 4 + 3] > 200) { let d = 0; for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(face0[j * 4 + c] - ff[j * 4 + c])); if (d > 6) dm[j] = 1; }
    const d2 = L.dilate(dm, W, H, 2); for (let j = 0; j < N; j++) if (d2[j] && nb[j]) { for (let c = 0; c < 3; c++) nose[j * 4 + c] = face0[j * 4 + c]; nose[j * 4 + 3] = dm[j] ? 255 : 128; } }
  // 가려진 눈꼬리: 07 눈을 01-a 눈마다 맞춰(동공 · 눈 폭) 01-a 에서 머리카락에 가린 점에만
  const tail = Buffer.alloc(N * 4); let ntail = 0; const hfr = L.polyMask(W, H, R.hairFront);
  for (const E of C.eyes) { const pe = place(f7.b, f7.w, f7.h, E.fit); for (let y = E.box[1]; y <= E.box[3]; y++) for (let x = E.box[0]; x <= E.box[2]; x++) { const j = y * W + x; if (cls[j] !== K.hair || !hfr[j] || pe[j * 4 + 3] < 128) continue; if (L.lum(pe[j * 4], pe[j * 4 + 1], pe[j * 4 + 2]) > 100) continue; for (let c = 0; c < 4; c++) tail[j * 4 + c] = pe[j * 4 + c]; ntail++; } }
  const rep = [];
  rep.push(await saveLayer(OUT, 'face_base', base, skinBase));
  rep.push(await saveLayer(OUT, 'brows_full', brow));
  rep.push(await saveLayer(OUT, 'face_fill', ff, skinBase));
  // face_soft: 퍼피(01-a 눈)가 아닐 때만 face_fill 위에 깔아, 메운 눈 자리와 01-a 눈 둘레 그늘 사이 경계를 부드럽게 (기본 모습은 그대로)
  { const soft = Buffer.from(ff), band = L.dilate(hole0, W, H, 7); for (let j = 0; j < N; j++) if (!fpoly[j] || ff[j * 4 + 3] < 250 || cls[j] === K.lips || nb[j] || mb[j] || ((j / W) | 0) >= C.shapes.yref) band[j] = 0; smoothIn(soft, band, 6, 4); for (let j = 0; j < N; j++) if (!band[j]) soft[j * 4 + 3] = 0; rep.push(await saveLayer(OUT, 'face_soft', soft, skinBase)); }
  rep.push(await saveLayer(OUT, 'nose_default', nose));
  rep.push(await saveLayer(OUT, 'bangs_edge', edge)); rep.push(await saveLayer(OUT, 'bangs_eye', bEye));
  rep.push(await saveLayer(OUT, 'eyes_tail', tail));
  rep.push(await saveLayer(OUT, 'eye_puppy_around', around));
  { const ma = Buffer.alloc(N * 4), dm = new Uint8Array(N); for (let j = 0; j < N; j++) if (mb[j] && face0[j * 4 + 3] > 8) { let d = 0; for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(face0[j * 4 + c] - ff[j * 4 + c])); if (d > 6) dm[j] = 1; }
    const d2 = L.dilate(dm, W, H, 1); for (let j = 0; j < N; j++) if (d2[j] && mb[j]) for (let c = 0; c < 4; c++) ma[j * 4 + c] = face0[j * 4 + c]; rep.push(await saveLayer(OUT, 'lip_default_around', ma)); }
  await L.save(path.join(WK, 'f07.png'), F, W, H);
  fs.writeFileSync(path.join(WK, 'base.json'), JSON.stringify({ rs, BRC, ntail, rep }, null, 1)); console.log(JSON.stringify({ rs: rs.map((v) => +v.toFixed(3)), BRC, ntail, rep }));
})();
