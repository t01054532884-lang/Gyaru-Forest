// 💄 라인스톤 3면 거울 화장대 — SVG로 처음부터 (생성 0). node vanity-svg.cjs <out.webp>
// 실루엣: 아치형 가운데 거울 + 안으로 접힌 양옆 거울 · 앞이 둥근 콩 모양 책상 · 책상 앞을 덮은 호피 퍼 스커트 · 가는 크롬 다리
// 313×444, 기준점 [157,440] (wx_vanity_gold와 같은 칸·크기). 빛은 왼쪽 위. 선 #4a2c2a 2.6px (골드 화장대와 같은 굵기)
const sharp = require('sharp');
const OUT = process.argv[2] || 'vanity_svg.webp', SC = 3, W = 313, H = 444, LN = '#4a2c2a', LW = 2.6;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const f = (n) => n.toFixed(1);
const heart = (x, y, s) => `M${x} ${y + s * 0.95} C${x - s * 1.25} ${y + s * 0.15} ${x - s * 1.05} ${y - s * 0.85} ${x - s * 0.45} ${y - s * 0.85} C${x - s * 0.15} ${y - s * 0.85} ${x} ${y - s * 0.6} ${x} ${y - s * 0.38} C${x} ${y - s * 0.6} ${x + s * 0.15} ${y - s * 0.85} ${x + s * 0.45} ${y - s * 0.85} C${x + s * 1.05} ${y - s * 0.85} ${x + s * 1.25} ${y + s * 0.15} ${x} ${y + s * 0.95}Z`;
const sparkle = (x, y, r, o = 1) => `<path d="M${x} ${y - r} Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y} Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r} Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y} Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z" fill="#fff" opacity="${o}"/>`;
const gem = (x, y, r, kind) => { // 라인스톤: 깎은 면이 보이게 (가운데 사각 면 + 반사)
  const fill = kind === 'pink' ? 'url(#gemP)' : 'url(#gemC)';
  return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r + 1.1)}" fill="url(#chrome)" stroke="${LN}" stroke-width="1.1"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}"/>
  <path d="M${f(x - r * 0.45)} ${f(y)} L${f(x)} ${f(y - r * 0.45)} L${f(x + r * 0.45)} ${f(y)} L${f(x)} ${f(y + r * 0.45)}Z" fill="#fff" opacity="${kind === 'pink' ? 0.45 : 0.7}"/><circle cx="${f(x - r * 0.4)}" cy="${f(y - r * 0.42)}" r="${f(r * 0.28)}" fill="#fff"/>`;
};
const gemsAlong = (pts, step, r, phase = 0) => { // 폴리라인 따라 일정 간격
  let o = '', acc = phase, k = 0;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], L = Math.hypot(x1 - x0, y1 - y0);
    while (acc <= L) { const t = acc / L; o += gem(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, k++ % 3 === 2 ? 'clear' : 'pink'); acc += step; } acc -= L; }
  return o;
};
const arcPts = (cx, cy, rx, ry, a0, a1, n) => [...Array(n + 1)].map((_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });

// ── 치수 ──
const TOPY = 236;                     // 책상 윗면 뒤쪽 선
const top = `M24 ${TOPY + 6} Q26 ${TOPY - 2} 40 ${TOPY - 2} L273 ${TOPY - 2} Q287 ${TOPY - 2} 289 ${TOPY + 6} Q296 ${TOPY + 22} 282 ${TOPY + 30} Q157 ${TOPY + 52} 31 ${TOPY + 30} Q17 ${TOPY + 22} 24 ${TOPY + 6}Z`;
const frontBand = `M17 ${TOPY + 20} Q19 ${TOPY + 28} 31 ${TOPY + 30} Q157 ${TOPY + 52} 282 ${TOPY + 30} Q294 ${TOPY + 28} 296 ${TOPY + 20} L296 ${TOPY + 32} Q294 ${TOPY + 41} 282 ${TOPY + 43} Q157 ${TOPY + 65} 31 ${TOPY + 43} Q19 ${TOPY + 41} 17 ${TOPY + 32}Z`;
// 퍼 스커트: 책상 앞띠 밑에서 아래로, 앞이 둥글게 불룩
const FY0 = TOPY + 36, FY1 = 352;
function furOutline() {
  const p = []; // 윗선(앞띠 아래 곡선)
  for (let i = 0; i <= 30; i++) { const t = i / 30, x = 20 + 273 * t, yb = FY0 + 20 * Math.sin(Math.PI * t) + (t < 0.08 || t > 0.92 ? -4 : 0); p.push([x, yb]); }
  const q = []; // 아랫단: 털 뭉치 물결
  for (let i = 0; i <= 44; i++) { const t = i / 44, x = 293 - 273 * t, y = FY1 + 14 * Math.sin(Math.PI * t) - (i % 2 ? 0 : 7 + rnd() * 4); q.push([x + (rnd() - 0.5) * 3, y]); }
  let d = `M${f(p[0][0])} ${f(p[0][1])}`; for (const [x, y] of p.slice(1)) d += ` L${f(x)} ${f(y)}`;
  d += ` Q${f(p[30][0] + 6)} ${f((p[30][1] + q[0][1]) / 2)} ${f(q[0][0])} ${f(q[0][1])}`;
  for (let i = 1; i < q.length; i++) { const [x0, y0] = q[i - 1], [x1, y1] = q[i]; d += ` Q${f((x0 + x1) / 2)} ${f(Math.max(y0, y1) + 6)} ${f(x1)} ${f(y1)}`; }
  d += ` Q${f(p[0][0] - 6)} ${f((p[0][1] + q[44][1]) / 2)} ${f(p[0][0])} ${f(p[0][1])}Z`; return d;
}
const FUR = furOutline();
function rosettes() { // 호피: 끊어진 고리(진갈색 3~4조각) + 안쪽 주황빛
  let o = ''; const cols = 7, rows = 3;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = 30 + c * 40 + (r % 2) * 19 + (rnd() - 0.5) * 8, yTop = FY0 + 20 * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - 20) / 273))), y = yTop + 14 + r * 24 + (rnd() - 0.5) * 7, s = 8.5 + rnd() * 3;
    o += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(s * 0.8)}" ry="${f(s * 0.6)}" fill="#b5652a" opacity=".75"/>`;
    const n = 3 + (rnd() > 0.5 ? 1 : 0), a0 = rnd() * 6.3;
    for (let k = 0; k < n; k++) { const a = a0 + k * 6.283 / n, bx = x + Math.cos(a) * s, by = y + Math.sin(a) * s * 0.78, rr = 3.2 + rnd() * 2;
      o += `<path d="M${f(bx - rr)} ${f(by)} Q${f(bx)} ${f(by - rr * 1.2)} ${f(bx + rr * 1.1)} ${f(by - rr * 0.2)} Q${f(bx + rr * 0.4)} ${f(by + rr)} ${f(bx - rr)} ${f(by)}Z" transform="rotate(${f(a * 57.3 + 90)} ${f(bx)} ${f(by)})" fill="#2a160f"/>`; }
    if (rnd() > 0.6) o += `<circle cx="${f(x + 14)}" cy="${f(y + 9)}" r="${f(1.4 + rnd())}" fill="#2a160f"/>`;
  }
  return o;
}
function furStrokes() { // 결 방향(아래로) 짧은 털 — 밝은 털·어두운 털
  let o = '';
  for (let i = 0; i < 260; i++) { const x = 18 + rnd() * 278, y = FY0 + rnd() * (FY1 - FY0 + 16), l = 7 + rnd() * 8, b = (rnd() - 0.5) * 3;
    o += `<path d="M${f(x)} ${f(y)} q${f(b)} ${f(l / 2)} ${f(b * 0.4)} ${f(l)}" stroke="${rnd() > 0.45 ? '#fff3d8' : '#7a4a22'}" stroke-width="${f(0.7 + rnd() * 0.6)}" opacity="${f(0.18 + rnd() * 0.22)}" fill="none" stroke-linecap="round"/>`; }
  return o;
}
// 거울
const C = { x0: 108, x1: 205, y0: 40, yb: 226, r: 48.5 };       // 가운데 아치
const LP = [[44, 118], [104, 84], [104, 226], [44, 222]];          // 왼쪽 판(안쪽이 높게, 안으로 접힘)
const RP = LP.map(([x, y]) => [313 - x, y]);
const archPath = (inset) => { const x0 = C.x0 + inset, x1 = C.x1 - inset, r = (x1 - x0) / 2, cy = C.y0 + C.r; return `M${x0} ${C.yb - inset} L${x0} ${cy} A${r} ${r * 1.02} 0 0 1 ${x1} ${cy} L${x1} ${C.yb - inset}Z`; };
const sidePath = (P, inset, top) => { const s = P[0][0] < 157 ? 1 : -1, [a, b, c, d] = P; const ai = [a[0] + inset * s, a[1] + inset * 1.2], bi = [b[0] - inset * s, b[1] + inset * 1.2], ci = [c[0] - inset * s, c[1] - inset], di = [d[0] + inset * s, d[1] - inset];
  const mx = (ai[0] + bi[0]) / 2, my = Math.min(ai[1], bi[1]) - 14 + inset * 0.4; return `M${f(di[0])} ${f(di[1])} L${f(ai[0])} ${f(ai[1])} Q${f(mx)} ${f(my)} ${f(bi[0])} ${f(bi[1])} L${f(ci[0])} ${f(ci[1])}Z`; };

