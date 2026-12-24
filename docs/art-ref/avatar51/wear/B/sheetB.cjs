// 머리 · 귀 소품 조합 시트(12/24): 줄 = 소품, 칸 = 헤어 12종(기본 번 + 11) + 마지막 칸 어두운 피부 #8a5533(기본 번)
//   node sheetB.cjs [front|back] → ../../sheets/wear-B-head-<front|back>.png. 뒤 소품(back_*)은 뒷모습 머리에. 색 고정 층(_metal · _lens)도 같이 올림
const fs = require('fs'), path = require('path'), sharp = require('sharp'); const { head, STYLES } = require('./head.cjs');
const D = path.join(__dirname, 'doll'), OUT = path.join(__dirname, '../../sheets'); const mode = process.argv[2] || 'front'; const BACK = mode === 'back';
const ids = Object.keys(require('./propsB.cjs')).filter((k) => k.startsWith('back_') === BACK);
const CW = 240, CH = 200, LW = 170;
(async () => { const cells = []; let r = 0;
  for (const id of ids) { const under = false; /* 귀걸이도 머리 위: 긴 머리는 귀를 덮어서 아래에 두면 안 보임 — 3팀 등록 때 귀걸이 층은 앞머리 위로 */ const acc = [[path.join(D, id + '_orig.png'), under], ...['metal', 'lens'].map((s) => path.join(D, `${id}_${s}_orig.png`)).filter((f) => fs.existsSync(f)).map((f) => [f, under])];
    const cols = [...STYLES.map((s) => [s, null]), ['', '#8a5533']];
    for (let c = 0; c < cols.length; c++) { const [s, skin] = cols[c]; const b = await head(s, { back: BACK, skin, acc }); cells.push({ input: await sharp(b, { raw: { width: 1024, height: 1536, channels: 4 } }).extract({ left: 212, top: 0, width: 600, height: 500 }).flatten({ background: '#f6f2f6' }).resize(CW, CH).png().toBuffer(), left: LW + c * (CW + 4), top: 30 + r * (CH + 4) }); }
    cells.push({ input: Buffer.from(`<svg width="${LW}" height="${CH}"><text x="6" y="${CH / 2}" font-size="17" font-family="sans-serif">${id}</text></svg>`), left: 0, top: 30 + r * (CH + 4) }); r++; }
  const hdr = [...STYLES.map((s) => s || 'bun(기본)'), '어두운 피부'].map((s, c) => `<text x="${LW + c * (CW + 4) + 6}" y="20" font-size="16" font-family="sans-serif">${s}</text>`).join('');
  cells.push({ input: Buffer.from(`<svg width="${LW + 13 * (CW + 4)}" height="28">${hdr}</svg>`), left: 0, top: 0 });
  const f = path.join(OUT, `wear-B-head-${mode}.png`); await sharp({ create: { width: LW + 13 * (CW + 4), height: 30 + r * (CH + 4), channels: 3, background: '#fff' } }).composite(cells).png().toFile(f); console.log(f, ids.length); })();
