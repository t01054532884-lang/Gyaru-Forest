// 2) 눈매 6종: 퍼피(기본) = 01-a 눈 그대로, 캣츠 · 돌리 · 빅글램 · 슬리피 · 폭시 = 09-parts-sheet 에서 떼어 냄
//    배경 체크무늬를 떼고 경계는 배경 밝기에서 풀어 알파로 (속눈썹 끝 회색 테 없음)
//    레이어: eye_<종류>_white(흰자) · _iris(홍채, 색 바꾸기) · _lash(속눈썹) · _liner(아이라인) · _lid(쌍꺼풀 · 섀도)
//    크기: 09 퍼피 눈 폭 ↔ 01-a 눈 폭 으로 한 배율, 자리: 홍채 가운데 = 01-a 동공 (두 눈 간격 = 01-a)
const path = require('path'), fs = require('fs');
const { L, FACE, BUN, REPO, W, H, N, med, read, hsvAt, cutout, place, saveLayer, baseHi, inpaint, smoothIn } = require('./flib.cjs');
const C = JSON.parse(fs.readFileSync(path.join(FACE, 'config.json'), 'utf8')), E = C.eyeParts;
const OUT = path.join(FACE, 'doll');
// 눈 한 개(RGBA, 크기 w×h)를 5개 칸으로 나눔 → 같은 크기의 Uint8 칸 번호 (1 white, 2 iris, 3 lash, 4 liner, 5 lid)
function split(b, w, h) { const n = w * h, cls = new Uint8Array(n), A = (j) => b[j * 4 + 3];
  const dark = new Uint8Array(n); for (let j = 0; j < n; j++) if (A(j) > 60 && hsvAt(b, j)[2] < 95) dark[j] = 1;
  // 눈 안쪽 = 어두운 선을 닫아 메운 구멍 중 가장 큰 것
  const dc = L.erode(L.dilate(dark, w, h, 2), w, h, 2), filled = L.fillHoles(dc, w, h); const hole = new Uint8Array(n); for (let j = 0; j < n; j++) hole[j] = filled[j] && !dc[j] ? 1 : 0;
  const open = hole; // 구멍 전부 (홍채 테가 흰자와 홍채를 나눠도 다 안쪽)
  // 홍채 원
  const im = new Uint8Array(n); for (let j = 0; j < n; j++) { if (!open[j]) continue; const [hh, s, v] = hsvAt(b, j); if (s > 0.22 && v < 235 && (hh >= 260 || hh <= 40)) im[j] = 1; }
  const big = L.largest(L.dilate(im, w, h, 2), w, h); let X = 0, Y = 0, k = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let j = 0; j < n; j++) if (big[j] && im[j]) { const x = j % w, y = (j / w) | 0; X += x; Y += y; k++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const r = k ? Math.max(x1 - x0, y1 - y0) / 2 + 2 : 0, cx = k ? (x0 + x1) / 2 : w / 2, cy = k ? Math.max((y0 + y1) / 2, y1 - r) : h / 2;
  const thick = L.dilate(L.erode(dark, w, h, 2), w, h, 2); const openD = L.dilate(open, w, h, 1);
  for (let j = 0; j < n; j++) { if (A(j) < 4) continue; const x = j % w, y = (j / w) | 0, inC = (x - cx) ** 2 + (y - cy) ** 2 <= r * r; const [, s, v] = hsvAt(b, j);
    if (open[j] || (openD[j] && !dark[j])) cls[j] = inC ? 2 : 1; else if (dark[j]) cls[j] = thick[j] ? 4 : 3; else cls[j] = 5;
    if (cls[j] === 1 && s > 0.3 && v < 200) cls[j] = 5; }
  // 홍채 원 안의 어두운 선(위 눈꺼풀이 가린 곳)은 아이라인 그대로
  return { cls, cx, cy, r, open }; }
