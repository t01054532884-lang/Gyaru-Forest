// 시범 한 벌 — 분홍 코르셋 · 프릴 층 치마 · 하트 초커 · 링 귀걸이 · 리본 통굽 (+ 미리보기용 맨살 몸통)
// 옛 1024×1536 좌표. mask(회색 = 옷 색이 곱해짐) / fixed(선·검정 레이스·금속·윤기)
// node outfit.cjs → ../doll/{body1,top-corset1,bottom-frill1,shoes-ribbon1}_{mask,fixed}.png, neck-choker1_fixed.png, acc-hoop_fixed.png
const path = require('path');
const { LN, P, mir, smooth, stroke, bez, svg, png, blur, f } = require('./lib.cjs');
const o = (n) => path.join(path.resolve(__dirname, '../doll'), n);
const defs0 = blur('b2', 2) + blur('b4', 4) + blur('b8', 8) + blur('b14', 14);
const line = (w, op = 1, c = LN) => `stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"`;
const sym = (R, t = 0.5) => { const a = smooth(R, false, t), b = smooth(R.map(mir).reverse(), false, t).replace(/^M[^C]*/, ''); return a + ' ' + b.trim() + ' Z'; }; // 오른쪽 반 → 거울로 닫힌 모양 (가운데 꺾임)
const both = (fn) => fn(false) + fn(true);
const M = (m, p) => (m ? mir(p) : p);
const BLACK = '#22101a';

// ── 미리보기용 맨살 몸통 (3팀 새 체형이 오면 바꿈) ──
const ARM = (m) => smooth([[556, 711], [604, 718], [640, 742], [668, 784], [692, 820], [716, 856], [640, 858], [628, 820], [620, 790]].map((p) => M(m, p)), true, 0.45);
const TORSO = sym([[511, 704], [533, 704], [556, 711], [604, 720], [622, 760], [628, 800], [622, 850], [612, 900], [622, 950], [640, 1000], [640, 1060], [630, 1120], [628, 1162], [534, 1162], [528, 1120], [511, 1112]], 0.45);
async function body1() {
  await png(svg(`<path d="${TORSO}" fill="#fff"/><path d="${ARM(0)}" fill="#fff"/><path d="${ARM(1)}" fill="#fff"/><g filter="url(#b8)"><path d="M486,706 Q511,730 536,706 L536,724 Q511,744 486,724 Z" fill="#c4c4c4"/><ellipse cx="560" cy="800" rx="40" ry="14" fill="#e4e4e4"/><ellipse cx="462" cy="800" rx="40" ry="14" fill="#e4e4e4"/></g>`, defs0), o('body1_mask.png'));
  const armL = (m) => smooth([[604, 718], [640, 742], [668, 784], [692, 820], [716, 856]].map((p) => M(m, p)));
  const armIn = (m) => smooth([[620, 790], [628, 820], [640, 858]].map((p) => M(m, p)));
  const thigh = (m) => smooth([[640, 1060], [630, 1120], [628, 1162]].map((p) => M(m, p))) + smooth([[534, 1162], [530, 1130], [520, 1114]].map((p) => M(m, p))).replace('M', ' M');
  const sh = (m) => smooth([[533, 704], [556, 711], [604, 718]].map((p) => M(m, p)));
  await png(svg(both((m) => `<path d="${armL(m)}" ${line(3.4)}/><path d="${armIn(m)}" ${line(3)}/><path d="${sh(m)}" ${line(3.2)}/><path d="${thigh(m)}" ${line(3.2)}/>`) + `<path d="M500,742 Q511,748 522,742" ${line(2, 0.5)}/>`, defs0), o('body1_fixed.png'));
}

