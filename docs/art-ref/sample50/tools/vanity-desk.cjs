// 💄 3면 거울(af58c42 판의 거울만 그대로) + 책상 전부 SVG로 새로 (생성 0)
// node vanity-desk.cjs <tri.webp> <out.webp>
// 책상: 검정 래커 몸통 · 핫핑크 윗면 · 은색 곡선 다리 · 앞 위 테두리에 호피 퍼(가장자리는 둥근 털 뭉치) · 큰 화장품 4개
const sharp = require('sharp');
const [TRI, OUT] = process.argv.slice(2), W = 313, H = 444, SC = 3, LN = '#4a2c2a', LW = 2.6;
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const f = (n) => (+n).toFixed(1);
// 투영: 윗면 뒤-왼 BL, 긴 변 U, 깊이 V(앞으로)
const BL = [36, 206], U = [264, -34], V = [-32, 54];
const P = (u, v, d = 0) => [BL[0] + U[0] * u + V[0] * v, BL[1] + U[1] * u + V[1] * v + d];
const backY = (x) => BL[1] + U[1] * (x - BL[0]) / U[0];
const pts = (a) => a.map((p) => `${f(p[0])} ${f(p[1])}`).join(' L');
const heart = (x, y, s) => `M${x} ${y + s * 0.95} C${x - s * 1.25} ${y + s * 0.15} ${x - s * 1.05} ${y - s * 0.85} ${x - s * 0.45} ${y - s * 0.85} C${x - s * 0.15} ${y - s * 0.85} ${x} ${y - s * 0.6} ${x} ${y - s * 0.38} C${x} ${y - s * 0.6} ${x + s * 0.15} ${y - s * 0.85} ${x + s * 0.45} ${y - s * 0.85} C${x + s * 1.05} ${y - s * 0.85} ${x + s * 1.25} ${y + s * 0.15} ${x} ${y + s * 0.95}Z`;
const sparkle = (x, y, r, o = 1) => `<path d="M${x} ${y - r} Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y} Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r} Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y} Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z" fill="#fff" opacity="${o}"/>`;

