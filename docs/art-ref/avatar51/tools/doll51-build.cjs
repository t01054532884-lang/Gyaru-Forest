// 51 새 아바타 그림 → public/doll51 (3팀 12/23, CONNECT-PLAN 1절 2번)
// bun/doll/*.png 를 그림 있는 칸만 잘라 무손실 webp 로, 자른 자리 · 가운데 톤을 public/doll51/layers51.json 에
// 실행 (garu-forest 에서): NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/doll51-build.cjs
// bun/doll 은 읽기만 (그림 세션 것). 다시 돌리면 public/doll51 을 새로 씀
const path = require('path'), fs = require('fs'), sharp = require('sharp');
const ROOT = path.resolve(__dirname, '../../../..'), SRC = path.join(ROOT, 'docs/art-ref/avatar51/bun/doll'), GPT = path.join(ROOT, 'docs/art-ref/avatar51/gpt'), OUT = path.join(ROOT, 'public/doll51');
const W = 1024, H = 1536;

async function crop(file, outName) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== W || info.height !== H) throw new Error(`${file}: ${info.width}×${info.height}`);
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  await sharp(data, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: w, height: h }).webp({ lossless: true }).toFile(path.join(OUT, outName));
  // 가운데 톤 (mask 만): 알파 200 넘는 점의 회색 가운데값 / 200 (compose.cjs 와 같음)
  let mid = null;
  if (outName.includes('_mask')) { const v = []; for (let j = 0; j < W * H; j++) if (data[j * 4 + 3] > 200) v.push(data[j * 4]); v.sort((a, b) => a - b); mid = Math.max(0.3, (v[v.length >> 1] || 200) / 200); }
  return { box: [x0, y0, w, h], mid };
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const meta = JSON.parse(fs.readFileSync(path.join(SRC, 'layers.json'), 'utf8'));
  const layers = {};
  for (const L of meta.layers) {
    const e = { base: L.base || null, files: {} };
    for (const k of ['orig', 'mask', 'gloss', 'fixed']) {
      const f = path.join(SRC, `${L.name}_${k}.png`);
      if (!fs.existsSync(f)) continue;
      const r = await crop(f, `${L.name}_${k}.webp`);
      if (!r) continue;
      e.files[k] = r.box; if (r.mid) e.mid = +r.mid.toFixed(4);
    }
    layers[L.name] = e;
  }
  // 뒷모습: 레이어가 오기 전 임시로 통 그림 (02-back-fit, 01-a 자리에 맞춘 것) — 신발 밑 1517
  const back = await crop(path.join(GPT, '02-back-fit.webp'), 'back_full.webp');
  const out = {
    note: '51 새 아바타 레이어 (bun/doll 에서 doll51-build.cjs 로 만듦 — 직접 고치지 말 것). 좌표 = 01-a 픽셀 (1024×1536). box = [x, y, w, h]',
    frame: { w: W, h: H }, ground: 1523, barefoot: 1425,
    order: meta.order, layers, line: meta.line,
    back: { file: 'back_full.webp', box: back.box, sole: 1517 },
  };
  fs.writeFileSync(path.join(OUT, 'layers51.json'), JSON.stringify(out));
  const size = fs.readdirSync(OUT).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0);
  console.log('ok', Object.keys(layers).length, 'layers', (size / 1024).toFixed(0) + 'KB');
})();
