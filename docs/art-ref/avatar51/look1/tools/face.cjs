// 시범 한 벌 — 새 얼굴형(갸름·뾰족 턱)·귀·목 + 반쯤 감긴 눈·윙 아이라인 + 가는 눈썹
// node face.cjs → ../doll/head_{mask,fixed}.png, eyes_{white,clip,fixed,skin}.png, brows_fixed.png, iris.json
const path = require('path');
const { LN, P, mir, smooth, stroke, bez, svg, png, blur } = require('./lib.cjs');
const OUT = path.resolve(__dirname, '../doll'); require('fs').mkdirSync(OUT, { recursive: true });
const o = (n) => path.join(OUT, n);

// ── 얼굴 윤곽 (오른쪽 절반을 그리고 거울) ──
const RH = [[511, 190], [596, 192], [668, 226], [698, 300], [703, 380], [699, 452], [690, 512], [676, 560], [652, 600], [618, 632], [574, 658], [532, 676], [511, 684]];
const halfR = smooth(RH, false, 0.5), halfL = smooth(RH.map(mir).reverse(), false, 0.5).replace(/^M[^C]*/, '');
const face = halfR + ' ' + halfL.trim() + ' Z';
// 귀 (작게, 눈 높이)
const EAR = [[692, 500], [706, 492], [722, 496], [730, 514], [727, 536], [717, 554], [703, 566], [688, 570]];
const ear = (m) => { const p = m ? EAR.map(mir) : EAR; return smooth(p, false, 0.55) + ' Z'; };
const earIn = (m) => { const p = [[701, 510], [713, 506], [720, 518], [717, 534], [709, 546], [701, 550]]; return smooth(m ? p.map(mir) : p); };
// 목 (가늘게)
const neck = `M489,628 C491,668 489,704 480,742 L542,742 C533,704 531,668 533,628 Z`;

const headClip = `<mask id="hc"><path d="${face}" fill="#fff"/><path d="${ear(0)}" fill="#fff"/><path d="${ear(1)}" fill="#fff"/><path d="${neck}" fill="#fff"/></mask>`;
const defs = headClip + blur('b4', 4) + blur('b8', 8) + blur('b14', 14) + blur('b2', 2);

async function head() {
  // mask: 흰 바탕(피부색이 곱해짐) + 회색 음영
  const shade = [
    // 목: 턱 아래 그림자 (진하게)
    `<path d="M480,660 L542,660 L542,712 C522,722 500,722 480,712 Z" fill="#b4b4b4" filter="url(#b8)"/>`,
    `<path d="M486,680 L486,742 M536,680 L536,742" stroke="#d4d4d4" stroke-width="10" filter="url(#b4)"/>`,
    `<path d="${face}" fill="#fff"/>`,
    // 볼·턱 옆 음영 (윤곽 안쪽)
    `<path d="${face}" fill="none" stroke="#dcdcdc" stroke-width="34" filter="url(#b14)"/>`,
    // 앞머리 아래 그늘 (이마)
    `<path d="M330,470 C400,486 460,484 511,484 C562,484 622,486 692,470 L692,440 L330,440 Z" fill="#dddddd" filter="url(#b8)"/>`,
    // 귀 안쪽
    `<path d="${earIn(0)}" stroke="#c8c8c8" stroke-width="9" fill="none" filter="url(#b2)"/><path d="${earIn(1)}" stroke="#c8c8c8" stroke-width="9" fill="none" filter="url(#b2)"/>`,
    // 눈 둘레 살짝
    `<ellipse cx="606" cy="500" rx="66" ry="30" fill="#ececec" filter="url(#b8)"/><ellipse cx="416" cy="500" rx="66" ry="30" fill="#ececec" filter="url(#b8)"/>`,
  ].join('');
  await png(svg(`<g mask="url(#hc)"><rect width="1024" height="1536" fill="#fff"/>${shade}</g>`, defs), o('head_mask.png'));
  // fixed: 선 + 볼 윤기
  const lineW = (w) => `stroke="${LN}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"`, line = lineW(3.4);
  const neckLines = `<path d="M490,672 C490,696 488,714 482,736" ${line} opacity=".85"/><path d="M532,672 C532,696 534,714 540,736" ${line} opacity=".85"/>`;
  const fadeNeck = `<linearGradient id="nf" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="nm"><rect y="600" width="1024" height="150" fill="url(#nf)"/></mask>`;
  const gloss = `<ellipse cx="511" cy="652" rx="10" ry="5" fill="#fff" opacity=".2" filter="url(#b2)"/>`;
  await png(svg(`<g mask="url(#hc)">${gloss}</g><path d="${ear(0)}" ${line}/><path d="${ear(1)}" ${line}/><path d="${earIn(0)}" ${lineW(2.4)} opacity=".8"/><path d="${earIn(1)}" ${lineW(2.4)} opacity=".8"/><path d="${face}" ${line}/><g mask="url(#nm)">${neckLines}</g>`, defs + fadeNeck), o('head_fixed.png'));
}

