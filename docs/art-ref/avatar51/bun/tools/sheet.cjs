// 7) 보고 시트 → ../../sheets/bun-trace.png
// 원본 · 다시 쌓은 것 나란히 / 레이어 지도 / 옷 갈아입기 5장 · 이음새 · 피부 4색 속옷 차림 / 반투명 겹침 / 차이 지도 / 맨몸 / 색 바꿔 보기 / 게임 크기 110·360 / 얼굴 · 손 · 허리 · 무릎 · 신발 확대 / 숫자 / 어긋난 곳
const path = require('path'), fs = require('fs'); const L = require('./lib.cjs'); const sharp = L.sharp;
const ROOT = path.resolve(__dirname, '..'), WK = path.join(ROOT, 'work');
const M = JSON.parse(fs.readFileSync(path.join(WK, 'measure.json'), 'utf8'));
const SY = fs.existsSync(path.join(WK, 'synchro.json')) ? JSON.parse(fs.readFileSync(path.join(WK, 'synchro.json'), 'utf8')) : null;
const NOTES = fs.existsSync(path.join(ROOT, 'notes.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'notes.json'), 'utf8')) : [];
const C = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const txt = (s, size = 26, color = '#3a1830', w = null) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w || Math.ceil(s.length * size * 1.0) + 20}" height="${size + 14}"><text x="4" y="${size}" font-family="Malgun Gothic" font-size="${size}" font-weight="bold" fill="${color}">${esc(s)}</text></svg>`);
const bg = async (f, color = '#f3eef2') => { const m = await sharp(f).metadata(); return sharp({ create: { width: m.width, height: m.height, channels: 4, background: color } }).composite([{ input: f }]).png().toBuffer(); };
const fit = (buf, h) => sharp(buf).resize({ height: h }).png().toBuffer();
const crop = async (buf, [x, y, w, h], H) => sharp(await sharp(buf).extract({ left: x, top: y, width: w, height: h }).png().toBuffer()).resize({ height: H, kernel: 'nearest' }).png().toBuffer();
(async () => {
  const orig = await bg(path.join(WK, 'clean.png')), ours = await bg(path.join(WK, 'compose.png')), nude = await bg(path.join(WK, 'nude.png'));
  const lmap = await bg(path.join(WK, 'map.png'), '#3a3a3a');
  const { compose } = require('./compose.cjs');
  const diff = await bg(path.join(WK, 'diff.png'), '#ffffff');
  // 반투명 겹침: 원본 위에 다시 쌓은 것 50%
  const cr = await sharp(path.join(WK, 'compose.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); for (let j = 3; j < cr.data.length; j += 4) cr.data[j] = cr.data[j] >> 1;
  const ov = await sharp(orig).composite([{ input: await sharp(cr.data, { raw: cr.info }).png().toBuffer() }]).png().toBuffer();
  const PH = 840, PW = Math.round(PH * 1024 / 1536);
  const parts = [];
  let y = 20; parts.push({ input: txt('갸루 빌리지 51 · 번헤어 기본 캐릭터 정면 1단계 — 확정 원본 gpt/01-a.webp 를 그대로 레이어로 나눔 (크레딧 0)', 34, '#c0186a', 2400), left: 30, top: y }); y += 60;
  const row1 = [['원본 01-a', orig], ['기본 색 다시 쌓은 것 (원본 점 그대로)', ours], ['레이어 지도 (레이어마다 단색)', lmap], ['반투명 겹침 (원본 + 우리 50%)', ov], ['차이 지도 (회색 같음 · 주황 색 24↑)', diff], ['옷 뺀 몸 (3번 기본 몸 + 기본 속옷)', nude]];
  let x = 30; for (const [t, b] of row1) { parts.push({ input: txt(t, 20, '#3a1830', PW + 40), left: x, top: y }); parts.push({ input: await fit(b, PH), left: x, top: y + 34 }); x += PW + 14; }
  y += PH + 50;
  // 확대: 원본 | 우리
  const Z = [['얼굴', [370, 220, 290, 250]], ['왼손', [170, 760, 160, 130]], ['오른손', [700, 760, 160, 130]], ['허리', [400, 590, 230, 170]], ['무릎', [390, 960, 250, 130]], ['신발', [340, 1320, 350, 210]]];
  const ZH = 230; x = 30;
  for (const [t, r] of Z) { const a = await crop(orig, r, ZH), b = await crop(ours, r, ZH); const w = Math.round(r[2] * ZH / r[3]); if (x + 2 * w + 20 > 30 + 6 * (PW + 14)) { x = 30; y += ZH + 50; }
    parts.push({ input: txt(t + ' (왼 원본 · 오른 우리)', 18, '#3a1830', 2 * w + 10), left: x, top: y }); parts.push({ input: a, left: x, top: y + 28 }); parts.push({ input: b, left: x + w + 6, top: y + 28 }); x += 2 * w + 30; }
  y += ZH + 50;
  // 옷 갈아입기 5장 + 이음새 확대 + 피부 4색 속옷 차림 (body.fill = image 일 때)
  if (C.body && C.body.fill === 'image') { const { compose } = require('./compose.cjs');
    const O = [['옷 전부 입음 (= 01-a)', []], ['티만 뺌', ['tee']], ['치마만 뺌', ['skirt']], ['신발 · 레그워머 뺌', ['feet']], ['속옷만', ['inner']]]; const OB = [];
    for (const [t, h] of O) { const f = path.join(WK, 'o-' + (h.join('-') || 'all') + '.png'); await compose(f, {}, { hide: h }); OB.push([t, await bg(f, '#9aabba')]); }
    const OW = Math.floor((6 * (PW + 14) - 5 * 14) / 5), OH = Math.round(OW * 1536 / 1024); x = 30; parts.push({ input: txt('옷 갈아입기 — 보이는 팔 · 다리 · 목은 01-a 점 그대로, 옷 밑(어깨 · 몸통 · 골반 · 허벅지 위 · 종아리 · 발)만 3번 기본 몸', 22, '#3a1830', 2200), left: 30, top: y }); y += 36;
    for (const [t, b] of OB) { parts.push({ input: txt(t, 20, '#3a1830', OW), left: x, top: y }); parts.push({ input: await fit(b, OH), left: x, top: y + 30 }); x += OW + 14; } y += 30 + OH + 30;
    const SZ = [['어깨 · 목 (티 뺌 / 원본)', 1, [330, 440, 370, 230]], ['허벅지 · 치마 끝 (속옷만 / 원본)', 4, [360, 800, 300, 200]], ['무릎 아래 · 레그워머 위 (속옷만 / 원본)', 4, [370, 990, 280, 170]], ['발 · 발톱 (신발 뺌)', 3, [340, 1280, 340, 220]]];
    x = 30; const SH = 300; for (const [t, k, r] of SZ) { const a = await crop(OB[k][1], r, SH), b = await crop(OB[0][1], r, SH); const w = Math.round(r[2] * SH / r[3]); parts.push({ input: txt(t, 18, '#3a1830', 2 * w + 10), left: x, top: y }); parts.push({ input: a, left: x, top: y + 28 }); if (k !== 3) { parts.push({ input: b, left: x + w + 6, top: y + 28 }); x += 2 * w + 30; } else x += w + 30; }
    y += 28 + SH + 30;
    const SKC = [['피부 1', '#ffe6d8'], ['피부 2', '#f6c7a8'], ['피부 4', '#c98b5e'], ['피부 5', '#8a5533']]; x = 30; parts.push({ input: txt('피부 4색 속옷 차림 (속옷은 회색 그대로)', 22, '#3a1830', 900), left: 30, top: y }); y += 36;
    for (const [t, c] of SKC) { const f = path.join(WK, 'sk-' + c.slice(1) + '.png'); await compose(f, { body: c, face: c }, { hide: ['inner'] }); const b = await bg(f, '#9aabba'); parts.push({ input: txt(t + ' ' + c, 18, '#3a1830', 300), left: x, top: y }); parts.push({ input: await fit(b, 560), left: x, top: y + 26 }); x += Math.round(560 * 1024 / 1536) + 14; }
    y += 26 + 560 + 40; }
  // 색 바꾸기: 머리 4 · 피부 4 · 티 3 (얼굴 확대 같이)
  const V = [['원본', {}], ['머리 금발', { hair_back: '#e8c27a', hair_front: '#e8c27a' }], ['머리 핑크', { hair_back: '#ff6fae', hair_front: '#ff6fae' }], ['머리 블랙', { hair_back: '#2b2328', hair_front: '#2b2328' }], ['머리 애쉬', { hair_back: '#a9a6ad', hair_front: '#a9a6ad' }],
    ['피부 1', { body: '#ffe6d8', face: '#ffe6d8' }], ['피부 2', { body: '#f6c7a8', face: '#f6c7a8' }], ['피부 4', { body: '#c98b5e', face: '#c98b5e' }], ['피부 5', { body: '#8a5533', face: '#8a5533' }],
    ['티 블랙', { tee: '#202020' }], ['티 핫핑크', { tee: '#ff6fae' }], ['티 하늘', { tee: '#8fb8e8' }]];
  const VH = 420, VW = Math.round(VH * 1024 / 1536); x = 30; parts.push({ input: txt('색 바꾸기 (가운데 톤 = 고른 색, 붉은 어둠은 그늘에만 · 윤기 따로 · 눈썹은 자두갈색 고정) — 위 전신, 아래 얼굴 확대', 22, '#3a1830', 2000), left: 30, top: y }); y += 36;
  for (const [t, col] of V) { const f = path.join(WK, 'v-' + t.replace(/ /g, '') + '.png'); await compose(f, col); const b = await bg(f); parts.push({ input: txt(t, 18, '#3a1830', VW), left: x, top: y }); parts.push({ input: await fit(b, VH), left: x, top: y + 26 }); parts.push({ input: await crop(b, [370, 220, 290, 250], Math.round(VW * 250 / 290)), left: x, top: y + 26 + VH + 6 }); x += VW + 10; }
  y += 26 + VH + 6 + Math.round(VW * 250 / 290) + 40;
  // 게임 크기
  const gs = []; for (const h of [110, 360]) for (const b of [ours, nude]) gs.push([h, await fit(b, h)]);
  parts.push({ input: txt('게임 크기 110px · 360px (옷 · 맨몸)', 22, '#3a1830', 700), left: 30, top: y }); x = 30; for (const [h, b] of gs) { const m = await sharp(b).metadata(); parts.push({ input: b, left: x, top: y + 36 + (360 - h) }); x += m.width + 16; }
  // 숫자
  const lines = [`node 겹쳐 재기 (measure.cjs): 윤곽 겹침 IoU ${M.iou}% · 가장 많이 벗어난 곳 ${M.maxDevPx}px = 키의 ${M.maxDevPct}% (${M.maxDevAt}) · 색 차이 평균 ${M.color.meanAbs} · 24 넘게 다른 점 ${M.color.over24Pct}%`,
    `외곽선 굵기 (가로 폭 가운데값, 원본 → 우리 px): ` + Object.keys(M.line.원본).map((k) => `${k} ${M.line.원본[k]}→${M.line.제작[k]}`).join(' · ')];
  if (SY) { lines.push('3팀 synchro.js (원본 01-a 기준, 기획 7-1): ' + SY.filter((t) => /IoU|벗어|머리 :/.test(t[0])).map((t) => `${t[0]} ${t[1].split(' (')[0]}`).join(' · ')); lines.push('각도 차 (왼/오, 기준 1.5° 이내): ' + ['어깨선', '위팔', '아래팔', '손', '골반', '허벅지', '종아리', '발'].map((k) => { const r = SY.filter((t) => t[0].includes('각도 ' + k)); return `${k} ${r.map((t) => (t[1].match(/차 ([\d.]+)/) || [])[1]).join('/')}`; }).join(' · ')); lines.push('통과: ' + (SY.every((t) => t[3]) ? '전부 통과' : SY.filter((t) => !t[3]).map((t) => t[0]).join(', ') + ' 미통과')); }
  lines.push('솔직히 어긋난 곳 · 약한 곳:'); for (const n of NOTES) lines.push('· ' + n);
  let ty = y; for (const l of lines) { parts.push({ input: txt(l, 20, l.startsWith('·') ? '#7a2040' : '#3a1830', 2400), left: 1000, top: ty }); ty += 32; }
  const HH = Math.max(y + 420, ty + 30);
  fs.mkdirSync(path.resolve(ROOT, '../sheets'), { recursive: true });
  const out = path.resolve(ROOT, '../sheets/bun-trace.png');
  await sharp({ create: { width: 30 + 6 * (PW + 14) + 20, height: HH, channels: 4, background: '#ffffff' } }).composite(parts).png().toFile(out);
  console.log('sheet', out, HH);
})();
