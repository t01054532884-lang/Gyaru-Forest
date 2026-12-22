// 💄 라인스톤 3면 거울 화장대 (검정 × 핫핑크 × 실버 + 호피 퍼) 견본 — 생성 0
// 바탕 = 기존 wx_vanity_gold(313×444)의 곡선 다리 책상만 살려 다시 칠함 → 위에 SVG 로 3면 거울(라인스톤 테두리)·호피 퍼 단·전구 포인트, 화장품은 기존 소품 그림을 쌓음
// node vanity-tri.cjs <propsDir> <out.webp> [--debug prefix]
const sharp = require('sharp'), path = require('path');
const [PD, out] = process.argv.slice(2); const DBG = process.argv.includes('--debug') ? process.argv[process.argv.indexOf('--debug') + 1] : null;
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const TOP = [[0, 226], [252, 158], [313, 186], [313, 204], [64, 266], [0, 238]]; // 책상 윗면
const backY = (x) => 226 - (226 - 158) * x / 252;                                // 윗면 뒤 모서리
const BOXES = [[48, 118, 222, 240], [204, 120, 264, 197], [40, 186, 78, 218], [192, 150, 228, 190]]; // 쟁반·향수·초·거울 기둥 밑동
(async () => {
  const { data: d, info } = await sharp(path.join(PD, 'wx_vanity_gold.webp')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, o = Buffer.from(d);
  const inBox = (x, y) => BOXES.some(([a, b, c, e]) => x >= a && x <= c && y >= b && y <= e);
  const hole = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (d[i + 3] < 8) continue;
    const onTop = inPoly(x, y, TOP);
    if (!onTop && y < backY(x) - 1) { o[i + 3] = 0; continue; }       // 거울·기둥 지움
    if (onTop && inBox(x, y)) hole[y * W + x] = 1;                     // 윗면 위 물건 → 메움
    else if (!onTop && inBox(x, y) && y < backY(x) + 14) o[i + 3] = 0; }
  // 다시 칠하기: 금 → 크롬 은, 크림 몸통 → 검정 래커, 윗면 → 핫핑크 에나멜
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (o[i + 3] < 8 || hole[y * W + x]) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), L = (0.3 * r + 0.59 * g + 0.11 * b) / 255, sat = mx ? (mx - mn) / mx : 0;
    if (L < 0.3) { o[i] = 40; o[i + 1] = 16; o[i + 2] = 28; continue; } // 선
    let c;
    const leg = y > 318 - 0.22 * x; // 책상 몸통 아래 = 다리
    if ((sat > 0.32 && r > b) || leg) { const t = Math.min(1, Math.max(0, (L - 0.3) / 0.6)); c = t < 0.5 ? lerp(hex('#5d626e'), hex('#c3c8d3'), t / 0.5) : lerp(hex('#c3c8d3'), hex('#ffffff'), (t - 0.5) / 0.5); } // 금 → 은
    else { const t = Math.min(1, Math.max(0, (L - 0.62) / 0.34));
      if (inPoly(x, y, TOP)) { c = lerp(hex('#a10c55'), hex('#ff4aa2'), t); if (t > 0.88) c = lerp(c, [255, 232, 244], (t - 0.88) / 0.12 * 0.8); }
      else { c = lerp(hex('#170c13'), hex('#6a3f58'), t ** 1.2); if (t > 0.93) c = lerp(c, hex('#ffd3e8'), (t - 0.93) / 0.07 * 0.7); } }
    o[i] = c[0]; o[i + 1] = c[1]; o[i + 2] = c[2]; }
  // 메우기 (윗면 구멍) — 주변 윗면 색 번지기
  for (let it = 0; it < 400; it++) { let left = 0; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const p = y * W + x; if (hole[p] !== 1) continue; let r = 0, g = 0, b = 0, n = 0;
      for (const q of [p - 1, p + 1, p - W, p + W]) if (!hole[q] && o[q * 4 + 3] > 8 && inPoly(q % W, (q - q % W) / W, TOP)) { r += o[q * 4]; g += o[q * 4 + 1]; b += o[q * 4 + 2]; n++; }
      if (n) { o[p * 4] = r / n; o[p * 4 + 1] = g / n; o[p * 4 + 2] = b / n; o[p * 4 + 3] = 255; hole[p] = 2; } else left++; }
    for (let p = 0; p < W * H; p++) if (hole[p] === 2) hole[p] = 0; if (!left) break; }
  { const filled = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inPoly(x, y, TOP) && inBox(x, y)) filled[y * W + x] = 1;
    for (let it = 0; it < 80; it++) { const src = Buffer.from(o); for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const p = y * W + x; if (!filled[p]) continue; let r = 0, g = 0, b = 0, n = 0;
      for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const q = (y + j) * W + x + k; if (src[q * 4 + 3] < 8 || !inPoly(x + k, y + j, TOP)) continue; r += src[q * 4]; g += src[q * 4 + 1]; b += src[q * 4 + 2]; n++; }
      if (n) { o[p * 4] = r / n; o[p * 4 + 1] = g / n; o[p * 4 + 2] = b / n; } } } }
  // ── SVG: 3면 거울 (뒤 모서리 위) ─────────────────────────
  const LN = '#2a0f1c';
  const A = [16, backY(16) - 2], B = [236, backY(236) - 2], at = (t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
  const P1 = at(0.3), P2 = at(0.7), Lb = [P1[0] - 46, P1[1] + 22], Rb = [P2[0] + 64, P2[1] + 8];
  const HC = 150, HS = 112;
  const quad = (p, q, h1, h2) => [[p[0], p[1]], [q[0], q[1]], [q[0], q[1] - h2], [p[0], p[1] - h1]];
  const center = (() => { const tl = [P1[0], P1[1] - HC + 20], tr = [P2[0], P2[1] - HC + 20], mid = [(P1[0] + P2[0]) / 2, (P1[1] + P2[1]) / 2 - HC - 18];
    return `M${P1[0]} ${P1[1]} L${P2[0]} ${P2[1]} L${tr[0]} ${tr[1]} Q${tr[0] - 6} ${mid[1] + 4} ${mid[0]} ${mid[1]} Q${tl[0] + 6} ${mid[1] + 12} ${tl[0]} ${tl[1]}Z`; })();
  const wing = (p, q, h1, h2) => { const Q = quad(p, q, h1, h2); const m = [(Q[2][0] + Q[3][0]) / 2, (Q[2][1] + Q[3][1]) / 2 - 12]; return `M${Q[0][0]} ${Q[0][1]} L${Q[1][0]} ${Q[1][1]} L${Q[2][0]} ${Q[2][1]} Q${m[0]} ${m[1]} ${Q[3][0]} ${Q[3][1]}Z`; };
  const wl = wing(Lb, P1, HS - 10, HS), wr = wing(P2, Rb, HS, HS - 14);
  // 판 안쪽(유리) = 테두리 두께만큼 줄인 같은 모양: 간단히 transform 으로 가운데 기준 축소
  const centroid = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  const cC = centroid([P1, P2, [P1[0], P1[1] - HC], [P2[0], P2[1] - HC]]), cL = centroid([Lb, P1, [P1[0], P1[1] - HS], [Lb[0], Lb[1] - HS]]), cR = centroid([P2, Rb, [Rb[0], Rb[1] - HS], [P2[0], P2[1] - HS]]);
  const shrink = (c, k) => `transform="translate(${c[0]} ${c[1]}) scale(${k}) translate(${-c[0]} ${-c[1]})"`;
  // 라인스톤: 판 테두리 길 위에 일정 간격으로 작은 보석
  const panel = (dPath, c, k, id) => `<path d="${dPath}" fill="url(#frame)" stroke="${LN}" stroke-width="3" stroke-linejoin="round"/>
    <path id="${id}" d="${dPath}" fill="none" ${shrink(c, (1 + k) / 2)} stroke="none"/>
    <path d="${dPath}" fill="url(#glass)" ${shrink(c, k)} stroke="${LN}" stroke-width="1.6"/>
    <g clip-path="url(#c${id})"><path d="M${c[0] - 60} ${c[1] + 40} L${c[0] + 10} ${c[1] - 90} L${c[0] + 24} ${c[1] - 90} L${c[0] - 46} ${c[1] + 40}Z M${c[0] - 30} ${c[1] + 50} L${c[0] + 34} ${c[1] - 70} L${c[0] + 40} ${c[1] - 70} L${c[0] - 24} ${c[1] + 50}Z" fill="#fff" opacity=".45"/></g>
    <clipPath id="c${id}"><path d="${dPath}" ${shrink(c, k)}/></clipPath>`;
  const gems = (dPath, c, k, n) => { const pts = []; // 경로 위 점 (path 를 꼭짓점 직선으로 근사)
    const nums = dPath.match(/-?\d+(\.\d+)?/g).map(Number), V = []; for (let i = 0; i < nums.length; i += 2) V.push([nums[i], nums[i + 1]]);
    const s = (1 + k) / 2, VV = V.map(([x, y]) => [c[0] + (x - c[0]) * s, c[1] + (y - c[1]) * s]); VV.push(VV[0]);
    let len = 0; const seg = []; for (let i = 0; i < VV.length - 1; i++) { const l = Math.hypot(VV[i + 1][0] - VV[i][0], VV[i + 1][1] - VV[i][1]); seg.push(l); len += l; }
    for (let j = 0; j < n; j++) { let t = len * j / n, i = 0; while (t > seg[i]) { t -= seg[i]; i++; } const f = t / seg[i]; pts.push([VV[i][0] + (VV[i + 1][0] - VV[i][0]) * f, VV[i][1] + (VV[i + 1][1] - VV[i][1]) * f]); }
    return pts.map(([x, y], j) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${j % 3 ? 1.9 : 2.5}" fill="${j % 5 === 0 ? '#ff5fb0' : 'url(#gem)'}" stroke="${LN}" stroke-width=".6"/>${j % 4 === 0 ? `<path d="M${x - 3.5} ${y} h7 M${x} ${y - 3.5} v7" stroke="#fff" stroke-width=".8" opacity=".9"/>` : ''}`).join(''); };
  const K = 0.8;
  // 전구 포인트: 가운데 판 아치 위 3개
  const top = [(P1[0] + P2[0]) / 2, (P1[1] + P2[1]) / 2 - HC - 18];
  const bulbs = [[-26, 12], [0, 0], [26, 8]].map(([dx, dy]) => { const x = top[0] + dx, y = top[1] + dy - 6; return `<circle cx="${x}" cy="${y}" r="11" fill="#ff7cc0" opacity=".35" filter="url(#bl)"/><circle cx="${x}" cy="${y}" r="5.2" fill="#fff6e8" stroke="${LN}" stroke-width="1.4"/><circle cx="${x - 1.6}" cy="${y - 1.6}" r="1.6" fill="#fff"/>`; }).join('');
  // 호피 퍼 단 (윗면 앞 모서리 · 왼쪽 모서리 아래로 늘어짐)
  const F0 = [0, 236], F1 = [64, 270], F2 = [313, 203];
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const furBand = (p, q, h) => { const n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 7); let dd = `M${p[0]} ${p[1] - 4} L${q[0]} ${q[1] - 4}`; for (let i = n; i >= 0; i--) { const t = i / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t + h; dd += ` Q${x + 3.5} ${y + 5 + rnd() * 3} ${x} ${y}`; } return dd + 'Z'; };
  const furL = furBand(F0, F1, 12), furF = furBand(F1, F2, 13);
  // 몽글몽글 퍼: 모서리를 따라 작은 털 뭉치(원) 두 줄 — 먼저 진한 테두리로 전부, 다음에 호피 채움 → 하나로 이어진 털 윤곽
  const blobs = (p, q) => { const n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5), B = []; for (let i = 0; i <= n; i++) { const t = i / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t; B.push([x + rnd() * 2, y + 1 + rnd() * 2, 5.5 + rnd() * 2], [x + 2.5 + rnd() * 2, y + 9 + rnd() * 3, 5 + rnd() * 2.2]); } return B; };
  const BL = [...blobs(F0, F1), ...blobs(F1, F2)];
  const fluff = BL.map(([x, y, r]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r + 1.3).toFixed(1)}" fill="${LN}"/>`).join('') + BL.map(([x, y, r]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="url(#leo)"/>`).join('')
    + BL.map(([x, y, r]) => `<path d="M${(x - r * 0.5).toFixed(1)} ${(y - r * 0.45).toFixed(1)} q${(r * 0.4).toFixed(1)} ${(-r * 0.35).toFixed(1)} ${(r * 0.9).toFixed(1)} 0" stroke="#fff3d6" stroke-width="1" fill="none" opacity=".7"/><path d="M${(x - r * 0.6).toFixed(1)} ${(y + r * 0.55).toFixed(1)} q${(r * 0.6).toFixed(1)} ${(r * 0.35).toFixed(1)} ${(r * 1.2).toFixed(1)} 0" stroke="#6b3a18" stroke-width="1" fill="none" opacity=".55"/>`).join('');
  const tufts = (p, q, h) => { let s = ''; const n = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 6); for (let i = 0; i <= n; i++) { const t = i / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t + h * (0.75 + rnd() * 0.25); s += `<path d="M${x.toFixed(1)} ${(y - 6).toFixed(1)} q${(rnd() * 2 - 1).toFixed(1)} 3 ${(rnd() * 2 - 1).toFixed(1)} ${(5 + rnd() * 2).toFixed(1)}" stroke="${rnd() > 0.5 ? '#f3d29a' : '#7a4a22'}" stroke-width="1.1" fill="none" opacity=".8" stroke-linecap="round"/>`; } return s; };
  // 호피 무늬 패턴 (C자 반점 + 가운데 밝은 갈색)
  let ros = ''; seed = 5; for (const [x, y] of [[5, 5], [19, 3], [12, 13], [26, 15], [3, 19]]) { const r = 1.9 + rnd() * 0.9; ros += `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.8}" fill="#b0702e"/><path d="M${x - r} ${y} a${r} ${r * 0.8} 0 1 1 ${r * 1.4} ${r * 0.6}" fill="none" stroke="#3a1d0e" stroke-width="1.3" stroke-linecap="round"/>`; }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
    <linearGradient id="frame" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b2232"/><stop offset=".5" stop-color="#140910"/><stop offset="1" stop-color="#2c1824"/></linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe9f2"/><stop offset=".45" stop-color="#d9b8cc"/><stop offset="1" stop-color="#a98aa2"/></linearGradient>
    <radialGradient id="gem" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#dfe4ee"/><stop offset="1" stop-color="#8d93a3"/></radialGradient>
    <pattern id="leo" width="30" height="22" patternUnits="userSpaceOnUse"><rect width="30" height="22" fill="#e2b06e"/>${ros}</pattern>
    <linearGradient id="furShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3a1d0e" stop-opacity=".35"/></linearGradient>
    <filter id="bl" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3"/></filter><filter id="sh" x="-.3" y="-.3" width="1.6" height="1.6"><feGaussianBlur stdDeviation="2.5"/></filter></defs>
    <path d="M${Lb[0]} ${Lb[1] + 2} L${P1[0]} ${P1[1] + 3} L${P2[0]} ${P2[1] + 3} L${Rb[0]} ${Rb[1] + 2}" stroke="#4a0428" stroke-width="7" opacity=".45" fill="none" filter="url(#sh)"/>
    ${panel(wl, cL, K, 'pl')}${panel(wr, cR, K, 'pr')}${panel(center, cC, 0.84, 'pc')}
    ${gems(wl, cL, K, 26)}${gems(wr, cR, K, 26)}${gems(center, cC, 0.84, 34)}${bulbs}
  </svg>`;
  const fur = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><pattern id="leo" width="30" height="22" patternUnits="userSpaceOnUse"><rect width="30" height="22" fill="#e2b06e"/>${ros}</pattern>
    <linearGradient id="furShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3a1d0e" stop-opacity=".4"/></linearGradient><filter id="sh" x="-.3" y="-.3" width="1.6" height="1.6"><feGaussianBlur stdDeviation="2"/></filter></defs>
    <path d="${furF}" transform="translate(0 4)" fill="#2a0f1c" opacity=".45" filter="url(#sh)"/>
    ${fluff}${tufts(F0, F1, 12)}${tufts(F1, F2, 13)}
    <path d="M${F1[0]} ${F1[1] - 4} L${F2[0]} ${F2[1] - 4}" stroke="#fff" stroke-width="1.3" opacity=".5"/></svg>`;
  // 화장품 더미 (기존 소품 그림): 뒤→앞
  const PILE = [['brush_cup', 214, 196, 30], ['perfume_tray', 268, 206, 44], ['jewelry_box', 52, 236, 40], ['palette', 170, 234, 52], ['palette', 168, 226, 48], ['palette', 171, 218, 44], ['lipstick_trio', 118, 246, 36], ['nail_trio', 60, 226, 30], ['nail_trio', 236, 226, 40]];
  const comp = [{ input: Buffer.from(svg) }];
  for (const [id, x, y, w] of PILE) { const im = await sharp(path.join(PD, id + '.webp')).resize(w).png().toBuffer(); const m = await sharp(im).metadata();
    comp.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><filter id="f"><feGaussianBlur stdDeviation="2"/></filter></defs><ellipse cx="${x + 2}" cy="${y - 3}" rx="${w * 0.45}" ry="${w * 0.12}" fill="#4a0428" opacity=".5" filter="url(#f)"/></svg>`) },
      { input: im, left: Math.round(x - m.width / 2), top: Math.round(y - m.height) }); }
  // 퍼 단: 털 뭉치 모양 마스크(흰 원 + 털끝) → 기존 bed_leopard 담요의 그린 호피 털을 모서리 방향으로 깔아 칠함 + 바깥 선
  const mk = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${BL.map(([x, y, r]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#fff"/>`).join('')}${BL.filter((_, i) => i % 2).map(([x, y, r]) => `<path d="M${x.toFixed(1)} ${(y + r - 2).toFixed(1)} l${(rnd() * 3 - 1.5).toFixed(1)} ${(3 + rnd() * 2).toFixed(1)}" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`).join('')}</svg>`;
  const M = await sharp(Buffer.from(mk)).ensureAlpha().raw().toBuffer();
  const T = await sharp(path.join(PD, 'bed_leopard.webp')).extract({ left: 170, top: 165, width: 80, height: 50 }).ensureAlpha().raw().toBuffer();
  const tex = (u, v) => { const x = ((Math.floor(u) % 80) + 80) % 80, y = ((Math.floor(v) % 50) + 50) % 50, i = (y * 80 + x) * 4; return [T[i], T[i + 1], T[i + 2]]; };
  const segs = [[F0, F1, 0], [F1, F2, Math.hypot(F1[0] - F0[0], F1[1] - F0[1])]];
  const FL = Buffer.alloc(W * H * 4), MA = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : M[(y * W + x) * 4 + 3];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = MA(x, y); if (a < 100) continue; let best = null;
    for (const [p, q, off] of segs) { const dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / L2)), L = Math.sqrt(L2), u = off + t * L, v = ((x - p[0]) * -dy + (y - p[1]) * dx) / L;
      const dist = Math.abs(v - 6); if (!best || dist < best[2]) best = [u, v, dist]; }
    const [u, v] = best; let c = tex(u * 1.9, (v + 6) * 1.9); const sh = 1 - 0.32 * Math.max(0, Math.min(1, (v - 2) / 14)) + (v < 1 ? 0.08 : 0); c = c.map((k) => Math.min(255, k * sh));
    const edge = MA(x - 1, y) < 100 || MA(x + 1, y) < 100 || MA(x, y - 1) < 100 || MA(x, y + 1) < 100; if (edge) c = lerp(c, [58, 24, 16], 0.75);
    const i = (y * W + x) * 4; FL[i] = c[0]; FL[i + 1] = c[1]; FL[i + 2] = c[2]; FL[i + 3] = 255; }
  comp.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><filter id="sh" x="-.3" y="-.3" width="1.6" height="1.6"><feGaussianBlur stdDeviation="2.2"/></filter></defs><path d="${furF}" transform="translate(0 6)" fill="#2a0f1c" opacity=".4" filter="url(#sh)"/><path d="${furL}" transform="translate(0 6)" fill="#2a0f1c" opacity=".4" filter="url(#sh)"/></svg>`) }, { input: FL, raw: { width: W, height: H, channels: 4 } });
  // 거울 밑동과 윗면 사이 틈 메우기 (반투명 한 줄이 남으면 방 바닥이 비침)
  let flat = await sharp(o, { raw: { width: W, height: H, channels: 4 } }).composite(comp).raw().toBuffer();
  for (let x = 20; x < 250; x++) for (let y = Math.floor(backY(x)) - 8; y < backY(x) + 8; y++) { const i = (y * W + x) * 4; if (flat[i + 3] > 250) continue; let up = -1, dn = -1;
    for (let k = 1; k < 8; k++) { if (up < 0 && flat[((y - k) * W + x) * 4 + 3] > 250) up = y - k; if (dn < 0 && flat[((y + k) * W + x) * 4 + 3] > 250) dn = y + k; }
    if (up >= 0 && dn >= 0) { const j = (dn * W + x) * 4; flat[i] = flat[j]; flat[i + 1] = flat[j + 1]; flat[i + 2] = flat[j + 2]; flat[i + 3] = 255; } }
  await sharp(flat, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 100 }).toFile(out);
  if (DBG) console.log({ P1, P2, Lb, Rb });
})();