// ── 눈 (오른쪽 눈을 그리고 거울) ──
// 반쯤 감긴 눈: 윗눈꺼풀이 거의 수평, 홍채 위 1/4 가림. 홍채 원 (606,512) r 38.5
const IR = { c: [606, 512], r: 38.5 };
const UP = [[549, 521], [562, 505], [586, 496], [612, 494], [640, 495], [660, 500], [672, 507]]; // 윗눈꺼풀(구멍 윗변)
const LO = [[672, 507], [663, 520], [642, 531], [612, 535], [584, 533], [562, 528], [549, 521]]; // 아랫눈꺼풀
const holeR = smooth([...UP, ...LO.slice(1, -1)], true, 0.5);
const flipD = (pts) => pts.map(mir);
const hole = (m) => smooth(m ? [...flipD(UP), ...flipD(LO.slice(1, -1))] : [...UP, ...LO.slice(1, -1)], true, 0.5);

function eyeArt(m) {
  const T = (pts) => (m ? pts.map(mir) : pts);
  // 윙 아이라인: 안쪽 가늘게 → 바깥 굵게(최대 약 13px), 눈꼬리 밖으로 올라가는 날개
  const top = T([[546, 520], [553, 504], [572, 491], [602, 483], [634, 481], [662, 481], [688, 475], [714, 462]]);
  const back = T([[714, 462], [702, 480], [688, 496], [672, 508], [660, 500], [640, 495], [612, 494], [586, 496], [562, 505], [549, 521]]);
  const liner = smooth([...top, ...back.slice(1)], true, 0.45);
  // 속눈썹: 바깥 쪽에 굵고 휜 털 다발 (길이·각도 제각각)
  const lashes = [];
  const L = [[600, 484, 12, -92], [618, 482, 16, -84], [636, 481, 20, -74], [655, 480, 25, -60], [674, 478, 29, -46], [693, 471, 30, -34], [710, 463, 25, -22]];
  L.forEach(([x, y, len, deg], i) => {
    const ang = deg * Math.PI / 180, bend = 0.18;
    const mid = [x + Math.cos(ang - bend * 0.2) * len * 0.5, y + Math.sin(ang - bend * 0.2) * len * 0.5];
    const tip = [x + Math.cos(ang + bend) * len, y + Math.sin(ang + bend) * len];
    lashes.push(stroke(T([[x - 5, y + 6], mid, tip]), [9.5, 4.6, 0.3]));
    if (i % 2 === 1) { const t2 = [x + 5 + Math.cos(ang + bend * 1.4) * len * 0.7, y + Math.sin(ang + bend * 1.4) * len * 0.7]; lashes.push(stroke(T([[x + 2, y + 4], [x + 4 + Math.cos(ang) * len * 0.35, y + Math.sin(ang) * len * 0.35], t2]), [5, 2.4, 0.3])); }
  });
  // 날개 아래로 뻗는 털 2개
  [[[698, 484], [712, 486], [726, 482]]].forEach((p) => lashes.push(stroke(T(p), [4.5, 2.4, 0.3])));
  // 아래 속눈썹 선(바깥쪽만 진하게) + 짧은 아래 털
  const lower = stroke(T([[574, 533], [602, 537], [632, 535], [656, 525], [671, 509]]), [0.6, 2.2, 3.2]);
  const lowLash = [[[634, 537], [636, 546]], [[648, 532], [652, 542]], [[660, 524], [667, 533]]].map((p) => stroke(T([p[0], [(p[0][0] + p[1][0]) / 2 + 1, (p[0][1] + p[1][1]) / 2], p[1]]), [2.2, 1.2, 0.3]));
  // 쌍꺼풀 선
  const crease = smooth(T([[568, 476], [596, 466], [632, 465], [662, 472]]));
  // 눈물샘 분홍
  const duct = smooth(T([[549, 521], [557, 515], [561, 524], [556, 529]]), true);
  return { liner, lashes, lower, lowLash, crease, duct };
}

