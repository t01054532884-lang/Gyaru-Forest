// 📸 방 사진 스티커 10개 → public/icons/ph-<이름>.webp (256 투명, 흰 스티커 테두리)
// node stickers.cjs <outDir> [이름...]
const L = require('./lib.cjs'), { C } = L, path = require('path');
const LW = 9, S = (w = LW) => `stroke="${C.ln}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const shine = (d, w = 10, op = .75) => `<path d="${d}" stroke="#fff" stroke-width="${w}" stroke-linecap="round" fill="none" opacity="${op}"/>`;
const HEART = 'M256 432 C 92 322, 66 204, 136 150 C 196 106, 244 136, 256 172 C 268 136, 316 106, 376 150 C 446 204, 420 322, 256 432Z';
const D = {};
D.heart = (leo) => `<defs>${L.gloss('g', '#ff8cc4', C.hp, C.hpD)}${L.glitter('gl')}<clipPath id="c"><path d="${HEART}"/></clipPath>
  <pattern id="leo" patternUnits="userSpaceOnUse" width="200" height="110" patternTransform="scale(.9) rotate(-28)"><image href="${leo}" width="200" height="110"/></pattern></defs>
  <path d="${HEART}" fill="url(#g)"/><g clip-path="url(#c)"><rect width="512" height="512" fill="url(#gl)"/>
    <g transform="rotate(-28 256 300)"><rect x="40" y="292" width="440" height="58" fill="url(#leo)"/><path d="M40 292 H480 M40 350 H480" ${S(6)}/><path d="M40 300 H480" stroke="#fff" stroke-width="3" opacity=".5"/></g>
    <path d="M256 432 C 160 370, 120 320, 110 270" stroke="${C.hpD}" stroke-width="22" fill="none" opacity=".35"/></g>
  <path d="${HEART}" fill="none" ${S()}/>
  ${shine('M150 200 Q160 166 196 158', 13)}${shine('M138 236 L140 230', 11)}
  ${L.twinkle(392, 132, 40, 'url(#sv)', C.ln, 6)}${L.twinkle(120, 380, 20, '#fff', C.ln, 5)}
  <defs>${L.chrome('sv', 60)}</defs>`;
D.sparkle = () => `<defs>${L.chrome('sv', 45)}${L.gloss('p', '#ff9fd0', C.hp, C.hpD)}${L.glitter('gl', 60, 60, ['#fff', '#ffd0e6'], 40)}</defs>
  ${L.twinkle(228, 268, 178, 'url(#sv)', C.ln, LW)}
  <path d="M228 98 L228 438 M58 268 L398 268" stroke="#fff" stroke-width="5" opacity=".7"/><path d="M228 268 L262 234 M228 268 L194 302" stroke="#8a8f9e" stroke-width="4" opacity=".5"/>
  ${L.twinkle(392, 126, 74, 'url(#p)', C.ln, LW)}<g>${L.twinkle(392, 126, 64, 'url(#gl)')}</g>
  ${L.twinkle(388, 392, 46, 'url(#p)', C.ln, 8)}
  <circle cx="116" cy="118" r="13" fill="${C.hp}" stroke="${C.ln}" stroke-width="6"/><circle cx="452" cy="262" r="10" fill="#fff" stroke="${C.ln}" stroke-width="5"/>
  ${shine('M200 170 Q214 150 222 128', 9)}`;
D.ribbon = (leo) => {
  const loopL = 'M256 252 C 196 150, 84 120, 74 196 C 66 262, 132 304, 256 266Z', loopR = 'M256 252 C 316 150, 428 120, 438 196 C 446 262, 380 304, 256 266Z';
  const inL = 'M248 254 C 208 196, 150 182, 142 212 C 136 238, 172 258, 248 260Z', inR = 'M264 254 C 304 196, 362 182, 370 212 C 376 238, 340 258, 264 260Z';
  const tL = 'M246 270 C 226 330, 196 380, 170 430 L 206 418 L 226 452 C 246 392, 262 330, 266 276Z', tR = 'M266 270 C 286 330, 316 380, 342 430 L 306 418 L 286 452 C 266 392, 250 330, 246 276Z';
  return `<defs><pattern id="leo" patternUnits="userSpaceOnUse" width="200" height="110" patternTransform="scale(1.15) rotate(-12)"><image href="${leo}" width="200" height="110"/></pattern>
    ${L.gloss('pk', '#ff9fd0', C.hp, '#a80c58')}<clipPath id="cl"><path d="${loopL}"/></clipPath><clipPath id="cr"><path d="${loopR}"/></clipPath></defs>
  <path d="${tL}" fill="url(#leo)" ${S()}/><path d="${tR}" fill="url(#leo)" ${S()}/>
  <path d="${loopL}" fill="url(#leo)"/><path d="${loopR}" fill="url(#leo)"/>
  <path d="${loopL}" fill="none" stroke="${C.hp}" stroke-width="26" clip-path="url(#cl)"/><path d="${loopR}" fill="none" stroke="${C.hp}" stroke-width="26" clip-path="url(#cr)"/>
  <path d="${inL}" fill="url(#pk)" ${S(6)}/><path d="${inR}" fill="url(#pk)" ${S(6)}/>
  <path d="${loopL}" fill="none" ${S()}/><path d="${loopR}" fill="none" ${S()}/>
  <path d="M120 170 Q150 150 186 162" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".6"/><path d="M326 162 Q362 150 392 170" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".6"/>
  <rect x="224" y="222" width="64" height="76" rx="24" fill="url(#leo)" ${S()}/><path d="M236 236 Q256 228 276 236" stroke="#fff" stroke-width="6" fill="none" opacity=".6" stroke-linecap="round"/>
  ${L.twinkle(438, 118, 30, '#fff', C.ln, 6)}`;
};
const starPath = (cx, cy, R, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * q).toFixed(1) + ' ' + (cy + Math.sin(a) * q).toFixed(1); } return d + 'Z'; };
D.star = () => `<defs>${L.chrome('sv', 35)}${L.gloss('pk', '#ff9fd0', C.hp, C.hpD)}${L.glitter('gl', 70, 70, ['#fff', '#ffe0f0', '#ffd6ea'], 60)}</defs>
  <path d="${starPath(256, 274, 198, 92)}" fill="url(#sv)" ${S(22)}/><path d="${starPath(256, 274, 198, 92)}" fill="url(#sv)" stroke="url(#sv)" stroke-width="10" stroke-linejoin="round"/>
  <path d="${starPath(256, 280, 128, 60)}" fill="url(#pk)" ${S(14)}/><path d="${starPath(256, 280, 128, 60)}" fill="url(#pk)" stroke="url(#pk)" stroke-width="5" stroke-linejoin="round"/><path d="${starPath(256, 280, 126, 58)}" fill="url(#gl)"/>
  ${shine('M214 196 Q226 176 240 166', 9)}${L.twinkle(410, 110, 30, '#fff', C.ln, 6)}${L.twinkle(98, 410, 22, C.hpL, C.ln, 5)}`;
D.flower = () => {
  const petal = 'M0 0 C -76 -40, -92 -142, -44 -178 C -22 -192, -4 -180, 0 -164 C 4 -180, 22 -192, 44 -178 C 92 -142, 76 -40, 0 0Z';
  let ps = ''; for (let i = 0; i < 5; i++) ps += `<g transform="translate(256 262) rotate(${i * 72 - 4})"><path d="${petal}" fill="url(#pt)" ${S()}/><path d="M0 -24 L0 -140 M-6 -40 Q -30 -90 -28 -130 M6 -40 Q 30 -90 28 -130" stroke="${C.hpD}" stroke-width="4" fill="none" opacity=".55" stroke-linecap="round"/><path d="M-50 -150 Q -46 -170 -30 -176" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".7"/></g>`;
  let pearls = ''; for (let i = 0; i < 9; i++) { const a = i * 40 * Math.PI / 180; pearls += `<circle cx="${(256 + Math.cos(a) * 42).toFixed(1)}" cy="${(262 + Math.sin(a) * 42).toFixed(1)}" r="9" fill="url(#sv)" stroke="${C.ln}" stroke-width="3"/>`; }
  return `<defs><radialGradient id="pt" gradientUnits="userSpaceOnUse" cx="256" cy="262" r="190"><stop offset=".15" stop-color="${C.hpD}"/><stop offset=".55" stop-color="${C.hp}"/><stop offset="1" stop-color="#ff7ab8"/></radialGradient>${L.chrome('sv', 40)}${L.gloss('gm', '#ffb8dc', C.hp, '#8c0a48')}</defs>
  ${ps}<circle cx="256" cy="262" r="56" fill="${C.bk}" ${S()}/>${pearls}<path d="${starPath(256, 262, 24, 12)}" fill="url(#gm)" stroke="${C.ln}" stroke-width="4" stroke-linejoin="round"/>
  ${L.twinkle(420, 420, 28, '#fff', C.ln, 6)}`;
};
D.lipstick = (leo) => `<defs>${L.chrome('sv', 0)}${L.gloss('pk', '#ff9fd0', C.hp, '#9c0b52')}<linearGradient id="bk" x1="0" x2="1"><stop offset="0" stop-color="#4a3a44"/><stop offset=".35" stop-color="${C.bk}"/><stop offset=".8" stop-color="#000"/><stop offset="1" stop-color="#3a2a33"/></linearGradient>
  <pattern id="leo" patternUnits="userSpaceOnUse" width="200" height="110" patternTransform="scale(.8)"><image href="${leo}" width="200" height="110"/></pattern></defs>
  <g transform="rotate(16 256 270)">
    <path d="M214 92 Q256 70 298 118 L298 238 L214 238Z" fill="url(#pk)" ${S()}/><path d="M228 116 Q236 100 252 96" stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none" opacity=".75"/><path d="M228 140 L228 226" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".45"/>
    <rect x="200" y="230" width="112" height="56" rx="6" fill="url(#sv)" ${S()}/><path d="M200 250 H312" stroke="#8a8f9e" stroke-width="3"/>
    <rect x="186" y="282" width="140" height="160" rx="14" fill="url(#bk)" ${S()}/>
    <rect x="186" y="330" width="140" height="56" fill="url(#leo)"/><path d="M186 330 H326 M186 386 H326" ${S(6)}/>
    <rect x="186" y="282" width="140" height="160" rx="14" fill="none" ${S()}/><path d="M204 300 L204 320 M204 398 L204 424" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".5"/>
  </g>${L.twinkle(118, 140, 34, '#fff', C.ln, 6)}${L.twinkle(410, 120, 20, C.hpL, C.ln, 5)}`;
D.bear = (leo) => `<defs><pattern id="leo" patternUnits="userSpaceOnUse" width="200" height="110" patternTransform="scale(1.05) rotate(8)"><image href="${leo}" width="200" height="110"/></pattern>${L.gloss('pk', '#ff9fd0', C.hp, C.hpD)}</defs>
  <ellipse cx="164" cy="372" rx="40" ry="34" fill="url(#leo)" ${S()} transform="rotate(-30 164 372)"/><ellipse cx="348" cy="372" rx="40" ry="34" fill="url(#leo)" ${S()} transform="rotate(30 348 372)"/>
  <path d="M170 330 Q160 440 222 452 L290 452 Q352 440 342 330 Q256 290 170 330Z" fill="url(#leo)" ${S()}/>
  <ellipse cx="214" cy="446" rx="44" ry="30" fill="url(#leo)" ${S()}/><ellipse cx="298" cy="446" rx="44" ry="30" fill="url(#leo)" ${S()}/>
  <ellipse cx="214" cy="450" rx="22" ry="15" fill="${C.hpL}" stroke="${C.ln}" stroke-width="4"/><ellipse cx="298" cy="450" rx="22" ry="15" fill="${C.hpL}" stroke="${C.ln}" stroke-width="4"/>
  <path d="M256 344 L256 424" stroke="${C.ln}" stroke-width="4" stroke-dasharray="8 7" opacity=".55"/>
  <circle cx="150" cy="110" r="50" fill="url(#leo)" ${S()}/><circle cx="362" cy="110" r="50" fill="url(#leo)" ${S()}/><circle cx="153" cy="114" r="27" fill="url(#pk)" stroke="${C.ln}" stroke-width="5"/><circle cx="359" cy="114" r="27" fill="url(#pk)" stroke="${C.ln}" stroke-width="5"/>
  <path d="M256 82 C 352 82, 392 140, 390 200 C 388 270, 330 312, 256 312 C 182 312, 124 270, 122 200 C 120 140, 160 82, 256 82Z" fill="url(#leo)" ${S()}/>
  <ellipse cx="256" cy="240" rx="58" ry="44" fill="#fbe3c6" stroke="${C.ln}" stroke-width="6"/>
  <path d="M236 222 Q256 212 276 222 Q272 240 256 244 Q240 240 236 222Z" fill="${C.bk}"/><path d="M256 244 L256 258 M240 266 Q256 276 272 266" stroke="${C.ln}" stroke-width="5" fill="none" stroke-linecap="round"/>
  <ellipse cx="200" cy="196" rx="17" ry="20" fill="${C.bk}"/><ellipse cx="312" cy="196" rx="17" ry="20" fill="${C.bk}"/><circle cx="206" cy="188" r="6" fill="#fff"/><circle cx="318" cy="188" r="6" fill="#fff"/><circle cx="196" cy="204" r="2.6" fill="#fff"/><circle cx="308" cy="204" r="2.6" fill="#fff"/>
  <ellipse cx="170" cy="240" rx="20" ry="11" fill="${C.hp}" opacity=".45"/><ellipse cx="342" cy="240" rx="20" ry="11" fill="${C.hp}" opacity=".45"/>
  <path d="M256 318 C 222 290, 178 300, 186 330 C 192 352, 230 344, 256 326 C 282 344, 320 352, 326 330 C 334 300, 290 290, 256 318Z" fill="url(#pk)" ${S(7)}/><circle cx="256" cy="322" r="15" fill="${C.hpD}" stroke="${C.ln}" stroke-width="6"/>
  <path d="M200 304 Q206 312 214 314" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".7"/>${L.twinkle(430, 220, 26, '#fff', C.ln, 6)}`;
D.crown = () => {
  const body = 'M94 368 Q256 326 418 368 L432 206 L356 282 L318 140 L256 246 L194 140 L156 282 L80 206 Z';
  return `<defs>${L.chrome('sv', 80)}${L.gloss('pk', '#ffb0d8', C.hp, '#8c0a48')}${L.glitter('gl', 60, 60, ['#fff', '#ffd6ea', '#fff'], 50)}<clipPath id="cb"><path d="${body}"/></clipPath></defs>
  <path d="${body}" fill="url(#sv)" ${S()}/><path d="${body}" fill="url(#gl)" opacity=".8"/>
  <g clip-path="url(#cb)"><path d="M120 330 Q256 296 392 330" stroke="#8a8f9e" stroke-width="4" fill="none" opacity=".6"/><path d="M210 190 L238 236 M300 190 L274 236" stroke="#fff" stroke-width="6" opacity=".6"/></g>
  <path d="M90 366 Q256 324 422 366 L414 418 Q256 380 98 418Z" fill="${C.bk}" ${S()}/>
  ${[150, 203, 256, 309, 362].map((x, i) => `<circle cx="${x}" cy="${(388 - Math.abs(x - 256) * .0 - (x === 256 ? 10 : (Math.abs(x - 256) < 60 ? 7 : 2))).toFixed(0)}" r="${i === 2 ? 15 : 11}" fill="${i % 2 ? 'url(#sv)' : 'url(#pk)'}" stroke="${C.ln}" stroke-width="4"/>`).join('')}
  ${[[80, 206], [194, 140], [318, 140], [432, 206]].map(([x, y]) => `<circle cx="${x}" cy="${y - 8}" r="19" fill="#fff" stroke="${C.ln}" stroke-width="6"/><circle cx="${x - 6}" cy="${y - 14}" r="6" fill="#fff" opacity=".9"/><circle cx="${x}" cy="${y - 8}" r="19" fill="url(#pearl)"/>`).join('')}
  <path d="M256 330 C 222 300, 214 262, 238 252 C 248 248, 254 254, 256 262 C 258 254, 264 248, 274 252 C 298 262, 290 300, 256 330Z" fill="url(#pk)" ${S(7)}/><path d="M236 268 Q240 258 248 258" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>
  <defs><radialGradient id="pearl" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#ffe6f2" stop-opacity=".4"/><stop offset="1" stop-color="#d8a8c0" stop-opacity=".7"/></radialGradient></defs>
  ${L.twinkle(440, 110, 28, '#fff', C.ln, 6)}`;
};
D.strawberry = () => {
  const berry = 'M256 444 C 150 404, 94 292, 118 212 C 138 152, 208 150, 256 176 C 304 150, 374 152, 394 212 C 418 292, 362 404, 256 444Z';
  L.setSeed(5); let seeds = ''; for (let y = 210; y < 430; y += 34) for (let x = 120 + ((y / 34) % 2) * 22; x < 400; x += 44) { const jx = x + L.rnd() * 8, jy = y + L.rnd() * 8; seeds += `<path d="M${jx} ${jy - 12} Q${jx + 8} ${jy} ${jx} ${jy + 9} Q${jx - 8} ${jy} ${jx} ${jy - 12}Z" fill="#ffe27a" stroke="#5e0624" stroke-width="3.5"/>`; }
  const leaf = (a) => `<path d="M0 0 C -18 -10, -26 -44, 0 -84 C 26 -44, 18 -10, 0 0Z" fill="url(#lf)" ${S(6)} transform="translate(256 178) rotate(${a})"/>`;
  return `<defs>${L.gloss('b', '#ff7aa6', '#f0175a', '#a00838')}<linearGradient id="lf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9be07a"/><stop offset="1" stop-color="#3f9a46"/></linearGradient><clipPath id="cb"><path d="${berry}"/></clipPath></defs>
  <path d="${berry}" fill="url(#b)"/><g clip-path="url(#cb)">${seeds}<path d="M256 444 C 330 410, 380 340, 388 270" stroke="#8c0a3a" stroke-width="30" fill="none" opacity=".25"/></g><path d="${berry}" fill="none" ${S()}/>
  ${[-110, -60, -10, 40, 100].map((a, i) => leaf(a * .9 + (i - 2) * 4)).join('')}<path d="M256 176 Q262 140 280 112" stroke="${C.ln}" stroke-width="22" stroke-linecap="round" fill="none"/><path d="M256 176 Q262 140 280 112" stroke="#5aaa4e" stroke-width="10" stroke-linecap="round" fill="none"/>
  ${shine('M152 238 Q160 210 184 200', 13)}${shine('M144 276 L146 270', 11)}${L.twinkle(408, 360, 26, '#fff', C.ln, 6)}`;
};
D.nail = (leo) => {
  const fingers = [[214, 304, -8, 146, 'url(#pk)'], [258, 296, -2, 172, 'url(#leoP)'], [302, 300, 5, 156, 'url(#bkN)'], [340, 318, 13, 116, 'url(#gnail)']];
  const nail = (len, fill, extra = '') => `<path d="M-18 ${-len + 40} L-18 ${-len - 6} L-11 ${-len - 46} Q0 ${-len - 52} 11 ${-len - 46} L18 ${-len - 6} L18 ${-len + 40} Q0 ${-len + 50} -18 ${-len + 40}Z" fill="${fill}" ${S(6)}/>${extra}<path d="M-9 ${-len - 30} L-10 ${-len + 20}" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>`;
  const finger = ([x, y, a, len, f], i) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-25" y="${-len}" width="50" height="${len + 40}" rx="25" fill="url(#sk)" ${S(7)}/><path d="M-10 ${-len * .45} Q0 ${-len * .45 + 5} 10 ${-len * .45}" stroke="#c98a78" stroke-width="3.5" fill="none" stroke-linecap="round"/>${nail(len, f, i === 2 ? `<path d="M-14 ${-len - 20} L14 ${-len - 20}" stroke="url(#sv)" stroke-width="10"/><path d="M-12 ${-len - 26} L12 ${-len - 26}" stroke="#fff" stroke-width="2" opacity=".6"/>` : i === 0 ? `<circle cx="0" cy="${-len - 18}" r="6" fill="url(#sv)" stroke="${C.ln}" stroke-width="2"/><circle cx="-5" cy="${-len + 2}" r="3.5" fill="#fff"/><circle cx="5" cy="${-len + 14}" r="3.5" fill="#fff"/>` : '')}</g>`;
  return `<defs>${L.gloss('pk', '#ff9fd0', C.hp, '#9c0b52')}${L.chrome('sv', 0)}<linearGradient id="sk" x1="0" x2="1"><stop offset="0" stop-color="#ffe9dc"/><stop offset="1" stop-color="#f6c7b0"/></linearGradient>
    ${L.pinkLeo('leoP', 60, 60, '#ff6fb0', C.bk, C.hpD, .55)}<linearGradient id="bkN" x1="0" x2="1"><stop offset="0" stop-color="#4a3a44"/><stop offset=".4" stop-color="${C.bk}"/><stop offset="1" stop-color="#000"/></linearGradient>
    ${L.glitter('gl2', 40, 40, ['#fff', '#ffd0e6', '#ff2d8a'], 40, 1)}<pattern id="gnail" patternUnits="userSpaceOnUse" width="40" height="40"><rect width="40" height="40" fill="#e7e9f0"/><rect width="40" height="40" fill="url(#gl2)"/></pattern></defs>
  <g transform="translate(204 384) rotate(-50)"><rect x="-24" y="-112" width="50" height="140" rx="25" fill="url(#sk)" ${S(7)}/>${nail(108, 'url(#pk)')}</g>
  <path d="M196 470 Q182 404 186 350 Q190 300 226 292 Q266 284 318 294 Q356 304 356 350 Q354 414 330 470Z" fill="url(#sk)" ${S(7)}/>
  ${fingers.map(finger).join('')}
  <clipPath id="hb"><path d="M196 470 Q182 404 186 350 Q190 300 226 292 Q266 284 318 294 Q356 304 356 350 Q354 414 330 470Z"/></clipPath><g clip-path="url(#hb)"><rect x="150" y="318" width="230" height="160" fill="url(#sk)"/></g>
  <path d="M196 470 Q182 404 186 350" fill="none" ${S(7)}/><path d="M356 350 Q354 414 330 470" fill="none" ${S(7)}/>
  <path d="M225 326 Q234 320 243 326" stroke="#d9a08c" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M269 326 Q278 320 287 326" stroke="#d9a08c" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M311 326 Q320 320 329 326" stroke="#d9a08c" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M222 470 L224 440 M304 470 L302 440" stroke="#d9a08c" stroke-width="4" stroke-linecap="round"/><path d="M196 330 Q200 308 220 300" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".6"/>
  <rect x="182" y="452" width="160" height="34" rx="12" fill="url(#pk)" ${S(7)}/>${[204, 238, 272, 306, 324].filter((x,i)=>i<4).map((x) => `<circle cx="${x}" cy="469" r="6" fill="url(#sv)" stroke="${C.ln}" stroke-width="2.5"/>`).join('')}
  ${L.twinkle(430, 120, 30, '#fff', C.ln, 6)}${L.twinkle(92, 200, 18, C.hpL, C.ln, 5)}`;
};
module.exports = { D };
if (require.main === module) (async () => {
  const [OUT, ...only] = process.argv.slice(2); const leo = await L.leoTile();
  for (const [name, fn] of Object.entries(D)) {
    if (only.length && !only.includes(name)) continue;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><defs>${L.stickerFilter(7)}</defs><g filter="url(#stk)">${fn(leo)}</g></svg>`;
    await L.render(svg, path.join(OUT, `ph-${name}.webp`), 256); console.log('ok', name);
  }
})();
