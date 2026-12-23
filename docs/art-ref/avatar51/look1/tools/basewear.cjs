// 맨몸(기본 옷) — 새 몸(doll2 최종 좌표)에 맞춘 기본 티·쇼츠: top-tee_mask/fixed · bottom-shorts_mask/fixed (../doll2/)
// mask = 흰 바탕 + 옆구리·주름 그늘(회색), fixed = 선. 옷 색은 mask 에 곱하기
const path = require('path'), sharp = require('sharp'); const { smooth, svg, LN } = require('./lib.cjs');
const D = path.resolve(__dirname, '../doll2'), AX = 511;
const mirP = (P) => P.map(([x, y]) => [2 * AX - x, y]).reverse();
const sym = (L) => [...L, ...mirP(L)];
// 왼쪽 반 (가운데에서 시작·끝)
const TEE = [[511, 499], [490, 495], [472, 480], [442, 487], [410, 494], [386, 504], [366, 528], [352, 566], [376, 580], [400, 582], [404, 604], [419, 640], [428, 690], [427, 740], [421, 776], [446, 782], [480, 786], [511, 787]];
const SHORTS = [[511, 776], [470, 776], [430, 775], [408, 790], [382, 822], [362, 852], [352, 882], [349, 908], [384, 915], [424, 916], [470, 911], [483, 893], [497, 873], [511, 866]];
const mirS = (d) => d.replace(/(-?\d+\.?\d*),(-?\d+\.?\d*)/g, (m, x, y) => `${(2 * AX - +x).toFixed(1)},${y}`);
const both = (d, a) => `<path d="${d}" ${a}/><path d="${mirS(d)}" ${a}/>`;
const line = (pts, w = 2.4, op = 1) => both(smooth(pts), `fill="none" stroke="${LN}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"`);
(async () => {
  const tee = smooth(sym(TEE), true, 0.35), shorts = smooth(sym(SHORTS), true, 0.35);
  const shadeT = `<defs><linearGradient id="st" x1="380" x2="642" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#c9c4cc"/><stop offset=".2" stop-color="#fff"/><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#c9c4cc"/></linearGradient>
    <linearGradient id="ss" x1="350" x2="672" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#c2bdc6"/><stop offset=".22" stop-color="#fff"/><stop offset=".78" stop-color="#fff"/><stop offset="1" stop-color="#c2bdc6"/></linearGradient></defs>`;
  // 티: 그늘 (가슴 아래·겨드랑이 주름)
  const teeShade = both(smooth([[420, 650], [450, 668], [470, 700]]), 'fill="none" stroke="#d8d2da" stroke-width="10" stroke-linecap="round" opacity=".8"') + both(smooth([[404, 604], [420, 600], [436, 606]]), 'fill="none" stroke="#d0cad4" stroke-width="8" stroke-linecap="round"') + `<path d="M470,500 Q511,520 552,500 L548,508 Q511,528 474,508 Z" fill="#e0dbe2"/>`;
  const teeLines = `<path d="${tee}" fill="none" stroke="${LN}" stroke-width="2.6" stroke-linejoin="round"/>` + both(smooth([[472, 480], [490, 495], [511, 499]]), `fill="none" stroke="${LN}" stroke-width="1.6"`) + `<path d="M474,486 Q511,508 548,486" fill="none" stroke="${LN}" stroke-width="1.6"/>` + line([[356, 556], [378, 566], [400, 572]], 1.6, 0.8) + line([[404, 604], [412, 592]], 1.8, 0.8) + line([[436, 700], [452, 720]], 1.5, 0.45) + line([[428, 756], [446, 770]], 1.5, 0.45);
  const shortsShade = `<path d="M490,792 L511,792 L511,866 L497,873 Z" fill="#dcd6de"/>` + both(smooth([[400, 830], [420, 860], [436, 905]]), 'fill="none" stroke="#d6d0da" stroke-width="12" stroke-linecap="round" opacity=".7"');
  const shortsLines = `<path d="${shorts}" fill="none" stroke="${LN}" stroke-width="2.6" stroke-linejoin="round"/>` + `<path d="M413,790 Q511,786 609,790" fill="none" stroke="${LN}" stroke-width="2"/>` + `<path d="M511,792 L511,860" fill="none" stroke="${LN}" stroke-width="1.8"/>` + `<path d="M511,800 Q530,806 532,840" fill="none" stroke="${LN}" stroke-width="1.5" opacity=".8"/>` + line([[420, 796], [440, 812], [452, 806]], 1.6, 0.8) + line([[352, 896], [384, 902], [424, 903], [466, 898]], 1.5, 0.6);
  const W = 1024, H = 1536;
  const out = async (body, name) => sharp(Buffer.from(svg(body))).png().toFile(path.join(D, name + '.png'));
  await out(`${shadeT}<path d="${tee}" fill="url(#st)"/>${teeShade}`, 'top-tee_mask');
  await out(teeLines, 'top-tee_fixed');
  await out(`${shadeT}<path d="${shorts}" fill="url(#ss)"/>${shortsShade}`, 'bottom-shorts_mask');
  await out(shortsLines, 'bottom-shorts_fixed');
  console.log('basewear ok', W, H);
})();
