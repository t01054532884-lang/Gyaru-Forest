// 시범 한 벌 — 트윈테일: 일자 앞머리 · 정수리 윤기 띠 · 결이 보이는 큰 웨이브 · 검정 리본
// mask(회색 = 머리색이 곱해짐, 음영 포함) / fixed(선·흰 윤기·리본) 로 나눔
// node hair.cjs → ../doll/hair-twin_{front,back}_{mask,fixed}.png
const path = require('path');
const { LN, P, mir, smooth, stroke, bez, svg, png, blur, f } = require('./lib.cjs');
const OUT = path.resolve(__dirname, '../doll');
const o = (n) => path.join(OUT, n);
const defs0 = blur('b2', 2) + blur('b4', 4) + blur('b8', 8) + blur('b14', 14);
const line = (w, op = 1) => `stroke="${LN}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"`;

// ── 앞머리 (오른쪽 절반 → 거울) ──
// 정수리 바깥선 → 관자놀이 → 옆 가닥(귀 앞, 가늘고 웨이브) → 앞머리 아랫선(굵기 다른 결 다발)
const crownR = [[511, 166], [588, 171], [658, 204], [708, 264], [726, 338], [722, 410], [710, 462]];
const lockR = [[710, 462], [716, 512], [711, 560], [717, 604], [707, 640], [697, 652], [699, 622], [693, 580], [697, 536], [691, 498], [682, 490]];
const tipY = (x) => 471 + Math.max(0, (Math.abs(x - 511) - 96) / 76) ** 1.7 * 22;
// 일자 앞머리: 거의 곧은 아랫선 + 가는 V 틈 몇 개 (가운데 → 바깥)
const CUTS = [[536, 13], [574, 17], [601, 10], [632, 16], [658, 12]];
const tipsR = (() => { const pts = [[511, tipY(511)]]; for (const [x, dep] of CUTS) { pts.push([x - 6, tipY(x - 6) + 1.5]); pts.push([x, tipY(x) - dep]); pts.push([x + 6, tipY(x + 6) + 1.5]); } pts.push([672, tipY(672)]); pts.push([682, 490]); return pts; })();
function frontOutline() {
  const lockL = lockR.map(mir).reverse(), crownL = crownR.map(mir).reverse();
  let d = smooth([...crownR, ...lockR.slice(1)], false, 0.5);
  const bottom = [...tipsR.slice().reverse(), ...tipsR.slice(1).map(mir)];
  d += ' L' + bottom.map(P).join(' L');
  d += ' ' + smooth([...lockL, ...crownL.slice(1)], false, 0.5).replace(/^M/, 'L');
  return d + ' Z';
}
const FRONT = frontOutline();

// 결 선: 정수리 둥근 선에서 앞머리 끝으로 (아래쪽은 거의 세로)
function strands() {
  const out = [];
  const xs = [511, 524, 548, 562, 588, 616, 645, 668]; const all = [...xs.map((x) => 2 * 511 - x).reverse(), ...xs.slice(1)];
  all.forEach((x, i) => {
    const dx = x - 511, s = [511 + dx * 0.4, 232 + Math.abs(dx) * 0.1], e = [x, tipY(x) - 4];
    out.push({ pts: bez(s, [511 + dx * 0.78, 292], [x + dx * 0.05, 392], e, 14).slice(i % 2 ? 6 : 3), i });
    if (i % 4 === 1) out.push({ pts: bez([s[0] + 8, s[1] + 40], [511 + dx * 0.8 + 6, 320], [x + 9, 410], [x + 10, tipY(x) - 14], 10), i: i + 50 });
  });
  for (const m of [0, 1]) for (let j = 0; j < 4; j++) { // 옆머리 → 리본 쪽
    const p = bez([696 - j * 4, 462 - j * 40], [714 - j * 2, 392 - j * 30], [716, 320 - j * 14], [700, 262 + j * 2], 10);
    out.push({ pts: m ? p.map(mir) : p, i: 100 + j, side: true });
  }
  return out;
}
// 정수리 윤기 띠 (끊어진 세로 줄무늬)
function shine() {
  const segs = [];
  for (let x = 366; x <= 656; x += 7) {
    const t = (x - 511) / 150, yc = 300 + 34 * t * t, len = 22 * (1 - 0.5 * t * t) * (0.65 + 0.35 * Math.abs(Math.sin(x * 1.7)));
    const lean = (x - 511) * 0.06;
    segs.push(`<path d="M${f(x - lean * 0.5)},${f(yc - len / 2)} L${f(x + lean * 0.5)},${f(yc + len / 2)}" stroke="#fff" stroke-width="${(1.6 + 1.2 * Math.abs(Math.sin(x))).toFixed(1)}" stroke-linecap="round" opacity="${(0.4 + 0.3 * Math.abs(Math.cos(x * 0.9))).toFixed(2)}"/>`);
  }
  return segs.join('');
}

