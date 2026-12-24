// 머리 소품 시트용 머리 쌓기(12/24) — 뒷머리 → 몸 → 목 → 옆뒤머리 → 맨얼굴 → 볼 → 그늘 → 코 · 입 → 눈썹 · 눈 → 앞머리. style '' = 기본 머리, 그 밖 = hair_*_<style>
//   hairHex: 머리색 바꿔 보기(예 #ffe38a)
//   head(style, { back, skin, hairDir, shape, acc: [[file, under?]] }) — hairDir: 맞춘 머리 폴더(있는 층만 그곳에서), hair_behind 는 번만(게임과 같게)
//   head(style, { back, skin, acc: [[file, under?]] }) → raw RGBA 1024×1536. 소품 under = 앞머리 아래(귀걸이 등), 아니면 맨 위
const path = require('path'), fs = require('fs'), sharp = require('sharp'); const W = 1024, H = 1536, N = W * H;
const R = path.join(__dirname, '../..'), D2 = path.join(R, 'face/doll2'), BUN = path.join(R, 'bun/doll');
const STYLES = ['', 'bob', 'high_pony', 'hime', 'long', 'mori_curl', 'side_pony', 'side_wave', 'twin', 'two_side_up', 'updo', 'wolf'];
const sfx = (n, s) => n + (s ? '_' + s : '');
async function rd(f) { return fs.existsSync(f) ? sharp(f).ensureAlpha().raw().toBuffer() : null; }
function tint(b, hex) { const t = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); const o = Buffer.from(b); for (let k = 0; k < N; k++) { const j = k * 4; if (!o[j + 3]) continue; const r = o[j], g = o[j + 1], bb = o[j + 2]; if (!(r > g + 15 && g > bb - 10 && r > 120)) continue; const l = (0.3 * r + 0.59 * g + 0.11 * bb) / 200; for (let c = 0; c < 3; c++) o[j + c] = Math.min(255, Math.round(t[c] * l)); } return o; }
function hairTint(b, hex) { /* 머리색 바꿔 보기(hairHex): 밝기 비율로 칠함 — 기본 머리 칠 밝기 ≈ 72 */ const t = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); const o = Buffer.from(b); for (let k = 0; k < N; k++) { const j = k * 4; if (!o[j + 3]) continue; const l = Math.min(1.35, (0.3 * o[j] + 0.59 * o[j + 1] + 0.11 * o[j + 2]) / 72); for (let c = 0; c < 3; c++) o[j + c] = Math.min(255, Math.round(t[c] * l)); } return o; }
async function head(style = '', o = {}) { const back = !!o.back; const L = back ? [[D2, 'back_body'], [D2, sfx('back_hair', style)]] : [[D2, sfx('hair_back', style)], [BUN, 'body'], [D2, 'neck_' + (o.shape || 'default')], ...(style ? [] : [[D2, 'hair_behind']]), [D2, 'face_base_' + (o.shape || 'default')], [D2, fs.existsSync(path.join(D2, 'blush_' + o.shape + '_orig.png')) ? 'blush_' + o.shape : 'blush_default'], [D2, sfx('hair_shade', style)], [D2, 'nose'], [D2, 'mouth'], [D2, 'brows'], [D2, 'eyes_default'], 'UNDER', [D2, sfx('hair_front', style)]];
  const acc = new Float32Array(N * 4); const put = (b) => { for (let j = 0; j < N; j++) { const a = b[j * 4 + 3] / 255; if (!a) continue; for (let c = 0; c < 3; c++) acc[j * 4 + c] = acc[j * 4 + c] * (1 - a) + b[j * 4 + c] * a; acc[j * 4 + 3] = acc[j * 4 + 3] * (1 - a) + a; } };
  for (const e of L) { if (e === 'UNDER') { for (const [f, u] of o.acc || []) if (u) { const b = await rd(f); if (b) put(b); } continue; } const hf = o.hairDir && /hair/.test(e[1]) && fs.existsSync(path.join(o.hairDir, e[1] + '_orig.png')); let b = await rd(path.join(hf ? o.hairDir : e[0], e[1] + '_orig.png')); if (!b) continue; if (o.skin && /body|neck|face_base/.test(e[1])) b = tint(b, o.skin); if (o.hairHex && /hair/.test(e[1])) b = hairTint(b, o.hairHex); put(b); }
  for (const [f, u] of o.acc || []) if (!u) { const b = await rd(f); if (b) put(b); }
  const out = Buffer.alloc(N * 4); for (let j = 0; j < N; j++) { out[j * 4 + 3] = Math.round(acc[j * 4 + 3] * 255); for (let c = 0; c < 3; c++) out[j * 4 + c] = Math.round(acc[j * 4 + c]); } return out; }
module.exports = { head, STYLES, W, H, N };
