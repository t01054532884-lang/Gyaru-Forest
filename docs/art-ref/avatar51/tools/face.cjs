// 🐶 기획 51 시안: 퍼피아이 + 버튼노즈 + 글로시립 → docs/art-ref/avatar51/doll/ (public/doll 과 같은 이름·같은 레이어 규격, 1024×1536)
//   눈  face-eyes-normal_{fixed,white,skin,mask,clip}: fixed = 아이라인·속눈썹·쌍꺼풀·홍채 결·반짝임 / white = 칠한 흰자 / clip = 홍채 자르는 눈 구멍 / skin·mask 비움(지금과 같음)
//   코  face-nose-button_{fixed,skin,mask}: fixed = 콧볼 선·콧등 빛 / skin = 피부색 곱해지는 코 그늘
//   입  face-lips-full_{fixed,mask,skin}: fixed = 입술 선·가운데 선·광 / mask = 립 색 칠할 자리
// 홍채 자체는 지금처럼 코드가 그림(렌즈 색). IRIS = 화면에서 잰 홍채 가운데·반지름 (결·반짝임 자리)
const sharp = require('sharp'), path = require('path');
const OUT = path.resolve(__dirname, '../doll'), W = 1024, H = 1536;
const P = JSON.parse(process.env.FACE51 || '{}');
const EYE = { L: [P.lx ?? 414, P.ey ?? 508], R: [P.rx ?? 610, P.ey ?? 508] }, EW = P.ew ?? 62, EH = P.eh ?? 0.9;
const IRIS = { L: [P.ilx ?? 418, P.iy ?? 500], R: [P.irx ?? 606, P.iy ?? 500], r: P.ir ?? 41 };
const LN = '#2a1216', LN2 = '#5a2a30';
const svg = (b) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${b}</svg>`);
// 눈 구멍 (왼눈 기준, 가운데 0,0 · 오른눈은 좌우 뒤집기): 위 눈꺼풀 높고 둥글게, 눈꼬리 살짝 내려감 = 퍼피
const s = EW / 76;
const hole = `M${-74 * s} ${6 * EH} C ${-60 * s} ${-34 * EH}, ${26 * s} ${-50 * EH}, ${74 * s} ${12 * EH} C ${52 * s} ${40 * EH}, ${-30 * s} ${46 * EH}, ${-74 * s} ${6 * EH}Z`;
const g = (side, body) => { const [x, y] = EYE[side]; return `<g transform="translate(${x} ${y}) scale(${side === 'L' ? -1 : 1} 1)">${body}</g>`; };
const both = (b) => g('L', b) + g('R', b);
// 아이라인: 위 눈꺼풀 따라 굵게(가운데 두껍고 앞머리 가늘게) + 눈꼬리 살짝 아래로 빼기
const liner = `<path d="M${-77 * s} ${8 * EH} C ${-64 * s} ${-44 * EH}, ${20 * s} ${-76 * EH}, ${88 * s} ${-2 * EH} L ${106 * s} ${16 * EH} L ${74 * s} ${12 * EH} C ${26 * s} ${-50 * EH}, ${-60 * s} ${-34 * EH}, ${-74 * s} ${6 * EH}Z" fill="${LN}"/>`;
const lash = (x, y, a, l, w = 5) => `<path d="M${x} ${y} q ${l * .35} ${-l * .5} ${l} ${-l * .55}" transform="rotate(${a} ${x} ${y})" stroke="${LN}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
const lidShade = `<path d="M${-70 * s} ${-4 * EH} C ${-56 * s} ${-62 * EH}, ${30 * s} ${-82 * EH}, ${84 * s} ${-10 * EH} C ${30 * s} ${-50 * EH}, ${-50 * s} ${-36 * EH}, ${-70 * s} ${-4 * EH}Z" fill="#8a4a50" opacity=".28" filter="url(#ls)"/>`;
const lashes = [lash(42 * s, -36 * EH, 14, 20, 6), lash(62 * s, -24 * EH, 30, 22, 6.5), lash(80 * s, -8 * EH, 46, 20, 6), lash(22 * s, -42 * EH, 2, 14, 5)].join('');
const crease = `<path d="M${-48 * s} ${-30 * EH} C ${-24 * s} ${-56 * EH}, ${30 * s} ${-64 * EH}, ${58 * s} ${-40 * EH}" stroke="${LN2}" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".8"/>`;
const lower = `<path d="M${-30 * s} ${40 * EH} C ${0 * s} ${48 * EH}, ${40 * s} ${40 * EH}, ${66 * s} ${18 * EH}" stroke="${LN2}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".55"/>${[[40, 38, 26, 9], [56, 30, 36, 8]].map(([x, y, a, l]) => `<path d="M${x * s} ${y * EH} l ${l * .2} ${l}" transform="rotate(${-a} ${x * s} ${y * EH})" stroke="${LN2}" stroke-width="2.2" stroke-linecap="round" opacity=".6"/>`).join('')}`;
const inner = `<path d="M${-74 * s} ${6 * EH} q ${8 * s} ${-6} ${16 * s} ${2} q ${-8 * s} ${8} ${-16 * s} ${-2}Z" fill="#e88a9a" opacity=".9"/>`;
// 홍채 결 + 반짝임 (렌즈 색 위에 얹힘): 눈 구멍으로 자름
function irisDeco(side) {
  const [cx, cy] = IRIS[side], r = IRIS.r, o = 1; let rays = '';
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, r0 = r * .42, r1 = r * .9; rays += `<path d="M${(cx + Math.cos(a) * r0).toFixed(1)} ${(cy + Math.sin(a) * r0).toFixed(1)} L${(cx + Math.cos(a) * r1).toFixed(1)} ${(cy + Math.sin(a) * r1).toFixed(1)}" stroke="#fff" stroke-width="1.6" opacity="${i % 2 ? .14 : .22}"/>`; }
  return `<g clip-path="url(#ec${side})">
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${LN}" stroke-width="3" opacity=".55"/>${rays}
    <path d="M${cx - r} ${cy - r * .2} A ${r} ${r} 0 0 1 ${cx + r} ${cy - r * .2} L ${cx + r} ${cy - r} L ${cx - r} ${cy - r}Z" fill="${LN}" opacity=".28"/>
    <ellipse cx="${cx + 14 * o}" cy="${cy - 16}" rx="11" ry="12" fill="#fff"/><circle cx="${cx - 15 * o}" cy="${cy + 17}" r="5.5" fill="#fff" opacity=".95"/><circle cx="${cx + 2 * o}" cy="${cy - 26}" r="3" fill="#fff" opacity=".8"/>
    <path d="M${cx - r * .7} ${cy + r * .55} A ${r * .9} ${r * .9} 0 0 0 ${cx + r * .7} ${cy + r * .55}" stroke="#ffd6e6" stroke-width="5" fill="none" opacity=".45"/></g>`;
}
const clipDefs = `<defs>${['L', 'R'].map((sd) => `<clipPath id="ec${sd}"><path d="${hole}" transform="translate(${EYE[sd][0]} ${EYE[sd][1]}) scale(${sd === 'L' ? -1 : 1} 1)"/></clipPath>`).join('')}<filter id="ls" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="5"/></filter><linearGradient id="wh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9b8c4"/><stop offset=".38" stop-color="#f6f0f4"/><stop offset="1" stop-color="#ffffff"/></linearGradient></defs>`;
// 코: 동글한 코끝 + 콧등 빛
const NX = 512, NY = P.ny ?? 568;
const noseFixed = `<path d="M${NX - 13} ${NY + 2} q 4 7 11 5 M${NX + 13} ${NY + 2} q -4 7 -11 5" stroke="#a0505a" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".85"/>
  <ellipse cx="${NX}" cy="${NY - 22}" rx="3" ry="9" fill="#fff" opacity=".8"/><ellipse cx="${NX + 1}" cy="${NY - 4}" rx="4.5" ry="3.5" fill="#fff" opacity=".9"/>`;
