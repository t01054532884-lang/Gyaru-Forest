// 목 트임 자르기(12/24, santa_cape): 깃 안 안감(회색) · 목 앞을 가로지르는 뒤 깃 털 단을 다각형으로 지워 목이 보이게, 잘린 가장자리 전체(y < topY)에 선(굵기 lw)
//   node neckcut.cjs santa_cape | crop | santa_crop | santa_dress   (앞만, fitC 뒤에 — mask · gloss · fixed 다시)
const sharp = require('sharp'), path = require('path'), fs = require('fs'); const L = require('./line.cjs'); const D = path.join(__dirname, 'doll'); const W = 1024, H = 1536, N = W * H;
const SPEC = { santa_cape: { poly: [[490, 440], [536, 440], [538, 473], [546, 489], [529, 507], [512, 537], [495, 507], [478, 489], [486, 473]], topY: 545, lw: 4.5 },
  /* 12/24 관리자: 앞 목 안에 뒤판 안감 · 뒤 깃 털 단이 보임 → 목 · 가슴 살이 보이게 */
  crop: { poly: [[472, 440], [552, 440], [550, 484], [544, 492], [535, 499], [524, 503], [512, 505], [500, 503], [489, 499], [480, 492], [474, 484]], topY: 512, lw: 4.5 },
  santa_crop: { poly: [[477, 440], [549, 440], [549, 490], [548, 505], [543, 520], [535, 530], [525, 540], [512, 548], [500, 540], [490, 530], [483, 520], [478, 505], [477, 490]], topY: 552, lw: 4.5 },
  santa_dress: { poly: [[480, 440], [546, 440], [546, 490], [544, 500], [536, 512], [527, 522], [518, 531], [512, 536], [506, 531], [497, 522], [488, 512], [481, 500], [480, 490]], topY: 540, lw: 4.5 } };
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
(async () => { const rep = JSON.parse(fs.readFileSync(path.join(D, 'fit-report.json'), 'utf8')); for (const id of process.argv[2].split(',')) { const S = SPEC[id], f = path.join(D, id + '_orig.png'); const o = await sharp(f).ensureAlpha().raw().toBuffer(); const cut = new Uint8Array(N); let n = 0, ln = 0;
  for (let y = 400; y < 600; y++) for (let x = 400; x < 640; x++) if (inPoly(x + 0.5, y + 0.5, S.poly)) { const k = y * W + x; cut[k] = 1; if (o[k * 4 + 3]) n++; o[k * 4 + 3] = 0; }
  const lc = (rep[id] && rep[id].line_rgb ? rep[id].line_rgb.split(',').map(Number) : [72, 24, 41]); const r = Math.ceil(S.lw);
  for (let y = 430; y < S.topY; y++) for (let x = 440; x < 590; x++) { const k = y * W + x; if (cut[k] || o[k * 4 + 3] < 128) continue; let near = false; for (let dy = -r; dy <= r && !near; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= S.lw * S.lw && cut[k + dy * W + dx]) { near = true; break; } if (near) { for (let c = 0; c < 3; c++) o[k * 4 + c] = lc[c]; ln++; } }
  await L.save(f, o); const base = L.baseColor(o); const { mask, gloss, fixed: fx, mid } = L.splitTone(o, base); for (const [s, b] of [['mask', mask], ['gloss', gloss], ['fixed', fx]]) await L.save(path.join(D, id + '_' + s + '.png'), b); if (rep[id]) { rep[id].neckcut = n; rep[id].neckline = ln; rep[id].mid = mid; } console.log(id, 'cut', n, 'line', ln); }
  fs.writeFileSync(path.join(D, 'fit-report.json'), JSON.stringify(rep, null, 1)); })();
