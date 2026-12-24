// 머리 크기 확인 시트(12/24) — node sheet.cjs → sheets/hairfit-check.png
//   칸 = 헤어 12종(updo 가운데, updo 는 원본), 줄 = 얼굴형 round · square · long · diva · 어두운 피부(round) · 뒷모습
//   빨간 줄 = 두피 기준 y 97(updo 두피), 파란 세로줄 = 묶은 머리 폭 340(512±170), 초록 세로줄 = 푼 머리 폭 395(512±197) — y 250~350 에만
//   마지막 줄 = 제안: eyes_over(바깥 속눈썹 끝)를 앞머리 위에 — 지금 게임은 번헤어에만 그림
//   아직 안 맞춘 머리는 이름 뒤에 '(원본)'
const fs = require('fs'), path = require('path'), sharp = require('sharp'); const { head } = require('../../wear/B/head.cjs');
const HD = path.join(__dirname, 'doll2'), OUT = path.join(__dirname, '../../sheets/hairfit-check.png');
const ORDER = ['bun', 'bob', 'high_pony', 'hime', 'long', 'updo', 'mori_curl', 'side_pony', 'side_wave', 'twin', 'two_side_up', 'wolf'];
const ROWS = [['round', 'default'], ['square', 'square'], ['long', 'slim'], ['diva', 'diva'], ['어두운 피부', 'default', '#8a5533'], ['뒷모습', 'default', null, true], ['eyes_over 제안', 'default', null, false, true]];
const X0 = 212, Y0 = 0, CW = 600, CH = 560, S = 0.42, cw = Math.round(CW * S), ch = Math.round(CH * S), LW = 150;
(async () => { const cells = []; const lines = (back) => { let g = `<line x1="0" x2="${cw}" y1="${97 * S}" y2="${97 * S}" stroke="#e00" stroke-width="1.2"/>`; for (const [hw, c] of [[170, '#06f'], [197, '#0a4']]) for (const sg of [-1, 1]) { const x = (512 + sg * hw - X0) * S; g += `<line x1="${x}" x2="${x}" y1="${250 * S}" y2="${350 * S}" stroke="${c}" stroke-width="1.2"/>`; } return Buffer.from(`<svg width="${cw}" height="${ch}">${g}</svg>`); };
  for (let c = 0; c < ORDER.length; c++) { const s = ORDER[c], st = s === 'bun' ? '' : s, fit = fs.existsSync(path.join(HD, 'hair_front' + (st ? '_' + st : '') + '_orig.png'));
    for (let r = 0; r < ROWS.length; r++) { const [, shape, skin, back, over] = ROWS[r]; const b = await head(st, { shape, skin, back, hairDir: fit ? HD : null, acc: over ? [[path.join(__dirname, '../doll2/eyes_over_orig.png'), false]] : [] });
      cells.push({ input: await sharp(b, { raw: { width: 1024, height: 1536, channels: 4 } }).extract({ left: X0, top: Y0, width: CW, height: CH }).flatten({ background: '#f6f2f6' }).resize(cw, ch).composite([{ input: lines(back) }]).png().toBuffer(), left: LW + c * (cw + 4), top: 30 + r * (ch + 4) }); }
    cells.push({ input: Buffer.from(`<svg width="${cw}" height="28"><text x="4" y="20" font-size="17" font-family="sans-serif" font-weight="${s === 'updo' ? 'bold' : 'normal'}">${s}${s === 'updo' ? ' (기준)' : fit ? '' : ' (원본)'}</text></svg>`), left: LW + c * (cw + 4), top: 0 }); }
  ROWS.forEach(([n], r) => cells.push({ input: Buffer.from(`<svg width="${LW}" height="${ch}"><text x="4" y="${ch / 2}" font-size="17" font-family="sans-serif">${n}</text></svg>`), left: 0, top: 30 + r * (ch + 4) }));
  await sharp({ create: { width: LW + ORDER.length * (cw + 4), height: 30 + ROWS.length * (ch + 4), channels: 3, background: '#fff' } }).composite(cells).png().toFile(OUT); console.log(OUT); })();