// 화장품 (윗면 위, 같은 선 굵기·같은 시점: 윗면 타원 ry/rx≈0.36)
function cyl(x, yb, rx, h, body, cap, capH) { const ry = rx * 0.36; return `
  <path d="M${x - rx} ${yb - h} L${x - rx} ${yb} A${rx} ${ry} 0 0 0 ${x + rx} ${yb} L${x + rx} ${yb - h}Z" fill="${body}" stroke="${LN}" stroke-width="${LW * 0.8}"/>
  <ellipse cx="${x}" cy="${yb - h}" rx="${rx}" ry="${ry}" fill="${cap || body}" stroke="${LN}" stroke-width="${LW * 0.8}"/>`; }
function cosmetics() {
  const y = TOPY + 22; let o = '';
  // 왼쪽: 팔레트 3단 쌓기 (핑크·검정·호피) — 납작한 상자, 윗면은 같은 시점
  const box = (x, yb, w, h, side, topFill) => `<path d="M${x} ${yb - h} L${x} ${yb} L${x + w} ${yb} L${x + w} ${yb - h}Z" fill="${side}" stroke="${LN}" stroke-width="${LW * 0.8}"/><path d="M${x} ${yb - h} L${x + 6} ${yb - h - 7} L${x + w + 6} ${yb - h - 7} L${x + w} ${yb - h}Z" fill="${topFill}" stroke="${LN}" stroke-width="${LW * 0.8}" stroke-linejoin="round"/><path d="M${x + w} ${yb} L${x + w + 6} ${yb - 7} L${x + w + 6} ${yb - h - 7} L${x + w} ${yb - h}Z" fill="#000" opacity=".25" stroke="${LN}" stroke-width="${LW * 0.6}"/>`;
  o += box(38, y + 2, 40, 8, 'url(#pinkBody)', '#ff8cc6') + box(41, y - 6, 36, 7, 'url(#blackBody)', '#4a3a44') + box(43, y - 13, 32, 7, '#e2b56a', 'url(#leoTop)');
  o += `<path d="${heart(62, y - 24, 4.5)}" fill="url(#chrome)" stroke="${LN}" stroke-width="1"/>`;
  // 향수 (각진 유리병 + 은 뚜껑 + 술)
  o += `<path d="M88 ${y + 4} L86 ${y - 16} Q86 ${y - 22} 92 ${y - 22} L106 ${y - 22} Q112 ${y - 22} 112 ${y - 16} L110 ${y + 4} Q99 ${y + 8} 88 ${y + 4}Z" fill="url(#glassP)" stroke="${LN}" stroke-width="${LW * 0.8}"/>
    <path d="M91 ${y - 18} L91 ${y + 1}" stroke="#fff" stroke-width="2" opacity=".85" stroke-linecap="round"/><path d="${heart(99, y - 8, 5)}" fill="#ff3d9a" stroke="${LN}" stroke-width="1"/>
    <rect x="94" y="${y - 27}" width="10" height="6" rx="1.5" fill="url(#chrome)" stroke="${LN}" stroke-width="1.4"/><path d="M95 ${y - 27} L95 ${y - 34} Q99 ${y - 38} 103 ${y - 34} L103 ${y - 27}Z" fill="url(#chrome)" stroke="${LN}" stroke-width="1.4"/>
    <path d="M104 ${y - 24} q8 4 6 14" stroke="${LN}" stroke-width="1.2" fill="none"/><path d="M108 ${y - 11} l-3 8 l7 0Z" fill="#ff3d9a" stroke="${LN}" stroke-width="1"/>`;
  // 오른쪽: 붓 통 + 립스틱 3개 + 매니큐어 2개 + 콤팩트
  o += `${['#1c1018', '#ff3d9a', '#f7c6dc'].map((c, i) => `<path d="M${226 + i * 6} ${y - 14} L${220 + i * 7} ${y - 40 - i * 3}" stroke="${LN}" stroke-width="4.4" stroke-linecap="round"/><path d="M${226 + i * 6} ${y - 14} L${220 + i * 7} ${y - 40 - i * 3}" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="${219 + i * 7}" cy="${y - 43 - i * 3}" rx="3.4" ry="5" fill="${['#2a1a20', '#ffd0e4', '#ff7fb5'][i]}" stroke="${LN}" stroke-width="1.2"/>`).join('')}
    ${cyl(230, y, 10, 18, 'url(#blackBody)', '#3a2c34')}<path d="M223 ${y - 10} l14 0" stroke="url(#chrome)" stroke-width="2.4"/>`;
  for (let i = 0; i < 3; i++) { const x = 252 + i * 8, c = ['#ff3d9a', '#c0136a', '#1c1018'][i]; o += cyl(x, y + 3 - i, 3.4, 9, 'url(#chromeV)') + `<path d="M${x - 2.6} ${y - 6 - i} L${x - 2.2} ${y - 13 - i} Q${x} ${y - 16 - i} ${x + 2.4} ${y - 12 - i} L${x + 2.6} ${y - 6 - i}Z" fill="${c}" stroke="${LN}" stroke-width="1.2"/>`; }
  o += cyl(138, y + 6, 6.5, 9, 'url(#glassP)', '#ff5aa8') + `<rect x="135" y="${y - 12}" width="6" height="8" rx="1.5" fill="url(#blackBody)" stroke="${LN}" stroke-width="1.3"/>`;
  o += cyl(155, y + 8, 6, 8, 'url(#glassB)', '#2a1a22') + `<rect x="152" y="${y - 8}" width="6" height="8" rx="1.5" fill="url(#blackBody)" stroke="${LN}" stroke-width="1.3"/>`;
  o += `<ellipse cx="183" cy="${y + 8}" rx="15" ry="5.4" fill="url(#chromeV)" stroke="${LN}" stroke-width="${LW * 0.8}"/><ellipse cx="183" cy="${y + 5}" rx="15" ry="5.4" fill="#ff8cc6" stroke="${LN}" stroke-width="${LW * 0.8}"/><path d="${heart(183, y + 5, 3.4)}" fill="url(#chrome)" stroke="${LN}" stroke-width=".8"/>`;
  o += sparkle(97, y - 16, 3.6) + sparkle(254, y - 14, 2.6, 0.9);
  return o;
}

