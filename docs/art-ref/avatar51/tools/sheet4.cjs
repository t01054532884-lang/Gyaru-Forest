// 시안 4 비교 시트 (시안 2 방향 + 관리자팀 4가지 수정): 히메컷·트윈·긴 머리(롱 웨이브) / 지금 vs 새 / 4-style-intro 얼굴 / 기획서 원본 칸 / 3팀 몸(머리 0.75 + 다리 1.1, tools/headscale.js)
// node sheet3.cjs <렌더 폴더> <out.png>  렌더 = n_* (새) · o_* (지금) : hime twin s0 s4 lensD lensB b_hime b_twin, n_rest(머리 없이)
const sharp = require('sharp'), path = require('path');
const [IN, OUT] = process.argv.slice(2), P = (n) => path.resolve(__dirname, '../../../plan/ref-51/' + n), DOLL = path.resolve(__dirname, '../doll');
const F = (n) => path.join(IN, n + '.png'), FACE = { left: 300, top: 330, width: 424, height: 330 }, BODY = { left: 150, top: 230, width: 724, height: 1280 };
const lab = (t, w, sz = 18, bg = null) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${sz + 12}">${bg ? `<rect width="${w}" height="${sz + 12}" rx="6" fill="${bg}"/>` : ''}<text x="${bg ? 8 : 0}" y="${sz + 2}" font-family="Malgun Gothic" font-size="${sz}" font-weight="bold" fill="${bg ? '#fff' : '#3a1a2a'}">${t}</text></svg>`);
const onBg = async (buf, bg = '#fff4f9') => { const m = await sharp(buf).metadata(); return sharp({ create: { width: m.width, height: m.height, channels: 4, background: bg } }).composite([{ input: buf }]).png().toBuffer(); };
const crop = async (src, r, w) => onBg(await sharp(src).extract(r).resize(w).png().toBuffer());
const face = (n, w) => crop(F(n), FACE, w);
(async () => {
  const W = 1700, C = [], put = (input, left, top) => C.push({ input, left, top }); let y = 16;
  const row = async (title, items, w) => { put(lab(title, W - 40, 18, '#ff2d8a'), 20, y); y += 38; let x = 20, hmax = 0;
    for (const [t, b] of items) { const m = await sharp(b).metadata(); put(lab(t, Math.max(m.width, 120), 14), x, y); put(b, x, y + 24); x += m.width + 14; hmax = Math.max(hmax, m.height); } y += 24 + hmax + 22; };
  put(lab('기획 51 시안 4 — 시안 2(기획서 부품) + 반짝임 흰색 또렷 · 윗눈꺼풀 홍채 위 약 30% · 코 그늘만 · 3팀 몸 (크레딧 0)', W, 19), 20, y); y += 44;
  const iris = await sharp(F('n_rest')).composite([{ input: path.join(DOLL, 'iris-target.png') }]).png().toBuffer();
  const plan = await onBg(await sharp({ create: { width: 424, height: 330, channels: 4, background: '#fff' } }).composite([{ input: await sharp(P('2-avatar-make.webp')).extract({ left: 512, top: 335, width: 150, height: 112 }).resize(300).png().toBuffer(), left: 62, top: 0 }, { input: await sharp(P('2-avatar-make.webp')).extract({ left: 640, top: 590, width: 104, height: 56 }).resize(140).png().toBuffer(), left: 8, top: 236 }, { input: await sharp(P('2-avatar-make.webp')).extract({ left: 552, top: 790, width: 156, height: 90 }).resize(160).png().toBuffer(), left: 196, top: 236 }]).png().toBuffer());
  const bw = 318;
  await row('① 크게 — 렌즈 베리 브라운 #7a3446', [['지금 (히메컷)', await face('o_hime', bw)], ['새 (히메컷)', await face('n_hime', bw)], ['새 · 머리 없이 + 홍채 원(하늘색)', await crop(iris, FACE, bw)], ['최종 스타일 4-style-intro', await crop(P('4-style-intro.webp'), { left: 116, top: 598, width: 176, height: 137 }, bw)], ['기획서 원본 칸', await sharp(plan).resize(bw).png().toBuffer()]]);
  await row('② 트윈 · 긴 머리(롱 웨이브 — 앞머리 없는 생머리 스타일은 게임에 없음)', [['지금 (트윈)', await face('o_twin', bw)], ['새 (트윈)', await face('n_twin', bw)], ['지금 (긴 머리)', await face('o_long', bw)], ['새 (긴 머리)', await face('n_long', bw)], ['최종 스타일 (트윈)', await crop(P('4-style-intro.webp'), { left: 322, top: 655, width: 176, height: 137 }, bw)]]);
  const bh = 500, bwid = Math.round(724 * bh / 1280);
  await row('③ 3팀 몸 — 머리 0.75 + 다리 1.1 (tools/headscale.js composite) · 비교 0.62 + 다리 1.1', [['지금 얼굴 · 3팀 몸', await crop(F('o_b_hime'), BODY, bwid)], ['새 · 히메컷 1:3.31', await crop(F('n_b_hime'), BODY, bwid)], ['새 · 트윈 1:3.38', await crop(F('n_b_twin'), BODY, bwid)], ['새 · 긴 머리 1:3.38', await crop(F('n_b_long'), BODY, bwid)], ['비교 0.62 · 긴 머리 1:3.88', await crop(F('n_b62_long'), BODY, bwid)], ['최종 스타일', await onBg(await sharp(P('4-style-intro.webp')).extract({ left: 230, top: 520, width: 290, height: 800 }).resize({ height: bh }).png().toBuffer())]]);
  // 게임 크기: 3팀 몸에서 얼굴 칸(머리 0.75)
  const k = 0.75, fr = { left: Math.round(512 - (512 - FACE.left) * k), top: Math.round(678 - (678 - FACE.top) * k) - 32, width: Math.round(FACE.width * k), height: Math.round(FACE.height * k) };
  await row('④ 게임 크기 — 방 안(얼굴 약 110px) · 지도(약 60px), 3팀 몸', [['새 110px', await crop(F('n_b_hime'), fr, 140)], ['새 60px', await crop(F('n_b_hime'), fr, 76)], ['지금 110px', await crop(F('o_b_hime'), fr, 140)], ['지금 60px', await crop(F('o_b_hime'), fr, 76)], ['방 안 몸', await crop(F('n_b_hime'), BODY, 200)], ['지도 몸', await crop(F('n_b_hime'), BODY, 110)]]);
  const sm = 250;
  await row('⑤ 피부 밝음 · 어두움 — 원본 피부색 테 확인 (지금 / 새)', [['밝음 지금', await face('o_s0', sm)], ['밝음 새', await face('n_s0', sm)], ['어두움 지금', await face('o_s4', sm)], ['어두움 새', await face('n_s4', sm)]]);
  await row('⑥ 렌즈 기본 · 블루 (트윈, 지금 / 새)', [['기본 지금', await face('o_lensD', sm)], ['기본 새', await face('n_lensD', sm)], ['블루 지금', await face('o_lensB', sm)], ['블루 새', await face('n_lensB', sm)]]);
  await sharp({ create: { width: W, height: y + 10, channels: 4, background: '#ffffff' } }).composite(C).png().toFile(OUT); console.log('ok', y);
})();
