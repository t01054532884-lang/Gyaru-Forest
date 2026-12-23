// 기본 블러셔 다시 (관리자팀 12/24, 제작자: "블러셔가 이상해 · 자연스럽게") — 원본에서 떼어 온 볼은 네모나게 잘리고 진했음 → 볼마다 둥글게 번지는 옅은 핑크 하나
// 실행 (garu-app 에서): NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/blush51.cjs → doll51-build.cjs. jaw4.cjs 를 다시 돌렸으면 그 뒤에
const path = require('path'), sharp = require('sharp'); const D2 = path.resolve(__dirname, '../face/doll2'), W = 1024, H = 1536;
const C = [246, 98, 118], CX = 512, OFF = 82, CY = 383, RX = 34, RY = 19, MAX = 112;
(async () => { for (const s of ['default', 'baby', 'heart', 'square', 'slim', 'diva', 'idol', 'runway', 'catwalk']) { const F = await sharp(path.join(D2, `face_base_${s}_orig.png`)).ensureAlpha().raw().toBuffer(), o = Buffer.alloc(W * H * 4), lum = (j) => 0.299 * F[j] + 0.587 * F[j + 1] + 0.114 * F[j + 2];
  for (let y = 320; y < 470; y++) for (let x = 340; x < 684; x++) { const j = (y * W + x) * 4, dx = (Math.abs(x + 0.5 - CX) - OFF) / RX, dy = (y - CY) / RY + dx * 0.12, r = dx * dx + dy * dy, a = MAX * Math.exp(-r * 0.95) * Math.min(1, Math.max(0, (6.5 - r) / 3)); if (a < 1 || F[j + 3] < 250 || lum(j) < 120) continue; o[j] = C[0]; o[j + 1] = C[1]; o[j + 2] = C[2]; o[j + 3] = Math.round(a); }
  await sharp(o, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(D2, `blush_${s}_orig.png`)); } console.log('blush ok'); })();