const NAMES = ['', 'white', 'iris', 'lash', 'liner', 'lid'];
(async () => {
  const sh = await read(path.join(REPO, C.src.parts)); const cls01 = fs.readFileSync(path.join(BUN, 'work/classes.bin'));
  const isBg = (b) => (j) => { const [, s, v] = hsvAt(b, j); return s < 0.09 && v > 196; };
  // 01-a 눈 폭 (눈 칸 상자)
  const eyeBox = (x0, x1) => { let l = 1e9, r = -1; for (let y = 290; y < 400; y++) for (let x = x0; x < x1; x++) if (cls01[y * W + x] === 7) { l = Math.min(l, x); r = Math.max(r, x); } return r - l + 1; };
  const w01 = (eyeBox(380, 512) + eyeBox(512, 660)) / 2;
  // 12칸 떼기
  const cells = []; for (const [i, [x0, y0, x1, y1]] of E.cells.entries()) { const w = x1 - x0, h = y1 - y0; const crop = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) sh.b.copy(crop, y * w * 4, ((y0 + y) * sh.w + x0) * 4, ((y0 + y) * sh.w + x1) * 4);
    const cut = cutout(crop, w, h, { isBg: isBg(crop), close: 2, inkV: 50 }); const sp = split(cut, w, h); let l = 1e9, r = -1; for (let j = 0; j < w * h; j++) if (cut[j * 4 + 3] > 128 && sp.cls[j] !== 5) { l = Math.min(l, j % w); r = Math.max(r, j % w); }
    cells.push({ i, w, h, cut, sp, ew: r - l + 1 }); await L.save(path.join(FACE, 'work', `eye-cell-${i}.png`), cut, w, h); }
  // 배율: 09 퍼피(칸 0 · 1) 눈 폭 ↔ 01-a 눈 폭
  const sc = w01 / ((cells[0].ew + cells[1].ew) / 2) * (E.scaleAdjust || 1);
  const rep = [], info = { w01, scale: +sc.toFixed(4), types: {} };
  const pupils = E.pupils01;
  for (const [ti, name0] of E.types.entries()) { const name = name0 === 'puppy' ? 'puppy09' : name0; /* 퍼피는 09 퍼피 눈도 만들어 둠(앞머리 끔용) */ const lay = {}; for (const k of NAMES.slice(1)) lay[k] = Buffer.alloc(N * 4);
    for (const side of [0, 1]) { const c = cells[ti * 2 + side]; const P = place(c.cut, c.w, c.h, { sx: sc, sy: sc, cx0: c.sp.cx, cy0: c.sp.cy, cx1: pupils[side][0], cy1: pupils[side][1] });
      const cl = new Uint8Array(c.w * c.h * 4); for (let j = 0; j < c.w * c.h; j++) { cl[j * 4] = c.sp.cls[j] * 40; cl[j * 4 + 3] = 255; }
      // 칸 번호는 가장 가까운 점으로 (섞이지 않게)
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = y * W + x; if (!P[j * 4 + 3]) continue; const fx = Math.round((x - pupils[side][0]) / sc + c.sp.cx), fy = Math.round((y - pupils[side][1]) / sc + c.sp.cy); if (fx < 0 || fy < 0 || fx >= c.w || fy >= c.h) continue; const k = c.sp.cls[fy * c.w + fx]; if (!k) continue; for (let q = 0; q < 4; q++) lay[NAMES[k]][j * 4 + q] = P[j * 4 + q]; } }
    for (const k of NAMES.slice(1)) rep.push(await saveLayer(OUT, `eye_${name}_${k}`, lay[k], k === 'iris' ? baseHi(lay.iris) : k === 'white' ? [255, 255, 255] : null));
    info.types[name] = { cells: [ti * 2, ti * 2 + 1], iris: [cells[ti * 2].sp.r, cells[ti * 2 + 1].sp.r].map((v) => +(v * sc).toFixed(1)) }; }
  // 퍼피 = 01-a 눈 (bun eyes_white · eyes_iris 그대로, eyes_line 을 속눈썹 · 아이라인 · 쌍꺼풀로 나눔)
  const wt = (await read(path.join(BUN, 'doll/eyes_white_orig.png'))).b, ir = (await read(path.join(BUN, 'doll/eyes_iris_orig.png'))).b, ln = (await read(path.join(BUN, 'doll/eyes_line_orig.png'))).b, tail = (await read(path.join(OUT, 'eyes_tail_orig.png'))).b;
  const dark = new Uint8Array(N); for (let j = 0; j < N; j++) if ((ln[j * 4 + 3] > 60 && hsvAt(ln, j)[2] < 95) || (tail[j * 4 + 3] > 60)) dark[j] = 1; const thick = L.dilate(L.erode(dark, W, H, 2), W, H, 2);
  const lash = Buffer.alloc(N * 4), liner = Buffer.alloc(N * 4), lid = Buffer.alloc(N * 4);
  for (let j = 0; j < N; j++) { for (const src of [ln, tail]) { if (!src[j * 4 + 3]) continue; const t = dark[j] ? (thick[j] ? liner : lash) : lid; for (let q = 0; q < 4; q++) t[j * 4 + q] = src[j * 4 + q]; } }
  // 앞머리에 잘린 01-a 눈 위 조각(앞머리 끝 그림자 등) → bangs_edge 로 (앞머리를 빼면 안 보임)
  { const be = (await read(path.join(OUT, 'bangs_eye_orig.png'))).b; const hm = new Uint8Array(N); for (let j = 0; j < N; j++) if (cls01[j] === 1) hm[j] = 1; const hn = L.dilate(hm, W, H, 3); let moved = 0;
    for (let j = 0; j < N; j++) { if (((j / W) | 0) >= C.bangEdgeBottom || !hn[j]) continue; for (const t of [lash, liner, lid]) if (t[j * 4 + 3]) { for (let q = 0; q < 4; q++) be[j * 4 + q] = t[j * 4 + q]; t[j * 4 + 3] = 0; moved++; } }
    // 눈과 떨어진 위쪽 조각(01-a 앞머리 끝이 눈 선으로 잡힌 것)도 bangs_edge 로: 양쪽 눈의 큰 덩어리에 안 붙고 가운데가 y < bangsBottom 인 덩어리
    { const all = new Uint8Array(N); for (let j = 0; j < N; j++) if (lash[j * 4 + 3] > 20 || liner[j * 4 + 3] > 20 || lid[j * 4 + 3] > 20 || wt[j * 4 + 3] > 20 || ir[j * 4 + 3] > 20) all[j] = 1; const lab = new Int32Array(N).fill(-1), comps = []; const al = L.dilate(all, W, H, 1);
      for (let s0 = 0; s0 < N; s0++) { if (!al[s0] || lab[s0] >= 0) continue; const q = [s0]; lab[s0] = comps.length; let sy = 0, k = 0; for (let h = 0; h < q.length; h++) { const j = q[h]; sy += (j / W) | 0; k++; for (const d of [-1, 1, -W, W]) { const t = j + d; if (t >= 0 && t < N && al[t] && lab[t] < 0) { lab[t] = comps.length; q.push(t); } } } comps.push({ n: k, cy: sy / k }); }
      const big = new Set(); for (const side of [0, 1]) { let bi = -1, bn = 0; comps.forEach((c, i) => { const p = E.pupils01[side]; const j = Math.round(p[1]) * W + Math.round(p[0]); if (lab[j] === i && c.n > bn) { bi = i; bn = c.n; } }); if (bi >= 0) big.add(bi); }
      for (let j = 0; j < N; j++) { const l = lab[j]; if (l < 0 || big.has(l) || comps[l].cy >= C.bangsBottom) continue; for (const t of [lash, liner, lid]) if (t[j * 4 + 3]) { for (let q = 0; q < 4; q++) be[j * 4 + q] = t[j * 4 + q]; t[j * 4 + 3] = 0; moved++; } } }
    rep.push(await saveLayer(OUT, 'bangs_eye', be)); { /* bangs_eye_clean: 퍼피가 아닐 때 · 표정일 때 쓰는 것. 01-a 눈 선 · 그늘(피부가 아닌 점)을 둘레 피부로 메움 */ const cl = Buffer.from(be), hole = new Uint8Array(N); for (let j = 0; j < N; j++) { if (!cl[j * 4 + 3]) continue; const [hh, s, v] = hsvAt(cl, j); if (!(hh >= 4 && hh <= 38 && s >= 0.2 && s <= 0.62 && v > 150) || cl[j * 4 + 3] < 250) hole[j] = 1; } const hd = L.dilate(hole, W, H, 1); for (let j = 0; j < N; j++) if (hd[j] && cl[j * 4 + 3]) { hole[j] = 1; cl[j * 4 + 3] = 255; } inpaint(cl, hole); smoothIn(cl, L.dilate(hole, W, H, 2), 3, 2); for (let j = 0; j < N; j++) if (!be[j * 4 + 3]) cl[j * 4 + 3] = 0; rep.push(await saveLayer(OUT, 'bangs_eye_clean', cl)); } info.movedToBangsEdge = moved; }
  rep.push(await saveLayer(OUT, 'eye_puppy_white', wt, [255, 255, 255])); rep.push(await saveLayer(OUT, 'eye_puppy_iris', ir, baseHi(ir)));
  rep.push(await saveLayer(OUT, 'eye_puppy_lash', lash)); rep.push(await saveLayer(OUT, 'eye_puppy_liner', liner)); rep.push(await saveLayer(OUT, 'eye_puppy_lid', lid));
  info.rep = rep; fs.writeFileSync(path.join(FACE, 'work/eyes.json'), JSON.stringify(info, null, 1)); console.log(JSON.stringify({ w01, scale: info.scale, types: info.types }));
})();
