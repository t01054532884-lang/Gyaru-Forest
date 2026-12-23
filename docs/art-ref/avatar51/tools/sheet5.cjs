// 시안 5 짧은 시트 (관리자팀 12/23): 트윈·긴 머리 지금/새/4-style-intro, 앞머리 없는 얼굴(머리 없이), 3팀 몸 전신 2개, 렌즈 기본·블루
// node sheet5.cjs <렌더 폴더> <out.png>  렌더 = n_{twin,long,rest,lensD,lensB,b_twin,b_long} · o_{twin,long,lensD,lensB}
const sharp = require('sharp'), path = require('path');
const [IN, OUT] = process.argv.slice(2), P = (n) => path.resolve(__dirname, '../../../plan/ref-51/' + n), REF = P('4-style-intro.webp');
const F = (n) => path.join(IN, n + '.png'), FACE = { left: 300, top: 330, width: 424, height: 330 }, BODY = { left: 150, top: 230, width: 724, height: 1280 };
const lab = (t, w, sz = 18, bg = null) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${sz + 12}">${bg ? `<rect width="${w}" height="${sz + 12}" rx="6" fill="${bg}"/>` : ''}<text x="${bg ? 8 : 0}" y="${sz + 2}" font-family="Malgun Gothic" font-size="${sz}" font-weight="bold" fill="${bg ? '#fff' : '#3a1a2a'}">${t}</text></svg>`);
const onBg = async (buf) => { const m = await sharp(buf).metadata(); return sharp({ create: { width: m.width, height: m.height, channels: 4, background: '#fff4f9' } }).composite([{ input: buf }]).png().toBuffer(); };
const crop = async (src, r, w) => onBg(await sharp(src).extract(r).resize(w).png().toBuffer());
(async () => {
  const W = 1700, C = [], put = (input, left, top) => C.push({ input, left, top }); let y = 16;
  const row = async (title, items) => { put(lab(title, W - 40, 18, '#ff2d8a'), 20, y); y += 38; let x = 20, hm = 0;
    for (const [t, b] of items) { const m = await sharp(b).metadata(); put(lab(t, Math.max(m.width, 120), 14), x, y); put(b, x, y + 24); x += m.width + 14; hm = Math.max(hm, m.height); } y += 24 + hm + 22; };
  put(lab('기획 51 시안 5 — 시안 2와 3의 중간: 눈 가로 1.18 · 윗눈꺼풀 홍채 위 1/4 · 안쪽 아이라인 가늘게 · 홍채 아래 둥글게 · 반짝임 흰색 · 눈꼬리 속눈썹 덩어리 (크레딧 0)', W, 18), 20, y); y += 44;
  const w = 318, f = (n) => crop(F(n), FACE, w);
  await row('① 트윈 — 지금 / 새 / 4-style-intro 트윈 얼굴 (렌즈 베리 브라운)', [['지금', await f('o_twin')], ['새', await f('n_twin')], ['최종 스타일 (트윈)', await crop(REF, { left: 322, top: 655, width: 176, height: 137 }, w)], ['새 · 앞머리 없이(머리 빼고)', await f('n_rest')]]);
  await row('② 긴 머리(롱 웨이브 — 앞머리 없는 긴 생머리는 게임에 없음) — 지금 / 새 / 4-style-intro', [['지금', await f('o_long')], ['새', await f('n_long')], ['최종 스타일 (긴 머리)', await crop(REF, { left: 530, top: 625, width: 176, height: 137 }, w)]]);
  const bh = 560, bw = Math.round(724 * bh / 1280);
  await row('③ 3팀 몸 — 머리 0.75 + 다리 1.1 (tools/headscale.js composite)', [['트윈 1:3.38', await crop(F('n_b_twin'), BODY, bw)], ['긴 머리 1:3.38', await crop(F('n_b_long'), BODY, bw)], ['최종 스타일', await onBg(await sharp(REF).extract({ left: 230, top: 520, width: 290, height: 800 }).resize({ height: bh }).png().toBuffer())]]);
  const sm = 300;
  await row('④ 렌즈 기본 · 블루 (지금 / 새)', [['기본 지금', await crop(F('o_lensD'), FACE, sm)], ['기본 새', await crop(F('n_lensD'), FACE, sm)], ['블루 지금', await crop(F('o_lensB'), FACE, sm)], ['블루 새', await crop(F('n_lensB'), FACE, sm)]]);
  await sharp({ create: { width: W, height: y + 10, channels: 4, background: '#ffffff' } }).composite(C).png().toFile(OUT); console.log('ok', y);
})();
