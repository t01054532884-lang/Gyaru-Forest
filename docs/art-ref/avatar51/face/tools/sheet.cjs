// 시트 ① 얼굴 부품: 눈매 6 × 앞머리 켬/끔, 입술 5 + 입술 색 3, 코 4, 얼굴형 5, 섞은 조합 8 → ../../sheets/face-parts.png
const path = require('path'), fs = require('fs'); const { sharp, FACE } = require('./flib.cjs'); const { compose } = require('./compose.cjs');
const C = JSON.parse(fs.readFileSync(path.join(FACE, 'config.json'), 'utf8'));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const txt = (s, size = 24, color = '#3a1830', w = null) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w || Math.ceil(s.length * size * 1.0) + 20}" height="${size + 14}"><text x="4" y="${size}" font-family="Malgun Gothic" font-size="${size}" font-weight="bold" fill="${color}">${esc(s)}</text></svg>`);
const BG = '#c9d3dc', CW = 300, CH = 300, CROP = { left: 362, top: 200, width: 300, height: 300 }, ZOOM = { left: 452, top: 360, width: 120, height: 80 };
async function cell(o, crop = CROP, scale = 1) { const r = await compose(null, o); const b = await sharp(r, { raw: { width: 1024, height: 1536, channels: 4 } }).png().toBuffer();
  const full = await sharp({ create: { width: 1024, height: 1536, channels: 4, background: BG } }).composite([{ input: b }]).png().toBuffer();
  return sharp(full).extract(crop).resize({ width: Math.round(crop.width * scale), kernel: 'lanczos3' }).png().toBuffer(); }
