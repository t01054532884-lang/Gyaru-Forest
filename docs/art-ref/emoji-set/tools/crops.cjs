// 🌼 가든 작물 10종 → public/icons/item-<id>.webp (+ -shiny) 128 투명, 기존 item-tulip·hibiscus 화풍(갈색 외곽선·그라데이션·잎)
// 밤 배경 작은 뱃지용으로 얇은 크림색 테두리. 새싹은 e-sprout.webp (96, e-* 규칙)
// node crops.cjs <outDir> [id...]
const L = require('./lib.cjs'), path = require('path'), sharp = require('sharp');
const OL = '#5a2e1a', S = (w = 9) => `stroke="${OL}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const rg = (id, a, b, c, cx = .4, cy = .35) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r=".85"><stop offset="0" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;
const lg = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const LEAF = `${lg('lf', '#a8e07a', '#3f8f3a', 1, 1)}`;
const leaf = (x, y, rot, len = 120, w = 52) => `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M0 0 C ${w} ${-len * .2}, ${w * .8} ${-len * .8}, 0 ${-len} C ${-w * .8} ${-len * .8}, ${-w} ${-len * .2}, 0 0Z" fill="url(#lf)" ${S(8)}/><path d="M0 -6 Q4 ${-len * .5} 0 ${-len + 14}" stroke="#2f6e2c" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/><path d="M${-w * .3} ${-len * .35} Q${-w * .45} ${-len * .6} ${-w * .2} ${-len * .8}" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".45"/></g>`;
const shineDot = (x, y, r = 14) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .7}" fill="#fff" opacity=".7"/>`;
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i, i * 360 / n)).join('');
const D = {
  daisy: () => `<defs>${LEAF}${lg('pt', '#ffffff', '#e9e4f2')}${rg('ct', '#fff1a0', '#ffcc2e', '#e09a10')}</defs>
    ${leaf(330, 440, 40, 130)}${leaf(300, 450, 75, 110)}
    <g transform="translate(240 236)">${ring(16, (i, a) => `<ellipse cx="0" cy="-112" rx="27" ry="78" fill="url(#pt)" ${S(7)} transform="rotate(${a + 11})"/>`)}${ring(16, (i, a) => `<ellipse cx="0" cy="-104" rx="24" ry="70" fill="url(#pt)" ${S(6)} transform="rotate(${a})"/>`)}
    <circle r="62" fill="url(#ct)" ${S(8)}/>${ring(14, (i, a) => `<circle cx="${Math.cos(a * Math.PI / 180) * 36}" cy="${Math.sin(a * Math.PI / 180) * 36}" r="5" fill="#c98208" opacity=".6"/>`)}${shineDot(-20, -24, 14)}</g>`,
  mint: () => `<defs>${lg('lf', '#b8f0a0', '#2f9a5a', 1, 1)}</defs>
    <path d="M250 470 Q258 300 256 110" stroke="${OL}" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M250 470 Q258 300 256 110" stroke="#5aa84e" stroke-width="9" fill="none" stroke-linecap="round"/>
    ${[[380, 88, 1], [300, 104, .86], [210, 116, .7], [130, 120, .56]].map(([y, w, k], i) => [-1, 1].map((sd) => { const len = 150 * k + 30, wd = 64 * k + 20, sx = 256 + sd * 6;
      return `<g transform="translate(${sx} ${y}) rotate(${sd * (64 - i * 6)})"><path d="M0 0 C ${wd} -16, ${wd * .9} ${-len * .75}, 0 ${-len} C ${-wd * .9} ${-len * .75}, ${-wd} -16, 0 0Z" fill="url(#lf)" ${S(8)}/>${[.25, .45, .65].map((t) => `<path d="M0 ${-len * t} L${wd * .5} ${-len * t + 16} M0 ${-len * t} L${-wd * .5} ${-len * t + 16}" stroke="#2a7a46" stroke-width="4" opacity=".6"/>`).join('')}<path d="M0 -4 L0 ${-len + 12}" stroke="#2a7a46" stroke-width="5" opacity=".7"/></g>`; }).join('')).join('')}
    <path d="M232 92 Q256 40 280 92" fill="#9ce08a" ${S(8)}/>`,
  rose: () => `<defs>${LEAF}${rg('r', '#ff6a80', '#e0203f', '#9a0c24')}${rg('r2', '#ff8a9a', '#f0304e', '#b0102e', .5, .2)}</defs>
    ${leaf(340, 420, 60, 130)}${leaf(170, 430, -60, 120)}
    <path d="M116 250 C 100 170, 170 110, 256 112 C 342 110, 412 170, 396 250 C 386 350, 330 410, 256 412 C 182 410, 126 350, 116 250Z" fill="url(#r)" ${S()}/>
    <path d="M150 250 C 160 330, 210 370, 256 372 C 302 370, 352 330, 362 250 C 330 300, 290 310, 256 300 C 222 310, 182 300, 150 250Z" fill="url(#r2)" ${S(7)}/>
    <path d="M170 200 C 190 150, 230 136, 256 140 C 300 140, 340 168, 344 214 C 330 262, 290 276, 256 272 C 214 268, 178 246, 170 200Z" fill="url(#r2)" ${S(7)}/>
    <path d="M210 214 C 214 180, 240 166, 262 170 C 292 176, 304 204, 296 226 C 280 248, 246 250, 228 236 C 214 224, 222 204, 244 200 C 262 198, 272 212, 264 222" fill="none" ${S(7)}/>
    ${shineDot(176, 188, 16)}<path d="M150 300 Q170 340 210 360" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity=".35"/>`,
  lavender: () => { const stalk = (x0, y0, x1, y1, n) => { let s = `<path d="M${x0} ${y0} Q${(x0 + x1) / 2} ${(y0 + y1) / 2 + 20} ${x1} ${y1}" stroke="${OL}" stroke-width="18" fill="none" stroke-linecap="round"/><path d="M${x0} ${y0} Q${(x0 + x1) / 2} ${(y0 + y1) / 2 + 20} ${x1} ${y1}" stroke="#6aa85a" stroke-width="7" fill="none" stroke-linecap="round"/>`;
      for (let i = 0; i < n; i++) { const t = i / (n - 1), x = x1 + (x0 - x1) * t * .55, y = y1 + (y0 - y1) * t * .55, w = 24 - t * 4; s += `<ellipse cx="${x - 14}" cy="${y}" rx="${w}" ry="17" fill="url(#lv)" ${S(6)} transform="rotate(-30 ${x - 14} ${y})"/><ellipse cx="${x + 14}" cy="${y}" rx="${w}" ry="17" fill="url(#lv)" ${S(6)} transform="rotate(30 ${x + 14} ${y})"/>`; }
      return s + `<ellipse cx="${x1}" cy="${y1 - 10}" rx="16" ry="22" fill="url(#lv)" ${S(6)}/>`; };
    return `<defs>${LEAF}${rg('lv', '#e2c8ff', '#a070e0', '#6a3cb0')}</defs>${leaf(230, 470, -30, 120, 34)}${leaf(290, 470, 30, 120, 34)}${stalk(232, 470, 150, 90, 7)}${stalk(282, 470, 372, 110, 7)}${stalk(256, 470, 262, 60, 8)}
      <path d="M200 420 Q256 450 316 420 L310 456 Q256 480 206 456Z" fill="#ff5aa8" ${S(7)}/>`; },
  aloe: () => { const sp = (rot, len, w, c) => `<g transform="translate(256 440) rotate(${rot})"><path d="M${-w} 0 C ${-w} ${-len * .5}, ${-w * .3} ${-len * .85}, 0 ${-len} C ${w * .3} ${-len * .85}, ${w} ${-len * .5}, ${w} 0Z" fill="url(#${c})" ${S(8)}/>${[.2, .4, .6, .78].map((t) => `<path d="M${w * (1 - t) + 2} ${-len * t} l10 -4 -6 10Z M${-w * (1 - t) - 2} ${-len * t} l-10 -4 6 10Z" fill="${OL}"/>`).join('')}${[.3, .5, .7].map((t, i) => `<ellipse cx="${(i - 1) * w * .3}" cy="${-len * t}" rx="5" ry="3" fill="#fff" opacity=".6"/>`).join('')}</g>`;
    return `<defs>${lg('a1', '#b6ecc0', '#3d9a6c', 1, 1)}${lg('a2', '#9ad8ae', '#2e7e58', 1, 1)}</defs>${sp(-62, 230, 40, 'a2')}${sp(62, 230, 40, 'a2')}${sp(-32, 300, 46, 'a1')}${sp(32, 300, 46, 'a1')}${sp(0, 360, 52, 'a1')}
      <ellipse cx="256" cy="446" rx="110" ry="26" fill="#a0683e" ${S(8)}/>`; },
  sakura: () => { const p = 'M0 0 C -60 -30, -70 -110, -30 -136 C -14 -146, -4 -138, 0 -124 C 4 -138, 14 -146, 30 -136 C 70 -110, 60 -30, 0 0Z';
    return `<defs>${LEAF}${rg('sk', '#fff4f8', '#ffc4dc', '#f08ab4', .5, .9)}</defs>
      <path d="M60 470 Q150 400 260 330 Q340 280 440 240" stroke="${OL}" stroke-width="30" fill="none" stroke-linecap="round"/><path d="M60 470 Q150 400 260 330 Q340 280 440 240" stroke="#8a5434" stroke-width="16" fill="none" stroke-linecap="round"/>
      ${leaf(400, 260, 60, 90, 36)}<ellipse cx="420" cy="196" rx="26" ry="36" fill="url(#sk)" ${S(7)} transform="rotate(30 420 196)"/>
      <g transform="translate(236 226)">${ring(5, (i, a) => `<path d="${p}" fill="url(#sk)" ${S(8)} transform="rotate(${a})"/>`)}${ring(5, (i, a) => `<path d="M0 -20 L0 -70" stroke="#f05a98" stroke-width="5" stroke-linecap="round" transform="rotate(${a + 36})"/><circle cx="0" cy="-74" r="7" fill="#ffd84d" stroke="${OL}" stroke-width="2.5" transform="rotate(${a + 36})"/>`)}<circle r="20" fill="#f05a98" ${S(5)}/></g>`; },
  cherry: () => `<defs>${LEAF}${rg('c', '#ff6a7a', '#d8102e', '#7a0418')}</defs><g transform="translate(256 300) scale(.86) translate(-256 -250)">
    <path d="M300 70 Q240 160 170 300 M300 70 Q330 180 340 320" stroke="${OL}" stroke-width="20" fill="none" stroke-linecap="round"/><path d="M300 70 Q240 160 170 300 M300 70 Q330 180 340 320" stroke="#6aa84e" stroke-width="8" fill="none" stroke-linecap="round"/>
    ${leaf(300, 76, 70, 120, 46)}
    <path d="M170 280 C 110 270, 76 320, 84 370 C 92 430, 150 456, 196 440 C 250 420, 260 360, 236 316 C 220 290, 196 282, 170 280Z" fill="url(#c)" ${S()}/>
    <path d="M340 300 C 280 290, 250 340, 258 390 C 266 450, 324 470, 370 454 C 424 434, 434 374, 410 330 C 394 304, 366 302, 340 300Z" fill="url(#c)" ${S()}/>
    ${shineDot(130, 336, 18)}${shineDot(300, 356, 18)}</g>`,
  sunflower: () => `<defs>${LEAF}${rg('pt', '#fff3a0', '#ffcf2a', '#f09a0a', .5, .9)}${rg('sd', '#9a5a2a', '#6a3a1a', '#3a1e0c')}</defs>
    ${leaf(340, 450, 50, 130)}${leaf(176, 456, -50, 110)}
    <g transform="translate(250 230)">${ring(18, (i, a) => `<path d="M0 -60 C 26 -100, 22 -160, 0 -180 C -22 -160, -26 -100, 0 -60Z" fill="url(#pt)" ${S(7)} transform="rotate(${a + 10})"/>`)}${ring(18, (i, a) => `<path d="M0 -60 C 22 -96, 20 -146, 0 -164 C -20 -146, -22 -96, 0 -60Z" fill="url(#pt)" ${S(6)} transform="rotate(${a})"/>`)}
    <circle r="80" fill="url(#sd)" ${S(9)}/>${Array.from({ length: 40 }, (_, i) => { const r = Math.sqrt(i / 40) * 66, a = i * 137.5 * Math.PI / 180; return `<circle cx="${(Math.cos(a) * r).toFixed(1)}" cy="${(Math.sin(a) * r).toFixed(1)}" r="5" fill="#2a1408" opacity=".6"/>`; }).join('')}${shineDot(-26, -30, 14)}</g>`,
  greentea: () => `<defs>${lg('lf', '#9fe07a', '#2a7a34', 1, 1)}${lg('lf2', '#c6f0a0', '#4aa040', 1, 1)}</defs>
    <path d="M256 470 Q250 320 262 160" stroke="${OL}" stroke-width="20" fill="none" stroke-linecap="round"/><path d="M256 470 Q250 320 262 160" stroke="#6a8a3a" stroke-width="8" fill="none" stroke-linecap="round"/>
    ${[[254, 380, -60, 170, 70], [258, 330, 58, 180, 72], [258, 250, -40, 150, 60], [262, 210, 36, 140, 56]].map(([x, y, r, len, w]) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0 C ${w} -20, ${w * .7} ${-len * .8}, 0 ${-len} C ${-w * .7} ${-len * .8}, ${-w} -20, 0 0Z" fill="url(#lf)" ${S(8)}/><path d="M0 -6 L0 ${-len + 12}" stroke="#1e5a26" stroke-width="5" opacity=".7"/>${[.3, .5, .7].map((t) => `<path d="M0 ${-len * t} Q${w * .35} ${-len * t - 6} ${w * .55} ${-len * t - 24} M0 ${-len * t} Q${-w * .35} ${-len * t - 6} ${-w * .55} ${-len * t - 24}" stroke="#1e5a26" stroke-width="3" fill="none" opacity=".5"/>`).join('')}<path d="M${-w * .3} ${-len * .3} Q${-w * .4} ${-len * .55} ${-w * .15} ${-len * .75}" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity=".5"/></g>`).join('')}
    <path d="M262 168 C 290 120, 280 70, 262 50 C 244 70, 234 120, 262 168Z" fill="url(#lf2)" ${S(8)}/>`,
  hydrangea: () => { L.setSeed(9); const fl = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${L.rnd() * 90})">${ring(4, (i, a) => `<path d="M0 0 C -22 -10, -24 -40, 0 -46 C 24 -40, 22 -10, 0 0Z" fill="url(#${c})" ${S(5)} transform="rotate(${a})"/>`)}<circle r="6" fill="#fff6a8" stroke="${OL}" stroke-width="2"/></g>`;
    const pts = []; for (let i = 0; i < 15; i++) { const a = i * 137.5 * Math.PI / 180, r = Math.sqrt(i / 15) * 112; pts.push([250 + Math.cos(a) * r, 220 + Math.sin(a) * r * .86]); }
    pts.sort((p, q) => p[1] - q[1]);
    return `<defs>${LEAF}${rg('h1', '#e4eeff', '#8fb0ff', '#5a6ee0', .5, .3)}${rg('h2', '#f2e2ff', '#b896ff', '#7c5ad8', .5, .3)}</defs>${leaf(320, 400, 50, 140, 60)}${leaf(186, 404, -50, 130, 56)}
      <circle cx="250" cy="226" r="118" fill="#6a78d0"/>${pts.map(([x, y], i) => fl(x, y, 1.45, i % 3 ? 'h1' : 'h2')).join('')}${shineDot(180, 140, 16)}`; },
};
const sprout = () => `<defs>${L.gloss('sp', '#c6f5a0', '#5ac24e', '#2e8a3a')}</defs>
  <path d="M110 452 Q256 330 402 452Z" fill="#a8703e" stroke="#2a0f1c" stroke-width="24" stroke-linejoin="round"/>
  <path d="M256 440 Q252 330 258 250" stroke="#2a0f1c" stroke-width="44" stroke-linecap="round" fill="none"/><path d="M256 440 Q252 330 258 250" stroke="#5ac24e" stroke-width="18" stroke-linecap="round" fill="none"/>
  <path d="M258 262 C 220 150, 120 120, 70 170 C 100 250, 200 280, 258 262Z" fill="url(#sp)" stroke="#2a0f1c" stroke-width="24" stroke-linejoin="round"/>
  <path d="M258 262 C 300 150, 400 110, 446 160 C 420 240, 320 280, 258 262Z" fill="url(#sp)" stroke="#2a0f1c" stroke-width="24" stroke-linejoin="round"/>
  <path d="M120 176 Q160 160 196 180" stroke="#fff" stroke-width="14" stroke-linecap="round" fill="none" opacity=".8"/>`;