async function eyes() {
  const clip = `<clipPath id="eh"><path d="${hole(0)}"/><path d="${hole(1)}"/></clipPath>`;
  // clip: 눈 구멍 (흰 = 보임)
  await png(svg(`<path d="${hole(0)}" fill="#fff"/><path d="${hole(1)}" fill="#fff"/>`), o('eyes_clip.png'));
  // white: 흰자 + 윗눈꺼풀 그늘
  const sg = `<linearGradient id="sw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9bccb"/><stop offset=".42" stop-color="#f3eef5"/><stop offset="1" stop-color="#ffffff"/></linearGradient>`;
  await png(svg(`<g clip-path="url(#eh)"><rect x="300" y="470" width="420" height="80" fill="url(#sw)"/></g>`, clip + sg), o('eyes_white.png'));
  // fixed: 아이라인·속눈썹·반짝임(홍채 위)
  let body = '', lash = '';
  for (const m of [0, 1]) {
    const a = eyeArt(m), T = (p) => (m ? mir(p) : p);
    body += `<path d="${a.crease}" stroke="${LN}" stroke-width="2" fill="none" opacity=".35" stroke-linecap="round"/>`;
    body += `<path d="${a.duct}" fill="#e98c9c" opacity=".85"/>`;
    body += `<path d="${a.lower}" fill="${LN}" opacity=".9"/>${a.lowLash.map((d) => `<path d="${d}" fill="${LN}" opacity=".85"/>`).join('')}`;
    body += `<path d="${a.liner}" fill="#1c0710"/>`; lash += a.lashes.map((d) => `<path d="${d}" fill="#1c0710"/>`).join('');
    // 반짝임: 큰 것(왼쪽 위) + 작은 것(오른쪽 아래) + 점 — 흰색 알파 1
    const hl1 = T([591, 506]), hl2 = T([624, 526]), hl3 = T([583, 524]);
    body += `<ellipse cx="${hl1[0]}" cy="${hl1[1]}" rx="9.5" ry="7.5" transform="rotate(${m ? 20 : -20} ${hl1[0]} ${hl1[1]})" fill="#fff"/><circle cx="${hl2[0]}" cy="${hl2[1]}" r="3.6" fill="#fff"/><circle cx="${hl3[0]}" cy="${hl3[1]}" r="2" fill="#fff" opacity=".9"/>`;
  }
  await png(svg(body), o('eyes_fixed.png'));
  await png(svg(lash), o('eyes_lash.png')); // 속눈썹: 앞머리 위에 그림 (기준 그림처럼 앞머리에 겹침)
  // skin: 눈꺼풀 아래 옅은 그늘 (회색, 곱하기)
  await png(svg(`<g filter="url(#b4)"><path d="M548,520 C570,484 650,478 676,500 L676,486 C640,470 570,472 548,500 Z" fill="#a98f98"/><ellipse cx="672" cy="490" rx="34" ry="20" fill="#9a7e88"/><ellipse cx="${mir([672, 0])[0]}" cy="490" rx="34" ry="20" fill="#9a7e88"/><path d="M${mir([548, 520])[0]},520 C${mir([570, 0])[0]},484 ${mir([650, 0])[0]},478 ${mir([676, 0])[0]},500 L${mir([676, 0])[0]},486 C${mir([640, 0])[0]},470 ${mir([570, 0])[0]},472 ${mir([548, 0])[0]},500 Z" fill="#a98f98"/></g>`, blur('b4', 6)), o('eyes_skin.png'));
  require('fs').writeFileSync(o('iris.json'), JSON.stringify({ R: IR.c, L: mir(IR.c), r: IR.r, note: '미리보기 홍채 원 — 게임 연결 때 3팀이 iris-normal 값으로' }, null, 1));
}

async function brows() {
  const b = (m) => { const p = [[566, 452], [592, 440], [626, 437], [656, 442], [674, 452]]; return stroke(m ? p.map(mir) : p, [2.6, 4.8, 1]); };
  await png(svg(`<path d="${b(0)}" fill="#4a1c22" opacity=".85"/><path d="${b(1)}" fill="#4a1c22" opacity=".85"/>`), o('brows_fixed.png'));
}

module.exports = { face, IR, hole };
if (require.main === module) (async () => { await head(); await eyes(); await brows(); console.log('face ok'); })();