// ── 코르셋 ──
const CORSET = sym([[511, 796], [523, 779], [540, 766], [562, 761], [586, 765], [610, 775], [630, 788], [631, 830], [622, 880], [616, 912], [624, 952], [636, 994], [604, 1006], [560, 1016], [511, 1030]], 0.5);
async function corset() {
  const clip = `<clipPath id="cc"><path d="${CORSET}"/></clipPath>`;
  const cyl = `<linearGradient id="cy" x1="380" x2="642" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#000" stop-opacity=".38"/><stop offset=".22" stop-color="#000" stop-opacity=".05"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset=".78" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient>`;
  const bones = [-92, -52, 52, 92].map((dx) => { const x = 511 + dx; return `M${x * 1 + dx * 0.04},${800 - Math.abs(dx) * 0.25 + 12} C${x - dx * 0.03},880 ${x - dx * 0.06},940 ${x + dx * 0.05},${1012 - Math.abs(dx) * 0.3}`; });
  const bust = both((m) => `<ellipse cx="${M(m, [566, 0])[0]}" cy="790" rx="34" ry="14" fill="#fff" opacity=".7" filter="url(#b8)"/>`);
  const boneShade = bones.map((d) => `<path d="${d}" stroke="#000" stroke-opacity=".16" stroke-width="12" fill="none" filter="url(#b4)"/>`).join('');
  await png(svg(`<g clip-path="url(#cc)"><rect width="1024" height="1536" fill="#ececec"/><rect width="1024" height="1536" fill="url(#cy)"/>${boneShade}${bust}<path d="M380,975 L642,975 L642,1040 L380,1040 Z" fill="#000" opacity=".12" filter="url(#b8)"/></g>`, defs0 + clip + cyl), o('top-corset1_mask.png'));
  // fixed: 가운데 검정 레이스업 판 + 분홍 끈 X + 금색 구멍 · 위 검정 레이스 · 끈 · 뼈대 선 · 외곽선
  const panel = `M488,804 L534,804 L527,1018 L495,1018 Z`;
  let laces = '', eyes = '';
  for (let y = 818, i = 0; y < 1000; y += 26, i++) {
    const w = 15 - (y - 818) * 0.025;
    laces += `<path d="M${f(511 - w)},${y} L${f(511 + w)},${y + 26}" stroke="#ff5fa2" stroke-width="4" stroke-linecap="round"/><path d="M${f(511 + w)},${y} L${f(511 - w)},${y + 26}" stroke="#ff8fc0" stroke-width="4" stroke-linecap="round"/>`;
    eyes += `<circle cx="${f(511 - w)}" cy="${y}" r="3.2" fill="#e8c27a" stroke="#7a5420" stroke-width="1"/><circle cx="${f(511 + w)}" cy="${y}" r="3.2" fill="#e8c27a" stroke="#7a5420" stroke-width="1"/>`;
  }
  const bow = `<path d="M511,1000 C496,990 488,1004 498,1010 Z M511,1000 C526,990 534,1004 524,1010 Z" fill="#ff5fa2" stroke="${LN}" stroke-width="1.5"/><path d="M509,1002 L502,1022 M513,1002 L520,1022" stroke="#ff5fa2" stroke-width="3.5" stroke-linecap="round"/>`;
  // 윗단 검정 레이스: 목선 따라 띠 + 작은 반원 무늬
  const neckR = bez([511, 796], [530, 772], [566, 756], [630, 788], 16);
  const neckPts = [...neckR.map(mir).reverse(), ...neckR.slice(1)];
  const lace = `<path d="${smooth(neckPts)}" stroke="${BLACK}" stroke-width="9" fill="none" stroke-linecap="round"/>` + neckPts.filter((p, i) => i % 2 === 0).map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y - 5)}" r="4.6" fill="none" stroke="${BLACK}" stroke-width="2.4"/>`).join('');
  // 끈: 컵 꼭대기 → 어깨
  const straps = both((m) => `<path d="${smooth([[562, 762], [566, 736], [570, 714]].map((p) => M(m, p)))}" stroke="${BLACK}" stroke-width="5.5" fill="none" stroke-linecap="round"/>`);
  const boneLines = bones.map((d) => `<path d="${d}" ${line(1.6, 0.45)}/>`).join('');
  // 아랫단 검정 테두리
  const hemR = bez([511, 1030], [560, 1016], [604, 1006], [636, 994], 10), hem = [...hemR.map(mir).reverse(), ...hemR.slice(1)];
  const hemL = `<path d="${smooth(hem)}" stroke="${BLACK}" stroke-width="6" fill="none"/>`;
  // 어깨 검정 프릴 (팔 위쪽)
  const ruffle = (m) => { const c = M(m, [656, 790]), rot = m ? -50 : 50; let sc = '', hl = ''; for (let i = 0; i < 6; i++) { const x = -34 + i * 13.6; sc += `<path d="M${f(x - 8)},2 Q${f(x)},${i % 2 ? 26 : 22} ${f(x + 8)},2 Z"/>`; hl += `<path d="M${f(x - 3)},6 Q${f(x)},14 ${f(x + 2)},18" stroke="#6e4e60" stroke-width="2" fill="none"/>`; } return `<g transform="translate(${c[0]} ${c[1]}) rotate(${rot})"><g fill="${BLACK}" stroke="${LN}" stroke-width="2" stroke-linejoin="round">${sc}<path d="M-40,-4 Q0,-12 40,-4 L40,6 Q0,0 -40,6 Z"/></g>${hl}</g>`; };
  await png(svg(`<g clip-path="url(#cc)">${boneLines}<path d="${panel}" fill="${BLACK}"/>${laces}${eyes}${hemL}</g>${bow}<path d="${CORSET}" ${line(3.2)}/>${lace}${straps}${ruffle(0)}${ruffle(1)}`, defs0 + clip), o('top-corset1_fixed.png'));
}

