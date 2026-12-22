// 갸루 작은 그림 공용: 색·질감(호피·글리터·크롬)·스티커 테두리. 자체 제작 SVG (생성 0)
const sharp = require('sharp'), path = require('path');
const C = { ln: '#2a0f1c', hp: '#ff2d8a', hpD: '#c4126a', hpL: '#ff8cc4', hpLL: '#ffd0e6', bk: '#1d1418', bk2: '#3a2a33', sv: '#c9ccd6', svD: '#7d8292', svL: '#ffffff' };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const setSeed = (s) => { seed = s; };
// 침대 담요 호피(bed_heart.webp) 타일 — 리본 때 통과한 질감
let LEO = null;
async function leoTile() {
  if (LEO) return LEO;
  const BED = path.resolve(__dirname, '../../../../public/room2d/props/bed_heart.webp');
  const p = await sharp(BED).extract({ left: 220, top: 222, width: 100, height: 55 }).png().toBuffer();
  const [fx, fy, fxy] = await Promise.all([sharp(p).flop().png().toBuffer(), sharp(p).flip().png().toBuffer(), sharp(p).flip().flop().png().toBuffer()]);
  const t = await sharp({ create: { width: 200, height: 110, channels: 4, background: '#000' } }).composite([{ input: p, left: 0, top: 0 }, { input: fx, left: 100, top: 0 }, { input: fy, left: 0, top: 55 }, { input: fxy, left: 100, top: 55 }]).png().toBuffer();
  return (LEO = 'data:image/png;base64,' + t.toString('base64'));
}
// 핑크 호피: 끊어진 고리(진한 호弧 2~3개) + 가운데 진핑크
function pinkLeo(id, w = 120, h = 100, base = C.hp, ring = C.bk, mid = C.hpD, sc = 1) {
  setSeed(11); let s = '';
  const pts = [[18, 18], [62, 10], [100, 30], [36, 56], [82, 64], [12, 88], [58, 94], [108, 86]];
  for (const [x, y] of pts) {
    const r = (9 + rnd() * 4) * sc, rot = rnd() * 360;
    s += `<ellipse cx="${x}" cy="${y}" rx="${r * .78}" ry="${r * .6}" fill="${mid}" transform="rotate(${rot} ${x} ${y})"/>`;
    const n = 2 + Math.round(rnd()); for (let k = 0; k < n; k++) {
      const a0 = rot + k * (360 / n) + 10, a1 = a0 + 360 / n - 55; const P = (a) => [x + Math.cos(a * Math.PI / 180) * r, y + Math.sin(a * Math.PI / 180) * r * .82];
      const [x0, y0] = P(a0), [x1, y1] = P(a1); s += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r * .82} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${ring}" stroke-width="${4.6 * sc}" stroke-linecap="round" fill="none"/>`;
    }
  }
  return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${base}"/>${s}</pattern>`;
}
// 글리터: 작은 점(흰·은·연핑크) + 반짝이 몇 개
function glitter(id, w = 90, h = 90, cols = ['#fff', '#ffe6f2', '#d9dbe4'], n = 70, op = .85) {
  setSeed(23); let s = '';
  for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = .8 + rnd() * 1.8; s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${cols[i % cols.length]}" opacity="${(op * (.4 + rnd() * .6)).toFixed(2)}"/>`; }
  return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}">${s}</pattern>`;
}
const twinkle = (x, y, r, fill = '#fff', st = C.ln, sw = 0) => `<path d="M${x} ${y - r} Q${x + r * .16} ${y - r * .16} ${x + r} ${y} Q${x + r * .16} ${y + r * .16} ${x} ${y + r} Q${x - r * .16} ${y + r * .16} ${x - r} ${y} Q${x - r * .16} ${y - r * .16} ${x} ${y - r}Z" fill="${fill}" ${sw ? `stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"` : ''}/>`;
const chrome = (id, a = 90) => `<linearGradient id="${id}" gradientTransform="rotate(${a} .5 .5)"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#dfe2ea"/><stop offset=".5" stop-color="#9aa0b0"/><stop offset=".62" stop-color="#e9ebf1"/><stop offset="1" stop-color="#a7acba"/></linearGradient>`;
const gloss = (id, c0, c1, c2) => `<radialGradient id="${id}" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="${c0}"/><stop offset=".55" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>`;
// 스티커 테두리 (흰 두께 w, 바깥 얇은 회핑크 선, 아래 그림자)
const stickerFilter = (w = 7) => `<filter id="stk" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
  <feGaussianBlur in="SourceAlpha" stdDeviation="${w}" result="b1"/><feComponentTransfer in="b1" result="m1"><feFuncA type="linear" slope="40" intercept="-2"/></feComponentTransfer>
  <feGaussianBlur in="SourceAlpha" stdDeviation="${w + 1.4}" result="b2"/><feComponentTransfer in="b2" result="m2"><feFuncA type="linear" slope="40" intercept="-1.6"/></feComponentTransfer>
  <feFlood flood-color="#fff"/><feComposite in2="m1" operator="in" result="wh"/>
  <feFlood flood-color="#d9a6bd"/><feComposite in2="m2" operator="in" result="edge"/>
  <feGaussianBlur in="m2" stdDeviation="5"/><feOffset dy="6" result="sh0"/><feFlood flood-color="#6a1a44" flood-opacity=".28"/><feComposite in2="sh0" operator="in" result="sh"/>
  <feMerge><feMergeNode in="sh"/><feMergeNode in="edge"/><feMergeNode in="wh"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
async function render(svg, out, size) {
  await sharp(Buffer.from(svg), { density: 72 * size / 512 * 2 }).resize(size, size).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(out);
}
module.exports = { C, rnd, setSeed, leoTile, pinkLeo, glitter, twinkle, chrome, gloss, stickerFilter, render };
