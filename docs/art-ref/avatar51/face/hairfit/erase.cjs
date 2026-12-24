// 결 선 하나 지우기(12/24 검수: long · wolf 볼 옆 결이 0.52배로 몰려 빽빽 → 가는 안쪽 선 한두 개 지움)
//   eraseLine(buf, [sx, sy], lim) — 씨앗 칸의 어두운 줄(run)에서 위 · 아래로 한 줄씩, 앞 줄 가운데와 ±4px 안 가장 가까운 run 을 따라감
//   run 폭 > 9 (다른 선과 만남) 이거나 없으면 멈춤 → 각 줄의 run 칸을 왼쪽 · 오른쪽 칠 색으로 섞어 채움(양 끝 12줄은 점점 옅게 지워 자연스럽게 끝나게)
const W = 1024; const dark = (b, x, y) => { const k = (y * W + x) * 4; return b[k + 3] > 128 && Math.max(b[k], b[k + 1], b[k + 2]) < 100; };
function runAt(b, x, y) { if (!dark(b, x, y)) { let best = null; for (let t = 1; t <= 4; t++) for (const xx of [x - t, x + t]) if (!best && dark(b, xx, y)) best = xx; if (best == null) return null; x = best; } let a = x, c = x; while (dark(b, a - 1, y)) a--; while (dark(b, c + 1, y)) c++; return [a, c]; }
function eraseLine(b, [sx, sy], lim = [150, 520], maxW = 9) { const rows = new Map(); for (const dir of [-1, 1]) { let x = sx; for (let y = sy; y >= lim[0] && y <= lim[1]; y += dir) { const r = runAt(b, Math.round(x), y); if (!r || r[1] - r[0] + 1 > maxW) break; rows.set(y, r); x = (r[0] + r[1]) / 2; } }
  const ys = [...rows.keys()].sort((p, q) => p - q), y0 = ys[0], y1 = ys[ys.length - 1]; let n = 0;
  for (const y of ys) { const [a, c] = rows.get(y); const fe = Math.min(1, (y - y0) / 12, (y1 - y) / 12); const L = ((y * W) + a - 2) * 4, R = ((y * W) + c + 2) * 4; if (dark(b, a - 2, y) || dark(b, c + 2, y)) continue;
    for (let x = a - 1; x <= c + 1; x++) { const t = (x - a + 2) / (c - a + 4), k = (y * W + x) * 4; for (let ch = 0; ch < 3; ch++) { const fill = b[L + ch] * (1 - t) + b[R + ch] * t; b[k + ch] = Math.round(b[k + ch] * (1 - fe) + fill * fe); } b[k + 3] = Math.max(b[k + 3], Math.round(b[L + 3] * (1 - t) + b[R + 3] * t)); n++; } }
  return { y0, y1, n }; }
module.exports = { eraseLine };
