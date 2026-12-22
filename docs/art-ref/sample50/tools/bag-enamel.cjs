// 👜 에나멜 미니 숄더백 견본 (기획 50 4장) — 생성 없이 SVG 로 직접 그림. 1024×1536 몸 틀, hand 칸 4장(+뒷모습 2장)
// node bag-enamel.cjs <outDir>   → hand-enamel_mini_shoulder_{fixed,mask,skin,erase,back_fixed,back_mask}.png
// mask = 회색 명암(게임이 고른 색을 곱함) · fixed = 선·은색 장식·에나멜 반사(색 안 바뀜)
const sharp = require('sharp'), path = require('path');
const OUT = process.argv[2] || '.';
const W = 1024, H = 1536, LINE = '#542b29', ID = 'hand-enamel_mini_shoulder';
// 가방 몸통: 오른쪽 어깨(화면 오른쪽)에 짧게 메고 옆구리에 붙음
const B = { x0: 556, x1: 700, y0: 838, y1: 930, r: 18 }; // 겨드랑이 밑 (49번: 겨드랑이에 끼는 짧은 끈)
const body = `M${B.x0 + 8} ${B.y0} L${B.x1 - 8} ${B.y0} Q${B.x1 + 2} ${B.y0} ${B.x1 + 4} ${B.y0 + 14} L${B.x1 + 8} ${B.y1 - B.r} Q${B.x1 + 8} ${B.y1} ${B.x1 - B.r} ${B.y1} L${B.x0 + B.r} ${B.y1} Q${B.x0 - 8} ${B.y1} ${B.x0 - 8} ${B.y1 - B.r} L${B.x0 - 4} ${B.y0 + 14} Q${B.x0 - 2} ${B.y0} ${B.x0 + 8} ${B.y0}Z`;
const flap = `M${B.x0 - 3} ${B.y0 + 8} Q${B.x0} ${B.y0 - 2} ${B.x0 + 10} ${B.y0 - 2} L${B.x1 - 10} ${B.y0 - 2} Q${B.x1} ${B.y0 - 2} ${B.x1 + 3} ${B.y0 + 8} L${B.x1 + 5} ${B.y0 + 40} Q${(B.x0 + B.x1) / 2} ${B.y0 + 62} ${B.x0 - 5} ${B.y0 + 40}Z`;
// 끈: 은색 체인 (49번 "에나멜 핑크 · 체인 + 하트 참"과 한 상품) — 두 고리에서 어깨 위로
const RL = [B.x0 + 14, B.y0 - 10], RR = [B.x1 - 14, B.y0 - 10], TOP = [641, 721]; // 어깨선(몸 그림 x630 y713 · x650 y738) 위에 걸침
const strapPath = `M${RL[0] - 6} ${RL[1]} Q${RL[0] + 2} ${(RL[1] + TOP[1]) / 2 + 10} ${TOP[0] - 9} ${TOP[1]} L${TOP[0] + 7} ${TOP[1] + 2} Q${RL[0] + 16} ${(RL[1] + TOP[1]) / 2 + 14} ${RL[0] + 7} ${RL[1]}Z`
  + `M${RR[0] - 6} ${RR[1]} Q${RR[0] - 18} ${(RR[1] + TOP[1]) / 2 + 30} ${TOP[0] + 4} ${TOP[1] + 4} L${TOP[0] + 18} ${TOP[1] + 8} Q${RR[0] - 2} ${(RR[1] + TOP[1]) / 2 + 30} ${RR[0] + 7} ${RR[1]}Z`;
