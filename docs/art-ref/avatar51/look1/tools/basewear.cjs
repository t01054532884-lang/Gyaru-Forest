// 맨몸(기본 옷) — 새 몸(doll2 최종 좌표)에 맞춘 기본 티·쇼츠: top-tee_mask/fixed · bottom-shorts_mask/fixed (../doll2/)
// mask = 흰 바탕 + 옆구리·주름 그늘(회색), fixed = 선. 옷 색은 mask 에 곱하기
const path = require('path'), sharp = require('sharp'); const { smooth, svg, LN } = require('./lib.cjs');
const D = path.resolve(__dirname, '../doll2'), AX = 511;
const mirP = (P) => P.map(([x, y]) => [2 * AX - x, y]).reverse();
const sym = (L) => [...L, ...mirP(L)];
// 왼쪽 반 (가운데에서 시작·끝)
const TEE = [[511, 566], [496, 560], [481, 546], [452, 556], [420, 562], [399, 571], [383, 589], [369, 626], [360, 658], [388, 669], [413, 662], [418, 678], [429, 722], [433, 762], [430, 798], [470, 805], [511, 807]];
const SHORTS = [[511, 797], [470, 797], [434, 796], [414, 828], [402, 864], [397, 900], [394, 938], [440, 947], [492, 950], [500, 937], [508, 926], [511, 924]];
const mirS = (d) => d.replace(/(-?\d+\.?\d*),(-?\d+\.?\d*)/g, (m, x, y) => `${(2 * AX - +x).toFixed(1)},${y}`);
const both = (d, a) => `<path d="${d}" ${a}/><path d="${mirS(d)}" ${a}/>`;
const line = (pts, w = 2.4, op = 1) => both(smooth(pts), `fill="none" stroke="${LN}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"`);
(async () => {
  const tee = smooth(sym(TEE), true, 0.35), shorts = smooth(sym(SHORTS), true, 0.35);
  const shadeT = `<defs><linearGradient id="st" x1="380" x2="642" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#c9c4cc"/><stop offset=".2" stop-color="#fff"/><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#c9c4cc"/></linearGradient>
    <linearGradient id="ss" x1="350" x2="672" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#c2bdc6"/><stop offset=".22" stop-color="#fff"/><stop offset=".78" stop-color="#fff"/><stop offset="1" stop-color="#c2bdc6"/></linearGradient></defs>`;
  // 티: 그늘 (가슴 아래·겨드랑이 주름)
  const teeShade = both(smooth([[418, 680], [432, 720], [446, 760]]), 'fill="none" stroke="#d8d2da" stroke-width="10" stroke-linecap="round" opacity=".8"') + both(smooth([[392, 600], [404, 630], [412, 660]]), 'fill="none" stroke="#d0cad4" stroke-width="8" stroke-linecap="round"') + `<path d="M481,546 Q511,574 541,546 L539,554 Q511,582 483,554 Z" fill="#e0dbe2"/>`;
  const teeLines = `<path d="${tee}" fill="none" stroke="${LN}" stroke-width="2.6" stroke-linejoin="round"/>` + `<path d="M483,552 Q511,578 539,552" fill="none" stroke="${LN}" stroke-width="1.6"/>` + line([[364, 648], [388, 658], [412, 652]], 1.6, 0.8) + line([[413, 662], [416, 640]], 1.6, 0.7) + line([[436, 740], [450, 760]], 1.5, 0.45) + line([[430, 780], [446, 792]], 1.5, 0.45);
  const shortsShade = `<path d="M492,808 L511,808 L511,924 L500,937 Z" fill="#dcd6de"/>` + both(smooth([[410, 850], [430, 890], [444, 940]]), 'fill="none" stroke="#d6d0da" stroke-width="12" stroke-linecap="round" opacity=".7"');
  const shortsLines = `<path d="${shorts}" fill="none" stroke="${LN}" stroke-width="2.6" stroke-linejoin="round"/>` + `<path d="M418,810 Q511,805 604,810" fill="none" stroke="${LN}" stroke-width="2"/>` + `<path d="M511,812 L511,918" fill="none" stroke="${LN}" stroke-width="1.8"/>` + `<path d="M511,820 Q528,826 530,860" fill="none" stroke="${LN}" stroke-width="1.5" opacity=".8"/>` + line([[424, 816], [442, 832], [454, 826]], 1.6, 0.8) + line([[396, 926], [440, 934], [490, 937]], 1.5, 0.6);
  const W = 1024, H = 1536;
  const out = async (body, name) => sharp(Buffer.from(svg(body))).png().toFile(path.join(D, name + '.png'));
  await out(`${shadeT}<path d="${tee}" fill="url(#st)"/>${teeShade}`, 'top-tee_mask');
  await out(teeLines, 'top-tee_fixed');
  await out(`${shadeT}<path d="${shorts}" fill="url(#ss)"/>${shortsShade}`, 'bottom-shorts_mask');
  await out(shortsLines, 'bottom-shorts_fixed');
  console.log('basewear ok', W, H);
})();
