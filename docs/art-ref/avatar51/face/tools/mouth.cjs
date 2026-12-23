// 3) 입술 5종(글로시 · 하트 · 체리 · 섹시 · 러블리)과 코 4종(버튼 · 업턴 · 하이브릿지 · 도트) — 09-parts-sheet 에서
//    입술: 체크무늬 배경을 떼고 입 선(어두운 선)은 고정, 입술 몸통은 색 바꾸기. 크기 = 01-a 입 폭에 맞춤, 자리 = 입 선 가운데
//    코: 살색 판 위 그림 → 판 색과 다른 만큼만 알파로 뽑고 01-a 피부색 쪽으로 옮김. 콧구멍 · 그늘은 연하게(noseSoft), 크기 = 01-a 코 폭, 자리 = 코끝
const path = require('path'), fs = require('fs');
const { L, FACE, BUN, REPO, W, H, N, med, read, hsvAt, cutout, place, saveLayer, baseHi } = require('./flib.cjs');
const C = JSON.parse(fs.readFileSync(path.join(FACE, 'config.json'), 'utf8')), M = C.mouthParts;
const OUT = path.join(FACE, 'doll');
const crop = (sh, [x0, y0, x1, y1]) => { const w = x1 - x0, h = y1 - y0, b = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) sh.b.copy(b, y * w * 4, ((y0 + y) * sh.w + x0) * 4, ((y0 + y) * sh.w + x1) * 4); return { b, w, h }; };
(async () => {
  const sh = await read(path.join(REPO, C.src.parts)); const cls01 = fs.readFileSync(path.join(BUN, 'work/classes.bin')); const p = (await read(path.join(BUN, 'work/clean.png'))).b;
  const LAY = JSON.parse(fs.readFileSync(path.join(BUN, 'doll/layers.json'), 'utf8')); const SK = LAY.skinBase;
  const rep = [], info = {};
  // 01-a 입: 입술 칸 폭 · 입 선 가운데
  let l = 1e9, r = -1, X = 0, Y = 0, k = 0; for (let j = 0; j < N; j++) { if (cls01[j] !== 8) continue; const x = j % W; l = Math.min(l, x); r = Math.max(r, x); } for (let y = 395; y < 430; y++) for (let x = 480; x < 550; x++) { const j = y * W + x; if (hsvAt(p, j)[2] < 90) { X += x; Y += y; k++; } }
  const lipW = r - l + 1, lipC = [X / k, Y / k]; info.lip01 = { width: lipW, center: lipC.map((v) => +v.toFixed(1)) };
  const lips = []; for (const box of M.lipCells) { const c = crop(sh, box); const cut = cutout(c.b, c.w, c.h, { isBg: (j) => { const [, s, v] = hsvAt(c.b, j); return s < 0.12 && v > 190; }, close: 1, inkV: 60 });
    // 떨어진 점 지우기(가장 큰 덩어리만) · 아랫입술 밑 흰 테(배경에 붙은 밝은 무채색 점) 지우기
    { const m = new Uint8Array(c.w * c.h); for (let j = 0; j < c.w * c.h; j++) m[j] = cut[j * 4 + 3] > 40 ? 1 : 0; const big = L.dilate(L.largest(L.dilate(m, c.w, c.h, 1), c.w, c.h), c.w, c.h, 1); for (let j = 0; j < c.w * c.h; j++) if (!big[j]) cut[j * 4 + 3] = 0;
      for (let it = 0; it < 3; it++) { const tr = new Uint8Array(c.w * c.h); for (let j = 0; j < c.w * c.h; j++) tr[j] = cut[j * 4 + 3] < 40 ? 1 : 0; const nt = L.dilate(tr, c.w, c.h, 1); let my0 = 0, n0 = 0; for (let j = 0; j < c.w * c.h; j++) if (cut[j * 4 + 3] > 128 && hsvAt(cut, j)[2] < 95) { my0 += (j / c.w) | 0; n0++; } my0 /= n0 || 1;
        for (let j = 0; j < c.w * c.h; j++) { if (!nt[j] || cut[j * 4 + 3] < 1 || ((j / c.w) | 0) < my0) continue; const [, sa, v] = hsvAt(cut, j); if (sa < 0.2 && v > 170) cut[j * 4 + 3] = 0; } } }
    let x0 = 1e9, x1 = -1, mx = 0, my = 0, mk = 0; for (let j = 0; j < c.w * c.h; j++) { if (cut[j * 4 + 3] < 128) continue; const x = j % c.w, y = (j / c.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); if (hsvAt(cut, j)[2] < 95) { mx += x; my += y; mk++; } }
    lips.push({ ...c, cut, w0: x1 - x0 + 1, mc: [mx / mk, my / mk] }); await L.save(path.join(FACE, 'work', `lip-cell-${lips.length - 1}.png`), cut, c.w, c.h); }
  const lsc = lipW / med(lips.map((q) => q.w0)) * (M.lipScaleAdjust || 1); info.lipScale = +lsc.toFixed(4);
  for (const [i, name] of M.lipTypes.entries()) { const q = lips[i]; const P = place(q.cut, q.w, q.h, { sx: lsc, sy: lsc, cx0: q.mc[0], cy0: q.mc[1], cx1: lipC[0], cy1: lipC[1] });
    rep.push(await saveLayer(OUT, `lip_${name}`, P, baseHi(P, (j) => hsvAt(P, j)[1] > 0.3))); }
  // 코
  const nd = (await read(path.join(OUT, 'nose_default_orig.png'))).b; let nx0 = 1e9, nx1 = -1, ny1 = -1; for (let j = 0; j < N; j++) if (nd[j * 4 + 3] > 200) { const x = j % W, y = (j / W) | 0; nx0 = Math.min(nx0, x); nx1 = Math.max(nx1, x); ny1 = Math.max(ny1, y); }
  const noseW = nx1 - nx0 + 1, tip = [(nx0 + nx1) / 2, ny1]; info.nose01 = { width: noseW, tip };
  const noses = []; for (const box of M.noseCells) { const c = crop(sh, box); const bg = [0, 1, 2].map((ch) => { const a = []; for (let y = 0; y < c.h; y++) for (const x of [0, 1, c.w - 2, c.w - 1]) a.push(c.b[(y * c.w + x) * 4 + ch]); return med(a); }); const bl = L.lum(...bg);
    const o = Buffer.alloc(c.w * c.h * 4); let x0 = 1e9, x1 = -1, y1 = -1;
    for (let j = 0; j < c.w * c.h; j++) { const d = Math.max(...[0, 1, 2].map((ch) => Math.abs(c.b[j * 4 + ch] - bg[ch]))); if (d < 6) continue; const lu = L.lum(c.b[j * 4], c.b[j * 4 + 1], c.b[j * 4 + 2]);
      let a = Math.min(1, (d - 6) / 40); if (lu < bl) a *= lu < bl * 0.55 ? M.noseSoft.nostril : M.noseSoft.shadow; else a *= M.noseSoft.highlight;
      for (let ch = 0; ch < 3; ch++) o[j * 4 + ch] = Math.max(0, Math.min(255, Math.round(c.b[j * 4 + ch] * SK[ch] / bg[ch]))); o[j * 4 + 3] = Math.round(a * 255);
      if (d > 14 && lu < bl) { const x = j % c.w, y = (j / c.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }
    noses.push({ ...c, o, w0: x1 - x0 + 1, tip: [(x0 + x1) / 2, y1] }); await L.save(path.join(FACE, 'work', `nose-cell-${noses.length - 1}.png`), o, c.w, c.h); }
  const nsc = noseW / med(noses.map((q) => q.w0)) * (M.noseScaleAdjust || 1); info.noseScale = +nsc.toFixed(4);
  for (const [i, name] of M.noseTypes.entries()) { const q = noses[i]; const P = place(q.o, q.w, q.h, { sx: nsc, sy: nsc, cx0: q.tip[0], cy0: q.tip[1], cx1: tip[0], cy1: tip[1] }); rep.push(await saveLayer(OUT, `nose_${name}`, P)); }
  info.rep = rep; fs.writeFileSync(path.join(FACE, 'work/mouth.json'), JSON.stringify(info, null, 1)); console.log(JSON.stringify({ ...info, rep: rep.map((q) => q.name) }));
})();