// ── 프릴 층 치마 (분홍 2단 + 검정 레이스 단) ──
function tier(y0, y1, xTop, xBot, wav, folds) {
  const top = [[511, y0], [xTop, y0 - 2]];
  const hemPts = []; const n = folds * 2;
  for (let i = 0; i <= n; i++) { const t = i / n, x = xBot - t * (xBot - (1022 - xBot)); hemPts.push([x, y1 + (i % 2 ? wav : -wav * 0.3) + 6 * Math.sin(t * Math.PI)]); }
  const d = `M${P([1022 - xTop, y0 - 2])} Q511,${y0 + 6} ${P([xTop, y0 - 2])} L${P([xBot + 4, y1 - 8])} ` + smooth(hemPts, false, 0.5).replace(/^M/, 'L') + ` Z`;
  const foldX = hemPts.filter((p, i) => i % 2 === 1).map((p) => p[0]);
  return { d, foldX, hemPts, y0, y1, xTop };
}
async function skirt() {
  const T3 = tier(1060, 1114, 640, 680, 7, 13), T2 = tier(1026, 1094, 636, 690, 9, 11), T1 = tier(990, 1052, 628, 670, 9, 10);
  const shade = (T, id, base) => {
    const folds = T.foldX.map((x) => { const xt = 511 + (x - 511) * (T.xTop - 511) / (690 - 511) * 0.95; return `<path d="M${f(xt)},${T.y0} L${f(x)},${T.y1}" stroke="#000" stroke-opacity=".2" stroke-width="9" filter="url(#b4)"/>`; }).join('');
    const lights = T.foldX.map((x, i) => { const xt = 511 + (x - 511) * 0.85; return i % 2 ? '' : `<path d="M${f(xt + 10)},${T.y0 + 6} L${f(x + 14)},${T.y1 - 6}" stroke="#fff" stroke-opacity=".5" stroke-width="7" filter="url(#b4)"/>`; }).join('');
    return `<clipPath id="${id}"><path d="${T.d}"/></clipPath><g clip-path="url(#${id})"><rect width="1024" height="1536" fill="${base}"/>${folds}${lights}<rect x="0" y="${T.y0 - 4}" width="1024" height="16" fill="#000" opacity=".2" filter="url(#b4)"/></g>`;
  };
  const laceDots = T3.hemPts.map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y - 5)}" r="5" fill="none" stroke="#555" stroke-width="2"/>`).join('');
  await png(svg(`<path d="${T3.d}" fill="#262626"/>${laceDots}` + shade(T2, 's2', '#e2e2e2') + shade(T1, 's1', '#f0f0f0'), defs0), o('bottom-frill1_mask.png'));
  const foldL = (T) => T.foldX.map((x) => { const xt = 511 + (x - 511) * 0.86; return `<path d="M${f(xt)},${T.y0 + 14} Q${f((xt + x) / 2)},${(T.y0 + T.y1) / 2} ${f(x)},${T.y1 - 2}" ${line(1.6, 0.45)}/>`; }).join('');
  const hide = (id, Ts) => `<mask id="${id}"><rect width="1024" height="1536" fill="#fff"/>${Ts.map((T) => `<path d="${T.d}" fill="#000"/>`).join('')}</mask>`;
  await png(svg(`<g mask="url(#h3)"><g clip-path="url(#k3)">${foldL(T3)}</g><path d="${T3.d}" ${line(3)}/></g><g mask="url(#h2)"><g clip-path="url(#k2)">${foldL(T2)}</g><path d="${T2.d}" ${line(3)}/></g><g clip-path="url(#k1)">${foldL(T1)}</g><path d="${T1.d}" ${line(3)}/>`,
    defs0 + `<clipPath id="k3"><path d="${T3.d}"/></clipPath><clipPath id="k2"><path d="${T2.d}"/></clipPath><clipPath id="k1"><path d="${T1.d}"/></clipPath>` + hide('h3', [T2, T1]) + hide('h2', [T1])), o('bottom-frill1_fixed.png'));
  // mask 위에 fixed 가 오므로 T2/T1 은 mask 로 칠하고, 검정 단(T3)은 fixed 에 — 단 순서: T3(뒤) → T2 → T1. fixed 의 T2·T1 선은 mask 위라 OK, T3 는 mask 아래에 그려져야 → mask 에서 T3 자리 안 칠함
}

