// 시안 비교 시트: 지금 얼굴 / 새 얼굴 / 기획서 — 크게 · 방 안 크기 · 지도 크기, 피부 3, 렌즈 2, 앞머리 있음·없음
// node sheet.cjs <렌더 폴더(old_*.png · new_*.png)> <out.png>   (렌더는 preview51.js 로 게임 renderDoll 에서 뽑음)
const sharp = require('sharp'), path = require('path');
const [IN, OUT] = process.argv.slice(2), REF = path.resolve(__dirname, '../../../plan/ref-51/2-avatar-make.webp');
const F = (n) => path.join(IN, n + '.png'), FACE = { left: 300, top: 330, width: 424, height: 330 }, BODY = { left: 150, top: 150, width: 724, height: 1360 };
const lab = (t, w, sz = 18, bg = null) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${sz + 12}">${bg ? `<rect width="${w}" height="${sz + 12}" rx="6" fill="${bg}"/>` : ''}<text x="${bg ? 8 : 0}" y="${sz + 2}" font-family="Malgun Gothic" font-size="${sz}" font-weight="bold" fill="${bg ? '#fff' : '#3a1a2a'}">${t}</text></svg>`);
const onBg = async (buf, bg = '#fff4f9') => { const m = await sharp(buf).metadata(); return sharp({ create: { width: m.width, height: m.height, channels: 4, background: bg } }).composite([{ input: buf }]).png().toBuffer(); };
const face = async (n, w) => onBg(await sharp(F(n)).extract(FACE).resize(w).png().toBuffer());
const body = async (n, h) => onBg(await sharp(F(n)).extract(BODY).resize({ height: h }).png().toBuffer());
const refFace = (w) => sharp(REF).extract({ left: 70, top: 262, width: 212, height: 165 }).resize(w).png().toBuffer();
const refBody = (h) => sharp(REF).extract({ left: 0, top: 150, width: 330, height: 870 }).resize({ height: h }).png().toBuffer();
(async () => {
  const W = 1560, C = [], put = (input, left, top) => C.push({ input, left, top }); let y = 16;
  put(lab('기획 51 시안 — 퍼피페이스 + 퍼피아이 + 버튼노즈 + 글로시립 (게임 몸 그대로, 그림 세션 12/23, 크레딧 0)', W, 22), 20, y); y += 46;
  // ① 크게
  put(lab('① 크게', 300, 18, '#ff2d8a'), 20, y); y += 38;
  const big = 480; for (const [i, [t, b]] of [['지금 얼굴', await face('old_base', big)], ['새 얼굴 (시안)', await face('new_base', big)], ['기획서', await refFace(big)]].entries()) { put(lab(t, big, 16), 20 + i * (big + 30), y); put(b, 20 + i * (big + 30), y + 28); }
  y += 28 + Math.round(big * 330 / 424) + 24;
  // ② 방 안 크기 (얼굴 약 110px) · ③ 지도 크기 (얼굴 약 60px)
  put(lab('② 방 안 크기 (얼굴 약 110px)', 600, 18, '#ff2d8a'), 20, y); put(lab('③ 지도 크기 (얼굴 약 60px)', 600, 18, '#ff2d8a'), 820, y); y += 38;
  const hR = Math.round(1360 * 110 / 420), hM = Math.round(1360 * 60 / 420);
  let x = 20; for (const [t, b] of [['지금', await body('old_base', hR)], ['새', await body('new_base', hR)], ['기획서', await refBody(hR)]]) { put(lab(t, 200, 15), x, y); put(b, x, y + 26); x += (await sharp(b).metadata()).width + 24; }
  x = 820; for (const [t, b] of [['지금', await body('old_base', hM)], ['새', await body('new_base', hM)], ['기획서', await refBody(hM)]]) { put(lab(t, 200, 15), x, y); put(b, x, y + 26); x += (await sharp(b).metadata()).width + 30; }
  x = 1180; put(lab('지도 얼굴만 (60px)', 300, 15), x, y); for (const [i, n] of ['old_base', 'new_base'].entries()) put(await face(n, 140), x + i * 160, y + 26);
  y += 26 + hR + 28;
  // ④ 피부 3 · ⑤ 렌즈 2 · ⑥ 머리
  const sm = 236, grid = async (title, cols) => { put(lab(title, 900, 18, '#ff2d8a'), 20, y); y += 38;
    for (const [i, [t, n]] of cols.entries()) { put(lab(t, sm, 14), 20 + i * (sm * 2 + 30), y); put(await face('old_' + n, sm), 20 + i * (sm * 2 + 30), y + 24); put(await face('new_' + n, sm), 20 + i * (sm * 2 + 30) + sm + 4, y + 24); }
    y += 24 + Math.round(sm * 330 / 424) + 26; };
  await grid('④ 피부색 3가지 (각 칸 왼쪽 = 지금, 오른쪽 = 새)', [['밝음', 's0'], ['중간', 's2'], ['어두움', 's4']]);
  await grid('⑤ 렌즈 색 2가지 + 기본', [['기본 렌즈', 'base'], ['베리 브라운', 'lensA'], ['블루', 'lensB']]);
  await grid('⑥ 머리 — 앞머리 있음(히메컷) · 없음(하이 포니) · 번', [['앞머리 있음', 'bangs'], ['앞머리 없음', 'nobangs'], ['번(기획서 머리)', 'bun']]);
  await sharp({ create: { width: W, height: y + 10, channels: 4, background: '#ffffff' } }).composite(C).png().toFile(OUT); console.log('ok', OUT, y);
})();
