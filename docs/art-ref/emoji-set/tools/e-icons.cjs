// 💬 글 속 작은 그림 → public/icons/e-<이름>.webp (96 투명). 16~20px로 줄여도 보이게: 굵은 외곽선·적은 색·흰 테두리
// node e-icons.cjs <outDir> [이름...]
const L = require('./lib.cjs'), { C } = L, path = require('path');
const S = (w = 24) => `stroke="${C.ln}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const hi = (d, w = 16) => `<path d="${d}" stroke="#fff" stroke-width="${w}" stroke-linecap="round" fill="none" opacity=".85"/>`;
const G = `${L.gloss('pk', '#ff8cc4', C.hp, '#b0105e')}${L.chrome('sv', 60)}`;
const starPath = (cx, cy, R, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * q).toFixed(1) + ' ' + (cy + Math.sin(a) * q).toFixed(1); } return d + 'Z'; };
const tw = (x, y, r, f, w = 18) => L.twinkle(x, y, r, f, C.ln, w);
const face = (eyes, mouth) => `<defs><linearGradient id="hr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset="1" stop-color="#f0b84a"/></linearGradient></defs>
  <path d="M256 60 C 120 60, 64 170, 70 280 C 74 360, 90 430, 120 460 L 392 460 C 422 430, 438 360, 442 280 C 448 170, 392 60, 256 60Z" fill="url(#hr)" ${S()}/>
  <ellipse cx="256" cy="290" rx="150" ry="146" fill="#ffe1cf" ${S()}/>
  <path d="M106 250 C 120 150, 200 120, 256 150 C 312 120, 392 150, 406 250 C 360 200, 300 196, 256 214 C 212 196, 152 200, 106 250Z" fill="url(#hr)" ${S(20)}/>
  ${eyes}<ellipse cx="166" cy="340" rx="30" ry="18" fill="${C.hp}" opacity=".5"/><ellipse cx="346" cy="340" rx="30" ry="18" fill="${C.hp}" opacity=".5"/>${mouth}`;
const eyeOpen = (x) => `<ellipse cx="${x}" cy="292" rx="24" ry="30" fill="${C.bk}"/><circle cx="${x + 8}" cy="282" r="9" fill="#fff"/><path d="M${x - 34} 262 Q${x} 246 ${x + 36} 266 M${x + 30} 262 L${x + 44} 252" stroke="${C.bk}" stroke-width="12" stroke-linecap="round" fill="none"/>`;
const eyeHappy = (x) => `<path d="M${x - 30} 300 Q${x} 262 ${x + 30} 300" stroke="${C.bk}" stroke-width="16" stroke-linecap="round" fill="none"/>`;
const D = {
  sparkle: () => `<defs>${G}</defs>${tw(232, 278, 178, 'url(#pk)', 26)}${hi('M206 190 Q218 168 226 140', 14)}${tw(392, 122, 76, '#fff', 20)}${tw(404, 400, 44, '#fff', 16)}`,
  ribbon: () => `<defs>${G}</defs>
    <path d="M236 280 L168 440 L212 426 L234 462 L272 292Z" fill="url(#pk)" ${S()}/><path d="M276 280 L344 440 L300 426 L278 462 L240 292Z" fill="url(#pk)" ${S()}/>
    <path d="M256 260 C 190 140, 64 120, 62 214 C 60 300, 150 320, 256 282Z M256 260 C 322 140, 448 120, 450 214 C 452 300, 362 320, 256 282Z" fill="url(#pk)" ${S()}/>
    <path d="M226 258 C 196 214, 150 200, 140 226 M286 258 C 316 214, 362 200, 372 226" stroke="#ff9fd0" stroke-width="12" fill="none" stroke-linecap="round" opacity=".8"/>
    <rect x="216" y="226" width="80" height="88" rx="30" fill="${C.bk}" ${S()}/>${hi('M108 180 Q132 160 160 166', 14)}<path d="M236 248 Q252 240 268 246" stroke="#fff" stroke-width="10" stroke-linecap="round" fill="none" opacity=".6"/>`,
  star: () => `<defs>${G}</defs><path d="${starPath(256, 280, 200, 96)}" fill="url(#pk)" ${S(30)}/><path d="${starPath(256, 280, 200, 96)}" fill="url(#pk)" stroke="url(#pk)" stroke-width="6" stroke-linejoin="round"/>${hi('M210 210 Q222 186 236 172', 16)}${tw(420, 110, 40, '#fff', 14)}`,
  flower: () => { const p = 'M0 0 C -84 -44, -100 -150, -48 -186 C -24 -200, -4 -188, 0 -170 C 4 -188, 24 -200, 48 -186 C 100 -150, 84 -44, 0 0Z'; let s = ''; for (let i = 0; i < 5; i++) s += `<path d="${p}" fill="url(#pk)" ${S(22)} transform="translate(256 266) rotate(${i * 72})"/>`;
    return `<defs>${G}</defs>${s}<circle cx="256" cy="266" r="62" fill="#ffd84d" ${S(22)}/><circle cx="240" cy="250" r="16" fill="#fff" opacity=".8"/>`; },
  pencil: () => `<defs>${G}</defs><g transform="rotate(45 256 256)"><path d="M200 70 H312 V360 H200Z" fill="url(#pk)" ${S()}/><path d="M237 74 V356 M275 74 V356" stroke="${C.hpD}" stroke-width="10"/>
    <path d="M200 360 L256 470 L312 360Z" fill="#ffd8a8" ${S()}/><path d="M236 420 L256 470 L276 420Z" fill="${C.bk}" ${S(14)}/>
    <rect x="194" y="28" width="124" height="60" rx="14" fill="url(#sv)" ${S()}/><path d="M200 30 Q256 -30 312 30Z" fill="${C.hpL}" ${S()}/></g>`,
  save: () => `<defs>${G}</defs><path d="M84 96 Q84 72 108 72 H360 L436 148 V404 Q436 428 412 428 H108 Q84 428 84 404Z" fill="url(#pk)" ${S()}/>
    <rect x="164" y="72" width="170" height="110" rx="10" fill="url(#sv)" ${S(20)}/><rect x="280" y="94" width="30" height="66" rx="6" fill="${C.bk}"/>
    <rect x="134" y="248" width="244" height="180" rx="16" fill="#fff" ${S(20)}/><path d="M256 386 C 214 360, 200 330, 216 314 C 230 302, 248 308, 256 322 C 264 308, 282 302, 296 314 C 312 330, 298 360, 256 386Z" fill="${C.hp}" ${S(12)}/>`,
  memo: () => `<defs>${G}</defs><rect x="96" y="96" width="320" height="364" rx="26" fill="#fff" ${S()}/><path d="M96 168 V122 Q96 96 122 96 H390 Q416 96 416 122 V168Z" fill="url(#pk)" ${S()}/>
    ${[150, 220, 290, 360].map((x) => `<rect x="${x - 12}" y="56" width="24" height="76" rx="12" fill="url(#sv)" ${S(14)}/>`).join('')}
    <path d="M146 240 H366 M146 302 H366 M146 364 H296" stroke="#e8a8c6" stroke-width="18" stroke-linecap="round"/>`,
  check: () => `<defs>${G}</defs><rect x="68" y="68" width="376" height="376" rx="96" fill="url(#pk)" ${S()}/><path d="M150 262 L228 340 L372 180" stroke="${C.ln}" stroke-width="76" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M150 262 L228 340 L372 180" stroke="#fff" stroke-width="40" stroke-linecap="round" stroke-linejoin="round" fill="none"/>${hi('M120 160 Q130 124 166 116', 16)}`,
  warning: () => `<defs><linearGradient id="y" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe680"/><stop offset="1" stop-color="#ffb21e"/></linearGradient></defs><path d="M256 62 L462 432 H50Z" fill="url(#y)" ${S(34)}/><path d="M256 62 L462 432 H50Z" fill="url(#y)" stroke="url(#y)" stroke-width="6" stroke-linejoin="round"/>
    <path d="M256 180 L256 316" stroke="${C.bk}" stroke-width="50" stroke-linecap="round"/><circle cx="256" cy="384" r="28" fill="${C.bk}"/>`,
  crown: () => `<defs>${G}</defs><path d="M86 400 L64 168 L170 266 L256 104 L342 266 L448 168 L426 400Z" fill="url(#pk)" ${S()}/><rect x="80" y="380" width="352" height="66" rx="20" fill="${C.bk}" ${S()}/>
    ${[[64, 168], [256, 104], [448, 168]].map(([x, y]) => `<circle cx="${x}" cy="${y - 10}" r="34" fill="#fff" ${S(18)}/>`).join('')}<circle cx="256" cy="412" r="20" fill="url(#sv)"/><circle cx="170" cy="412" r="14" fill="url(#sv)"/><circle cx="342" cy="412" r="14" fill="url(#sv)"/>${hi('M120 330 L110 230', 14)}`,
  letter: () => `<defs>${G}</defs><rect x="56" y="118" width="400" height="290" rx="30" fill="#fff" ${S()}/><path d="M66 134 L256 290 L446 134" stroke="${C.ln}" stroke-width="24" fill="none" stroke-linejoin="round"/><path d="M70 396 L200 250 M442 396 L312 250" stroke="#e8a8c6" stroke-width="14" stroke-linecap="round"/>
    <path d="M256 352 C 196 314, 180 270, 204 248 C 222 232, 246 240, 256 258 C 266 240, 290 232, 308 248 C 332 270, 316 314, 256 352Z" fill="url(#pk)" ${S(18)}/>`,
  clothes: () => `<defs>${G}</defs><path d="M196 60 L210 140 Q256 164 302 140 L316 60 L350 70 L338 160 Q384 220 372 270 L444 448 Q256 488 68 448 L140 270 Q128 220 174 160 L162 70Z" fill="url(#pk)" ${S()}/>
    <path d="M140 270 Q256 300 372 270 L376 300 Q256 334 136 300Z" fill="${C.bk}" ${S(16)}/><circle cx="256" cy="302" r="18" fill="url(#sv)" ${S(8)}/>${hi('M120 420 L170 300', 14)}`,
  lip: () => `<defs>${G}</defs><path d="M40 252 C 100 170, 170 130, 222 172 Q256 196 290 172 C 342 130, 412 170, 472 252 C 412 372, 336 410, 256 410 C 176 410, 100 372, 40 252Z" fill="url(#pk)" ${S()}/>
    <path d="M50 254 Q150 300 256 270 Q362 300 462 254" stroke="${C.ln}" stroke-width="20" fill="none" stroke-linecap="round"/>${hi('M170 330 Q220 356 270 352', 18)}${hi('M150 200 Q180 182 206 194', 12)}`,
  nail: () => `<defs>${G}${L.glitter('gl', 60, 60, ['#fff', '#ffd0e6'], 40, 1)}</defs><rect x="196" y="40" width="120" height="170" rx="26" fill="${C.bk}" ${S()}/><rect x="182" y="196" width="148" height="34" rx="10" fill="url(#sv)" ${S(18)}/>
    <path d="M150 300 Q150 232 210 230 H302 Q362 232 362 300 V420 Q362 466 316 466 H196 Q150 466 150 420Z" fill="url(#pk)" ${S()}/><path d="M150 300 Q150 232 210 230 H302 Q362 232 362 300 V420 Q362 466 316 466 H196 Q150 466 150 420Z" fill="url(#gl)"/>${hi('M188 300 L188 410', 18)}<path d="M224 70 L224 180" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".4"/>`,
  moon: () => `<defs><radialGradient id="m" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#fff6c8"/><stop offset="1" stop-color="#ffc94a"/></radialGradient></defs><path d="M330 60 C 200 70, 110 170, 110 290 C 110 400, 200 470, 300 466 C 370 462, 420 430, 446 384 C 300 400, 210 300, 240 190 C 256 130, 290 86, 330 60Z" fill="url(#m)" ${S()}/>${hi('M170 230 Q180 180 210 150', 16)}${tw(400, 170, 48, C.hpL, 16)}`,
  drop: () => `<defs><radialGradient id="w" cx=".35" cy=".55" r=".8"><stop offset="0" stop-color="#d6f1ff"/><stop offset=".6" stop-color="#6ec6ff"/><stop offset="1" stop-color="#2f8fe0"/></radialGradient></defs><path d="M256 50 C 300 140, 410 250, 410 330 C 410 418, 342 470, 256 470 C 170 470, 102 418, 102 330 C 102 250, 212 140, 256 50Z" fill="url(#w)" ${S()}/>${hi('M170 330 Q172 270 210 230', 20)}`,
  coffee: () => `<defs>${G}</defs><path d="M130 150 H382 L346 462 H166Z" fill="#fff" ${S()}/><rect x="104" y="104" width="304" height="62" rx="20" fill="#fff" ${S()}/><path d="M180 60 H332 L352 104 H160Z" fill="#fff" ${S(20)}/>
    <path d="M146 256 H366 L354 370 H158Z" fill="url(#pk)" ${S(20)}/><path d="M256 340 C 222 320, 214 296, 228 284 C 240 276, 252 282, 256 292 C 260 282, 272 276, 284 284 C 298 296, 290 320, 256 340Z" fill="#fff"/>`,
  frame: () => `<defs>${G}<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd6ea"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><rect x="60" y="80" width="392" height="352" rx="30" fill="url(#pk)" ${S()}/><rect x="124" y="144" width="264" height="224" rx="10" fill="url(#sky)" ${S(18)}/>
    <path d="M130 362 L210 262 L262 318 L304 276 L382 362Z" fill="${C.hpD}" stroke="${C.ln}" stroke-width="12" stroke-linejoin="round"/><circle cx="320" cy="200" r="26" fill="#ffd84d" stroke="${C.ln}" stroke-width="10"/>${[[60, 80], [452, 80], [60, 432], [452, 432]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="16" fill="url(#sv)" ${S(10)}/>`).join('')}`,
  trophy: () => `<defs><linearGradient id="au" x1="0" x2="1"><stop offset="0" stop-color="#ffe07a"/><stop offset=".45" stop-color="#ffc52e"/><stop offset="1" stop-color="#d98c10"/></linearGradient>${G}</defs>
    <path d="M140 120 C 50 120, 50 250, 160 262 M372 120 C 462 120, 462 250, 352 262" stroke="${C.ln}" stroke-width="54" fill="none" stroke-linecap="round"/><path d="M140 120 C 50 120, 50 250, 160 262 M372 120 C 462 120, 462 250, 352 262" stroke="url(#au)" stroke-width="18" fill="none" stroke-linecap="round"/>
    <path d="M126 70 H386 V160 C 386 260, 320 316, 256 316 C 192 316, 126 260, 126 160Z" fill="url(#au)" ${S()}/><path d="M226 312 H286 L298 380 H214Z" fill="url(#au)" ${S(20)}/><rect x="150" y="380" width="212" height="76" rx="16" fill="url(#pk)" ${S()}/>
    <path d="${starPath(256, 182, 60, 28)}" fill="#fff" stroke="${C.ln}" stroke-width="10" stroke-linejoin="round"/>${hi('M168 110 L168 180', 16)}`,
  party: () => `<defs>${G}</defs><path d="M60 460 L170 186 L330 346Z" fill="url(#pk)" ${S()}/><path d="M118 316 L202 400 M90 390 L134 432" stroke="${C.bk}" stroke-width="26" stroke-linecap="round"/>
    <path d="M222 210 Q240 120 320 120 M290 282 Q380 270 410 200" stroke="${C.ln}" stroke-width="40" fill="none" stroke-linecap="round"/><path d="M222 210 Q240 120 320 120 M290 282 Q380 270 410 200" stroke="#ffd84d" stroke-width="16" fill="none" stroke-linecap="round"/>
    ${tw(380, 90, 46, '#fff', 14)}<circle cx="440" cy="300" r="26" fill="${C.hp}" ${S(14)}/><circle cx="240" cy="70" r="22" fill="#6ec6ff" ${S(12)}/><rect x="400" y="390" width="40" height="40" rx="6" fill="#ffd84d" ${S(12)} transform="rotate(20 420 410)"/>`,
  palette: () => `<defs>${G}</defs><path d="M256 60 C 400 60, 470 160, 460 260 C 452 330, 380 330, 360 370 C 344 410, 380 452, 320 462 C 160 488, 52 380, 56 250 C 60 140, 150 60, 256 60Z" fill="#fff4e6" ${S()}/><ellipse cx="330" cy="392" rx="34" ry="28" fill="#fff" ${S(18)} opacity="0"/>
    ${[[160, 180, C.hp], [256, 136, C.bk], [356, 176, '#ffd84d'], [150, 300, '#6ec6ff'], [240, 380, 'url(#sv)']].map(([x, y, f]) => `<circle cx="${x}" cy="${y}" r="40" fill="${f}" ${S(16)}/>`).join('')}<ellipse cx="370" cy="290" rx="30" ry="24" fill="none" ${S(16)}/>`,
  'face-basic': () => face(eyeOpen(196) + eyeOpen(316), `<path d="M222 372 Q256 396 290 372" stroke="${C.hpD}" stroke-width="16" stroke-linecap="round" fill="none"/>`),
  'face-smile': () => face(eyeHappy(196) + eyeHappy(316), `<path d="M206 356 Q256 360 306 356 Q300 420 256 422 Q212 420 206 356Z" fill="${C.hpD}" ${S(14)}/><path d="M226 398 Q256 384 286 398 Q270 418 256 418 Q242 418 226 398Z" fill="#ff8cc4"/>`),
  'face-wink': () => face(eyeOpen(196) + `<path d="M286 296 Q316 276 346 296" stroke="${C.bk}" stroke-width="16" stroke-linecap="round" fill="none"/>`, `<path d="M222 370 Q256 394 290 370" stroke="${C.hpD}" stroke-width="16" stroke-linecap="round" fill="none"/><path d="M262 384 Q276 414 294 392" fill="${C.hp}" ${S(10)}/>${tw(400, 230, 30, C.hp, 10)}`),
  wave: () => { const f = [[196, 250, -14, 150], [248, 236, -4, 172], [300, 244, 6, 160], [346, 270, 16, 124]];
    return `<defs>${G}<linearGradient id="sk" x1="0" x2="1"><stop offset="0" stop-color="#ffe9dc"/><stop offset="1" stop-color="#f6c7b0"/></linearGradient></defs><g transform="rotate(-14 256 300)">
    ${f.map(([x, y, a, l]) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-28" y="${-l}" width="56" height="${l + 60}" rx="28" fill="url(#sk)" ${S(20)}/><path d="M-18 ${-l + 46} V${-l + 4} Q0 ${-l - 30} 18 ${-l + 4} V${-l + 46} Q0 ${-l + 56} -18 ${-l + 46}Z" fill="${C.hp}" ${S(10)}/></g>`).join('')}
    <g transform="translate(150 340) rotate(-56)"><rect x="-28" y="-120" width="58" height="150" rx="29" fill="url(#sk)" ${S(20)}/></g>
    <path d="M158 460 Q140 360 160 300 Q180 250 240 246 Q320 244 352 270 Q380 300 370 370 Q360 430 330 470Z" fill="url(#sk)" ${S(20)}/><clipPath id="hc"><path d="M158 460 Q140 360 160 300 Q180 250 240 246 Q320 244 352 270 Q380 300 370 370 Q360 430 330 470Z"/></clipPath><rect x="150" y="262" width="230" height="220" fill="url(#sk)" clip-path="url(#hc)"/></g>
    <path d="M60 170 Q40 230 60 290 M100 150 Q76 230 100 310" stroke="${C.hp}" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M440 110 Q470 160 460 220" stroke="${C.hp}" stroke-width="22" fill="none" stroke-linecap="round"/>`; },
  bouquet: () => { const fl = (x, y, r, c) => { const p = `M0 0 C ${-r * .9} ${-r * .3}, ${-r * .8} ${-r * 1.2}, 0 ${-r * .9} C ${r * .8} ${-r * 1.2}, ${r * .9} ${-r * .3}, 0 0Z`; let s = ''; for (let i = 0; i < 5; i++) s += `<path d="${p}" fill="${c}" ${S(14)} transform="translate(${x} ${y}) rotate(${i * 72})"/>`; return s + `<circle cx="${x}" cy="${y}" r="${r * .3}" fill="#ffd84d" ${S(10)}/>`; };
    return `<defs>${G}</defs><path d="M140 170 L80 110 M370 170 L440 120" stroke="#3f9a46" stroke-width="0"/><ellipse cx="150" cy="200" rx="40" ry="70" fill="#6fcf6a" ${S(16)} transform="rotate(-40 150 200)"/><ellipse cx="366" cy="200" rx="40" ry="70" fill="#6fcf6a" ${S(16)} transform="rotate(40 366 200)"/>
    ${fl(190, 170, 86, 'url(#pk)')}${fl(330, 170, 86, C.hpL)}${fl(260, 110, 80, '#fff')}
    <path d="M130 230 L382 230 L280 470 L232 470Z" fill="${C.bk}" ${S()}/><path d="M184 340 Q256 380 328 340 L312 380 Q256 410 200 380Z" fill="url(#pk)" ${S(14)}/><path d="M256 370 L216 440 M256 370 L296 440" stroke="${C.hp}" stroke-width="22" stroke-linecap="round"/>`; },
  testtube: () => `<defs>${G}</defs><g transform="rotate(30 256 256)"><path d="M196 70 H316 V380 C 316 430, 290 462, 256 462 C 222 462, 196 430, 196 380Z" fill="#f3f6ff" ${S()}/>
    <path d="M196 250 Q256 228 316 250 V380 C 316 430, 290 462, 256 462 C 222 462, 196 430, 196 380Z" fill="url(#pk)" ${S(18)}/><circle cx="240" cy="330" r="16" fill="#fff" opacity=".8"/><circle cx="278" cy="390" r="11" fill="#fff" opacity=".8"/>
    <rect x="176" y="46" width="160" height="50" rx="18" fill="url(#sv)" ${S(20)}/><path d="M216 120 V230" stroke="#fff" stroke-width="16" stroke-linecap="round" opacity=".9"/></g>${tw(100, 150, 40, C.hpL, 14)}<circle cx="420" cy="120" r="20" fill="#fff" ${S(12)}/>`,
  note: () => `<defs>${G}</defs><path d="M220 360 V90 L380 60 V160 L260 184 V380" fill="none" stroke="${C.ln}" stroke-width="60" stroke-linejoin="round"/><path d="M220 360 V90 L380 60 V160 L260 184 V380" fill="none" stroke="${C.hp}" stroke-width="22" stroke-linejoin="round"/>
    <ellipse cx="180" cy="390" rx="90" ry="70" fill="url(#pk)" ${S()} transform="rotate(-20 180 390)"/>${hi('M130 370 Q150 340 184 336', 14)}`,
  notes: () => `<defs>${G}</defs><path d="M150 380 V130 L400 80 V330" fill="none" stroke="${C.ln}" stroke-width="56" stroke-linejoin="round"/><path d="M150 380 V130 L400 80 V330" fill="none" stroke="${C.bk}" stroke-width="22" stroke-linejoin="round"/><path d="M150 186 L400 136" stroke="${C.ln}" stroke-width="60"/><path d="M150 186 L400 136" stroke="${C.bk}" stroke-width="26"/>
    <ellipse cx="112" cy="398" rx="72" ry="56" fill="url(#pk)" ${S()} transform="rotate(-20 112 398)"/><ellipse cx="362" cy="350" rx="72" ry="56" fill="url(#pk)" ${S()} transform="rotate(-20 362 350)"/>${hi('M74 384 Q90 360 116 356', 12)}${hi('M324 336 Q340 312 366 308', 12)}`,
};
(async () => {
  const [OUT, ...only] = process.argv.slice(2);
  for (const [name, fn] of Object.entries(D)) {
    if (only.length && !only.includes(name)) continue;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 552 552" width="552" height="552"><defs>${L.stickerFilter(11)}</defs><g filter="url(#stk)">${fn()}</g></svg>`;
    await L.render(svg, path.join(OUT, `e-${name}.webp`), 96); console.log('ok', name);
  }
})();
module.exports = { D };
