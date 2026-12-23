// 머리만 줄인 게임 몸 흉내 (시안 시트용): 게임 renderDoll 로 뒷머리(hb)·앞머리(hf)·나머지(rest)를 따로 뽑아
// 턱(y 712) 아래 몸은 그대로, 머리(얼굴+머리카락 전부)만 턱 가운데 기준으로 줄여 다시 겹침
// 머리카락까지 넣은 머리 : 전체 키 = 1 : R (기본 3.4, 최종 스타일 4-style-intro). 옷은 안 건드림
const sharp = require('sharp');
const CHIN = 712, FOOT = 1482;
async function topOf(files) { let t = 1e9; for (const f of files) { const r = await sharp(f).trim().toBuffer({ resolveWithObject: true }); t = Math.min(t, -r.info.trimOffsetTop); } return t; }
async function headShrink(pre, R = 3.4) {
  const [hb, hf, rest] = ['hb', 'hf', 'rest'].map((n) => `${pre}_${n}.png`);
  const top = await topOf([hb, hf, rest]), s = (FOOT - CHIN) / (R - 1) / (CHIN - top);
  const sh = async (f, cut) => { const src = cut ? await sharp(f).extract({ left: 0, top: 0, width: 1024, height: CHIN }).png().toBuffer() : await sharp(f).png().toBuffer();
    const m = await sharp(src).metadata(); return { input: await sharp(src).resize(Math.round(m.width * s), Math.round(m.height * s)).png().toBuffer(), left: Math.round(512 - 512 * s), top: Math.round(CHIN - CHIN * s) }; };
  const erase = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1536"><rect width="1024" height="${CHIN}" fill="#000"/></svg>`);
  const body = await sharp(rest).composite([{ input: erase, blend: 'dest-out' }]).png().toBuffer();
  const B = await sh(hb, false), H = await sh(rest, true), F = await sh(hf, false);
  // 줄인 그림이 1024×1536 밖으로 나가지 않게 (아래로 넘치는 뒷머리는 잘림)
  const fit = async (o) => { const m = await sharp(o.input).metadata(), h = Math.min(m.height, 1536 - o.top); return { ...o, input: await sharp(o.input).extract({ left: 0, top: 0, width: m.width, height: h }).png().toBuffer() }; };
  const buf = await sharp({ create: { width: 1024, height: 1536, channels: 4, background: '#0000' } }).composite([await fit(B), { input: body }, await fit(H), await fit(F)]).png().toBuffer();
  return { buf, s };
}
module.exports = { headShrink, CHIN };
if (require.main === module) headShrink(process.argv[2], +(process.argv[4] || 3.4)).then(({ buf, s }) => sharp(buf).toFile(process.argv[3]).then(() => console.log('ok', s.toFixed(3))));
