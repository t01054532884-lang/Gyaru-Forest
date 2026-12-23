// 4) 얼굴형 5종: 퍼피 = 01-a 그대로(face_fill), 베이비 · 하트 · 스퀘어 · 슬림 = 08-faceshapes 의 볼 · 턱 선을 01-a 에 옮김
//    yref(귀 가운데 높이) 위는 다섯 다 01-a 그대로, 아래만 바뀜. 08 그림 자체는 쓰지 않고 선 모양만 재서 01-a 얼굴을 늘이고 줄임
//    → 08 이마 하이라이트는 들어오지 않음. 턱 선은 01-a 와 같은 두께 · 색으로 다시 그림
//    폭: 01-a 폭 + (08 각 형 − 08 퍼피) 차이(귀 가운데 폭을 1로 놓은 비율), 길이: 01-a 턱 길이 × (08 각 형 / 08 퍼피)
//    베이비는 08 에서 퍼피와 거의 같아서 손으로 턱을 짧고(babyLen) 넓게(babyWide)
//    목: 턱이 올라가면 01-a 목 윗줄을 위로 늘여 빈틈이 없게. 볼터치(blush)도 같은 모양으로 늘이고 줄여 face_<형>_blush
const path = require('path'), fs = require('fs');
const { L, FACE, BUN, REPO, W, H, N, med, read, hsvAt, saveLayer } = require('./flib.cjs');
const C = JSON.parse(fs.readFileSync(path.join(FACE, 'config.json'), 'utf8')), S = C.shapes;
const OUT = path.join(FACE, 'doll');
// 08 한 칸: 피부 안쪽(가장 큰 피부 덩어리) 줄마다 반폭 · 귀 가운데 줄 · 턱 끝
function measure08(sh, [x0, x1]) { const w = x1 - x0, h = sh.h, b = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) sh.b.copy(b, y * w * 4, (y * sh.w + x0) * 4, (y * sh.w + x1) * 4);
  const skin = new Uint8Array(w * h); for (let j = 0; j < w * h; j++) { const [hh, s, v] = hsvAt(b, j); if (s > 0.2 && v > 170 && (hh < 40 || hh > 340)) skin[j] = 1; }
const face = L.largest(skin, w, h); const rest = new Uint8Array(w * h); for (let j = 0; j < w * h; j++) rest[j] = skin[j] && !face[j] ? 1 : 0;
  let top = 1e9, bot = -1; const rows = {}; for (let j = 0; j < w * h; j++) if (face[j]) { const x = j % w, y = (j / w) | 0; top = Math.min(top, y); bot = Math.max(bot, y); const r = rows[y] || (rows[y] = [1e9, -1]); r[0] = Math.min(r[0], x); r[1] = Math.max(r[1], x); }
  // 귀: 얼굴 덩어리 옆(얼굴 밖)의 피부 덩어리들, 큰 것 두 개의 세로 가운데
  for (let j = 0; j < w * h; j++) if (((j / w) | 0) > bot - (bot - top) * 0.2) rest[j] = 0; // 목(턱 아래) 빼기
  const ear = L.largest(rest, w, h); let ey0 = 1e9, ey1 = -1; for (let j = 0; j < w * h; j++) if (ear[j]) { const y = (j / w) | 0; ey0 = Math.min(ey0, y); ey1 = Math.max(ey1, y); }
  // 선 두께: 얼굴 안쪽 가장자리에서 바깥 배경까지
  const yE = Math.round((ey0 + ey1) / 2); const cx = (rows[yE][0] + rows[yE][1]) / 2;
  let th = 0; for (let x = rows[yE][1] + 1; x < w; x++) { const [, s, v] = hsvAt(b, yE * w + x); if (v < 140) th++; else if (th) break; }
  const hw = (y) => { const r = rows[Math.round(y)]; return r ? (r[1] - r[0]) / 2 : 0; };
  return { top, bot, yE, ey0, ey1, cx, th, hw, chin: bot + th }; }