// ── 리본 통굽 (검정 앞코 + 분홍 높은 굽 + 분홍 리본) ──
async function shoes() {
  // 오른발 가운데 x 592 · 왼발은 거울
  const upper = (m) => smooth([[550, 1282], [636, 1282], [640, 1330], [660, 1366], [662, 1398], [522, 1398], [524, 1366], [546, 1330]].map((p) => M(m, p)), true, 0.4);
  const sole = (m) => smooth([[520, 1392], [664, 1392], [674, 1420], [672, 1480], [514, 1480], [510, 1420]].map((p) => M(m, p)), true, 0.25);
  const bowS = (m) => { const c = M(m, [593, 1318]); return `<g transform="translate(${c[0]} ${c[1]})"><path d="M0,0 C-14,-20 -42,-18 -40,2 C-38,18 -14,14 0,0 Z M0,0 C14,-20 42,-18 40,2 C38,18 14,14 0,0 Z" fill="#fff" /><path d="M-3,3 L-14,30 L-6,28 L0,10 L6,28 L14,30 L3,3 Z" fill="#fff"/></g>`; };
  // mask: 분홍 부분(굽·리본) — 흰 = 옷 색
  await png(svg(both((m) => `<clipPath id="so${m ? 1 : 0}"><path d="${sole(m)}"/></clipPath><g clip-path="url(#so${m ? 1 : 0})"><rect width="1024" height="1536" fill="#ececec"/><rect x="0" y="1460" width="1024" height="30" fill="#000" opacity=".28" filter="url(#b4)"/><rect x="0" y="1392" width="1024" height="14" fill="#fff" filter="url(#b4)"/><rect x="0" y="1428" width="1024" height="6" fill="#fff" opacity=".6" filter="url(#b2)"/></g>${bowS(m)}`), defs0), o('shoes-ribbon1_mask.png'));
  const bowLine = (m) => { const c = M(m, [593, 1318]); return `<g transform="translate(${c[0]} ${c[1]})"><path d="M-3,3 L-14,30 L-6,28 L0,10 L6,28 L14,30 L3,3 Z" fill="#ff4f98" ${line(2.2).replace('fill="none"', '')}/><path d="M0,0 C-14,-20 -42,-18 -40,2 C-38,18 -14,14 0,0 Z M0,0 C14,-20 42,-18 40,2 C38,18 14,14 0,0 Z" fill="#ff4f98" ${line(2.6).replace('fill="none"', '')}/><path d="M-36,4 Q-24,10 -8,4 M8,4 Q24,10 36,4" stroke="#c22a6e" stroke-width="3" fill="none" opacity=".7"/><ellipse cx="0" cy="1" rx="6" ry="7" fill="#ff8fbf" stroke="${LN}" stroke-width="2"/><path d="M-30,-6 Q-20,-12 -10,-6 M10,-6 Q20,-12 30,-6" stroke="#fff" stroke-width="2.5" opacity=".7" fill="none"/></g>`; };
  await png(svg(both((m) => `<path d="${upper(m)}" fill="${BLACK}"/><path d="${smooth([[560, 1292], [556, 1330], [542, 1368]].map((p) => M(m, p)))}" stroke="#6a4a5c" stroke-width="6" fill="none" opacity=".8" filter="url(#b2)"/><ellipse cx="${M(m, [600, 0])[0]}" cy="1374" rx="40" ry="10" fill="#7a5a6c" opacity=".6" filter="url(#b4)"/><path d="${upper(m)}" ${line(3.2)}/><path d="M${P(M(m, [548, 1290]))} Q${P(M(m, [593, 1298]))} ${P(M(m, [638, 1290]))}" stroke="#5a3a4a" stroke-width="2" fill="none"/><path d="${sole(m)}" ${line(3.2)}/><path d="M${P(M(m, [512, 1440]))} L${P(M(m, [672, 1440]))}" ${line(1.6, 0.4)}/>${bowLine(m)}`), defs0), o('shoes-ribbon1_fixed.png'));
}