const halo = (w) => `<filter id="hl" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${w}"/><feComponentTransfer result="m"><feFuncA type="linear" slope="40" intercept="-2"/></feComponentTransfer><feFlood flood-color="#fff4e6"/><feComposite in2="m" operator="in" result="wh"/><feMerge><feMergeNode in="wh"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
const gold = `<defs><radialGradient id="gd" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#fffbe0"/><stop offset=".5" stop-color="#ffe066"/><stop offset="1" stop-color="#f0a818"/></radialGradient></defs>${L.twinkle(84, 110, 54, 'url(#gd)', OL, 6)}${L.twinkle(440, 400, 46, 'url(#gd)', OL, 6)}${L.twinkle(450, 110, 30, 'url(#gd)', OL, 5)}${L.twinkle(70, 300, 26, 'url(#gd)', OL, 5)}`;
(async () => {
  const [OUT, ...only] = process.argv.slice(2);
  for (const [id, fn] of Object.entries(D)) {
    if (only.length && !only.includes(id)) continue;
    for (const sh of [false, true]) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 20 472 472" width="472" height="472"><defs>${halo(7)}</defs><g filter="url(#hl)">${fn()}${sh ? gold : ''}</g></svg>`;
      await sharp(Buffer.from(svg), { density: 72 * 128 / 472 * 2 }).resize(128, 128).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(path.join(OUT, `item-${id}${sh ? '-shiny' : ''}.webp`));
    }
    console.log('ok', id);
  }
  if (!only.length || only.includes('sprout')) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-44 -44 600 600" width="600" height="600"><defs>${L.stickerFilter(22)}</defs><g filter="url(#stk)">${sprout()}</g></svg>`;
    await L.render(svg, path.join(OUT, 'e-sprout.webp'), 96); console.log('ok sprout');
  }
})();
