// 💍 기획 50 액세서리 4개 (SVG 직접, 생성 0) — 360px 폰에서도 보이게 굵은 선(4~4.5px)·큰 모양
//   neck-star_hoop(큰 별 링 귀걸이, ear) · neck-cross_layer(십자 참 겹 목걸이 = 49번 여러 겹 목걸이와 합침)
//   acc-star_clip(큰 별 집게핀 1개) · acc-leopard_ribbon(호피 겹 리본 핀 = 49번 세트 A 덤 '큰 호피 리본 핀')
// node acc50.cjs <outDir> [name...]   → <name>_{mask,fixed,skin,erase,back_mask,back_fixed}.png (1024×1536)
const sharp = require('sharp'), path = require('path');
const OUT = process.argv[2] || '.', ONLY = process.argv.slice(3), W = 1024, H = 1536, LN = '#542b29';
let LEO_TILE = null; let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const f = (n) => (+n).toFixed(1);
const DEFS = `<linearGradient id="ag" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbfcff"/><stop offset=".35" stop-color="#b9bfcb"/><stop offset=".55" stop-color="#f2f4f8"/><stop offset=".8" stop-color="#7d8390"/><stop offset="1" stop-color="#d9dde5"/></linearGradient>
<linearGradient id="mg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#d4d4d4"/><stop offset=".6" stop-color="#f4f4f4"/><stop offset="1" stop-color="#9a9a9a"/></linearGradient>
<radialGradient id="pearl" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#f3ece8"/><stop offset=".9" stop-color="#cbbfc2"/><stop offset="1" stop-color="#e8e0e6"/></radialGradient>
<radialGradient id="gemP" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffd3ea"/><stop offset=".45" stop-color="#ff4fa6"/><stop offset=".85" stop-color="#b80e62"/><stop offset="1" stop-color="#ff8cc6"/></radialGradient>
<radialGradient id="gemG" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#d8d8d8"/><stop offset=".85" stop-color="#8f8f8f"/><stop offset="1" stop-color="#eeeeee"/></radialGradient>
<linearGradient id="leo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7d48e"/><stop offset=".6" stop-color="#e8b763"/><stop offset="1" stop-color="#c78a3f"/></linearGradient>
<radialGradient id="pinkIn" cx=".45" cy=".35" r=".8"><stop offset="0" stop-color="#ff8cc6"/><stop offset=".55" stop-color="#ff3d9a"/><stop offset="1" stop-color="#b80e62"/></radialGradient><linearGradient id="satin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3a44"/><stop offset=".45" stop-color="#1c1018"/><stop offset="1" stop-color="#0c060a"/></linearGradient>
<filter id="b1" x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="1.4"/></filter><filter id="b3" x="-.3" y="-.3" width="1.6" height="1.6"><feGaussianBlur stdDeviation="3"/></filter>`;
const svg = (inner, defs = '') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>${DEFS}${defs}</defs>${inner}</svg>`);
const mir = (s) => `<g transform="translate(${W} 0) scale(-1 1)">${s}</g>`;
const both = (s) => s + mir(s);
const star = (x, y, R, r, rot = 0) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + rot + i * Math.PI / 5, rr = i % 2 ? r : R; d += (i ? 'L' : 'M') + f(x + Math.cos(a) * rr) + ' ' + f(y + Math.sin(a) * rr); } return d + 'Z'; };
const heart = (x, y, s) => `M${x} ${y + s * 0.95} C${x - s * 1.25} ${y + s * 0.15} ${x - s * 1.05} ${y - s * 0.85} ${x - s * 0.45} ${y - s * 0.85} C${x - s * 0.15} ${y - s * 0.85} ${x} ${y - s * 0.6} ${x} ${y - s * 0.38} C${x} ${y - s * 0.6} ${x + s * 0.15} ${y - s * 0.85} ${x + s * 0.45} ${y - s * 0.85} C${x + s * 1.05} ${y - s * 0.85} ${x + s * 1.25} ${y + s * 0.15} ${x} ${y + s * 0.95}Z`;
const sparkle = (x, y, r, o = 1) => `<path d="M${x} ${y - r} Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y} Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r} Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y} Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z" fill="#fff" opacity="${o}"/>`;
const gem = (x, y, r, fill = 'url(#gemP)') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r + 1.6)}" fill="url(#ag)" stroke="${LN}" stroke-width="1.8"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}"/><path d="M${f(x - r * 0.45)} ${f(y)} L${f(x)} ${f(y - r * 0.45)} L${f(x + r * 0.45)} ${f(y)} L${f(x)} ${f(y + r * 0.45)}Z" fill="#fff" opacity=".5"/><circle cx="${f(x - r * 0.4)}" cy="${f(y - r * 0.42)}" r="${f(r * 0.28)}" fill="#fff"/>`;
const qpt = (p, c, q, t) => [(1 - t) ** 2 * p[0] + 2 * (1 - t) * t * c[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * (1 - t) * t * c[1] + t * t * q[1]];
const chain = (p, c, q, n, w = 5.2) => { let o = ''; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, a = qpt(p, c, q, t0), b = qpt(p, c, q, t1), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.3, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  o += `<ellipse cx="${f(m[0])}" cy="${f(m[1])}" rx="${f(L * 0.62)}" ry="${f(i % 2 ? w * 0.42 : w * 0.7)}" transform="rotate(${f(ang)} ${f(m[0])} ${f(m[1])})" fill="none" stroke="${LN}" stroke-width="${f(w * 0.75)}"/><ellipse cx="${f(m[0])}" cy="${f(m[1])}" rx="${f(L * 0.62)}" ry="${f(i % 2 ? w * 0.42 : w * 0.7)}" transform="rotate(${f(ang)} ${f(m[0])} ${f(m[1])})" fill="none" stroke="url(#ag)" stroke-width="${f(w * 0.36)}"/>`; } return o; };
// 바깥선만 남기는 고리(mask 부분은 비워 둠)
const ringOutline = (d, wIn, wOut, id) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/><path d="${d}" fill="none" stroke="#000" stroke-width="${wIn}" stroke-linejoin="round"/></mask>`;

const ITEMS = {
  // ── 큰 별 링 귀걸이: 귓불(694,578)의 작은 스터드 → 고리 → 큰 별 테(속이 빈 링) ─────────────
  'neck-star_hoop'() {
    const S = [694, 580], C = [694, 646], R = 42, r = 21, d = star(C[0], C[1], R, r), TW = 10;
    const defs = ringOutline(d, TW, TW + 8, 'sh');
    const mask = both(`<path d="${d}" fill="none" stroke="url(#mg)" stroke-width="${TW}" stroke-linejoin="round"/>`);
    const one = `<path d="${d}" fill="none" stroke="${LN}" stroke-width="${TW + 8}" stroke-linejoin="round" mask="url(#sh)"/>
      <path d="M${f(C[0] - 30)} ${f(C[1] - 9)} L${f(C[0] - 12)} ${f(C[1] - 13)} L${f(C[0] - 4)} ${f(C[1] - 36)}" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>
      <circle cx="${S[0]}" cy="${S[1] + 9}" r="6" fill="none" stroke="${LN}" stroke-width="5"/><circle cx="${S[0]}" cy="${S[1] + 9}" r="6" fill="none" stroke="url(#ag)" stroke-width="2.4"/>
      ${gem(S[0], S[1], 5.4)}${sparkle(C[0] + 26, C[1] - 22, 5)}`;
    return { mask: svg(mask, defs), fixed: svg(both(one), defs), back_mask: svg(''), back_fixed: svg('') };
  },
  // ── 십자 참 겹 목걸이: ① 진주 초커 ② 체인 + 하트 참 ③ 긴 체인 + 십자 참 (참 가운데 보석 = 고른 색) ──
  'neck-cross_layer'() {
    const A = [[458, 684], [512, 726], [566, 684]], B = [[452, 690], [512, 770], [572, 690]], Cc = [[446, 694], [512, 872], [578, 694]];
    let pearls = ''; const n = 11; for (let i = 0; i <= n; i++) { const p = qpt(...A, i / n); pearls += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="6.6" fill="url(#pearl)" stroke="${LN}" stroke-width="2.4"/><circle cx="${f(p[0] - 2)}" cy="${f(p[1] - 2.2)}" r="1.8" fill="#fff"/>`; }
    const hb = qpt(...B, 0.5), cb = qpt(...Cc, 0.5), HC = [hb[0], hb[1] + 16], CC = [cb[0], cb[1] + 26];
    const cross = (x, y, s) => `M${x - s * 0.32} ${y - s} L${x + s * 0.32} ${y - s} L${x + s * 0.32} ${y - s * 0.42} L${x + s * 0.8} ${y - s * 0.42} L${x + s * 0.8} ${y + s * 0.2} L${x + s * 0.32} ${y + s * 0.2} L${x + s * 0.32} ${y + s * 1.25} L${x - s * 0.32} ${y + s * 1.25} L${x - s * 0.32} ${y + s * 0.2} L${x - s * 0.8} ${y + s * 0.2} L${x - s * 0.8} ${y - s * 0.42} L${x - s * 0.32} ${y - s * 0.42}Z`;
    const mask = `<path d="${heart(HC[0], HC[1], 12)}" fill="url(#mg)"/><circle cx="${CC[0]}" cy="${CC[1] - 4}" r="6.4" fill="url(#gemG)"/>`;
    const fixed = chain(...Cc, 30) + chain(...B, 20) + pearls
      + `<path d="M${hb[0]} ${hb[1]} l0 6" stroke="${LN}" stroke-width="3"/><path d="${heart(HC[0], HC[1], 12)}" fill="none" stroke="${LN}" stroke-width="3.4"/><path d="M${HC[0] - 8} ${HC[1] - 5} q2 -6 7 -6" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <circle cx="${cb[0]}" cy="${cb[1] + 4}" r="4" fill="none" stroke="${LN}" stroke-width="3.4"/><circle cx="${cb[0]}" cy="${cb[1] + 4}" r="4" fill="none" stroke="url(#ag)" stroke-width="1.6"/>
      <path d="${cross(CC[0], CC[1], 20)}" fill="url(#ag)" stroke="${LN}" stroke-width="3.6" stroke-linejoin="round"/>
      <circle cx="${CC[0]}" cy="${CC[1] - 4}" r="6.4" fill="none" stroke="${LN}" stroke-width="2.2"/><circle cx="${CC[0] - 2}" cy="${CC[1] - 6.5}" r="1.9" fill="#fff"/>
      <path d="M${CC[0] - 3} ${CC[1] + 8} L${CC[0] - 3} ${CC[1] + 20}" stroke="#fff" stroke-width="2" opacity=".85" stroke-linecap="round"/>${sparkle(CC[0] + 18, CC[1] - 16, 5)}`;
    return { mask: svg(mask), fixed: svg(fixed), back_mask: svg(''), back_fixed: svg('') };
  },
  // ── 큰 별 집게핀: 오른쪽 옆머리에 비스듬히 1개 (별 몸통 = 고른 색, 아래로 집게 이빨) ──────────
  'acc-star_clip'() {
    const C = [640, 330], R = 58, r = 29, rot = 0.32, d = star(C[0], C[1], R, r, rot);
    const teeth = [...Array(6)].map((_, i) => { const tx = C[0] - 30 + i * 12, ty = C[1] + 30 + Math.abs(i - 2.5) * -1.5;
      return `M${f(tx)} ${f(ty)} q0 20 5 25 q5 -5 5 -25Z`; }).join(' ');
    const mask = `<path d="${teeth}" fill="#bdbdbd" transform="rotate(${f(rot * 57.3)} ${C[0]} ${C[1]})"/><path d="${d}" fill="url(#mg)" stroke="url(#mg)" stroke-width="9" stroke-linejoin="round"/>
      <path d="${star(C[0] - 3, C[1] - 4, R * 0.62, r * 0.62, rot)}" fill="#fff" opacity=".55" stroke="#fff" stroke-width="5" stroke-linejoin="round" stroke-opacity=".55"/>`;
    const fixed = `<path d="${teeth}" fill="none" stroke="${LN}" stroke-width="3" stroke-linejoin="round" transform="rotate(${f(rot * 57.3)} ${C[0]} ${C[1]})"/>
      <path d="${d}" fill="none" stroke="${LN}" stroke-width="13.5" stroke-linejoin="round" mask="url(#sc)"/>
      ${gem(C[0], C[1] + 2, 10)}<path d="M${f(C[0] - 36)} ${f(C[1] - 2)} L${f(C[0] - 18)} ${f(C[1] - 12)}" stroke="#fff" stroke-width="3.6" stroke-linecap="round" opacity=".9"/>
      ${sparkle(C[0] + 44, C[1] - 40, 7)}${sparkle(C[0] - 48, C[1] + 26, 4.5, 0.9)}`;
    const defs = `<mask id="sc" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/><path d="${d}" fill="#000" stroke="#000" stroke-width="9" stroke-linejoin="round"/></mask>`;
    return { mask: svg(mask, defs), fixed: svg(fixed, defs), back_mask: svg(mir(mask), defs), back_fixed: svg(mir(fixed), defs) };
  },
  // ── 호피 겹 리본 핀 (49번 세트 A 덤과 같은 그림): 큰 호피 리본 + 위에 작은 검정 새틴 리본 + 호피 매듭 + 꼬리 ──
  'acc-leopard_ribbon'() {
    const C = [632, 262], rot = 14;
    const loop = (s, w, h) => `M${C[0]} ${C[1]} C${C[0] + s * w * 0.35} ${C[1] - h * 1.05} ${C[0] + s * w * 1.05} ${C[1] - h * 0.95} ${C[0] + s * w} ${C[1] - h * 0.05} C${C[0] + s * w * 1.02} ${C[1] + h * 0.8} ${C[0] + s * w * 0.35} ${C[1] + h * 0.85} ${C[0]} ${C[1]}Z`;
    const tail = (s) => `M${C[0] + s * 6} ${C[1] + 8} C${C[0] + s * 26} ${C[1] + 40} ${C[0] + s * 40} ${C[1] + 70} ${C[0] + s * 58} ${C[1] + 104} L${C[0] + s * 40} ${C[1] + 96} L${C[0] + s * 34} ${C[1] + 116} C${C[0] + s * 20} ${C[1] + 80} ${C[0] + s * 8} ${C[1] + 50} ${C[0] - s * 6} ${C[1] + 14}Z`;
    const bigL = loop(-1, 112, 74), bigR = loop(1, 112, 74), smL = loop(-1, 66, 42), smR = loop(1, 66, 42);
    let spots = ''; for (let i = 0; i < 40; i++) { const x = C[0] - 118 + (i % 8) * 31 + rnd() * 14, y = C[1] - 76 + Math.floor(i / 8) * 40 + rnd() * 16, s = 8.5 + rnd() * 3;
      spots += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(s * 0.8)}" ry="${f(s * 0.6)}" fill="#b5652a" opacity=".8"/>`; const a0 = rnd() * 6.3; for (let k = 0; k < 3; k++) { const a = a0 + k * 2.09, bx = x + Math.cos(a) * s, by = y + Math.sin(a) * s * 0.75;
        spots += `<ellipse cx="${f(bx)}" cy="${f(by)}" rx="${f(4 + rnd() * 1.2)}" ry="${f(2.6 + rnd() * 0.8)}" transform="rotate(${f(a * 57.3 + 90)} ${f(bx)} ${f(by)})" fill="#2a160f"/>`; } }
    const leoFill = (d, id) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
    const pat = `<pattern id="leoT" patternUnits="userSpaceOnUse" width="300" height="165" patternTransform="rotate(-8)"><image href="${LEO_TILE}" width="300" height="165" preserveAspectRatio="none"/></pattern>`;
    const defs = pat + leoFill(bigL, 'cl') + leoFill(bigR, 'cr') + leoFill(tail(-1), 'tl') + leoFill(tail(1), 'tr');
    const leoPart = (d, id, shade) => `<path d="${d}" fill="url(#leoT)"/><g clip-path="url(#${id})">${shade}</g><path d="${d}" fill="none" stroke="${LN}" stroke-width="4.5" stroke-linejoin="round"/>`;
    const fold = (s) => `<path d="M${C[0]} ${C[1]} Q${C[0] + s * 40} ${C[1] - 10} ${C[0] + s * 70} ${C[1] - 40}" stroke="#5a2e12" stroke-width="16" opacity=".22" fill="none" filter="url(#b3)"/><ellipse cx="${C[0] + s * 30}" cy="${C[1]}" rx="34" ry="26" fill="#3a1c0c" opacity=".3" filter="url(#b3)"/><path d="M${C[0] + s * 52} ${C[1] - 52} Q${C[0] + s * 92} ${C[1] - 58} ${C[0] + s * 104} ${C[1] - 18}" stroke="#fff6e0" stroke-width="6" opacity=".55" fill="none" stroke-linecap="round" filter="url(#b1)"/>`;
    const satin = (d, s) => `<path d="${d}" fill="url(#satin)" stroke="${LN}" stroke-width="4" stroke-linejoin="round"/><ellipse cx="${C[0] + s * 36}" cy="${C[1] - 1}" rx="23" ry="19" fill="url(#pinkIn)" stroke="${LN}" stroke-width="3"/><path d="M${C[0] + s * 22} ${C[1] - 8} Q${C[0] + s * 34} ${C[1] - 18} ${C[0] + s * 48} ${C[1] - 10}" stroke="#ffd0e6" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M${C[0] + s * 18} ${C[1] - 22} Q${C[0] + s * 44} ${C[1] - 38} ${C[0] + s * 58} ${C[1] - 12}" stroke="#ff8cc6" stroke-width="3" fill="none" stroke-linecap="round" opacity=".85"/><path d="${d}" fill="none" stroke="#ff3d9a" stroke-width="2" stroke-linejoin="round" transform="translate(${C[0]} ${C[1]}) scale(.86) translate(${-C[0]} ${-C[1]})" opacity=".9"/>`;
    const knot = `<rect x="${C[0] - 19}" y="${C[1] - 24}" width="38" height="46" rx="13" fill="url(#leoT)" stroke="${LN}" stroke-width="4.5"/>
      <path d="M${C[0] - 10} ${C[1] - 16} q-2 12 0 26" stroke="#fff6e0" stroke-width="3" opacity=".7" fill="none" stroke-linecap="round"/>${sparkle(C[0] + 14, C[1] - 20, 6)}`;
    const fixed = `<g transform="rotate(${rot} ${C[0]} ${C[1]})">${leoPart(tail(-1), 'tl', '')}${leoPart(tail(1), 'tr', '')}${leoPart(bigL, 'cl', fold(-1))}${leoPart(bigR, 'cr', fold(1))}${satin(smL, -1)}${satin(smR, 1)}${knot}</g>`;
    return { mask: svg(''), fixed: svg(fixed, defs), back_mask: svg(''), back_fixed: svg(mir(fixed), defs) };
  },
};
async function makeLeoTile() {
  const BED = path.resolve(__dirname, '../../../../public/room2d/props/bed_heart.webp');
  const p = await sharp(BED).extract({ left: 220, top: 222, width: 100, height: 55 }).png().toBuffer();
  const [fx, fy, fxy] = await Promise.all([sharp(p).flop().png().toBuffer(), sharp(p).flip().png().toBuffer(), sharp(p).flip().flop().png().toBuffer()]);
  const t = await sharp({ create: { width: 200, height: 110, channels: 4, background: '#000' } }).composite([{ input: p, left: 0, top: 0 }, { input: fx, left: 100, top: 0 }, { input: fy, left: 0, top: 55 }, { input: fxy, left: 100, top: 55 }]).png().toBuffer();
  LEO_TILE = 'data:image/png;base64,' + t.toString('base64');
}
(async () => {
  await makeLeoTile();
  const blank = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
  for (const [name, fn] of Object.entries(ITEMS)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const L = fn();
    for (const k of ['mask', 'fixed', 'back_mask', 'back_fixed']) await sharp(L[k]).png().toFile(path.join(OUT, `${name}_${k}.png`));
    for (const k of ['skin', 'erase']) await sharp(blank).toFile(path.join(OUT, `${name}_${k}.png`));
    console.log('ok', name);
  }
})();
