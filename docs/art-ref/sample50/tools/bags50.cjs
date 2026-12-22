// 👜 기획 50 가방 3개 (생성 0, SVG 직접) — 실루엣이 서로 다르게:
//   zebra_bowling = 손에 든 원통 볼링백 · stud_box = 반대쪽 골반의 각진 박스 크로스백 · phone_pouch = 목에 거는 세로 폰 파우치 + 키링 3개
// node bags50.cjs <outDir> [id...]   → hand-<id>_{mask,fixed,skin,erase,back_mask,back_fixed}.png (1024×1536)
const sharp = require('sharp'), path = require('path');
const OUT = process.argv[2] || '.', ONLY = process.argv.slice(3);
const W = 1024, H = 1536, LN = '#542b29', DOLL = path.resolve(__dirname, '../../../../public/doll');
const DEFS = `<linearGradient id="ag" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbfcff"/><stop offset=".35" stop-color="#b9bfcb"/><stop offset=".55" stop-color="#f2f4f8"/><stop offset=".8" stop-color="#7d8390"/><stop offset="1" stop-color="#d9dde5"/></linearGradient>
<radialGradient id="stud" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#c9ced8"/><stop offset="1" stop-color="#6c7280"/></radialGradient>
<linearGradient id="pat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2a33"/><stop offset=".5" stop-color="#140c11"/><stop offset="1" stop-color="#2a1d24"/></linearGradient>
<filter id="b1" x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="1.2"/></filter><filter id="b2" x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="2.4"/></filter><filter id="b5" x="-.3" y="-.3" width="1.6" height="1.6"><feGaussianBlur stdDeviation="5"/></filter>`;
const svg = (inner, defs = '') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>${DEFS}${defs}</defs>${inner}</svg>`);
const mir = (s) => `<g transform="translate(${W} 0) scale(-1 1)">${s}</g>`;
const vgrad = (id, a, b, c) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
const sideShade = (id) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".16" stop-color="#000" stop-opacity="0"/><stop offset=".84" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>`;
const heart = (x, y, s) => `M${x} ${y + s * 0.95} C${x - s * 1.25} ${y + s * 0.15} ${x - s * 1.05} ${y - s * 0.85} ${x - s * 0.45} ${y - s * 0.85} C${x - s * 0.15} ${y - s * 0.85} ${x} ${y - s * 0.6} ${x} ${y - s * 0.38} C${x} ${y - s * 0.6} ${x + s * 0.15} ${y - s * 0.85} ${x + s * 0.45} ${y - s * 0.85} C${x + s * 1.05} ${y - s * 0.85} ${x + s * 1.25} ${y + s * 0.15} ${x} ${y + s * 0.95}Z`;
const star = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + (x + Math.cos(a) * rr).toFixed(1) + ' ' + (y + Math.sin(a) * rr).toFixed(1); } return d + 'Z'; };
const ring = (x, y, r = 6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${LN}" stroke-width="${r * 0.9}"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="url(#ag)" stroke-width="${r * 0.42}"/>`;
const gloss = (d, w = 4, o = 0.9) => `<path d="${d}" stroke="#fff" stroke-width="${w}" fill="none" stroke-linecap="round" opacity="${o}"/>`;

const BAGS = {
  // ── 지브라 볼링백: 오른손(화면 오른쪽)에 손잡이를 쥐고 아래로 매달림 ─────────────
  zebra_bowling() {
    const G = [772, 968], X0 = 692, X1 = 856, Y0 = 1012, Y1 = 1100;
    const body = `M${X0} ${Y1 - 10} L${X0} ${Y0 + 30} Q${X0 + 2} ${Y0} ${X0 + 40} ${Y0 - 2} L${X1 - 40} ${Y0 - 2} Q${X1 - 2} ${Y0} ${X1} ${Y0 + 30} L${X1} ${Y1 - 10} Q${X1} ${Y1} ${X1 - 10} ${Y1} L${X0 + 10} ${Y1} Q${X0} ${Y1} ${X0} ${Y1 - 10}Z`;
    const handle = (x0, x1, lift, w) => `M${x0} ${Y0 + 4} C${x0 - 4} ${G[1] + lift} ${x1 + 4} ${G[1] + lift} ${x1} ${Y0 + 4}`;
    // 지브라 줄무늬 (가늘고 굵어지는 물결 줄, 몸통 안만)
    let zz = ''; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const stripe = (x, wMax, slant, ph) => { const N = 14, L = [], R = []; for (let i = 0; i <= N; i++) { const t = i / N, y = Y0 - 8 + (Y1 - Y0 + 16) * t, cx = x + slant * (y - Y0) + Math.sin(t * 5 + ph) * 4, w = wMax * Math.sin(Math.PI * (0.12 + 0.76 * t)) * (0.7 + 0.3 * Math.sin(t * 9 + ph)); L.push([cx - w / 2, y]); R.push([cx + w / 2, y]); }
      return 'M' + L.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' L') + ' L' + R.reverse().map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' L') + 'Z'; };
    for (let i = 0; i < 10; i++) { const x = X0 - 26 + i * 20 + rnd() * 4, slant = 0.3 + rnd() * 0.1, ph = rnd() * 6; zz += `<path d="${stripe(x, 9 + rnd() * 4, slant, ph)}" fill="#1a1016"/>`;
      if (rnd() > 0.35) { const yy = Y0 + 18 + rnd() * 50, xx = x + slant * (yy - Y0) + 2; zz += `<path d="M${xx.toFixed(1)} ${yy.toFixed(1)} q7 3 13 12 q-9 -3 -15 -8Z" fill="#1a1016"/>`; } }
    const defs = vgrad('mv', '#f8f8f8', '#d9d9d9', '#9a9a9a') + sideShade('mh') + `<clipPath id="cb"><path d="${body}"/></clipPath>`;
    const seam = (x) => `<path d="M${x} ${Y0 + 6} Q${x + (x < 773 ? 10 : -10)} ${(Y0 + Y1) / 2} ${x} ${Y1 - 2}" stroke="${LN}" stroke-width="2.4" fill="none" opacity=".8"/>`;
    const mask = `<path d="${body}" fill="url(#mv)"/><g clip-path="url(#cb)"><rect x="${X0}" y="${Y0 - 4}" width="${X1 - X0}" height="${Y1 - Y0 + 8}" fill="url(#mh)"/><ellipse cx="${(X0 + X1) / 2}" cy="${Y1}" rx="56" ry="7" fill="#fff" opacity=".5" filter="url(#b2)"/></g>`;
    const handles = [handle(X0 + 30, X1 - 30, -16), handle(X0 + 38, X1 - 38, -8)];
    const fixed = handles.map((h, i) => `<path d="${h}" stroke="${LN}" stroke-width="12" fill="none" stroke-linecap="round"/><path d="${h}" stroke="url(#pat)" stroke-width="7" fill="none" stroke-linecap="round"/>${gloss(h, 1.6, i ? 0.5 : 0.8)}`).join('')
      + `<g clip-path="url(#cb)">${zz}<path d="M${X0} ${Y1 - 12} L${X1} ${Y1 - 12} L${X1} ${Y1 + 2} L${X0} ${Y1 + 2}Z" fill="url(#pat)"/></g>
      <path d="${body}" fill="none" stroke="${LN}" stroke-width="7.5" stroke-linejoin="round"/>${seam(X0 + 18)}${seam(X1 - 18)}
      <path d="M${X0 + 20} ${Y0 + 4} Q${(X0 + X1) / 2} ${Y0 - 9} ${X1 - 20} ${Y0 + 4}" stroke="${LN}" stroke-width="5.5" fill="none"/><path d="M${X0 + 20} ${Y0 + 4} Q${(X0 + X1) / 2} ${Y0 - 9} ${X1 - 20} ${Y0 + 4}" stroke="url(#ag)" stroke-width="2.6" fill="none" stroke-dasharray="2.2 1.8"/>
      ${[X0 + 30, X1 - 30].map((x) => `<rect x="${x - 7}" y="${Y0 - 2}" width="14" height="10" rx="3" fill="url(#ag)" stroke="${LN}" stroke-width="2.2"/>`).join('')}
      <path d="M${X1 - 26} ${Y0 + 2} l6 14" stroke="${LN}" stroke-width="3"/><path d="${star(X1 - 18, Y0 + 22, 7)}" fill="url(#ag)" stroke="${LN}" stroke-width="1.8"/>
      <path d="M${X0 + 8} ${Y1 - 14} L${X1 - 8} ${Y1 - 14}" stroke="${LN}" stroke-width="2" opacity=".7"/>
      <g clip-path="url(#cb)">${gloss(`M${X0 + 8} ${Y0 + 50} Q${X0 + 14} ${Y0 + 16} ${X0 + 44} ${Y0 + 8}`, 4.5, 0.9)}<ellipse cx="${X1 - 34}" cy="${Y0 + 16}" rx="20" ry="5" fill="#fff" opacity=".45" filter="url(#b1)"/><circle cx="${X0 + 50}" cy="${Y0 + 12}" r="2.6" fill="#fff"/></g>`;
    return { mask: svg(mask, defs), fixed: svg(fixed, defs), back_mask: svg(mir(mask), defs), back_fixed: svg(mir(fixed), defs), grip: { x: G[0], y: G[1] + 4, r: 34 } };
  },
  // ── 스터드 버클 박스백: 오른 어깨 → 왼 골반(화면 왼쪽) 크로스, 각진 미니 박스 + 큰 하트 버클 + 스터드 줄 ──
  stud_box() {
    const X0 = 352, X1 = 466, Y0 = 936, Y1 = 1018, D = 10; // 앞면 + 윗면 두께
    const front = `M${X0 + 5} ${Y0} L${X1 - 5} ${Y0} Q${X1} ${Y0} ${X1} ${Y0 + 5} L${X1} ${Y1 - 6} Q${X1} ${Y1} ${X1 - 6} ${Y1} L${X0 + 6} ${Y1} Q${X0} ${Y1} ${X0} ${Y1 - 6} L${X0} ${Y0 + 5} Q${X0} ${Y0} ${X0 + 5} ${Y0}Z`;
    const top = `M${X0 + 4} ${Y0 + 1} L${X0 + 14} ${Y0 - D} L${X1 + 6} ${Y0 - D} L${X1 - 4} ${Y0 + 1}Z`;
    const side = `M${X1 - 1} ${Y0 + 2} L${X1 + 7} ${Y0 - D + 2} L${X1 + 7} ${Y1 - D} L${X1 - 1} ${Y1 - 2}Z`;
    const flap = `M${X0 - 2} ${Y0 + 2} L${X1 + 2} ${Y0 + 2} L${X1 + 1} ${Y0 + 34} Q${(X0 + X1) / 2} ${Y0 + 40} ${X0 - 1} ${Y0 + 34}Z`;
    // 끈: 오른 어깨선(641,721) → 박스 오른쪽 고리 · 왼쪽 고리는 몸 뒤로 짧게
    const RA = [X1 - 6, Y0 - D - 4], S0 = [646, 726], strap = `M${S0[0]} ${S0[1]} L${RA[0]} ${RA[1]}`, stub = `M${X0 + 8} ${Y0 - D - 4} Q${X0 + 12} ${Y0 - 26} ${X0 + 26} ${Y0 - 30}`;
    const studsOn = (p, q, n) => { let o = ''; for (let i = 1; i < n; i++) { const t = i / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t; o += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.7" fill="url(#stud)" stroke="${LN}" stroke-width="1"/>`; } return o; };
    const defs = vgrad('mv', '#f2f2f2', '#d2d2d2', '#8f8f8f') + sideShade('mh') + `<clipPath id="cf"><path d="${front}"/></clipPath>`;
    const mask = `<path d="${front}" fill="url(#mv)"/><g clip-path="url(#cf)"><rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="url(#mh)"/><path d="${flap}" transform="translate(0 6)" fill="#555" opacity=".5" filter="url(#b5)"/></g>
      <path d="${top}" fill="#f7f7f7"/><path d="${side}" fill="#7d7d7d"/><path d="${flap}" fill="#ececec"/>`;
    const strapFix = (d, w) => `<path d="${d}" stroke="${LN}" stroke-width="${w + 5}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="url(#pat)" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
    const HB = [(X0 + X1) / 2, Y0 + 34];
    const fixed = strapFix(strap, 12) + studsOn(S0, RA, 22) + gloss(`M${S0[0] - 3} ${S0[1] + 6} L${RA[0] - 4} ${RA[1] - 6}`, 1.4, 0.5)
      + `<path d="${front}" fill="none" stroke="${LN}" stroke-width="7" stroke-linejoin="round"/><path d="${top}" fill="none" stroke="${LN}" stroke-width="4" stroke-linejoin="round"/><path d="${side}" fill="none" stroke="${LN}" stroke-width="4" stroke-linejoin="round"/>
      <path d="${flap}" fill="none" stroke="${LN}" stroke-width="5" stroke-linejoin="round"/>${studsOn([X0 + 2, Y0 + 9], [X1 - 2, Y0 + 9], 14)}${studsOn([X0 + 4, Y1 - 9], [X1 - 4, Y1 - 9], 13)}
      <path d="${heart(HB[0], HB[1], 17)}" fill="none" stroke="${LN}" stroke-width="10"/><path d="${heart(HB[0], HB[1], 17)}" fill="none" stroke="url(#ag)" stroke-width="5"/>
      <rect x="${HB[0] - 2.5}" y="${HB[1] - 16}" width="5" height="30" rx="2.5" fill="url(#ag)" stroke="${LN}" stroke-width="1.8"/>${gloss(`M${HB[0] - 14} ${HB[1] - 8} q4 -8 10 -6`, 2, 0.95)}
      ${ring(RA[0], RA[1] + 2, 5)}${ring(X0 + 8, Y0 - D - 2, 5)}
      <g clip-path="url(#cf)">${gloss(`M${X0 + 6} ${Y1 - 20} L${X0 + 6} ${Y0 + 44}`, 3.5, 0.75)}<ellipse cx="${X1 - 24}" cy="${Y0 + 52}" rx="14" ry="4" fill="#fff" opacity=".4" filter="url(#b1)"/></g>`;
    const fixedBack = strapFix(strap, 12) + studsOn(S0, RA, 22) + `<path d="${front}" fill="none" stroke="${LN}" stroke-width="7" stroke-linejoin="round"/><path d="${top}" fill="none" stroke="${LN}" stroke-width="4"/><path d="${side}" fill="none" stroke="${LN}" stroke-width="4"/>${studsOn([X0 + 4, Y1 - 9], [X1 - 4, Y1 - 9], 13)}${ring(RA[0], RA[1] + 2, 5)}`;
    const maskBack = `<path d="${front}" fill="url(#mv)"/><g clip-path="url(#cf)"><rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="url(#mh)"/></g><path d="${top}" fill="#f7f7f7"/><path d="${side}" fill="#7d7d7d"/>`;
    return { mask: svg(mask, defs), fixed: svg(fixed, defs), back_mask: svg(mir(maskBack), defs), back_fixed: svg(mir(fixedBack), defs) };
  },
  // ── 하트 참 폰 파우치: 목에 건 가는 줄 + 가슴 가운데 세로 파우치 + 오른쪽 아래 키링 3개 ──
  phone_pouch() {
    const X0 = 478, X1 = 550, Y0 = 830, Y1 = 950;
    const body = `M${X0 + 10} ${Y0} L${X1 - 10} ${Y0} Q${X1} ${Y0} ${X1} ${Y0 + 10} L${X1} ${Y1 - 12} Q${X1} ${Y1} ${X1 - 12} ${Y1} L${X0 + 12} ${Y1} Q${X0} ${Y1} ${X0} ${Y1 - 12} L${X0} ${Y0 + 10} Q${X0} ${Y0} ${X0 + 10} ${Y0}Z`;
    const cordL = `M${X0 + 8} ${Y0 + 2} C${X0 - 4} ${Y0 - 50} ${484} ${740} ${490} ${696}`, cordR = `M${X1 - 8} ${Y0 + 2} C${X1 + 4} ${Y0 - 50} ${540} ${740} ${534} ${696}`;
    const defs = vgrad('mv', '#f6f6f6', '#d6d6d6', '#999') + sideShade('mh') + `<clipPath id="cb"><path d="${body}"/></clipPath>`;
    const mask = `<path d="${body}" fill="url(#mv)"/><g clip-path="url(#cb)"><rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="url(#mh)"/></g>`;
    // 앞: 위 지퍼 + 가운데 큰 하트 창(투명 비닐 창에 하트 스티커) + 퀼팅 대각선
    const quilt = [...Array(7)].map((_, i) => `<path d="M${X0 - 30 + i * 22} ${Y1} L${X0 + 40 + i * 22} ${Y0}" stroke="${LN}" stroke-width="1.4" opacity=".35" stroke-dasharray="4 3"/><path d="M${X0 - 40 + i * 22} ${Y0} L${X0 + 30 + i * 22} ${Y1}" stroke="${LN}" stroke-width="1.4" opacity=".35" stroke-dasharray="4 3"/>`).join('');
    const KX = X1 - 4, KY = Y1 - 6;
    const keys = `<g transform="translate(${KX} ${KY}) scale(1.5) translate(${-KX} ${-KY})">${ring(KX, KY, 5.5)}
      <path d="M${KX} ${KY + 4} l-14 22" stroke="${LN}" stroke-width="2"/><path d="${heart(KX - 16, KY + 34, 10)}" fill="#ff3d9a" stroke="${LN}" stroke-width="2.4"/>${gloss(`M${KX - 21} ${KY + 29} l3 -3`, 2, 1)}
      <path d="M${KX} ${KY + 4} l2 30" stroke="${LN}" stroke-width="2"/><path d="${star(KX + 2, KY + 42, 11)}" fill="url(#ag)" stroke="${LN}" stroke-width="2.2"/>
      <path d="M${KX} ${KY + 4} l16 16" stroke="${LN}" stroke-width="2"/><path d="M${KX + 16} ${KY + 22} l-9 -6 q-3 6 0 12Z M${KX + 16} ${KY + 22} l9 -6 q3 6 0 12Z" fill="#1c1018" stroke="${LN}" stroke-width="1.8"/><circle cx="${KX + 16}" cy="${KY + 22}" r="3" fill="#ff3d9a" stroke="${LN}" stroke-width="1.4"/></g>`;
    const cordFix = (d) => `<path d="${d}" stroke="${LN}" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#2a1a22" stroke-width="3" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#ff9cc9" stroke-width="1" fill="none" stroke-dasharray="3 4" opacity=".7"/>`;
    const fixed = cordFix(cordL) + cordFix(cordR) + `<g clip-path="url(#cb)">${quilt}</g>
      <path d="${body}" fill="none" stroke="${LN}" stroke-width="6.5" stroke-linejoin="round"/>
      <path d="M${X0 + 6} ${Y0 + 14} L${X1 - 6} ${Y0 + 14}" stroke="${LN}" stroke-width="4.5"/><path d="M${X0 + 6} ${Y0 + 14} L${X1 - 6} ${Y0 + 14}" stroke="url(#ag)" stroke-width="2.2" stroke-dasharray="2 1.6"/>
      <path d="M${X0 + 12} ${Y0 + 14} l0 14" stroke="${LN}" stroke-width="2.4"/><circle cx="${X0 + 12}" cy="${Y0 + 31}" r="3.4" fill="url(#ag)" stroke="${LN}" stroke-width="1.5"/>
      <path d="${heart((X0 + X1) / 2, Y0 + 70, 22)}" fill="#fff" fill-opacity=".28" stroke="${LN}" stroke-width="3.5"/><path d="${heart((X0 + X1) / 2, Y0 + 71, 13)}" fill="#ff3d9a" stroke="${LN}" stroke-width="1.8"/>${gloss(`M${(X0 + X1) / 2 - 15} ${Y0 + 58} q3 -7 10 -7`, 2.4, 0.95)}
      ${ring(X0 + 8, Y0 + 2, 4.5)}${ring(X1 - 8, Y0 + 2, 4.5)}
      <g clip-path="url(#cb)">${gloss(`M${X0 + 7} ${Y1 - 16} L${X0 + 7} ${Y0 + 26}`, 3.4, 0.8)}<ellipse cx="${X1 - 16}" cy="${Y0 + 26}" rx="8" ry="3" fill="#fff" opacity=".5" filter="url(#b1)"/></g>${keys}`;
    // 뒤: 목 뒤로 넘어간 줄만 (파우치는 앞이라 안 보임)
    const backCord = `M490 700 Q512 712 534 700`;
    return { mask: svg(mask, defs), fixed: svg(fixed, defs), back_mask: svg('', defs), back_fixed: svg(cordFix(backCord), defs) };
  },
};
(async () => {
  const blank = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
  for (const [id, fn] of Object.entries(BAGS)) {
    if (ONLY.length && !ONLY.includes(id)) continue;
    const L = fn(), name = `hand-${id}`;
    for (const k of ['mask', 'fixed', 'back_mask', 'back_fixed']) {
      let buf = await sharp(L[k]).ensureAlpha().raw().toBuffer();
      if (L.grip) { // ✋ 손잡이가 손 뒤로: 손(몸 그림) 픽셀 자리는 비움 → 몸 손가락이 손잡이를 쥔 것처럼 보임
        const back = k.startsWith('back'), bf = await sharp(path.join(DOLL, back ? 'body_back_fixed.png' : 'body_fixed.png')).ensureAlpha().raw().toBuffer(), bm = await sharp(path.join(DOLL, back ? 'body_back_mask.png' : 'body_mask.png')).ensureAlpha().raw().toBuffer();
        const gx = back ? W - 1 - L.grip.x : L.grip.x;
        for (let y = L.grip.y - L.grip.r; y <= L.grip.y + L.grip.r; y++) for (let x = gx - L.grip.r; x <= gx + L.grip.r; x++) { if (Math.hypot(x - gx, y - L.grip.y) > L.grip.r) continue; const i = (y * W + x) * 4; if (bf[i + 3] > 40 || bm[i + 3] > 40) buf[i + 3] = 0; }
      }
      await sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(OUT, `${name}_${k}.png`));
    }
    for (const k of ['skin', 'erase']) await sharp(blank).toFile(path.join(OUT, `${name}_${k}.png`));
    console.log('ok', name);
  }
})();