// ── 하트 초커 (머리 묶음에 넣어 같이 줄임 — 새 목은 머리 레이어) ──
async function choker() {
  const band = `M486,692 Q511,700 536,692 L537,708 Q511,716 485,708 Z`;
  const heart = (cx, cy, s) => `M${cx},${cy + 9 * s} C${cx - 14 * s},${cy - 1 * s} ${cx - 12 * s},${cy - 12 * s} ${cx - 5 * s},${cy - 12 * s} C${cx - 1 * s},${cy - 12 * s} ${cx},${cy - 8 * s} ${cx},${cy - 6 * s} C${cx},${cy - 8 * s} ${cx + 1 * s},${cy - 12 * s} ${cx + 5 * s},${cy - 12 * s} C${cx + 12 * s},${cy - 12 * s} ${cx + 14 * s},${cy - 1 * s} ${cx},${cy + 9 * s} Z`;
  const gold = `<linearGradient id="gd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".5" stop-color="#e2b25a"/><stop offset="1" stop-color="#a87428"/></linearGradient>`;
  await png(svg(`<path d="${band}" fill="${BLACK}" ${line(2.4).replace('fill="none"', '')}/><path d="M490,697 Q511,704 532,697" stroke="#6a4a5c" stroke-width="2" fill="none"/><circle cx="511" cy="712" r="3" fill="url(#gd)"/><path d="${heart(511, 724, 1.25)}" fill="url(#gd)" stroke="${LN}" stroke-width="1.8"/><path d="${heart(511, 724, 0.85)}" fill="#ff4f98"/><ellipse cx="506" cy="717" rx="3" ry="2" fill="#fff" opacity=".85"/>`, gold), o('neck-choker1_fixed.png'));
}

// ── 링 귀걸이 (금색, 귓불에서) ──
async function hoops() {
  const gold = `<linearGradient id="gh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c0"/><stop offset=".45" stop-color="#e6b85e"/><stop offset="1" stop-color="#9c6a22"/></linearGradient>`;
  const ring = (cx, cy) => `<ellipse cx="${cx}" cy="${cy}" rx="19" ry="23" fill="none" stroke="${LN}" stroke-width="9"/><ellipse cx="${cx}" cy="${cy}" rx="19" ry="23" fill="none" stroke="url(#gh)" stroke-width="5.5"/><path d="M${cx - 14},${cy - 10} A19,23 0 0 1 ${cx - 4},${cy - 21}" stroke="#fff" stroke-width="2.2" fill="none" opacity=".9"/>`;
  await png(svg(ring(706, 590) + ring(316, 590), gold), o('acc-hoop_fixed.png'));
}

if (require.main === module) (async () => { await body1(); await corset(); await skirt(); await shoes(); await choker(); await hoops(); console.log('outfit ok'); })();