// ── 트윈테일 (오른쪽을 만들고 거울): 굵은 웨이브 다발 6개를 겹쳐 그림 ──
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return Math.sin(t * Math.PI / 2); };
const sstep = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
function tailLocks(seed = 0) {
  const A = [712, 246], locks = [];
  const R = (j, k) => { const v = Math.sin(j * 12.9898 + k * 78.233 + seed * 3.1) * 43758.5453; return v - Math.floor(v); };
  const spec = [[-0.8, 0], [0.7, 0], [0.05, 0], [-0.45, 1], [0.4, 1]]; // [퍼짐, 앞줄]
  spec.forEach(([sp, front], j) => {
    const L = 700 + 110 * R(j, 1), amp = 24 + 8 * R(j, 2), lam = 270 + 40 * R(j, 3), ph = j * 0.7 + seed + R(j, 4);
    const C = [], Wd = [], N = 70;
    for (let i = 0; i <= N; i++) {
      const t = i / N, y = A[1] + 14 + t * L;
      const x = A[0] + 22 + 112 * ease(t / 0.3) + sp * 62 * ease(t / 0.38) - 30 * t + amp * Math.sin(2 * Math.PI * (y - A[1]) / lam + ph) * ease(t / 0.18);
      C.push([x, y]);
      Wd.push(98 * (0.45 + 0.55 * ease(t / 0.24)) * (1 - 0.85 * sstep(0.7, 1, t)) + 3);
    }
    const nrm = (i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(N, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [dy / l, -dx / l]; };
    const at = (i, u) => { const n = nrm(i); return [C[i][0] - n[0] * Wd[i] / 2 * u, C[i][1] - n[1] * Wd[i] / 2 * u]; };
    const Lp = [], Rp = []; for (let i = 0; i <= N; i += 2) { Lp.push(at(i, -1)); Rp.push(at(i, 1)); }
    // 끝은 안쪽으로 말림
    const e = C[N], sg = Math.sign(sp || 1), curl = [[e[0] - 8 * sg, e[1] + 18], [e[0] - 26 * sg, e[1] + 14], [e[0] - 30 * sg, e[1] - 2]];
    const outline = smooth([...Lp, ...curl, ...Rp.reverse()], true, 0.5);
    // 마루(웨이브가 바깥으로 꺾이는 곳) 윤기 자리
    const crest = []; for (let i = 6; i < N - 6; i++) { const dl = C[i][0] - C[i - 1][0], dr = C[i + 1][0] - C[i][0]; if (dl * dr <= 0) crest.push(i); }
    locks.push({ outline, C, Wd, at, N, front, crest, j });
  });
  return locks;
}
// ── 리본 (검정, 고정색) ──
function bow(cx, cy, s, rot) {
  const g = (pts) => pts.map(([x, y]) => [cx + x * s, cy + y * s]);
  const loopL = smooth(g([[-6, -2], [-30, -26], [-58, -30], [-70, -12], [-66, 12], [-44, 22], [-10, 8]]), true, 0.55);
  const loopR = smooth(g([[6, -2], [30, -28], [60, -34], [74, -14], [70, 12], [46, 24], [10, 8]]), true, 0.55);
  const tailL = smooth(g([[-8, 6], [-20, 26], [-30, 46], [-20, 52], [-10, 44], [-2, 14]]), true, 0.4);
  const tailR = smooth(g([[8, 6], [16, 28], [20, 50], [32, 46], [26, 30], [8, 14]]), true, 0.4);
  const knot = smooth(g([[-11, -9], [11, -10], [13, 9], [-12, 10]]), true, 0.7);
  const fold = (pts) => smooth(g(pts));
  const shine = `<path d="${fold([[-56, -22], [-40, -24], [-24, -16]])}" stroke="#8a6a7c" stroke-width="${4 * s}" fill="none" stroke-linecap="round" opacity=".75" filter="url(#b2)"/><path d="${fold([[24, -20], [44, -28], [62, -26]])}" stroke="#8a6a7c" stroke-width="${4 * s}" fill="none" stroke-linecap="round" opacity=".75" filter="url(#b2)"/><path d="${fold([[-4, -6], [3, -7]])}" stroke="#9a7a8c" stroke-width="${3 * s}" stroke-linecap="round"/>`;
  const creases = `<path d="${fold([[-12, 2], [-36, -6], [-54, 4]])}" stroke="#000" stroke-width="2" fill="none" stroke-linecap="round" opacity=".6"/><path d="${fold([[12, 2], [38, -8], [58, 2]])}" stroke="#000" stroke-width="2" fill="none" stroke-linecap="round" opacity=".6"/>`;
  const fill = '#2a121d';
  return `<g transform="rotate(${rot} ${cx} ${cy})"><path d="${tailL}" fill="${fill}" ${line(3, 1).replace('fill="none"', '')}/><path d="${tailR}" fill="${fill}" ${line(3, 1).replace('fill="none"', '')}/><path d="${loopL}" fill="${fill}" ${line(3, 1).replace('fill="none"', '')}/><path d="${loopR}" fill="${fill}" ${line(3, 1).replace('fill="none"', '')}/>${creases}${shine}<path d="${knot}" fill="#331722" ${line(3, 1).replace('fill="none"', '')}/></g>`;
}

async function run() {
  // ── 뒷머리: 머리 뒤 + 트윈테일 ──
  const backHead = smooth([[511, 172], [600, 174], [680, 210], [726, 280], [740, 360], [736, 440], [724, 520], [700, 566], [511, 590], [322, 566], [298, 520], [286, 440], [282, 360], [296, 280], [342, 210], [422, 174]], true, 0.5);
  const tr = tailLocks(0), tl = tailLocks(1.7);
  const flipG = (inner) => `<g transform="translate(1022,0) scale(-1,1)">${inner}</g>`;
  const lockMask = (K, id) => K.map((k) => {
    const base = k.front ? '#d6d6d6' : '#b6b6b6';
    const edge = []; for (let i = 0; i <= k.N; i += 3) edge.push(k.at(i, 0.75));
    const hl = k.crest.map((i) => { const p = []; for (let d = -7; d <= 7; d += 2) { const q = Math.max(0, Math.min(k.N, i + d)); p.push(k.at(q, -0.15)); } return `<path d="${smooth(p)}" stroke="#fff" stroke-width="34" fill="none" stroke-linecap="round" filter="url(#b8)"/><path d="${smooth(p)}" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round" filter="url(#b4)"/>`; }).join('');
    const dk = k.crest.map((i) => { const p = []; for (let d = 6; d <= 16; d += 2) { const q = Math.min(k.N, i + d); p.push(k.at(q, 0.2)); } return `<path d="${smooth(p)}" stroke="#9c9c9c" stroke-width="18" fill="none" stroke-linecap="round" filter="url(#b8)"/>`; }).join('');
    return `<clipPath id="${id}${k.j}"><path d="${k.outline}"/></clipPath><g clip-path="url(#${id}${k.j})"><rect width="1024" height="1536" fill="${base}"/><path d="${smooth(edge)}" stroke="#a4a4a4" stroke-width="14" fill="none" filter="url(#b4)"/>${dk}${hl}</g>`;
  }).join('') + `<ellipse cx="716" cy="262" rx="46" ry="30" fill="#8c8c8c" opacity=".7" filter="url(#b14)"/>`;
  const lockFixed = (K) => K.map((k) => {
    const st = [-0.5, -0.1, 0.35, 0.65].map((u) => { const p = []; for (let i = 3; i <= k.N - 8; i += 3) p.push(k.at(i, u)); return `<path d="${smooth(p)}" ${line(1.5, 0.4)}/>`; }).join('');
    const hl = k.crest.map((i) => { const p = []; for (let d = -3; d <= 3; d += 2) { const q = Math.max(0, Math.min(k.N, i + d)); p.push(k.at(q, -0.25)); } return `<path d="${smooth(p)}" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>`; }).join('');
    return `<g>${st}${hl}<path d="${k.outline}" ${line(2.8)}/></g>`;
  });
  // 겹침 순서를 지키려고 다발마다 mask 와 fixed 를 같이 쌓으면 안 됨(파일이 둘) → 다발마다 '뒤 다발 선'은 앞 다발 칠이 덮도록 fixed 안에서 다발 모양으로 지움
  const fixedStack = (K, id) => { const F = lockFixed(K); return K.map((k, n) => `<g mask="url(#${id}m${n})">${F[n]}</g>`).join(''); };
  const fixedMasks = (K, id) => K.map((k, n) => `<mask id="${id}m${n}"><rect width="1024" height="1536" fill="#fff"/>${K.slice(n + 1).map((q) => `<path d="${q.outline}" fill="#000"/>`).join('')}</mask>`).join('');
  const headBackMask = `<path d="${backHead}" fill="#a8a8a8"/>`;
  await png(svg(`${headBackMask}${lockMask(tr, 'tr')}${flipG(lockMask(tl, 'tl'))}`, defs0), o('hair-twin_back_mask.png'));
  await png(svg(`<path d="${backHead}" ${line(3.2)}/>${fixedStack(tr, 'tr')}${flipG(fixedStack(tl, 'tl'))}`, defs0 + fixedMasks(tr, 'tr') + fixedMasks(tl, 'tl')), o('hair-twin_back_fixed.png'));

  // ── 앞머리 ──
  const S = strands();
  const grad = `<linearGradient id="fg" x1="0" y1="160" x2="0" y2="480" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f2f2f2"/><stop offset=".45" stop-color="#ffffff"/><stop offset=".6" stop-color="#e2e2e2"/><stop offset="1" stop-color="#c4c4c4"/></linearGradient>`;
  const fm = `<clipPath id="fc"><path d="${FRONT}"/></clipPath>`;
  const darkStr = S.map((s) => `<path d="${smooth(s.pts)}" stroke="#a5a5a5" stroke-width="${s.i % 2 ? 5 : 8}" fill="none" filter="url(#b4)" opacity="${s.side ? 0.7 : 0.8}"/>`).join('');
  const glow = `<path d="M350,330 Q511,262 672,330 L672,362 Q511,300 350,362 Z" fill="#ffffff" filter="url(#b14)"/><path d="M380,322 Q511,276 642,322 L642,334 Q511,292 380,334 Z" fill="#ffffff" filter="url(#b4)"/>`;
  const dome = `<radialGradient id="dm" cx="511" cy="300" r="260" gradientUnits="userSpaceOnUse"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></radialGradient><linearGradient id="bt" x1="0" y1="380" x2="0" y2="480" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>`;
  const edgeDark = `<path d="${FRONT}" fill="none" stroke="#b5b5b5" stroke-width="22" filter="url(#b8)"/>`;
  await png(svg(`<g clip-path="url(#fc)"><rect width="1024" height="1536" fill="url(#fg)"/>${edgeDark}${darkStr}<rect width="1024" height="1536" fill="url(#dm)"/><rect width="1024" height="1536" fill="url(#bt)"/>${glow}</g>`, defs0 + grad + fm + dome), o('hair-twin_front_mask.png'));
  const strL = S.map((s) => `<path d="${smooth(s.pts)}" ${line(s.i % 2 ? 1.4 : 1.9, s.side ? 0.45 : 0.5)}/>`).join('');
  const bowsL = `<g transform="translate(1022,0) scale(-1,1)">${bow(706, 236, 1.7, 20)}</g>`;
  await png(svg(`<g clip-path="url(#fc)">${strL}${shine()}</g><path d="${FRONT}" ${line(3.2)}/>${bow(706, 236, 1.7, 20)}${bowsL}`, defs0 + fm), o('hair-twin_front_fixed.png'));
  console.log('hair ok');
}
run();
