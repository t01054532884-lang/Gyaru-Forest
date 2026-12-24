// 머리 · 귀 소품 조합 시트(12/24 머리 크기 맞춤판 · 틀 1024×1686) — 줄 = 소품, 칸 = 헤어 12종(맞춘 머리 face/hairfit/doll2) + 어두운 피부 #8a5533(번)
//   node sheetB.cjs [front|back] [all] → ../../sheets/wear-B-head-<front|back>.png. 기본은 대표 소품만, all = 전부. 빨간 줄 = 틀 y −45(그림 상한), 파란 줄 = 두피 97
//   합성: 1686 판에 머리(1536)를 줄 150 에, 소품(1686)을 0 에 → 틀 y −60 ~ 440 을 잘라 보여 줌. 색 고정 층(_metal · _lens)도 같이
const fs = require('fs'), path = require('path'), sharp = require('sharp'); const { head, STYLES } = require('./head.cjs');
const D = path.join(__dirname, 'doll'), OUT = path.join(__dirname, '../../sheets'), HD = path.join(__dirname, '../../face/hairfit/doll2'); const mode = process.argv[2] || 'front'; const BACK = mode === 'back';
const REP = ['big_ribbon', 'hair_clips', 'star_clip', 'tiara', 'flower', 'sunglasses', 'headband_pearl', 'cat_ears', 'xmas_star_band', 'rudolph_band', 'fur_earmuff', 'gem_earring'];
const all = Object.keys(require('./propsB.cjs')).filter((k) => k.startsWith('back_') === BACK); const ids = process.argv[3] === 'all' ? all : all.filter((k) => REP.includes(k.replace(/^back_/, '')));
const CW = 220, CH = 255, LW = 170, Y0 = -60, YH = 580;
(async () => { const cells = []; let r = 0; const heads = {};
  for (const id of ids) { const fl = [path.join(D, id + '_orig.png'), ...['metal', 'lens'].map((s) => path.join(D, `${id}_${s}_orig.png`)).filter((f) => fs.existsSync(f))];
    const cols = [...STYLES.map((s) => [s, null]), ['', '#8a5533']];
    for (let c = 0; c < cols.length; c++) { const [s, skin] = cols[c]; const hk = s + '|' + skin; if (!heads[hk]) heads[hk] = await sharp(await head(s, { back: BACK, skin, hairDir: HD }), { raw: { width: 1024, height: 1536, channels: 4 } }).png().toBuffer();
      const g = `<svg width="1024" height="1686"><line x1="0" x2="1024" y1="105" y2="105" stroke="#e33" stroke-width="2"/><line x1="0" x2="1024" y1="247" y2="247" stroke="#36f" stroke-width="1" stroke-dasharray="6 6"/></svg>`;
      const full = await sharp({ create: { width: 1024, height: 1686, channels: 4, background: '#f6f2f6' } }).composite([{ input: heads[hk], left: 0, top: 150 }, ...fl.map((f) => ({ input: f, left: 0, top: 0 })), { input: Buffer.from(g), left: 0, top: 0 }]).png().toBuffer();
      cells.push({ input: await sharp(full).extract({ left: 262, top: Y0 + 150, width: 500, height: YH }).resize(CW, CH).png().toBuffer(), left: LW + c * (CW + 4), top: 30 + r * (CH + 4) }); }
    cells.push({ input: Buffer.from(`<svg width="${LW}" height="${CH}"><text x="6" y="${CH / 2}" font-size="17" font-family="sans-serif">${id}</text></svg>`), left: 0, top: 30 + r * (CH + 4) }); r++; }
  const hdr = [...STYLES.map((s) => s || 'bun(기본)'), '어두운 피부'].map((s, c) => `<text x="${LW + c * (CW + 4) + 6}" y="20" font-size="16" font-family="sans-serif">${s}</text>`).join('');
  cells.push({ input: Buffer.from(`<svg width="${LW + 13 * (CW + 4)}" height="28">${hdr}</svg>`), left: 0, top: 0 });
  const f = path.join(OUT, `wear-B-head-${mode}.png`); await sharp({ create: { width: LW + 13 * (CW + 4), height: 30 + r * (CH + 4), channels: 3, background: '#fff' } }).composite(cells).png().toFile(f); console.log(f, ids.length); })();
