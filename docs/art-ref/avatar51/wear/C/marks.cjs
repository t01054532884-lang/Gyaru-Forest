// 원본 옷 그림에서 기준점 자동 찾기(12/24 C9~C16) — 짧은 소매 상의 · 치마 · 원피스
//   top(src, box, cx): 왼쪽 반에서 목 옆(가장 높은 점) · 목 가운데 · 어깨(목 옆과 소매 끝 사이 윗선 꺾임) · 소매 끝 바깥(가장 왼쪽 점의 가장 아래)
//     · 소매 끝 안쪽(소매 아랫선의 가장 낮은 점) · 겨드랑이(소매와 몸 사이 빈 곳 가장 위) · 옆선(겨드랑이 ~ 밑단 1/3 · 2/3) · 밑단 끝(왼쪽 아래 모서리) · 밑단 가운데
//   skirt(src, box, cx): 허리 끝 · 허리 가운데 · 옆선(1/3 · 2/3) · 밑단 끝 · 밑단 가운데
//   node marks.cjs <src.webp> <x0,y0,x1,y1> <cx> <top|skirt> [out.png] → JSON (out 이 있으면 점을 찍은 그림)
const path = require('path'), sharp = require('sharp');
async function load(src) { const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height }; }
function prof(g, box, cx) { const [x0, y0, x1, y1] = box, { d, w } = g, op = (x, y) => d[(y * w + x) * 4 + 3] >= 128; const L = {}, T = {}, B = {};
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= cx; x++) if (op(x, y)) { L[y] = x; break; }
  for (let x = x0; x <= cx; x++) { for (let y = y0; y <= y1; y++) if (op(x, y)) { T[x] = y; break; } for (let y = y1; y >= y0; y--) if (op(x, y)) { B[x] = y; break; } } return { L, T, B, op }; }
function top(g, box, cx, opt = {}) { const [x0, y0, x1, y1] = box; cx = Math.round(cx); const { L, T, B, op } = prof(g, box, cx);
  const ys = Object.keys(L).map(Number), yTop = Math.min(...ys), yBot = Math.max(...ys);
  // 목 옆: 가운데 쪽 절반에서 가장 높은 점(같은 높이면 가운데에 가까운 것)
  let nk = null; for (let x = Math.round((x0 + cx) / 2); x <= cx; x++) if (T[x] !== undefined && (!nk || T[x] <= nk[1])) nk = [x, T[x]];
  const neckC = [cx, T[cx]];
  // 소매 끝 바깥: 가장 왼쪽 x(+4 안)의 가장 아래 줄
  const ysS = opt.sleeveMaxFrac ? ys.filter((y) => y < yTop + (yBot - yTop) * opt.sleeveMaxFrac) : ys; /* 원피스: 소매는 위쪽에서만 */ const minL = Math.min(...ysS.map((y) => L[y])); let so = null; for (const y of ysS) if (L[y] <= minL + 4) so = [L[y], y];
  // 첫 덩어리 끝(위에서 내려가며 처음 투명) — 소매 칸에서는 소매 아랫선
  const run1 = (x) => { let y = T[x]; if (y === undefined) return -1; while (y <= y1 && op(x, y)) y++; return y - 1; };
  // 겨드랑이: 왼쪽 아래 바깥과 이어진 투명 칸 중 소매 끝보다 오른쪽 · 가장 위 점
  const sw = x1 - x0 + 1, sh = y1 - y0 + 1, out = new Uint8Array(sw * sh), st = []; const id = (x, y) => (y - y0) * sw + (x - x0);
  for (let y = y0; y <= y1; y++) { if (!op(x0, y)) { out[id(x0, y)] = 1; st.push([x0, y]); } } for (let x = x0; x <= cx; x++) if (!op(x, y1)) { out[id(x, y1)] = 1; st.push([x, y1]); }
  while (st.length) { const [x, y] = st.pop(); for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { if (a < x0 || a > cx || b < y0 || b > y1 || out[id(a, b)] || op(a, b)) continue; out[id(a, b)] = 1; st.push([a, b]); } }
  let ap = null; for (let y = so[1]; y <= y1 && !ap; y++) for (let x = cx - 1; x > so[0] + 10; x--) if (out[id(x, y)]) { // 이 줄 가장 오른쪽 바깥 칸이 몸 옆선보다 안쪽(소매 밑 틈)
    let right = x; while (right + 1 <= cx && !op(right + 1, y) && out[id(right + 1, y)]) right++; if (op(right + 1, y)) { let left = x; while (left - 1 > x0 && out[id(left - 1, y)]) left--; if (left > x0 && op(left - 1, y)) ap = [right + 1, y]; } break; }
  // 소매 끝 안쪽: 소매 칸(소매 끝 ~ 겨드랑이 − 15) 중 소매 아랫선이 가장 낮은 칸
  let si = null; for (let x = so[0]; x < ap[0] - 15; x++) { const r = run1(x); if (r < 0 || r > ap[1] + 120) continue; if (!si || r >= si[1]) si = [x, r]; }
  // 어깨: 목 옆 ~ 소매 끝 바깥 사이 윗선에서 두 끝을 잇는 직선보다 가장 위로 나온 점
  let sh0 = null, best = -1; { const [ax, ay] = so, [bx, by] = nk; for (let x = so[0] + 5; x < nk[0] - 5; x++) { if (T[x] === undefined) continue; const ly = ay + (by - ay) * (x - ax) / (bx - ax), dd = ly - T[x]; if (dd > best) { best = dd; sh0 = [x, T[x]]; } } }
  // 옆선 · 밑단
  const yHem = (x) => B[x]; let hc = null; for (let y = yBot; y > ap[1]; y--) { const x = L[y]; if (x === undefined) continue; const v = y - 0.6 * x; if (!hc || v > hc[2]) hc = [x, y, v]; } hc = hc.slice(0, 2);
  const side = [1 / 3, 2 / 3].map((t) => { const y = Math.round(ap[1] + (hc[1] - ap[1]) * t); return [L[y], y]; });
  return { neck_side: nk, neck_c: neckC, shoulder: sh0, sleeve_out: so, sleeve_in: si, armpit: ap, side1: side[0], side2: side[1], hem_corner: hc, hem_c: [cx, yHem(cx)] }; }
