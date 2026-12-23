// v2 쌓기: 뒷머리 → 목 · 몸 → 옷 → 맨얼굴 → 볼터치 → 코 · 입 → 눈 · 눈썹 → 앞머리 (표정이면 입 · 눈 대신 expr_<이름>)
const path = require('path'), fs = require('fs'); const { sharp, W, H, N } = require('../tools/flib.cjs');
const A = path.resolve(__dirname, '../..'), D2 = path.join(__dirname, '../doll2'), BUN = path.join(A, 'bun/doll');
const FACEPARTS = new Set(['hair_back', 'hair_front', 'face', 'blush', 'brows', 'lips', 'eyes_white', 'eyes_iris', 'eyes_line']);
async function rd(f) { return fs.existsSync(f) ? sharp(f).ensureAlpha().raw().toBuffer() : null; }
function order({ shape = 'default', expr = null, blush = true, clothes = true } = {}) { const meta = JSON.parse(fs.readFileSync(path.join(BUN, 'layers.json'), 'utf8')); const body = meta.order.filter((n) => !FACEPARTS.has(n) && (clothes || !['tee', 'skirt', 'legwarmer', 'legwarmer_pearl', 'legwarmer_in', 'shoes', 'shoes_buckle', 'shoes_back'].includes(n)));
  return [[D2, 'hair_back'], ...body.map((n) => [BUN, n]), [D2, 'neck'], [D2, 'face_base_' + shape], ...(blush ? [[D2, 'blush']] : []), [D2, 'nose'], ...(expr ? [[D2, 'expr_' + expr]] : [[D2, 'mouth'], [D2, 'eyes']]), [D2, 'hair_front']]; }
async function compose(o = {}) { const acc = new Float32Array(N * 4); let face = null; for (const [dir, n] of order(o)) { const b = await rd(path.join(dir, n + '_orig.png')); if (!b) continue; if (n.startsWith('face_base_')) face = b; if (n === 'blush' && face) clipToSkin(b, face); for (let j = 0; j < N; j++) { const a = b[j * 4 + 3] / 255; if (!a) continue; const ia = 1 - a; for (let c = 0; c < 3; c++) acc[j * 4 + c] = b[j * 4 + c] * a + acc[j * 4 + c] * ia; acc[j * 4 + 3] = a + acc[j * 4 + 3] * ia; } }
  const out = Buffer.alloc(N * 4); for (let j = 0; j < N; j++) { const a = acc[j * 4 + 3]; out[j * 4 + 3] = Math.round(a * 255); if (a > 0) for (let c = 0; c < 3; c++) out[j * 4 + c] = Math.round(acc[j * 4 + c] / a); } return out; }
// 볼터치는 맨얼굴 피부 안만(선 · 귀 밖으로 안 번지게)
function clipToSkin(b, face) { for (let j = 0; j < N; j++) { if (!b[j * 4 + 3]) continue; const l = 0.299 * face[j * 4] + 0.587 * face[j * 4 + 1] + 0.114 * face[j * 4 + 2]; const sk = Math.max(0, Math.min(1, (l - 90) / 70)); b[j * 4 + 3] = Math.round(b[j * 4 + 3] * face[j * 4 + 3] / 255 * sk); } }
module.exports = { compose, order, clipToSkin };