(async () => {
  const E = C.eyeParts, M = C.mouthParts, S = C.shapes; const parts = []; let y = 20; const W = 20 + 6 * (CW + 12) + 10;
  const title = (s, sub) => { parts.push({ input: txt(s, 30, '#3a1830', W - 40), left: 20, top: y }); y += 46; if (sub) { parts.push({ input: txt(sub, 18, '#6a5060', W - 40), left: 20, top: y }); y += 32; } };
  const row = async (items, crop, scale, cw) => { let x = 20; for (const [label, o] of items) { parts.push({ input: await cell(o, crop, scale), left: x, top: y }); parts.push({ input: txt(label, 20, '#3a1830', cw), left: x, top: y + Math.round(crop.height * scale) + 4 }); x += cw + 12; } y += Math.round(crop.height * scale) + 44; };
  title('갸루 빌리지 아바타 51 — 얼굴 부품 시트 ①', '01-a 비율 그대로. 기본(퍼피 눈 · 01-a 입 · 코 · 퍼피 얼굴형) 과 01-a 차이: 평균 0.66/255, 24 넘는 점 0.11%. 바뀌는 부품만 갈아 끼움');
  title('눈매 6종 — 앞머리 켬', '09 위줄 퍼피 · 캣츠 · 돌리, 아래줄 빅글램 · 슬리피 · 폭시. 퍼피 = 01-a 눈. 두 눈 홍채 가운데 = 01-a 동공 자리');
  await row(E.types.map((t, i) => [E.typesKo[i], { eye: t }]), CROP, 1, CW);
  title('눈매 6종 — 앞머리 끔', '앞머리만 빼고 옆머리 · 정수리는 남김(머리선 반타원). 07 이마 · 07 눈썹이 드러남. 퍼피는 09 퍼피 눈(01-a 눈은 위 속눈썹이 앞머리에 잘려 있음)');
  await row(E.types.map((t, i) => [E.typesKo[i], { eye: t, bangs: false }]), CROP, 1, CW);
  title('눈동자 색 바꾸기', '홍채 레이어(_mask 3단계 + _gloss + 고정 동공 · 테)만 다시 칠함');
  await row([['퍼피 · 블루', { colors: { eyes_iris: '#3f7fd0' } }], ['캣츠 · 그린', { eye: 'cats', colors: { eyes_iris: '#3c9a5c' } }], ['돌리 · 그레이', { eye: 'dolly', colors: { eyes_iris: '#8a8f9c' } }], ['빅글램 · 브라운', { eye: 'bigglam', colors: { eyes_iris: '#8a5530' } }], ['슬리피 · 바이올렛', { eye: 'sleepy', colors: { eyes_iris: '#8a50c8' } }], ['폭시 · 골드', { eye: 'foxy', colors: { eyes_iris: '#c89a30' } }]], CROP, 1, CW);
  title('입술 5종 + 01-a', '09 왼쪽부터 글로시 · 하트 · 체리 · 섹시 · 러블리. 01-a 입 폭 47px 에 맞춤, 입 선 가운데 = 01-a 입 선');
  const lipCells = [['01-a(기본)', {}], ...M.lipTypes.map((t, i) => [M.lipTypesKo[i], { lip: t }])];
  await row(lipCells.map(([l, o]) => [l, o]), ZOOM, 2.5, CW);
  title('입술 색 3가지', '입술 몸통만 다시 칠함, 입 선 · 윤기는 그대로');
  await row([['글로시 · 코랄', { lip: 'glossy', colors: { lips: '#ff6f5e' } }], ['체리 · 레드', { lip: 'cherry', colors: { lips: '#c81e3c' } }], ['섹시 · 누드', { lip: 'sexy', colors: { lips: '#c98a7a' } }], ['러블리 · 플럼', { lip: 'lovely', colors: { lips: '#8e2a5a' } }], ['하트 · 핫핑크', { lip: 'heart', colors: { lips: '#ff2d8a' } }]], ZOOM, 2.5, CW);
  title('코 4종 + 01-a', '09 왼쪽부터 버튼 · 업턴 · 하이브릿지 · 도트. 콧구멍 · 그늘을 연하게 해 01-a 그림체에 맞춤, 크기 = 01-a 코 폭');
  await row([['01-a(기본)', {}], ...M.noseTypes.map((t, i) => [M.noseTypesKo[i], { nose: t }])], ZOOM, 2.5, CW);
  title('얼굴형 5종', '퍼피 = 01-a 그대로. 귀 가운데(y 365) 위는 다섯 다 같고 볼 · 턱만 08 을 따름. 베이비는 턱을 짧고 넓게 손봄. 08 이마 하이라이트는 안 씀');
  await row(S.types.map((t, i) => [S.typesKo[i], { shape: t }]), { left: 362, top: 230, width: 300, height: 270 }, 1, CW);
  title('섞은 조합 8가지', '눈 · 입 · 코 · 얼굴형 · 눈동자 색 · 입술 색 · 머리 색을 자유롭게');
  const mix = [['캣츠·체리·업턴·하트형', { eye: 'cats', lip: 'cherry', nose: 'upturn', shape: 'heart' }], ['돌리·러블리·버튼·베이비', { eye: 'dolly', lip: 'lovely', nose: 'button', shape: 'baby', colors: { eyes_iris: '#3f7fd0' } }], ['빅글램·섹시·하이브릿지·슬림', { eye: 'bigglam', lip: 'sexy', nose: 'highbridge', shape: 'slim', colors: { lips: '#c81e3c' } }],
    ['슬리피·글로시·도트·스퀘어', { eye: 'sleepy', lip: 'glossy', nose: 'dot', shape: 'square', colors: { eyes_iris: '#8a5530' } }], ['폭시·하트·업턴·슬림 금발', { eye: 'foxy', lip: 'heart', nose: 'upturn', shape: 'slim', colors: { hair: '#f2c46a' } }], ['퍼피·체리·버튼·베이비 앞머리 끔', { lip: 'cherry', nose: 'button', shape: 'baby', bangs: false }],
    ['캣츠·섹시·도트·하트형 블랙', { eye: 'cats', lip: 'sexy', nose: 'dot', shape: 'heart', colors: { hair: '#2a2228', lips: '#c98a7a' } }], ['돌리·글로시·하이브릿지·스퀘어', { eye: 'dolly', lip: 'glossy', nose: 'highbridge', shape: 'square', colors: { eyes_iris: '#3c9a5c', lips: '#ff6f5e' } }]];
  await row(mix.slice(0, 4), CROP, 1, CW + 70); await row(mix.slice(4), CROP, 1, CW + 70);
  title('게임 크기(전신 축소)', '왼쪽부터 기본 · 캣츠/체리/하트형 · 빅글램/섹시/슬림 · 폭시/하트/슬림 금발 — 몸 높이 360px, 180px');
  { let x = 20; for (const o of [{}, mix[0][1], mix[2][1], mix[4][1]]) { const r = await compose(null, o); const b = await sharp(r, { raw: { width: 1024, height: 1536, channels: 4 } }).png().toBuffer(); for (const hgt of [360, 180]) { const sm = await sharp(await sharp({ create: { width: 1024, height: 1536, channels: 4, background: BG } }).composite([{ input: b }]).png().toBuffer()).resize({ height: hgt, kernel: 'lanczos3' }).png().toBuffer(); parts.push({ input: sm, left: x, top: y }); x += Math.round(hgt * 1024 / 1536) + 10; } x += 20; } y += 380; }
  const out = path.resolve(FACE, '../sheets/face-parts.png');
  await sharp({ create: { width: W, height: y + 20, channels: 4, background: '#ffffff' } }).composite(parts).png().toFile(out); console.log(out, W, y + 20);
})();
