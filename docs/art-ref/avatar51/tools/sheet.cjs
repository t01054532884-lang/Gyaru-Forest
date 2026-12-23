// 시안 비교 시트 (시안 2 = 기획서 부품 따 오기): 지금 / 새 얼굴 / 홍채 원 / 최종 스타일(4-style-intro) / 기획서 원본 부품(2-avatar-make)
// node sheet.cjs <렌더 폴더> <out.png>  (렌더 = preview51.js 로 게임 renderDoll 에서: old_* · new_* · hs_{p,t,v}_{hb,hf,rest})
const sharp = require('sharp'), path = require('path');
const { headShrink, CHIN } = require('./headshrink.cjs');
const [IN, OUT] = process.argv.slice(2), REF = path.resolve(__dirname, '../../../plan/ref-51/4-style-intro.webp'), PLAN = path.resolve(__dirname, '../../../plan/ref-51/2-avatar-make.webp'), DOLL = path.resolve(__dirname, '../doll');
const F = (n) => path.join(IN, n + '.png'), FACE = { left: 300, top: 330, width: 424, height: 330 }, BODY = { left: 150, top: 150, width: 724, height: 1360 };
const lab = (t, w, sz = 18, bg = null) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${sz + 12}">${bg ? `<rect width="${w}" height="${sz + 12}" rx="6" fill="${bg}"/>` : ''}<text x="${bg ? 8 : 0}" y="${sz + 2}" font-family="Malgun Gothic" font-size="${sz}" font-weight="bold" fill="${bg ? '#fff' : '#3a1a2a'}">${t}</text></svg>`);
const onBg = async (buf, bg = '#fff4f9') => { const m = await sharp(buf).metadata(); return sharp({ create: { width: m.width, height: m.height, channels: 4, background: bg } }).composite([{ input: buf }]).png().toBuffer(); };
const crop = async (src, r, w) => onBg(await sharp(src).extract(r).resize(w).png().toBuffer());
const face = (n, w) => crop(F(n), FACE, w);
(async () => {
  const hs = {}; for (const t of ['p', 't', 'v']) hs[t] = await headShrink(path.join(IN, 'hs_' + t));
  const s = hs.p.s, hsFace = (t) => ({ left: Math.round(512 - (512 - FACE.left) * s), top: Math.round(CHIN - (CHIN - FACE.top) * s), width: Math.round(FACE.width * s), height: Math.round(FACE.height * s) });
  const iris = await sharp(F('new_plum')).composite([{ input: path.join(DOLL, 'iris-target.png') }]).png().toBuffer();
  const W = 1700, C = [], put = (input, left, top) => C.push({ input, left, top }); let y = 16;
  put(lab('기획 51 시안 2 — 제작자 기획서(2-avatar-make) 퍼피아이 · 버튼노즈 · 글로시립을 따 와 게임 레이어로 나눔 (그림 세션 12/23, 크레딧 0)', W, 20), 20, y); y += 44;
  // ① 크게
  put(lab('① 크게 (렌즈 = 베리 브라운 #7a3446)', 700, 18, '#ff2d8a'), 20, y); y += 38;
  const bw = 318, cols = [['지금 얼굴', await face('old_lensA', bw)], ['새 얼굴', await face('new_plum', bw)], ['새 + 원하는 홍채 원(하늘색)', await crop(iris, FACE, bw)], ['최종 스타일 (4-style-intro)', await crop(REF, { left: 116, top: 598, width: 176, height: 137 }, bw)], ['기획서 원본 (눈·코·입 칸)', await onBg(await sharp({ create: { width: 424, height: 330, channels: 4, background: '#fff' } }).composite([{ input: await sharp(PLAN).extract({ left: 512, top: 335, width: 150, height: 112 }).resize(300).png().toBuffer(), left: 62, top: 0 }, { input: await sharp(PLAN).extract({ left: 640, top: 590, width: 104, height: 56 }).resize(140).png().toBuffer(), left: 8, top: 236 }, { input: await sharp(PLAN).extract({ left: 552, top: 790, width: 156, height: 90 }).resize(160).png().toBuffer(), left: 196, top: 236 }]).png().toBuffer()).then((b) => sharp(b).resize(bw).png().toBuffer())]];
  for (const [i, [t, b]] of cols.entries()) { put(lab(t, bw, 14), 20 + i * (bw + 18), y); put(b, 20 + i * (bw + 18), y + 26); }
  y += 26 + Math.round(bw * 330 / 424) + 24;
  // ② 몸 비율
  put(lab('② 머리만 줄인 게임 몸 + 새 얼굴 (임시 1:3.4 흉내 — 3팀 추천 배율이 나오면 그 몸으로 바꿈)', 1000, 18, '#ff2d8a'), 20, y); y += 38;
  const bh = 520; let x = 20;
  const bodies = [['지금 (1:2.4)', await crop(F('old_lensA'), BODY, Math.round(724 * bh / 1360))], ['새 얼굴 · 지금 비율', await crop(F('new_plum'), BODY, Math.round(724 * bh / 1360))], ['새 · 머리 줄임', await crop(hs.p.buf, BODY, Math.round(724 * bh / 1360))], ['트윈 핑크', await crop(hs.t.buf, BODY, Math.round(724 * bh / 1360))], ['턱 갸름(하트쉐입)', await crop(hs.v.buf, BODY, Math.round(724 * bh / 1360))], ['최종 스타일', await onBg(await sharp(REF).extract({ left: 10, top: 520, width: 290, height: 800 }).resize({ height: bh }).png().toBuffer())]];
  for (const [t, b] of bodies) { put(lab(t, 260, 14), x, y); put(b, x, y + 24); x += (await sharp(b).metadata()).width + 14; }
  y += 24 + bh + 24;
  // ③ 게임 크기
  put(lab('③ 머리 줄인 몸에서 얼굴 크기 — 방 안(얼굴 약 110px) · 지도(약 60px)', 900, 18, '#ff2d8a'), 20, y); y += 38;
  const fr = hsFace('p'); const hR = Math.round(1360 * 110 / (424 * s)), hM = Math.round(1360 * 60 / (424 * s)); x = 20;
  for (const [t, b] of [['방 안', await crop(hs.p.buf, BODY, Math.round(724 * hR / 1360))], ['지도', await crop(hs.p.buf, BODY, Math.round(724 * hM / 1360))], ['얼굴 110px', await crop(hs.p.buf, fr, 140)], ['얼굴 60px', await crop(hs.p.buf, fr, 76)], ['지금 얼굴 60px', await face('old_lensA', 76)]]) { put(lab(t, 160, 14), x, y); put(b, x, y + 24); x += (await sharp(b).metadata()).width + 24; }
  y += 24 + hR + 24;
  // ④⑤⑥
  const sm = 250, grid = async (title, cs) => { put(lab(title, 900, 18, '#ff2d8a'), 20, y); y += 38;
    for (const [i, [t, n]] of cs.entries()) { put(lab(t, sm, 14), 20 + i * (sm * 2 + 40), y); put(await face('old_' + n, sm), 20 + i * (sm * 2 + 40), y + 24); put(await face('new_' + n, sm), 20 + i * (sm * 2 + 40) + sm + 4, y + 24); }
    y += 24 + Math.round(sm * 330 / 424) + 26; };
  await grid('④ 피부색 3가지 — 원본 피부색 테 확인 (칸마다 왼쪽 = 지금 기본 렌즈, 오른쪽 = 새 · 베리 브라운)', [['밝음', 's0'], ['중간', 's2'], ['어두움', 's4']]);
  await grid('⑤ 렌즈 색 (기본 · 베리 · 블루)', [['기본 렌즈', 'base'], ['베리 브라운', 'lensA'], ['블루', 'lensB']]);
  await grid('⑥ 머리 — 앞머리 있음(히메컷) · 없음(하이 포니) · 트윈', [['앞머리 있음', 'bangs'], ['앞머리 없음', 'nobangs'], ['트윈', 'bun']]);
  await sharp({ create: { width: W, height: y + 10, channels: 4, background: '#ffffff' } }).composite(C).png().toFile(OUT); console.log('ok', OUT, y);
})();
