// shorts 호피 벨트 면 전체를 색 고정으로(12/24 6 · 7차 관리자: 벨트 가장자리 · 끝 호피 바탕이 옷 색으로 물듦 → 색으로 고르지 말고 모양 영역으로, 벨트 위 · 아래 외곽선 사이는 전부 고정, 벨트 고리만 옷 색)
//   1) 모양: trimsplit 의 무늬 층(shadefix 뒤, 고리 · 갈색 가장자리 빠진 상태)에서 열마다 무늬 위 · 아래 끝을 재고(무늬 8점 넘는 열만 = 고리 열은 빠짐),
//      둘레 25열 중간값으로 고른 위 · 아래 선 −1 ~ +2px 사이를 색 구분 없이(3열 이하 틈은 이어 채우고, 고리 옆 2열까지, 뒤는 아래로 외곽선 전까지 4px 더) 모두 무늬 층에(호피 점 · 그늘진 바탕 · 가장자리 다 들어감). 첫 · 끝 무늬 열 바깥(벨트 고리 밖 끝)은 가장 가까운 열의 위 · 아래로 투명 전까지.
//   2) FLOOD: 앞 오른쪽 벨트 끝(띠 고리 밖), 뒤 오른쪽 벨트 두 칸(고리 사이 · 고리 밖 끝)은 씨앗에서 자주 외곽선(밝기 < 62 · g − b < 12) 전까지 채우고, 그 안에 갇힌 점(위 · 아래 · 좌 · 우 6px 안에 모두 채운 점)도 넣음
//   PATCH(뒤): 오른쪽 고리 왼쪽 벨트 아래 모서리(602 ~ 612, 731 ~ 738)는 통째로
//   넣은 점은 mask · gloss · fixed 에서 지움.   node printgrow.cjs shorts ; node printgrow.cjs back_shorts   (trimsplit · shadefix 뒤에)
const sharp = require('sharp'), path = require('path'); const L = require('./line.cjs'); const D = path.join(__dirname, 'doll'); const W = 1024, H = 1536;
const Y0 = 690, Y1 = 760, X0 = 320, X1 = 720;
(async () => { const id = process.argv[2]; const rd = (s) => sharp(path.join(D, id + '_' + s + '.png')).ensureAlpha().raw().toBuffer(); const o = await rd('orig'), p = await rd('print_orig'); const lay = {}; for (const s of ['mask', 'gloss', 'fixed']) lay[s] = await rd(s);
  const I = (x, y) => (y * W + x) * 4; const lum = (k) => 0.3 * o[k] + 0.59 * o[k + 1] + 0.11 * o[k + 2]; let n = 0;
  const add = (k) => { if (p[k + 3] > 0 || o[k + 3] < 60) return; for (let c = 0; c < 4; c++) p[k + c] = o[k + c]; for (const s in lay) lay[s][k + 3] = 0; n++; };
  const top = [], bot = []; for (let x = X0; x <= X1; x++) { let t = -1, b = -1, c = 0; for (let y = Y0; y <= Y1; y++) if (p[I(x, y) + 3] > 0) { if (t < 0) t = y; b = y; c++; } top[x] = c >= 8 ? t : -1; bot[x] = c >= 8 ? b : -1; }
  const med = (arr, x) => { const v = []; for (let j = x - 12; j <= x + 12; j++) if (arr[j] >= 0) v.push(arr[j]); v.sort((a, b) => a - b); return v[v.length >> 1]; }; const tm = top.map((v, x) => (v >= 0 ? med(top, x) : -1)), bm = bot.map((v, x) => (v >= 0 ? med(bot, x) : -1));
  for (let x = X0 + 1; x < X1; x++) if (tm[x] < 0 && tm[x - 1] >= 0) { let e = x; while (e <= X1 && tm[e] < 0) e++; if (e <= X1 && e - x <= 3) for (let j = x; j < e; j++) { tm[j] = Math.round((tm[x - 1] + tm[e]) / 2); bm[j] = Math.round((bm[x - 1] + bm[e]) / 2); } }
  const ext = new Map(); for (let x = X0 + 2; x <= X1 - 2; x++) if (tm[x] >= 0) for (const d of [-2, -1, 1, 2]) if (tm[x + d] < 0 && !ext.has(x + d)) ext.set(x + d, [tm[x], bm[x]]);
  for (const [x, [t, b]] of ext) for (let y = t - 2; y <= b + 2; y++) add(I(x, y));
  const wall = (k) => o[k + 3] < 100 || (lum(k) < 62 && o[k + 1] - o[k + 2] < 12);
  let first = X0; while (tm[first] < 0) first++; let last = X1; while (tm[last] < 0) last--;
  for (let x = first; x <= last; x++) if (tm[x] >= 0) { for (let y = tm[x] - 1; y <= bm[x] + 2; y++) add(I(x, y)); if (id === 'back_shorts') for (let y = bm[x] + 3; y <= bm[x] + 6 && !wall(I(x, y)); y++) add(I(x, y)); }
  for (let x = first - 1; x >= X0; x--) { let any = 0; for (let y = tm[first] - 1; y <= bm[first] + 1; y++) if (o[I(x, y) + 3] >= 60) { add(I(x, y)); any++; } if (!any) break; }
  for (let x = last + 1; x <= X1; x++) { let any = 0; for (let y = tm[last] - 1; y <= bm[last] + 1; y++) if (o[I(x, y) + 3] >= 60) { add(I(x, y)); any++; } if (!any) break; }
  const FLOOD = id === 'shorts' ? [[628, 728, 585, 700, 665, 750]] : [[590, 725, 560, 715, 613, 737], [609, 734, 600, 728, 613, 738], [638, 725, 626, 719, 662, 740]]; for (const [sx, sy, x0, y0, x1, y1] of FLOOD) { const seen = new Uint8Array(W * H), st = [[sx, sy]]; while (st.length) { const [x, y] = st.pop(); if (x < x0 || x > x1 || y < y0 || y > y1) continue; const j = y * W + x; if (seen[j]) continue; seen[j] = 1; const k = j * 4; if (o[k + 3] < 100 || (lum(k) < 62 && o[k + 1] - o[k + 2] < 12)) { seen[j] = 2; continue; } add(k); st.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
    const f1 = (x, y) => seen[y * W + x] === 1; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (f1(x, y)) continue; let ok = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let s = 1; s <= 6; s++) if (f1(x + dx * s, y + dy * s)) { ok++; break; } if (ok === 4) add(I(x, y)); } }
  const PATCH = id === 'back_shorts' ? [[602, 731, 612, 738]] : []; for (const [x0, y0, x1, y1] of PATCH) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) add(I(x, y));
  await L.save(path.join(D, id + '_print_orig.png'), p); for (const s in lay) await L.save(path.join(D, id + '_' + s + '.png'), lay[s]); console.log(id, 'band px', n, 'cols', first, last); })();