const LEG = (x, ytop, ybot, w) => `<path d="M${x - w} ${ytop} L${x - w * 0.45} ${ybot - 4} Q${x} ${ybot + 1} ${x + w * 0.45} ${ybot - 4} L${x + w} ${ytop}Z" fill="url(#chromeH)" stroke="${LN}" stroke-width="${LW}" stroke-linejoin="round"/><ellipse cx="${x}" cy="${ybot - 2}" rx="${w * 0.75}" ry="2.4" fill="#ff3d9a" stroke="${LN}" stroke-width="1.4"/>`;

const defs = `
<linearGradient id="chrome" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#b8bec9"/><stop offset=".55" stop-color="#f4f6fa"/><stop offset=".8" stop-color="#7c8290"/><stop offset="1" stop-color="#d6dae2"/></linearGradient>
<linearGradient id="chromeH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f6f8fb"/><stop offset=".35" stop-color="#ffffff"/><stop offset=".6" stop-color="#9aa0ac"/><stop offset="1" stop-color="#5f6573"/></linearGradient>
<linearGradient id="chromeV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9aa0ac"/><stop offset=".3" stop-color="#ffffff"/><stop offset=".7" stop-color="#b8bec9"/><stop offset="1" stop-color="#6c7280"/></linearGradient>
<radialGradient id="gemC" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#dfe9ff"/><stop offset=".8" stop-color="#9fb0d6"/><stop offset="1" stop-color="#e9f0ff"/></radialGradient>
<radialGradient id="gemP" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffd3ea"/><stop offset=".45" stop-color="#ff4fa6"/><stop offset=".85" stop-color="#b80e62"/><stop offset="1" stop-color="#ff8cc6"/></radialGradient>
<linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbeaf6"/><stop offset=".45" stop-color="#e9d6f2"/><stop offset=".7" stop-color="#d4c4ea"/><stop offset="1" stop-color="#f4e6f8"/></linearGradient>
<linearGradient id="glassSide" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3d0ee"/><stop offset="1" stop-color="#c3b2dc"/></linearGradient>
<linearGradient id="lacq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b3843"/><stop offset=".35" stop-color="#1e131a"/><stop offset="1" stop-color="#0e080c"/></linearGradient>
<linearGradient id="lacqH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a4552"/><stop offset=".25" stop-color="#221620"/><stop offset=".75" stop-color="#160d13"/><stop offset="1" stop-color="#3a2a34"/></linearGradient>
<linearGradient id="topG" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#ff9fd0"/><stop offset=".5" stop-color="#ff5aaa"/><stop offset="1" stop-color="#e0287f"/></linearGradient>
<linearGradient id="furG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9a35a"/><stop offset=".25" stop-color="#f0c77e"/><stop offset=".8" stop-color="#e3ae62"/><stop offset="1" stop-color="#b9813e"/></linearGradient>
<linearGradient id="furSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".18" stop-color="#000" stop-opacity="0"/><stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>
<linearGradient id="pinkBody" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff8cc6"/><stop offset="1" stop-color="#d81f78"/></linearGradient>
<linearGradient id="blackBody" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a3a44"/><stop offset=".4" stop-color="#1c1018"/><stop offset="1" stop-color="#0c060a"/></linearGradient>
<linearGradient id="glassP" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffd6ec"/><stop offset=".5" stop-color="#ff8cc6"/><stop offset="1" stop-color="#d8358a"/></linearGradient>
<linearGradient id="glassB" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6a5060"/><stop offset=".5" stop-color="#2a1a22"/><stop offset="1" stop-color="#120a0e"/></linearGradient>
<pattern id="leoTop" width="10" height="7" patternUnits="userSpaceOnUse"><rect width="10" height="7" fill="#e9bf72"/><circle cx="3" cy="3" r="1.6" fill="#2a160f"/><circle cx="8" cy="5.5" r="1.1" fill="#2a160f"/></pattern>
<filter id="furry" x="-.05" y="-.05" width="1.1" height="1.15"><feTurbulence type="fractalNoise" baseFrequency=".09 .05" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter>
<filter id="soft"><feGaussianBlur stdDeviation="3"/></filter><filter id="soft1"><feGaussianBlur stdDeviation="1.2"/></filter>
<clipPath id="furClip"><path d="${FUR}"/></clipPath><clipPath id="cG"><path d="${archPath(8)}"/></clipPath>
<clipPath id="lG"><path d="${sidePath(LP, 7)}"/></clipPath><clipPath id="rG"><path d="${sidePath(RP, 7)}"/></clipPath><clipPath id="topClip"><path d="${top}"/></clipPath>`;

