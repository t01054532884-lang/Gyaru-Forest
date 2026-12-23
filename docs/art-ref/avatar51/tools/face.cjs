// 🐶 기획 51 시안 v2 (최종 스타일 4-style-intro 기준): 반쯤 내려온 눈꺼풀 · 굵고 긴 속눈썹 · 작은 코 · 도톰한 핑크 입술
// → docs/art-ref/avatar51/doll/ (public/doll 과 같은 이름 · SPEC.md 규격 1024×1536)
//   눈 face-eyes-normal_{fixed 선·속눈썹·쌍꺼풀, white 흰자, skin 눈두덩·눈 밑 그늘(연한 회색), clip 뜬 눈 안쪽, mask 비움} — 홍채·눈썹 안 그림
//   코 face-nose-button_{skin 코끝 그늘(가장자리 투명), fixed 코끝 빛} · 입 face-lips-full_{mask 입술 면 회색 명암, fixed 선 5px}
//   눈 가운데 (416,512)·(606,512) · 코끝 (511,573) · 입 가운데 (511,607) = SPEC 기준 자리 그대로
// 원하는 홍채 원 = IRIS (3팀이 iris 숫자로 바꿈, SPEC 4)
const sharp = require('sharp'), path = require('path');
const OUT = path.resolve(__dirname, '../doll'), W = 1024, H = 1536;
const EYE = { L: [416, 512], R: [606, 512] };
const IRIS = { L: [420, 505], R: [602, 505], d: 68 };
const LN = '#2a0c18', PL = '#5a1e34';
const svg = (b) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${b}</svg>`);
// 눈 하나 (오른눈 기준 지역 좌표: -x = 코 쪽 앞머리, +x = 눈꼬리). 왼눈은 좌우 뒤집기
const tr = (sd) => `translate(${EYE[sd][0]} ${EYE[sd][1]}) scale(${sd === 'L' ? -1 : 1} 1)`;
const both = (b) => ['L', 'R'].map((sd) => `<g transform="${tr(sd)}">${b}</g>`).join('');
const HOLE = 'M-62 6 C -54 -12, -40 -20, -20 -22 L 30 -23 C 48 -22, 58 -18, 64 -10 C 50 14, 24 26, 0 25 C -28 24, -50 18, -62 6Z';
const LINER = 'M-64 7 C -58 -17, -42 -30, -20 -31 L 30 -33 C 54 -33, 70 -30, 90 -29 L 66 -11 C 58 -18, 48 -22, 30 -23 L -20 -22 C -40 -20, -54 -12, -62 6Z';
// 끝이 뾰족한 속눈썹 한 가닥 (뿌리 x,y · 길이 · 기울기° · 뿌리 굵기)
const spike = (x, y, l, a, w, f = LN) => { const r = a * Math.PI / 180, tx = x + Math.sin(r) * l, ty = y - Math.cos(r) * l, nx = Math.cos(r) * w / 2, ny = Math.sin(r) * w / 2, bx = x + Math.sin(r) * l * .55 + Math.cos(r) * l * .12, by = y - Math.cos(r) * l * .55 + Math.sin(r) * l * .12;
  return `<path d="M${(x - nx).toFixed(1)} ${(y - ny).toFixed(1)} Q ${bx.toFixed(1)} ${by.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)} Q ${(bx + nx * .6).toFixed(1)} ${(by + ny * .6).toFixed(1)} ${(x + nx).toFixed(1)} ${(y + ny).toFixed(1)}Z" fill="${f}"/>`; };
const UPPER = [[-14, -31, 12, 8, 5], [2, -32, 16, 16, 6], [16, -33, 20, 24, 6.5], [30, -33, 24, 34, 7], [44, -32, 27, 44, 7], [57, -31, 28, 56, 7], [70, -30, 26, 68, 6.5], [82, -29, 22, 80, 6]].map((a) => spike(...a)).join('');
const LOWER = [[16, 24, 8, 176, 3.4], [30, 21, 10, 168, 3.6], [43, 16, 11, 158, 3.6], [54, 9, 10, 146, 3.2]].map((a) => spike(...a, PL)).join('');
const CREASE = `<path d="M-46 -38 C -22 -47, 28 -49, 66 -38" stroke="${PL}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".75"/>`;
const LOWLID = `<path d="M-52 16 C -30 26, -4 28, 2 28 C 26 28, 52 16, 66 -9" stroke="${PL}" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".7"/>`;
const INNER = `<path d="M-62 6 q 7 -6 15 -1 q -6 7 -15 1Z" fill="#e47a92"/>`;
const EDEFS = `<defs><linearGradient id="wh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9a4b4"/><stop offset=".45" stop-color="#efe6ee"/><stop offset="1" stop-color="#fbf8fb"/></linearGradient><filter id="sb" x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="5"/></filter></defs>`;
// 눈두덩 그늘 (회색, 연하게 — 게임이 피부색 곱하고 한 번 더 어두워짐)
const LIDSHADE = `<path d="M-60 2 C -50 -40, 30 -60, 80 -30 C 50 -36, -30 -34, -60 2Z" fill="#6a6a6a" opacity=".32" filter="url(#sb)"/><path d="M-40 26 C -10 36, 30 34, 58 10" stroke="#8a8a8a" stroke-width="7" fill="none" opacity=".16" filter="url(#sb)"/>`;
// 코: 작은 코끝
const NX = 511, NY = 573;
const noseSkin = `<defs><filter id="nb" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.6"/></filter></defs><g filter="url(#nb)"><ellipse cx="${NX}" cy="${NY + 2}" rx="9" ry="3.6" fill="#7a7a7a" opacity=".38"/><path d="M${NX - 5} ${NY - 20} q -2 12 -4 18" stroke="#9a9a9a" stroke-width="3" fill="none" opacity=".25"/></g>
  <path d="M${NX - 8} ${NY} q 3 3.5 6 2.6 M${NX + 8} ${NY} q -3 3.5 -6 2.6" stroke="#5a5a5a" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".55"/>`;