const noseSkin = `<defs><filter id="nb"><feGaussianBlur stdDeviation="3.5"/></filter></defs><g filter="url(#nb)"><ellipse cx="${NX}" cy="${NY + 6}" rx="16" ry="6" fill="#d89a90" opacity=".7"/><path d="M${NX - 8} ${NY - 34} q -4 22 -10 32" stroke="#e0aaa0" stroke-width="5" fill="none" opacity=".5"/></g>`;
// 입술: 도톰한 글로시
const LX = 512, LY = P.ly ?? 606, LW = P.lw ?? 38;
const k = LW / 44;
const lipOut = `M${LX - 44 * k} ${LY} C ${LX - 34 * k} ${LY - 12}, ${LX - 20 * k} ${LY - 22}, ${LX - 9 * k} ${LY - 20} Q ${LX} ${LY - 18} ${LX} ${LY - 13} Q ${LX} ${LY - 18} ${LX + 9 * k} ${LY - 20} C ${LX + 20 * k} ${LY - 22}, ${LX + 34 * k} ${LY - 12}, ${LX + 44 * k} ${LY} C ${LX + 30 * k} ${LY + 26}, ${LX - 30 * k} ${LY + 26}, ${LX - 44 * k} ${LY}Z`;
const lipMid = `M${LX - 42 * k} ${LY} Q ${LX - 20 * k} ${LY + 3} ${LX - 6 * k} ${LY - 2} Q ${LX} ${LY + 1} ${LX + 6 * k} ${LY - 2} Q ${LX + 20 * k} ${LY + 3} ${LX + 42 * k} ${LY}`;
const lipFixed = `<defs><clipPath id="lc"><path d="${lipOut}"/></clipPath><filter id="lb"><feGaussianBlur stdDeviation="2.2"/></filter></defs>
  <g clip-path="url(#lc)"><g filter="url(#lb)"><path d="${lipMid}" stroke="#3a0a18" stroke-width="7" fill="none" opacity=".35"/><ellipse cx="${LX - 40 * k}" cy="${LY}" rx="8" ry="10" fill="#3a0a18" opacity=".25"/><ellipse cx="${LX + 40 * k}" cy="${LY}" rx="8" ry="10" fill="#3a0a18" opacity=".25"/>
    <ellipse cx="${LX}" cy="${LY + 17}" rx="${26 * k}" ry="5" fill="#3a0a18" opacity=".18"/></g>
    <path d="M${LX - 22 * k} ${LY + 9} Q ${LX - 6 * k} ${LY + 4} ${LX + 8 * k} ${LY + 8}" stroke="#fff" stroke-width="4.5" stroke-linecap="round" fill="none" opacity=".85"/><circle cx="${LX + 17 * k}" cy="${LY + 10}" r="2.4" fill="#fff" opacity=".8"/><path d="M${LX - 22 * k} ${LY - 13} Q ${LX - 14 * k} ${LY - 17} ${LX - 6 * k} ${LY - 15}" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".55"/></g>
  <path d="${lipOut}" fill="none" stroke="#7a2638" stroke-width="2.6" opacity=".8"/><path d="${lipMid}" stroke="#4a0e1e" stroke-width="3" fill="none" stroke-linecap="round"/>`;
(async () => {
  const out = (n, b) => sharp(svg(b)).png().toFile(path.join(OUT, n + '.png'));
  const E = 'face-eyes-normal';
  await out(E + '_clip', both(`<path d="${hole}" fill="#fff"/>`));
  await out(E + '_white', clipDefs + both(`<path d="${hole}" fill="url(#wh)"/>`));
  await out(E + '_fixed', clipDefs + irisDeco('L') + irisDeco('R') + both(lidShade + crease + lower + inner + liner + lashes));
  await out(E + '_skin', ''); await out(E + '_mask', '');
  await out('face-nose-button_fixed', noseFixed); await out('face-nose-button_skin', noseSkin); await out('face-nose-button_mask', '');
  await out('face-lips-full_fixed', lipFixed); await out('face-lips-full_mask', `<path d="${lipOut}" fill="#fff"/>`); await out('face-lips-full_skin', '');
  console.log('ok', OUT);
})();