const bez = (p, c, q, t) => [(1 - t) ** 2 * p[0] + 2 * (1 - t) * t * c[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * (1 - t) * t * c[1] + t * t * q[1]];
const chainLeg = (p, c, q) => { let len = 0, prev = p; for (let i = 1; i <= 40; i++) { const pt = bez(p, c, q, i / 40); len += Math.hypot(pt[0] - prev[0], pt[1] - prev[1]); prev = pt; }
  const n = Math.round(len / 7.5); let o = '', l = '';
  for (let i = 0; i <= n; i++) { const t = i / n, [x, y] = bez(p, c, q, t), [x2, y2] = bez(p, c, q, Math.min(1, t + 0.01)), [x1, y1] = bez(p, c, q, Math.max(0, t - 0.01)), a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI, flat = i % 2;
    const e = `cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5.2" ry="${flat ? 1.6 : 3.3}" transform="rotate(${a.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"`;
    o += `<ellipse ${e} fill="none" stroke="${LINE}" stroke-width="${flat ? 4.4 : 4.6}"/>`; l += `<ellipse ${e} fill="none" stroke="url(#ag)" stroke-width="2.2"/>` + (flat ? '' : `<circle cx="${(x - 1.5).toFixed(1)}" cy="${(y - 2).toFixed(1)}" r="0.9" fill="#fff"/>`); }
  return o + l; };
const SILVER = `<linearGradient id="ag" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbfcff"/><stop offset=".35" stop-color="#b9bfcb"/><stop offset=".55" stop-color="#f2f4f8"/><stop offset=".8" stop-color="#7d8390"/><stop offset="1" stop-color="#d9dde5"/></linearGradient>`;
const ring = ([x, y]) => `<path d="M${x - 9} ${y + 8} L${x - 9} ${y - 2} Q${x - 9} ${y - 12} ${x} ${y - 12} Q${x + 9} ${y - 12} ${x + 9} ${y - 2} L${x + 9} ${y + 8}" fill="none" stroke="${LINE}" stroke-width="9"/><path d="M${x - 9} ${y + 8} L${x - 9} ${y - 2} Q${x - 9} ${y - 12} ${x} ${y - 12} Q${x + 9} ${y - 12} ${x + 9} ${y - 2} L${x + 9} ${y + 8}" fill="none" stroke="url(#ag)" stroke-width="4.5"/>`;
// 큰 버클 (덮개 끝 가운데): 둥근 사각 틀 + 가운데 막대 + 핀
const CX = (B.x0 + B.x1) / 2, CY = B.y0 + 46;
const buckle = `<rect x="${CX - 25}" y="${CY - 17}" width="50" height="34" rx="9" fill="none" stroke="${LINE}" stroke-width="15"/><rect x="${CX - 25}" y="${CY - 17}" width="50" height="34" rx="9" fill="none" stroke="url(#ag)" stroke-width="8"/>
<rect x="${CX - 3}" y="${CY - 22}" width="6" height="44" rx="3" fill="url(#ag)" stroke="${LINE}" stroke-width="2.5"/>
<path d="M${CX - 21} ${CY - 13} Q${CX} ${CY - 18} ${CX + 21} ${CY - 13}" stroke="#fff" stroke-width="2.4" fill="none" opacity=".95" stroke-linecap="round"/>`;
// 하트 참: 오른쪽 고리에 짧은 체인 + 은색 하트 + 핫핑크 큐빅
const heart = (x, y, s) => `M${x} ${y + s * 0.95} C${x - s * 1.25} ${y + s * 0.15} ${x - s * 1.05} ${y - s * 0.85} ${x - s * 0.45} ${y - s * 0.85} C${x - s * 0.15} ${y - s * 0.85} ${x} ${y - s * 0.6} ${x} ${y - s * 0.38} C${x} ${y - s * 0.6} ${x + s * 0.15} ${y - s * 0.85} ${x + s * 0.45} ${y - s * 0.85} C${x + s * 1.05} ${y - s * 0.85} ${x + s * 1.25} ${y + s * 0.15} ${x} ${y + s * 0.95}Z`;
const HX = RR[0] + 22, HY = B.y0 + 40;
const chain = [0, 1, 2].map((i) => { const y = RR[1] + 4 + i * 9, x = RR[0] + 8 + i * 4.6; return `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="5" fill="none" stroke="${LINE}" stroke-width="4.5" transform="rotate(-25 ${x} ${y})"/><ellipse cx="${x}" cy="${y}" rx="3.4" ry="5" fill="none" stroke="url(#ag)" stroke-width="2" transform="rotate(-25 ${x} ${y})"/>`; }).join('');
const charm = chain + `<path d="${heart(HX, HY, 17)}" fill="url(#ag)" stroke="${LINE}" stroke-width="5"/>
<path d="${heart(HX, HY + 1, 9)}" fill="#ff2f8e" stroke="#b0145c" stroke-width="1.5"/><path d="M${HX - 6} ${HY - 4} l4 -3" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
<circle cx="${HX - 9}" cy="${HY - 9}" r="2.3" fill="#fff"/>`;
const svg = (inner, defs = '') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>${SILVER}${defs}
<filter id="b2" x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation="2.2"/></filter><filter id="b6" x="-.3" y="-.3" width="1.6" height="1.6"><feGaussianBlur stdDeviation="6"/></filter>
<clipPath id="cb"><path d="${body}"/></clipPath><clipPath id="cf"><path d="${flap}"/></clipPath><clipPath id="cs"><path d="${strapPath}"/></clipPath></defs>${inner}</svg>`);
function layers(back) {
  // mask (회색 명암): 몸통 위→아래 진해짐, 옆 가장자리 진하게, 덮개 아래 그늘, 바닥 반사광
  const mg = `<linearGradient id="mv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f7f7"/><stop offset=".6" stop-color="#d4d4d4"/><stop offset="1" stop-color="#8e8e8e"/></linearGradient>
  <linearGradient id="mh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".32"/><stop offset=".14" stop-color="#000" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient>`;
  let mask = `
  <path d="${body}" fill="url(#mv)"/><g clip-path="url(#cb)"><rect x="${B.x0 - 10}" y="${B.y0 - 5}" width="${B.x1 - B.x0 + 20}" height="${B.y1 - B.y0 + 10}" fill="url(#mh)"/>
  <ellipse cx="${CX}" cy="${B.y1 + 2}" rx="${(B.x1 - B.x0) / 2 - 14}" ry="8" fill="#f0f0f0" opacity=".55" filter="url(#b2)"/></g>`;
  if (!back) mask += `<g clip-path="url(#cb)"><path d="${flap}" transform="translate(0 8)" fill="#5a5a5a" opacity=".55" filter="url(#b6)"/></g><path d="${flap}" fill="#ededed"/><g clip-path="url(#cf)"><rect x="${B.x0 - 10}" y="${B.y0 - 5}" width="${B.x1 - B.x0 + 20}" height="70" fill="url(#mh)"/><path d="${flap}" fill="none" stroke="#b5b5b5" stroke-width="8" filter="url(#b2)"/></g>`;
  // fixed: 선 + 에나멜 반사(흰 줄·넓은 광) + 은색 장식
  const gloss = `<g clip-path="url(#cb)"><path d="M${B.x0 + 4} ${B.y1 - 30} Q${B.x0 + 30} ${B.y0 + 70} ${B.x0 + 70} ${B.y0 + 66}" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".9"/>
  <ellipse cx="${B.x0 + 40}" cy="${B.y1 - 22}" rx="30" ry="9" fill="#fff" opacity=".35" filter="url(#b2)" transform="rotate(-12 ${B.x0 + 40} ${B.y1 - 22})"/>
  <path d="M${B.x1 - 6} ${B.y0 + 64} Q${B.x1 - 4} ${B.y1 - 24} ${B.x1 - 22} ${B.y1 - 9}" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".75"/>
  <circle cx="${B.x1 - 20}" cy="${B.y1 - 30}" r="3" fill="#fff" opacity=".9"/></g>`;
  const glossFlap = back ? '' : `<g clip-path="url(#cf)"><path d="M${B.x0 + 8} ${B.y0 + 10} Q${B.x0 + 40} ${B.y0 + 3} ${CX - 34} ${B.y0 + 6}" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".95"/>
  <ellipse cx="${B.x1 - 30}" cy="${B.y0 + 14}" rx="22" ry="6" fill="#fff" opacity=".5" filter="url(#b2)"/><circle cx="${CX - 44}" cy="${B.y0 + 8}" r="3.2" fill="#fff"/></g>`;
  const strapGloss = `<g clip-path="url(#cs)"><path d="M${RL[0] - 1} ${RL[1] - 14} Q${RL[0] + 6} ${(RL[1] + TOP[1]) / 2} ${TOP[0] - 3} ${TOP[1] + 12}" stroke="#fff" stroke-width="2.6" fill="none" opacity=".9"/><path d="M${RR[0] - 3} ${RR[1] - 14} Q${RR[0] - 12} ${(RR[1] + TOP[1]) / 2 + 30} ${TOP[0] + 11} ${TOP[1] + 18}" stroke="#fff" stroke-width="2.2" fill="none" opacity=".7"/></g>`;
  let fixed = `${chainLeg([RL[0], RL[1] - 8], [RL[0] + 8, (RL[1] + TOP[1]) / 2 + 6], [TOP[0] - 2, TOP[1]])}${chainLeg([RR[0], RR[1] - 8], [RR[0] - 12, (RR[1] + TOP[1]) / 2 + 26], [TOP[0] + 8, TOP[1] + 4])}${chainLeg([TOP[0] - 2, TOP[1]], [TOP[0] + 2, TOP[1] - 9], [TOP[0] + 12, TOP[1] - 6])}
  <path d="${body}" fill="none" stroke="${LINE}" stroke-width="7.5" stroke-linejoin="round"/>${gloss}
  <path d="M${B.x0 + 10} ${B.y1 - 9} Q${CX} ${B.y1 - 4} ${B.x1 - 10} ${B.y1 - 9}" stroke="${LINE}" stroke-width="2" fill="none" opacity=".55" stroke-dasharray="5 5"/>`;
  if (!back) fixed += `<path d="${flap}" fill="none" stroke="${LINE}" stroke-width="7" stroke-linejoin="round"/>${glossFlap}
  <path d="M${B.x0 + 6} ${B.y0 + 30} Q${CX} ${B.y0 + 50} ${B.x1 - 6} ${B.y0 + 30}" stroke="${LINE}" stroke-width="1.8" fill="none" opacity=".5" stroke-dasharray="5 5"/>${buckle}`;
  fixed += ring(RL) + ring(RR) + charm;
  const flip = (s) => back ? `<g transform="translate(${W} 0) scale(-1 1)">${s}</g>` : s;
  return { mask: svg(flip(mask), mg), fixed: svg(flip(fixed)) };
}
(async () => {
  const blank = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
  for (const back of [false, true]) {
    const L = layers(back), p = back ? '_back' : '';
    await sharp(L.mask).png().toFile(path.join(OUT, `${ID}${p}_mask.png`));
    await sharp(L.fixed).png().toFile(path.join(OUT, `${ID}${p}_fixed.png`));
  }
  for (const k of ['skin', 'erase']) await sharp(blank).toFile(path.join(OUT, `${ID}_${k}.png`));
  console.log('ok', OUT);
})();