const noseFixed = `<ellipse cx="${NX + 1}" cy="${NY - 5}" rx="3.2" ry="2.4" fill="#fff" opacity=".85"/><ellipse cx="${NX}" cy="${NY - 17}" rx="1.6" ry="4.5" fill="#fff" opacity=".55"/>`;
// 입술: 도톰한 핑크 (가운데 511,607)
const LX = 511, LY = 607;
const LIP = `M${LX - 27} ${LY} C ${LX - 21} ${LY - 8}, ${LX - 13} ${LY - 14}, ${LX - 6} ${LY - 14} Q ${LX} ${LY - 14} ${LX} ${LY - 10} Q ${LX} ${LY - 14} ${LX + 6} ${LY - 14} C ${LX + 13} ${LY - 14}, ${LX + 21} ${LY - 8}, ${LX + 27} ${LY} C ${LX + 22} ${LY + 12}, ${LX + 11} ${LY + 15}, ${LX} ${LY + 15} C ${LX - 11} ${LY + 15}, ${LX - 22} ${LY + 12}, ${LX - 27} ${LY}Z`;
const MID = `M${LX - 26} ${LY} Q ${LX - 13} ${LY + 3.5} ${LX - 4} ${LY + 0.5} Q ${LX} ${LY + 2} ${LX + 4} ${LY + 0.5} Q ${LX + 13} ${LY + 3.5} ${LX + 26} ${LY}`;
const lipMask = `<defs><clipPath id="lc"><path d="${LIP}"/></clipPath><filter id="lb"><feGaussianBlur stdDeviation="2"/></filter></defs><path d="${LIP}" fill="#dedede"/>
  <g clip-path="url(#lc)" filter="url(#lb)"><path d="M${LX - 30} ${LY - 16} H ${LX + 30} V ${LY + 1} H ${LX - 30}Z" fill="#cacaca"/><ellipse cx="${LX - 26}" cy="${LY}" rx="6" ry="8" fill="#9a9a9a"/><ellipse cx="${LX + 26}" cy="${LY}" rx="6" ry="8" fill="#9a9a9a"/><ellipse cx="${LX}" cy="${LY + 8}" rx="14" ry="4" fill="#f4f4f4"/><path d="${MID}" stroke="#8a8a8a" stroke-width="4" fill="none"/></g>`;
const lipFixed = `<path d="${LIP}" fill="none" stroke="${PL}" stroke-width="5" stroke-linejoin="round"/><path d="${MID}" stroke="${LN}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
(async () => {
  const out = (n, b) => sharp(svg(b)).png().toFile(path.join(OUT, n + '.png'));
  const E = 'face-eyes-normal';
  await out(E + '_clip', both(`<path d="${HOLE}" fill="#fff"/>`));
  await out(E + '_white', EDEFS + both(`<path d="${HOLE}" fill="url(#wh)"/>`));
  await out(E + '_skin', EDEFS + both(LIDSHADE));
  await out(E + '_fixed', both(CREASE + LOWLID + LOWER + INNER + `<path d="${LINER}" fill="${LN}"/>` + UPPER));
  await out(E + '_mask', '');
  await out('face-nose-button_skin', noseSkin); await out('face-nose-button_fixed', noseFixed); await out('face-nose-button_mask', '');
  await out('face-lips-full_mask', lipMask); await out('face-lips-full_fixed', lipFixed); await out('face-lips-full_skin', '');
  // 원하는 홍채 원 표시 (시안용, 게임에 안 들어감)
  await out('iris-target', ['L', 'R'].map((sd) => `<circle cx="${IRIS[sd][0]}" cy="${IRIS[sd][1]}" r="${IRIS.d / 2}" fill="none" stroke="#00c8ff" stroke-width="2"/><circle cx="${IRIS[sd][0]}" cy="${IRIS[sd][1]}" r="2.5" fill="#00c8ff"/>`).join(''));
  console.log('ok');
})();
module.exports = { IRIS };
