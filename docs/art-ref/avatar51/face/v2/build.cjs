// 얼굴 v2 (관리자 12/24 새 방식): 부품마다 온전한 한 장. 01-a 는 자리 · 비율 · 선 굵기 · 색 기준으로만
// 출력: ../doll2/<이름>_orig.png (1024×1536 인형 좌표)
//  face_base_<shape> : 07 비율 맨얼굴(매끈한 피부 + 턱선 한 줄 + 귀). 4배로 그려 줄임. shape = default · baby · slim (· heart · square)
//  blush : 07 볼터치 / nose · mouth · eyes(눈+눈썹) : 07 에서 피부색과의 차이로 부드러운 알파
//  hair_front · hair_back : 05-06-12 번헤어 앞 · 뒤 온전한 두 장, 01-a 머리색으로
const path = require('path'), fs = require('fs'); const { L, sharp, W, H, N } = require('../tools/flib.cjs'); const { headContour } = require('./contour.cjs');
const A = path.resolve(__dirname, '../..'), GPT = (f) => path.join(A, 'gpt', f), OUT = path.join(__dirname, '../doll2'); fs.mkdirSync(OUT, { recursive: true });
const CF = JSON.parse(fs.readFileSync(path.join(__dirname, '../config.json'), 'utf8')); const F7 = CF.fit07;
const SK = [248, 156, 122], LN = [46, 8, 19], TH = 6; // 01-a 피부 · 선색 · 선 굵기(px)
const to01 = (x, y) => [F7.cx1 + (x - F7.cx0) * F7.sx, F7.cy1 + (y - F7.cy0) * F7.sy], from01 = (x, y) => [F7.cx0 + (x - F7.cx1) / F7.sx, F7.cy0 + (y - F7.cy1) / F7.sy];
const save = (name, buf) => sharp(buf, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(OUT, name + '_orig.png'));
// 행마다 반폭(좌우 평균 → 대칭) 윤곽
function profile(mask, w, h) { const rows = []; for (let y = 0; y < h; y++) { let l = -1, r = -1; for (let x = 0; x < w; x++) if (mask[y * w + x]) { if (l < 0) l = x; r = x; } if (l >= 0) rows.push([y, l, r]); } return rows; }
// 이미지(RGBA raw) → 인형 좌표로 양선형 옮기기 (map: 인형 x,y → 원본 x,y)
function warp(src, SW, SH, map, box) { const o = Buffer.alloc(N * 4); const [bx0, by0, bx1, by1] = box; for (let y = by0; y < by1; y++) for (let x = bx0; x < bx1; x++) { const [sx, sy] = map(x + 0.5, y + 0.5); const fx = sx - 0.5, fy = sy - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy); if (x0 < 0 || y0 < 0 || x0 + 1 >= SW || y0 + 1 >= SH) continue; const ax = fx - x0, ay = fy - y0; let a = 0; const c = [0, 0, 0];
    for (const [dx, dy, wt] of [[0, 0, (1 - ax) * (1 - ay)], [1, 0, ax * (1 - ay)], [0, 1, (1 - ax) * ay], [1, 1, ax * ay]]) { const j = ((y0 + dy) * SW + x0 + dx) * 4, aa = src[j + 3] / 255 * wt; a += aa; for (let k = 0; k < 3; k++) c[k] += src[j + k] * aa; }
    if (a < 0.004) continue; const q = (y * W + x) * 4; for (let k = 0; k < 3; k++) o[q + k] = Math.round(c[k] / a); o[q + 3] = Math.round(Math.min(1, a) * 255); } return o; }
module.exports = { SK, LN, TH, to01, from01, save, profile, warp, OUT, GPT, CF };
