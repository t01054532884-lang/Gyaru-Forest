// 51 비율 실험 시트 (3팀 12/23) — 개발 서버 콘솔: const S = await import('/docs/art-ref/avatar51/tools/sheets.js'); await S.hairSheet('long')
import { composite, ratioOf } from './headscale.js';
import { DEFAULT_LOOK } from '/src/avatar.js';

export const SCALES = [['지금', 1, 1], ['0.9', 0.9, 1], ['0.8', 0.8, 1], ['0.72 (1:3.4)', 0.72, 1], ['0.8 + 다리 1.1', 0.8, 1.1], ['0.75 + 다리 1.1 (1:3.4)', 0.75, 1.1], ['0.62 + 다리 1.1 (참고 생머리 1:3.9)', 0.62, 1.1]];
export const OUTFITS = [
  ['기본 티·치마', {}],
  ['후드 집업', { top: { id: 'zip_hoodie', color: '#ff3d9a' } }],
  ['퍼 칼라 재킷 + 퍼 머플러', { top: { id: 'fur_collar_jacket', color: '#2b2230' }, neck: { id: 'fur_muffler', color: '#ffffff' } }],
  ['오프숄더 + 하트 초커', { top: { id: 'off_shoulder', color: '#2b2230' }, neck: { id: 'choker_heart', color: '#ff3d9a' } }],
  ['비니 + 슬립 원피스 + 체인백', { dress: { id: 'slip_dress', color: '#ff3d9a' }, acc: { id: 'knit_beanie', color: '#2b2230' }, hand: { id: 'chain_bag', color: '#ffffff' } }],
  ['큰 리본 + 별 귀걸이 + 박스백(크로스)', { acc: { id: 'big_ribbon' }, neck: { id: 'star_hoop', color: '#cfd3dc' }, hand: { id: 'stud_box', color: '#2b2230' }, legs: { id: 'leg_warmer_knit', color: '#ffffff' } }],
];
const post = (p, cv, q = 0.86) => fetch(`http://127.0.0.1:5199/?p=avatar51/${p}&b64=1`, { method: 'POST', body: cv.toDataURL('image/jpeg', q).split(',')[1] });

// 머리 하나 × 옷 6 × 배율 5 (전신, 머리 위 ~ 발)
export async function hairSheet(hs, { file = `ratio-${hs}.jpg`, dir = 'front', hair = '#ffe38a' } = {}) {
  const CW = 230, CH = 300, LW = 150, TOP = 34;
  const out = document.createElement('canvas'); out.width = LW + SCALES.length * CW; out.height = TOP + OUTFITS.length * CH;
  const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height);
  g.font = 'bold 17px sans-serif'; g.fillStyle = '#000';
  g.fillText(`${hs} · ${dir === 'front' ? '앞' : '뒤'}`, 8, 22);
  const ratios = {};
  for (const [r, [lab, o]] of OUTFITS.entries()) {
    g.font = '14px sans-serif'; g.fillStyle = '#000';
    lab.split(' + ').forEach((t, i) => g.fillText(t, 6, TOP + r * CH + 120 + i * 18));
    for (const [c, [sl, k, legs]] of SCALES.entries()) {
      const look = { ...DEFAULT_LOOK, hairStyle: hs, hair, ...o };
      const cv = await composite(look, { k, legs, dir });
      if (r === 0) { const q = ratioOf(cv, { k, legs }); ratios[sl] = q.ratio; g.font = 'bold 15px sans-serif'; g.fillText(`${sl} → 1:${q.ratio}`, LW + c * CW + 4, 22); }
      g.drawImage(cv, 112, 140, 800, 1360, LW + c * CW + 25, TOP + r * CH, 176, 299);
    }
  }
  await post(file, out);
  return ratios;
}

// 목·어깨 확대 (문제 찾기용) — 옷·머리 조합마다 지금 / 0.8 / 0.72
export async function neckZoom(cells, file) {
  const ks = [1, 0.8, 0.72], CW = 300, CH = 260;
  const out = document.createElement('canvas'); out.width = ks.length * CW * cells.length > 1800 ? 1800 : ks.length * CW * Math.min(cells.length, 2);
  const cols = Math.min(cells.length, 2), rows = Math.ceil(cells.length / cols);
  out.width = cols * ks.length * CW; out.height = rows * (CH + 24);
  const g = out.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height);
  for (const [i, [lab, look, dir]] of cells.entries()) {
    const x0 = (i % cols) * ks.length * CW, y0 = Math.floor(i / cols) * (CH + 24);
    g.font = 'bold 15px sans-serif'; g.fillStyle = '#000'; g.fillText(lab, x0 + 4, y0 + 17);
    for (const [j, k] of ks.entries()) {
      const cv = await composite({ ...DEFAULT_LOOK, ...look }, { k, dir: dir || 'front' });
      g.drawImage(cv, 352, 560, 320, 280, x0 + j * CW, y0 + 24, CW - 4, CH - 4);
      g.font = '13px sans-serif'; g.fillText(k === 1 ? '지금' : String(k), x0 + j * CW + 4, y0 + 40);
    }
  }
  await post(file, out);
}