const glass = (clip, d, side) => `<path d="${d}" fill="url(#${side ? 'glassSide' : 'glass'})"/><g clip-path="url(#${clip})">
  <path d="M60 300 L200 0 L226 0 L86 300Z" fill="#fff" opacity="${side ? 0.35 : 0.55}"/><path d="M98 300 L238 0 L248 0 L108 300Z" fill="#fff" opacity="${side ? 0.25 : 0.4}"/>
  <ellipse cx="157" cy="226" rx="70" ry="18" fill="#ff8cc6" opacity=".25" filter="url(#soft)"/></g>`;
const frame = (d, w) => `<path d="${d}" fill="none" stroke="${LN}" stroke-width="${w + 2 * LW}" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="url(#lacqH)" stroke-width="${w}" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="url(#chromeV)" stroke-width="2.4" stroke-linejoin="round" transform="translate(157 133) scale(.955 .97) translate(-157 -133)"/><path d="${d}" fill="none" stroke="#d9dde5" stroke-width="1.2" stroke-dasharray="1.6 1.6" stroke-linejoin="round" transform="translate(157 133) scale(1.035 1.025) translate(-157 -133)" opacity=".8"/><path d="${d}" fill="none" stroke="#fff" stroke-width=".9" opacity=".35" stroke-linejoin="round" transform="translate(-1 -1)"/>`;

