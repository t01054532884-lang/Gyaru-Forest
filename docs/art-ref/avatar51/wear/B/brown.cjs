// 나나 갈색 리본(ribbon_brown, 12/24): B7 아래 오른쪽이 핫핑크로 나와서 분홍 칸만 초콜릿 갈색으로(밝기 유지) → gpt/hf/B7-brown.png. 호피 · 선 · 은 그대로
const path = require('path'), sharp = require('sharp'); const HF = path.join(__dirname, '../../gpt/hf');
(async () => { const { data, info } = await sharp(path.join(HF, 'B7-ribbons4.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width; let n = 0;
  for (let y = 860; y < 1640; y++) for (let x = 1420; x < 2200; x++) { const j = (y * W + x) * 4; const r = data[j], g = data[j + 1], b = data[j + 2]; if (data[j + 3] < 20 || !(r > g + 45 && b > g - 5)) continue; const l = (0.3 * r + 0.59 * g + 0.11 * b) / 150; const base = [112, 62, 42]; for (let c = 0; c < 3; c++) data[j + c] = Math.min(255, Math.round(base[c] * l)); n++; }
  await sharp(data, { raw: { width: W, height: info.height, channels: 4 } }).png().toFile(path.join(HF, 'B7-brown.png')); console.log('brown px', n); })();