(async () => {
  const sh = await read(path.join(REPO, C.src.shapes));
  const bodyB = (await read(path.join(BUN, 'doll/body_orig.png'))).b; const ff = (await read(path.join(OUT, 'face_fill_orig.png'))).b, blush = (await read(path.join(BUN, 'doll/blush_orig.png'))).b;
  const cx = S.cx01;
  // 01-a: 목 떼기(가운데 띠에서 턱 선 아래 = 목), 줄마다 바깥 반폭
  const neck = new Uint8Array(N); for (let x = S.neckBand[0]; x <= S.neckBand[1]; x++) { let st = 0; for (let y = S.yref; y < 460; y++) { const j = y * W + x; const v = hsvAt(ff, j)[2]; if (st === 0 && ff[j * 4 + 3] > 128 && v < 100) st = 1; else if (st === 1 && (v >= 100 || ff[j * 4 + 3] < 128)) st = 2; if (st === 2) neck[j] = 1; } }
  const faceOnly = Buffer.from(ff); for (let j = 0; j < N; j++) if (neck[j]) faceOnly[j * 4 + 3] = 0;
  // 01-a 얼굴 안쪽 = 밝은 피부 중 가장 큰 덩어리(귀 · 목은 선으로 떨어져 있음), 바깥 = 안쪽 + 선 두께
  const lite = new Uint8Array(N); for (let y = 300; y < 470; y++) for (let x = 300; x < 730; x++) { const j = y * W + x; if (ff[j * 4 + 3] > 200 && hsvAt(ff, j)[2] >= 110) lite[j] = 1; }
  const inner = L.largest(lite, W, H); const hwIn = {}; let chinIn = 0; for (let y = S.yref; y < 470; y++) { let l = 1e9, r = -1; for (let x = 300; x < 730; x++) if (inner[y * W + x]) { l = Math.min(l, x); r = Math.max(r, x); } if (r >= 0) { hwIn[y] = (r - l) / 2; chinIn = y; } }
  let th01 = 0; { const y = S.yref + 20; let l = 1e9; for (let x = 300; x < 730; x++) if (inner[y * W + x]) { l = x; break; } for (let x = l - 1; x > 300; x--) { if (hsvAt(ff, y * W + x)[2] < 110 && ff[(y * W + x) * 4 + 3] > 128) th01++; else break; } }
  const hw01r = {}; for (const y in hwIn) hw01r[y] = hwIn[y] + th01; const chin01 = chinIn + th01;
  const L01 = chin01 + 1 - S.yref, hw01 = (t) => { const y = S.yref + t * L01, y0 = Math.floor(y), f = y - y0; const a = hw01r[y0] ?? 0, b = hw01r[y0 + 1] ?? 0; return a * (1 - f) + b * f; }, hw0 = hw01(0);
  const m = S.cols.map((c) => measure08(sh, c));
  const prof = m.map((q) => { const L8 = q.chin - q.yE, h0 = q.hw(q.yE) + q.th; return { len: L8 / h0, r: (t) => (t >= 1 ? 0 : (q.hw(q.yE + t * L8) + (t < 1 ? q.th : 0)) / h0) }; });
  const info = { yref: S.yref, chin01, th01, L01, hw0, m08: m.map((q) => ({ yE: q.yE, chin: q.chin, th: q.th, len: +(prof[m.indexOf(q)].len).toFixed(3) })), shapes: {} }, rep = [];
  // 목 윗줄(01-a) — 턱이 올라가면 위로 늘임
  let neckTop = 1e9; for (let j = 0; j < N; j++) if (neck[j] && ff[j * 4 + 3] > 128) neckTop = Math.min(neckTop, (j / W) | 0);
  const LN = S.line, TH = S.lineTh;
  // 옛 얼굴(안쪽 + 선) — 아래쪽은 새 얼굴로 바꿈. 귀와 붙은 선은 귀 쪽에 남김(얼굴 안쪽에서 th01+1 안만)
  const oldFace = L.dilate(inner, W, H, th01 + 1); for (let j = 0; j < S.yref * W; j++) oldFace[j] = 0;
  for (const [k, name] of S.types.entries()) { if (name === 'puppy') continue; const P = prof[k], PP = prof[0];
    const lenK0 = (L01 * (1 + (P.len / PP.len - 1) * S.lenGain) * (name === 'baby' ? S.babyLen : 1));
    // 폭: 01-a 반폭 × g(t), g = 08 각 형 ÷ 08 퍼피 의 비율(widthGain 만큼). 턱 끝(holdT 아래)은 g 를 고정 → 01-a 턱 끝 둥글기를 그대로 좁히고 넓힘
    const g = (t) => { const tt = Math.min(t, S.holdT); let r = 1 + (P.r(tt) / Math.max(0.05, PP.r(tt)) - 1) * (S.widthGainBy[name] ?? S.widthGain); if (name === 'baby') r *= 1 + (S.babyWide - 1) * Math.min(1, t / 0.35); return r; };
    const lenK = Math.min(S.chinMax - S.yref, lenK0), hwK = (t) => Math.max(0, hw01(t) * g(t));
    // 새 윤곽선(바깥) 점들 — 왼쪽 위→아래, 오른쪽 아래→위
    const pts = []; const n = 160; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([cx - hwK(t), S.yref + t * lenK]); } for (let i = n; i >= 0; i--) { const t = i / n; pts.push([cx + hwK(t), S.yref + t * lenK]); }
    const out = Buffer.alloc(N * 4), bl = Buffer.alloc(N * 4);
    // 위쪽(yref 위)은 01-a 그대로, 아래도 옛 얼굴 밖(귀 등)은 그대로
    for (let j = 0; j < N; j++) { const up = j < S.yref * W; if (!up && (oldFace[j] || neck[j] || ((j / W | 0) > S.yref + 50 && Math.abs(j % W - cx) < 40))) continue; for (let q = 0; q < 4; q++) { out[j * 4 + q] = ff[j * 4 + q]; if (up) bl[j * 4 + q] = blush[j * 4 + q]; } }
    // 목: 턱 끝 위 12px 부터 460 까지 body 의 깨끗한 목 줄(neckRow)로 채움 (얼굴 아래에 깔림, 옛 턱 그늘은 버림)
    const yTop = Math.floor(S.yref + lenK) - 12;
    for (let y = yTop; y < 460; y++) for (let x = S.neckBand[0] - 4; x <= S.neckBand[1] + 4; x++) { const s0 = S.neckRow * W + x, j = y * W + x; if (bodyB[s0 * 4 + 3] < 8) continue; for (let q = 0; q < 4; q++) out[j * 4 + q] = bodyB[s0 * 4 + q]; }
    const samp = (src, x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, o = [0, 0, 0, 0]; for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const j = (y0 + dy) * W + x0 + dx, a = src[j * 4 + 3] / 255 * w; o[3] += a; for (let c = 0; c < 3; c++) o[c] += src[j * 4 + c] * a; } return o; };
    const segD = (px, py) => { let best = 1e9; for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1; let u = ((px - ax) * vx + (py - ay) * vy) / l2; u = Math.max(0, Math.min(1, u)); const d = Math.hypot(px - ax - u * vx, py - ay - u * vy); if (d < best) best = d; } return best; };
    for (let y = S.yref; y < Math.ceil(S.yref + lenK) + 2; y++) { const t = (y + 0.5 - S.yref) / lenK; for (let x = cx - hw0 - 4; x <= cx + hw0 + 4; x++) { const j = y * W + x, h = t <= 1 ? hwK(t) : 0, inside = t <= 1 && Math.abs(x + 0.5 - cx) <= h;
        const d = segD(x + 0.5, y + 0.5); if (!inside && d > 1) continue;
        // 안쪽 칠: 01-a 얼굴을 늘이고 줄여 가져옴
        let col = null; if (inside) { const ts = Math.min(t, 0.999), sy = S.yref + ts * L01, hs = hw01(ts); const sx = cx + (x + 0.5 - cx) * (h > 0.5 ? hs / h : 0); const o = samp(faceOnly, sx - 0.5, sy - 0.5); if (o[3] > 0.05) col = [o[0] / o[3], o[1] / o[3], o[2] / o[3]]; const b = samp(blush, sx - 0.5, sy - 0.5); if (b[3] > 0) { bl[j * 4 + 3] = Math.round(b[3] * 255); for (let c = 0; c < 3; c++) bl[j * 4 + c] = Math.round(b[c] / b[3]); } }
        // 선: 바깥에서 TH 안쪽까지, 끝은 부드럽게 (yref 바로 아래는 01-a 선으로 이어짐)
        let la = 0; if (y >= S.yref + 2) { la = inside ? Math.min(1, Math.max(0, TH + 0.5 - d)) : Math.max(0, 1 - d); }
        const fill = col || LN; const a = inside ? 1 : la; if (!a) continue;
        const prev = out[j * 4 + 3] / 255; const base = prev && !inside ? [out[j * 4], out[j * 4 + 1], out[j * 4 + 2]] : fill; const rgb = [0, 1, 2].map((c) => Math.round(base[c] * (1 - la) + LN[c] * la));
        if (inside && !col) { for (let c = 0; c < 3; c++) rgb[c] = Math.round(LN[c]); }
        const na = Math.max(prev, a); for (let c = 0; c < 3; c++) out[j * 4 + c] = inside ? rgb[c] : Math.round((LN[c] * la + out[j * 4 + c] * prev * (1 - la)) / Math.max(1e-6, la + prev * (1 - la))); out[j * 4 + 3] = Math.round(na * 255); } }
    // 볼터치는 얼굴 안으로 자름
    for (let j = S.yref * W; j < N; j++) if (out[j * 4 + 3] < 250) bl[j * 4 + 3] = Math.round(bl[j * 4 + 3] * out[j * 4 + 3] / 255);
    rep.push(await saveLayer(OUT, `face_${name}`, out, JSON.parse(fs.readFileSync(path.join(BUN, 'doll/layers.json'), 'utf8')).skinBase)); rep.push(await saveLayer(OUT, `face_${name}_blush`, bl));
    info.shapes[name] = { len: +lenK.toFixed(1), chinY: +(S.yref + lenK).toFixed(1), hwAt: [0.25, 0.5, 0.75, 0.9].map((t) => +hwK(t).toFixed(1)) }; }
  info.puppy = { len: L01, hwAt: [0.25, 0.5, 0.75, 0.9].map((t) => +hw01(t).toFixed(1)) };
  info.rep = rep; fs.writeFileSync(path.join(FACE, 'work/shapes.json'), JSON.stringify(info, null, 1)); console.log(JSON.stringify({ ...info, rep: undefined }));
})();