const SLAB = 8, BODY = 66;                    // 윗판 두께, 몸통 높이
const [bl, br, fr, fl] = [P(0, 0), P(1, 0), P(1, 1), P(0, 1)];
const R = 7; // 윗면 모서리 둥글게
const topPath = `M${f(bl[0] + 8)} ${f(bl[1] - 1)} L${f(br[0] - 8)} ${f(br[1] + 1)} Q${f(br[0] + 2)} ${f(br[1])} ${f(br[0] - 2)} ${f(br[1] + 7)} L${f(fr[0] + 3)} ${f(fr[1] - 6)} Q${f(fr[0])} ${f(fr[1])} ${f(fr[0] - 8)} ${f(fr[1] + 1)} L${f(fl[0] + 8)} ${f(fl[1] + 1)} Q${f(fl[0] - 1)} ${f(fl[1] + 1)} ${f(fl[0] + 2)} ${f(fl[1] - 6)} L${f(bl[0] - 2)} ${f(bl[1] + 7)} Q${f(bl[0] + 1)} ${f(bl[1] - 1)} ${f(bl[0] + 8)} ${f(bl[1] - 1)}Z`;
// 윗판 앞·옆 두께
const slabFront = `M${f(fl[0] + 2)} ${f(fl[1] - 6)} Q${f(fl[0] - 1)} ${f(fl[1] + 1)} ${f(fl[0] + 8)} ${f(fl[1] + 1)} L${f(fr[0] - 8)} ${f(fr[1] + 1)} Q${f(fr[0])} ${f(fr[1])} ${f(fr[0] + 3)} ${f(fr[1] - 6)} L${f(fr[0] + 3)} ${f(fr[1] - 6 + SLAB)} Q${f(fr[0])} ${f(fr[1] + SLAB)} ${f(fr[0] - 8)} ${f(fr[1] + 1 + SLAB)} L${f(fl[0] + 8)} ${f(fl[1] + 1 + SLAB)} Q${f(fl[0] - 1)} ${f(fl[1] + 1 + SLAB)} ${f(fl[0] + 2)} ${f(fl[1] - 6 + SLAB)}Z`;
const slabSide = `M${f(fr[0] + 3)} ${f(fr[1] - 6)} L${f(br[0] - 2)} ${f(br[1] + 7)} L${f(br[0] - 2)} ${f(br[1] + 7 + SLAB)} L${f(fr[0] + 3)} ${f(fr[1] - 6 + SLAB)}Z`;
// 몸통 (윗판보다 안쪽으로 4px), 아래 앞치마는 곡선
const IN = 0.03, fl2 = P(IN, 1 - 0.06, SLAB), fr2 = P(1 - IN, 1 - 0.06, SLAB), br2 = P(1 - IN, 0.08, SLAB);
const apron = (a, b, dip) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return `${f(a[0])} ${f(a[1] + BODY)} C${f(a[0] + (b[0] - a[0]) * 0.18)} ${f(a[1] + BODY)} ${f(a[0] + (b[0] - a[0]) * 0.3)} ${f(m[1] + BODY - dip + (a[1] - m[1]) * 0.4)} ${f(m[0] - 10)} ${f(m[1] + BODY - dip)} Q${f(m[0])} ${f(m[1] + BODY - dip + 7)} ${f(m[0] + 10)} ${f(m[1] + BODY - dip + (b[1] - a[1]) * 0.04)} C${f(a[0] + (b[0] - a[0]) * 0.7)} ${f(m[1] + BODY - dip + (b[1] - m[1]) * 0.4)} ${f(a[0] + (b[0] - a[0]) * 0.82)} ${f(b[1] + BODY)} ${f(b[0])} ${f(b[1] + BODY)}`; };
const bodyFront = `M${f(fl2[0])} ${f(fl2[1])} L${f(fr2[0])} ${f(fr2[1])} L${apron(fr2, fl2, 14).replace(/^[\d.]+ [\d.]+ /, `${f(fr2[0])} ${f(fr2[1] + BODY)} `)}Z`.replace(`L${f(fr2[0])} ${f(fr2[1] + BODY)} C`, `L${f(fr2[0])} ${f(fr2[1] + BODY)} C`);
const bodySide = `M${f(fr2[0])} ${f(fr2[1])} L${f(br2[0])} ${f(br2[1])} L${f(br2[0])} ${f(br2[1] + BODY)} Q${f((fr2[0] + br2[0]) / 2)} ${f((fr2[1] + br2[1]) / 2 + BODY - 10)} ${f(fr2[0])} ${f(fr2[1] + BODY)}Z`;
// 서랍 2칸 (은 선) + 하트 손잡이
function drawers() {
  let o = '';
  for (const [u0, u1] of [[0.1, 0.47], [0.53, 0.9]]) {
    const a = P(u0, 0.94, SLAB + 14), b = P(u1, 0.94, SLAB + 14), c = P(u1, 0.94, SLAB + 36), d = P(u0, 0.94, SLAB + 36);
    const dd = `M${f(a[0] + 4)} ${f(a[1])} L${f(b[0] - 4)} ${f(b[1])} Q${f(b[0])} ${f(b[1])} ${f(b[0])} ${f(b[1] + 4)} L${f(c[0])} ${f(c[1] - 4)} Q${f(c[0])} ${f(c[1])} ${f(c[0] - 4)} ${f(c[1])} L${f(d[0] + 4)} ${f(d[1])} Q${f(d[0])} ${f(d[1])} ${f(d[0])} ${f(d[1] - 4)} L${f(a[0])} ${f(a[1] + 4)} Q${f(a[0])} ${f(a[1])} ${f(a[0] + 4)} ${f(a[1])}Z`;
    o += `<path d="${dd}" fill="#2a1d25" stroke="${LN}" stroke-width="3.6"/><path d="${dd}" fill="none" stroke="url(#chromeV)" stroke-width="1.8"/>`;
    const m = P((u0 + u1) / 2, 0.94, SLAB + 25); o += `<path d="${heart(m[0], m[1], 5.2)}" fill="url(#gemP)" stroke="${LN}" stroke-width="1.6"/>${sparkle(m[0] - 2, m[1] - 2, 1.8)}`;
  }
  return o;
}
// 은색 곡선 다리 (무릎이 바깥으로)
function leg(x, yt, yb, dir, s = 1) {
  const N = 24, Lp = [], Rp = [];
  for (let i = 0; i <= N; i++) { const t = i / N;
    const off = dir * (9 * Math.sin(Math.PI * Math.min(1, t / 0.5)) * (t < 0.5 ? 1 : 0) + (t >= 0.5 ? -3 * Math.sin(Math.PI * (t - 0.5) / 0.5) : 0) + (t > 0.88 ? 4 * (t - 0.88) / 0.12 : 0)) * s;
    const w = (t < 0.25 ? 6.5 + 1.5 * t / 0.25 : t < 0.82 ? 8 - 5.2 * (t - 0.25) / 0.57 : 2.8 + 2.6 * (t - 0.82) / 0.18) * s;
    const y = yt + (yb - yt) * t; Lp.push([x + off - w, y]); Rp.push([x + off + w, y]); }
  const d = `M${pts(Lp)} L${pts(Rp.reverse())}Z`, foot = Lp[N];
  return `<path d="${d}" fill="url(#chromeH)" stroke="${LN}" stroke-width="${LW}" stroke-linejoin="round"/>
    <path d="M${pts(Lp.slice(2, 18).map(([px, py]) => [px + 3.2 * s, py]))}" stroke="#fff" stroke-width="${1.6 * s}" fill="none" opacity=".9" stroke-linecap="round"/>
    <ellipse cx="${f(foot[0] + (Rp[0][0] - foot[0]) / 2)}" cy="${f(yb)}" rx="${f(6.5 * s)}" ry="${f(2.4 * s)}" fill="#ff3d9a" stroke="${LN}" stroke-width="1.5"/>`;
}
// 호피 퍼: 앞 테두리 따라 — 아랫단은 둥근 털 뭉치(겹친 반원), 선은 매끈
const F0 = P(-0.012, 1.04, SLAB - 1), F1 = P(1.012, 1.04, SLAB - 1), FUR_H = 25;
function furPath() {
  const n = 20; let d = `M${f(F0[0])} ${f(F0[1] - 2)} L${f(F1[0])} ${f(F1[1] - 2)}`;
  // 오른쪽 끝 둥글게 → 아래 뭉치들을 오른→왼
  const at = (t, dy) => [F0[0] + (F1[0] - F0[0]) * t, F0[1] + (F1[1] - F0[1]) * t + dy];
  let prev = at(1, FUR_H - 6); d += ` Q${f(F1[0] + 5)} ${f(F1[1] + 4)} ${f(prev[0])} ${f(prev[1])}`;
  for (let i = n - 1; i >= 0; i--) { const t = i / n, h = FUR_H - 6 + (i % 2 ? 3 : 0) + rnd() * 2, p = at(t, h - 5); const c = at(t + 0.5 / n, h + 7 + rnd() * 2);
    d += ` Q${f(c[0])} ${f(c[1])} ${f(p[0])} ${f(p[1])}`; }
  d += ` Q${f(F0[0] - 5)} ${f(F0[1] + 4)} ${f(F0[0])} ${f(F0[1] - 2)}Z`; return d;
}
const FUR = furPath();
function furInside() {
  let o = '';
  for (let i = 0; i < 15; i++) { const t = 0.04 + i / 15 + (rnd() - 0.5) * 0.02, row = i % 2, x = F0[0] + (F1[0] - F0[0]) * t, y = F0[1] + (F1[1] - F0[1]) * t + 8 + row * 7, s = 5.8 + rnd() * 1.6;
    o += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(s * 0.75)}" ry="${f(s * 0.55)}" fill="#b5652a" opacity=".8"/>`;
    const n = 3, a0 = rnd() * 6.3; for (let k = 0; k < n; k++) { const a = a0 + k * 6.283 / n, bx = x + Math.cos(a) * s, by = y + Math.sin(a) * s * 0.7;
      o += `<ellipse cx="${f(bx)}" cy="${f(by)}" rx="${f(2.6 + rnd() * 0.9)}" ry="${f(1.7 + rnd() * 0.6)}" transform="rotate(${f(a * 57.3 + 90)} ${f(bx)} ${f(by)})" fill="#2a160f"/>`; } }
  for (let i = 0; i < 140; i++) { const t = rnd(), x = F0[0] + (F1[0] - F0[0]) * t, y = F0[1] + (F1[1] - F0[1]) * t + rnd() * FUR_H, l = 3 + rnd() * 4;
    o += `<path d="M${f(x)} ${f(y)} q${f((rnd() - 0.5) * 1.5)} ${f(l / 2)} 0 ${f(l)}" stroke="${rnd() > 0.4 ? '#fff6e0' : '#8a5426'}" stroke-width=".8" opacity=".35" fill="none" stroke-linecap="round"/>`; }
  return o;
}
// 화장품 4개 (크게, 같은 선 굵기)
const onTop = (u, v) => P(u, v, 0);
function perfume(x, yb) { // 하트 유리병 + 은 목 + 핑크 펌프
  const hx = x, hy = yb - 18;
  return `<ellipse cx="${x}" cy="${yb + 1}" rx="15" ry="4" fill="#000" opacity=".18"/>
  <path d="${heart(hx, hy, 17)}" fill="url(#glassP)" stroke="${LN}" stroke-width="${LW}"/><path d="${heart(hx, hy + 1, 10)}" fill="#ff3d9a" opacity=".45"/>
  <path d="M${hx - 11} ${hy - 6} q2 -6 8 -7" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/>${sparkle(hx + 7, hy + 2, 3)}
  <rect x="${hx - 6}" y="${hy - 24}" width="12" height="9" rx="2" fill="url(#chromeV)" stroke="${LN}" stroke-width="2"/>
  <path d="M${hx - 4} ${hy - 24} L${hx - 4} ${hy - 30} Q${hx} ${hy - 34} ${hx + 4} ${hy - 30} L${hx + 4} ${hy - 24}Z" fill="#ff5aa8" stroke="${LN}" stroke-width="2"/>
  <path d="M${hx + 4} ${hy - 28} q8 -2 10 6" stroke="${LN}" stroke-width="1.6" fill="none"/><circle cx="${hx + 14}" cy="${hy - 20}" r="4.4" fill="url(#gemP)" stroke="${LN}" stroke-width="1.6"/>`;
}
function lipstick(x, yb) { // 크게 하나 + 뚜껑 옆에
  return `<ellipse cx="${x + 4}" cy="${yb + 1}" rx="13" ry="3.6" fill="#000" opacity=".18"/>
  <path d="M${x - 7} ${yb - 22} L${x - 7} ${yb} A7 2.6 0 0 0 ${x + 7} ${yb} L${x + 7} ${yb - 22}Z" fill="url(#blackBody)" stroke="${LN}" stroke-width="${LW * 0.85}"/>
  <path d="M${x - 7} ${yb - 22} L${x + 7} ${yb - 22} L${x + 7} ${yb - 16} L${x - 7} ${yb - 16}Z" fill="url(#chromeV)" stroke="${LN}" stroke-width="1.6"/>
  <path d="M${x - 5} ${yb - 22} L${x - 5} ${yb - 32} Q${x - 4} ${yb - 40} ${x + 5} ${yb - 37} L${x + 5} ${yb - 22}Z" fill="#ff3d9a" stroke="${LN}" stroke-width="${LW * 0.85}"/><path d="M${x - 3} ${yb - 24} L${x - 3} ${yb - 33}" stroke="#fff" stroke-width="1.6" opacity=".8" stroke-linecap="round"/>
  <path d="M${x - 4} ${yb - 4} l-1 -10" stroke="#fff" stroke-width="1.6" opacity=".35" stroke-linecap="round"/>
  <g transform="rotate(-72 ${x + 16} ${yb - 2})"><rect x="${x + 10}" y="${yb - 9}" width="13" height="18" rx="2.5" fill="url(#blackBody)" stroke="${LN}" stroke-width="${LW * 0.85}"/><rect x="${x + 10}" y="${yb + 3}" width="13" height="4" fill="url(#chromeV)" stroke="${LN}" stroke-width="1.2"/></g>`;
}
function compact(x, yb) { // 열린 콤팩트: 세운 거울 뚜껑 + 핑크 파우더
  return `<ellipse cx="${x}" cy="${yb + 1}" rx="18" ry="4.6" fill="#000" opacity=".18"/>
  <path d="M${x - 16} ${yb - 7} Q${x - 18} ${yb - 32} ${x} ${yb - 36} Q${x + 18} ${yb - 32} ${x + 16} ${yb - 7}Z" fill="url(#blackBody)" stroke="${LN}" stroke-width="${LW * 0.85}"/>
  <path d="M${x - 11} ${yb - 9} Q${x - 13} ${yb - 28} ${x} ${yb - 31} Q${x + 13} ${yb - 28} ${x + 11} ${yb - 9}Z" fill="url(#mirror)" stroke="${LN}" stroke-width="1.4"/><path d="M${x - 6} ${yb - 12} L${x + 2} ${yb - 28}" stroke="#fff" stroke-width="2.2" opacity=".8"/>
  <ellipse cx="${x}" cy="${yb - 3}" rx="17" ry="6" fill="url(#blackBody)" stroke="${LN}" stroke-width="${LW * 0.85}"/><ellipse cx="${x}" cy="${yb - 4.5}" rx="12.5" ry="4" fill="#ffa3cf" stroke="${LN}" stroke-width="1.4"/>
  <path d="${heart(x, yb - 5, 3)}" fill="#ff5aa8" opacity=".8"/>${sparkle(x - 8, yb - 22, 2.6)}`;
}
function brushCup(x, yb) { // 은 띠 검정 컵 + 붓 3개 (털이 둥글게)
  const br = [[-7, -46, '#ffd0e4', '#1c1018', -12], [1, -54, '#2a1a20', '#ff3d9a', 2], [8, -44, '#ff8cc6', '#f4f4f8', 14]];
  return `<ellipse cx="${x}" cy="${yb + 1}" rx="13" ry="3.8" fill="#000" opacity=".18"/>
  ${br.map(([dx, dy, head, stick, rot]) => `<g transform="rotate(${rot} ${x} ${yb - 14})"><path d="M${x + dx} ${yb - 16} L${x + dx} ${yb + dy + 12}" stroke="${LN}" stroke-width="5.4" stroke-linecap="round"/><path d="M${x + dx} ${yb - 16} L${x + dx} ${yb + dy + 12}" stroke="${stick}" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M${x + dx - 2.6} ${yb + dy + 13} L${x + dx + 2.6} ${yb + dy + 13} L${x + dx + 2.6} ${yb + dy + 9} L${x + dx - 2.6} ${yb + dy + 9}Z" fill="url(#chromeV)" stroke="${LN}" stroke-width="1.2"/>
    <path d="M${x + dx - 3} ${yb + dy + 9} Q${x + dx - 6} ${yb + dy} ${x + dx} ${yb + dy - 5} Q${x + dx + 6} ${yb + dy} ${x + dx + 3} ${yb + dy + 9}Z" fill="${head}" stroke="${LN}" stroke-width="1.8"/></g>`).join('')}
  <path d="M${x - 10} ${yb - 20} L${x - 10} ${yb} A10 3.4 0 0 0 ${x + 10} ${yb} L${x + 10} ${yb - 20}Z" fill="url(#blackBody)" stroke="${LN}" stroke-width="${LW * 0.85}"/>
  <ellipse cx="${x}" cy="${yb - 20}" rx="10" ry="3.4" fill="#2a1a22" stroke="${LN}" stroke-width="${LW * 0.85}"/>
  <path d="M${x - 10} ${yb - 9} A10 3.4 0 0 0 ${x + 10} ${yb - 9}" stroke="${LN}" stroke-width="4.4" fill="none"/><path d="M${x - 10} ${yb - 9} A10 3.4 0 0 0 ${x + 10} ${yb - 9}" stroke="url(#chromeV)" stroke-width="2.4" fill="none"/>
  <path d="M${x - 7} ${yb - 16} L${x - 7} ${yb - 3}" stroke="#fff" stroke-width="1.6" opacity=".45" stroke-linecap="round"/>`;
}

const sc13 = (fn, x, y) => `<g transform="translate(${f(x)} ${f(y)}) scale(1.3) translate(${f(-x)} ${f(-y)})">${fn(x, y)}</g>`;
const defs = `
<linearGradient id="chromeH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#eef1f6"/><stop offset=".32" stop-color="#ffffff"/><stop offset=".62" stop-color="#a3a9b5"/><stop offset="1" stop-color="#5c6270"/></linearGradient>
<linearGradient id="chromeV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9aa0ac"/><stop offset=".3" stop-color="#ffffff"/><stop offset=".7" stop-color="#b8bec9"/><stop offset="1" stop-color="#6c7280"/></linearGradient>
<radialGradient id="gemP" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffd3ea"/><stop offset=".45" stop-color="#ff4fa6"/><stop offset=".85" stop-color="#b80e62"/><stop offset="1" stop-color="#ff8cc6"/></radialGradient>
<linearGradient id="topG" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#ff86c2"/><stop offset=".55" stop-color="#ff4a9f"/><stop offset="1" stop-color="#e2257d"/></linearGradient>
<linearGradient id="slabG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d11d6f"/><stop offset="1" stop-color="#a8135a"/></linearGradient>
<linearGradient id="lacq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d2b36"/><stop offset=".3" stop-color="#22161e"/><stop offset="1" stop-color="#120a0f"/></linearGradient>
<linearGradient id="lacqF" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a3843"/><stop offset=".22" stop-color="#2a1c25"/><stop offset=".7" stop-color="#1a1017"/><stop offset="1" stop-color="#2e2029"/></linearGradient>
<linearGradient id="lacqS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#140b10"/><stop offset="1" stop-color="#241820"/></linearGradient>
<linearGradient id="furG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6d590"/><stop offset=".6" stop-color="#e8b86a"/><stop offset="1" stop-color="#c58c44"/></linearGradient>
<linearGradient id="blackBody" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a4652"/><stop offset=".35" stop-color="#22151d"/><stop offset="1" stop-color="#0c060a"/></linearGradient>
<linearGradient id="glassP" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe0f0"/><stop offset=".5" stop-color="#ff9fcf"/><stop offset="1" stop-color="#e04493"/></linearGradient>
<linearGradient id="mirror" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbeaf6"/><stop offset=".6" stop-color="#dccbee"/><stop offset="1" stop-color="#f2e4f8"/></linearGradient>
<filter id="soft"><feGaussianBlur stdDeviation="3"/></filter><filter id="soft1"><feGaussianBlur stdDeviation="1"/></filter>
<clipPath id="furClip"><path d="${FUR}"/></clipPath><clipPath id="topClip"><path d="${topPath}"/></clipPath><clipPath id="frontClip"><path d="${bodyFront}"/></clipPath>`;

// 거울 받침 바 (뒤 가장자리, 이음매 덮기)
const MB0 = P(0.0, 0, -12), MB1 = P(0.78, 0, -12), MB1b = P(0.78, 0.1, 2), MB0b = P(0.0, 0.1, 2);
const mirrorBar = `<path d="M${pts([MB0, MB1, MB1b, MB0b])}Z" fill="url(#lacq)" stroke="${LN}" stroke-width="${LW}" stroke-linejoin="round"/>
  <path d="M${pts([[MB0[0] + 2, MB0[1] + 3], [MB1[0] - 2, MB1[1] + 3]])}" stroke="url(#chromeV)" stroke-width="2" fill="none"/>
  ${[0.1, 0.25, 0.39, 0.53, 0.67].map((u) => { const p = P(u, 0.05, -4); return `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="2.6" fill="url(#gemP)" stroke="${LN}" stroke-width="1"/><circle cx="${f(p[0] - 0.8)}" cy="${f(p[1] - 0.9)}" r=".9" fill="#fff"/>`; }).join('')}`;

const legs = { bl: [P(0.05, 0.1, SLAB + BODY - 8), 'l'], br: [P(0.96, 0.12, SLAB + BODY - 8), 'r'], fl: [P(0.045, 0.9, SLAB + BODY - 8), 'l'], fr: [P(0.955, 0.9, SLAB + BODY - 8), 'r'] };
const LEG = (k, len, s) => { const [p, d] = legs[k]; return leg(p[0], p[1], p[1] + len, d === 'l' ? -1 : 1, s); };

const back = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * SC}" height="${H * SC}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>
<ellipse cx="${f(P(0.5, 0.55)[0])}" cy="${f(P(0.5, 0.55)[1] + SLAB + BODY + 88)}" rx="140" ry="14" transform="rotate(-7 ${f(P(0.5, 0.55)[0])} ${f(P(0.5, 0.55)[1] + SLAB + BODY + 88)})" fill="#000" opacity=".16" filter="url(#soft)"/>
${LEG('bl', 92, 1.1)}${LEG('br', 90, 1.1)}
<path d="${bodySide}" fill="url(#lacqS)" stroke="${LN}" stroke-width="${LW}" stroke-linejoin="round"/>
<path d="${bodyFront}" fill="url(#lacqF)" stroke="${LN}" stroke-width="${LW}" stroke-linejoin="round"/>
<g clip-path="url(#frontClip)"><path d="M${pts([P(0, 0.94, SLAB + BODY - 4), P(1, 0.94, SLAB + BODY - 4)])}" stroke="url(#chromeV)" stroke-width="0" fill="none"/></g>
${drawers()}
${LEG('fl', 100, 1.3)}${LEG('fr', 100, 1.3)}
<path d="${slabSide}" fill="#8e0f4c" stroke="${LN}" stroke-width="${LW}" stroke-linejoin="round"/>
<path d="${slabFront}" fill="url(#slabG)" stroke="${LN}" stroke-width="${LW}" stroke-linejoin="round"/>
<path d="${topPath}" fill="url(#topG)" stroke="${LN}" stroke-width="${LW}" stroke-linejoin="round"/>
<g clip-path="url(#topClip)"><path d="M${pts([P(0, 0.08), P(1, 0.08)])}" stroke="#000" stroke-width="14" opacity=".16" filter="url(#soft)"/>
  <path d="M${pts([P(0.05, 0.82), P(0.42, 0.6)])}" stroke="#fff" stroke-width="3.2" opacity=".75" stroke-linecap="round"/><path d="M${pts([P(0.48, 0.58), P(0.55, 0.54)])}" stroke="#fff" stroke-width="3.2" opacity=".6" stroke-linecap="round"/>
  <ellipse cx="${f(P(0.82, 0.55)[0])}" cy="${f(P(0.82, 0.55)[1])}" rx="26" ry="4" transform="rotate(-7 ${f(P(0.82, 0.55)[0])} ${f(P(0.82, 0.55)[1])})" fill="#fff" opacity=".35" filter="url(#soft1)"/></g>