function skirt(g, box, cx) { const [x0, y0, x1, y1] = box; cx = Math.round(cx); const { L, T, B } = prof(g, box, cx); const ys = Object.keys(L).map(Number), yTop = Math.min(...ys), yBot = Math.max(...ys);
  const wl = [L[yTop + 6], yTop + 6]; let hc = null; for (let y = yBot; y > yTop; y--) { const x = L[y]; const v = y - 0.6 * x; if (!hc || v > hc[2]) hc = [x, y, v]; } hc = hc.slice(0, 2);
  const side = [1 / 3, 2 / 3].map((t) => { const y = Math.round(wl[1] + (hc[1] - wl[1]) * t); return [L[y], y]; });
  return { waist_side: wl, waist_c: [cx, T[cx]], side1: side[0], side2: side[1], hem_corner: hc, hem_c: [cx, B[cx]] }; }
async function draw(src, box, marks, out) { const [x0, y0, x1, y1] = box; const svg = `<svg width="${x1 - x0 + 1}" height="${y1 - y0 + 1}">` + Object.entries(marks).map(([k, p]) => p ? `<circle cx="${p[0] - x0}" cy="${p[1] - y0}" r="7" fill="#00c8ff" stroke="#000" stroke-width="2"/><text x="${p[0] - x0 + 9}" y="${p[1] - y0 - 6}" font-size="22" fill="#0050ff" font-family="sans-serif">${k}</text>` : '').join('') + '</svg>';
  await sharp({ create: { width: x1 - x0 + 1, height: y1 - y0 + 1, channels: 4, background: '#e8f4e8' } }).composite([{ input: await sharp(src).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).png().toBuffer() }, { input: Buffer.from(svg) }]).png().toFile(out); }
module.exports = { load, top, skirt, draw };
if (require.main === module) (async () => { const [src, b, c, kind, out] = process.argv.slice(2); const box = b.split(',').map(Number), g = await load(src); const m = (kind === 'skirt' ? skirt : top)(g, box, +c); console.log(JSON.stringify(m)); if (out) await draw(src, box, m, out); })();