// 가운데 아치 테두리 위 라인스톤 점들
const cy = C.y0 + C.r, midR = (C.x1 - C.x0) / 2 - 4;
const archGems = gemsAlong([[C.x0 + 4, C.yb - 8], [C.x0 + 4, cy], ...arcPts(157, cy, midR, midR * 1.02, Math.PI, 2 * Math.PI, 24).slice(1), [C.x1 - 4, C.yb - 8]], 19, 3.6, 8);
const sideGems = (P) => { const s = P[0][0] < 157 ? 1 : -1, [a, b, c, d] = P, i = 3.5; const A = [a[0] + i * s, a[1] + i], B = [b[0] - i * s, b[1] + i], Cc = [c[0] - i * s, c[1] - i], D = [d[0] + i * s, d[1] - i];
  const mx = (A[0] + B[0]) / 2, my = Math.min(A[1], B[1]) - 12; const curve = [...Array(9)].map((_, k) => { const t = k / 8; return [(1 - t) ** 2 * A[0] + 2 * (1 - t) * t * mx + t * t * B[0], (1 - t) ** 2 * A[1] + 2 * (1 - t) * t * my + t * t * B[1]]; });
  return gemsAlong([D, ...curve, Cc], 19, 3.2, 9); };

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * SC}" height="${H * SC}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>
<ellipse cx="157" cy="430" rx="138" ry="12" fill="#000" opacity=".18" filter="url(#soft)"/>
<!-- 뒤 다리 -->${LEG(64, 300, 414, 4.2)}${LEG(249, 300, 414, 4.2)}
<!-- 다리 사이 가로대 + 하트 -->
<path d="M66 392 Q157 404 247 392" stroke="${LN}" stroke-width="${3.6 + 2 * LW * 0.6}" fill="none"/><path d="M66 392 Q157 404 247 392" stroke="url(#chromeV)" stroke-width="3.6" fill="none"/>
<path d="${heart(157, 400, 9)}" fill="url(#gemP)" stroke="${LN}" stroke-width="${LW * 0.8}"/>${sparkle(153, 395, 2.4)}
<!-- 앞 다리 -->${LEG(38, 330, 437, 5.4)}${LEG(275, 330, 437, 5.4)}
<!-- 거울 받침 (뒤쪽 검정 바) -->
<path d="M40 ${TOPY - 4} L273 ${TOPY - 4} L270 ${TOPY - 13} L43 ${TOPY - 13}Z" fill="url(#lacq)" stroke="${LN}" stroke-width="${LW}" stroke-linejoin="round"/>
<!-- 왼·오른 거울 (안으로 접혀서 바깥쪽이 낮고 좁음) -->
${glass('lG', sidePath(LP, 7), true)}${frame(sidePath(LP, 3.5), 7)}${sideGems(LP)}
${glass('rG', sidePath(RP, 7), true)}${frame(sidePath(RP, 3.5), 7)}${sideGems(RP)}
<!-- 경첩 -->${[[104, 120], [104, 196], [209, 120], [209, 196]].map(([x, y]) => `<rect x="${x - 2.5}" y="${y - 7}" width="5" height="14" rx="2" fill="url(#chrome)" stroke="${LN}" stroke-width="1.3"/>`).join('')}
<!-- 가운데 아치 -->
${glass('cG', archPath(8), false)}${frame(archPath(4), 8)}${archGems}
<!-- 꼭대기 하트 장식 + 포인트 전구 3개 -->
<path d="M157 ${C.y0 - 2} L157 ${C.y0 - 10}" stroke="${LN}" stroke-width="3"/>
<path d="${heart(157, C.y0 - 18, 11)}" fill="url(#gemP)" stroke="${LN}" stroke-width="${LW}"/><path d="${heart(157, C.y0 - 18, 6)}" fill="#fff" opacity=".35"/>${sparkle(151, C.y0 - 23, 3.2)}
${[[121, 64], [193, 64]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#fff6d6" opacity=".55" filter="url(#soft)"/><circle cx="${x}" cy="${y}" r="4.6" fill="#fff8e4" stroke="${LN}" stroke-width="1.6"/><circle cx="${x - 1.4}" cy="${y - 1.4}" r="1.6" fill="#fff"/>`).join('')}
<!-- 책상 윗면 (핑크 에나멜) + 앞띠 (검정 래커 + 은 테두리) -->
<path d="${top}" fill="url(#topG)" stroke="${LN}" stroke-width="${LW}" stroke-linejoin="round"/>
<g clip-path="url(#topClip)"><ellipse cx="157" cy="${TOPY + 2}" rx="120" ry="8" fill="#000" opacity=".22" filter="url(#soft)"/><path d="M40 ${TOPY + 24} Q90 ${TOPY + 10} 150 ${TOPY + 12}" stroke="#fff" stroke-width="3" opacity=".7" fill="none" stroke-linecap="round"/><ellipse cx="226" cy="${TOPY + 16}" rx="30" ry="4" fill="#fff" opacity=".35" filter="url(#soft1)"/></g>
<path d="${frontBand}" fill="url(#lacq)" stroke="${LN}" stroke-width="${LW}" stroke-linejoin="round"/>
<path d="M19 ${TOPY + 23} Q21 ${TOPY + 30} 31 ${TOPY + 33} Q157 ${TOPY + 55} 282 ${TOPY + 33} Q292 ${TOPY + 30} 294 ${TOPY + 23}" stroke="url(#chromeV)" stroke-width="2.2" fill="none" opacity=".95"/>
${gemsAlong([...Array(25)].map((_, k) => { const t = k / 24, x = 30 + 253 * t; return [x, TOPY + 38 + 18 * Math.sin(Math.PI * t) - (t < 0.05 || t > 0.95 ? 3 : 0)]; }), 24, 3, 10)}
<!-- 호피 퍼 스커트 -->
<g filter="url(#furry)"><path d="${FUR}" fill="url(#furG)"/><g clip-path="url(#furClip)">${rosettes()}${furStrokes()}<rect x="0" y="${FY0 - 10}" width="313" height="140" fill="url(#furSide)"/>${[...Array(9)].map((_, i) => { const x = 34 + i * 31; return `<path d="M${x} ${FY0 + 8} Q${x + 5} ${FY0 + 60} ${x - 2} ${FY1 + 18}" stroke="#5a2e12" stroke-width="9" opacity=".16" fill="none" filter="url(#soft)"/><path d="M${x + 14} ${FY0 + 10} Q${x + 19} ${FY0 + 60} ${x + 13} ${FY1 + 16}" stroke="#fff2d0" stroke-width="8" opacity=".18" fill="none" filter="url(#soft)"/>`; }).join("")}
  <path d="M10 ${FY0 + 6} Q157 ${FY0 + 38} 303 ${FY0 + 6} L303 ${FY0 - 10} L10 ${FY0 - 10}Z" fill="#3a1e10" opacity=".35" filter="url(#soft)"/></g>
  <path d="${FUR}" fill="none" stroke="${LN}" stroke-width="${LW}" stroke-linejoin="round"/></g>
<!-- 퍼 위 하트 참 -->
<path d="M157 ${FY0 + 22} l0 12" stroke="${LN}" stroke-width="2"/><path d="${heart(157, FY0 + 42, 8)}" fill="url(#chrome)" stroke="${LN}" stroke-width="${LW * 0.8}"/><path d="${heart(157, FY0 + 42, 4)}" fill="#ff3d9a"/>
<!-- 화장품 --><g transform="translate(157 ${TOPY + 30}) scale(1.35) translate(-157 ${-(TOPY + 30)})">${cosmetics()}</g>
</svg>`;
require('fs').writeFileSync(OUT.replace(/\.webp$/, '.svg'), svg);
sharp(Buffer.from(svg)).resize(W, H, { kernel: 'lanczos3' }).webp({ quality: 92, alphaQuality: 100 }).toFile(OUT).then(() => console.log('ok', OUT));