</svg>`;
const fur = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * SC}" height="${H * SC}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>
<path d="${FUR}" transform="translate(0 4)" fill="#000" opacity=".3" filter="url(#soft)"/>
<path d="${FUR}" fill="url(#furG)"/><g clip-path="url(#furClip)">${furInside()}<path d="M${pts([[F0[0], F0[1] + 1], [F1[0], F1[1] + 1]])}" stroke="#fff" stroke-width="3" opacity=".35" filter="url(#soft1)"/></g>
<g clip-path="url(#furClip)"><path d="M${pts([[F0[0], F0[1] + FUR_H + 6], [F1[0], F1[1] + FUR_H + 6]])}" stroke="#6a3a16" stroke-width="12" opacity=".28" filter="url(#soft)"/></g><path d="${FUR}" fill="none" stroke="${LN}" stroke-width="${LW * 0.85}" stroke-linejoin="round"/>
${mirrorBar}
${sc13(perfume, ...(() => { const p = onTop(0.12, 0.5); return [p[0], p[1]]; })())}
${sc13(lipstick, ...(() => { const p = onTop(0.34, 0.68); return [p[0], p[1]]; })())}
${sc13(compact, ...(() => { const p = onTop(0.56, 0.46); return [p[0], p[1]]; })())}
${sc13(brushCup, ...(() => { const p = onTop(0.72, 0.42); return [p[0], p[1]]; })())}
</svg>`;
(async () => {
  const r = (svg) => sharp(Buffer.from(svg)).resize(W, H, { kernel: 'lanczos3' }).png().toBuffer();
  // 거울만: 뒤 가장자리보다 12px 위, x 32~240
  const { data } = await sharp(TRI).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (y > backY(x) - 12 || x < 32 || x > 240) data[(y * W + x) * 4 + 3] = 0;
  const mirror = await sharp(data, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  require('fs').writeFileSync(OUT.replace(/\.webp$/, '-back.svg'), back);
  await sharp(await r(back)).composite([{ input: mirror }, { input: await r(fur) }]).webp({ quality: 92, alphaQuality: 100 }).toFile(OUT);
  console.log('ok', OUT);
})();
