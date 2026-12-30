// 루즈삭스 · 털 레그워머 3종 입구 (12/31, openfix.cjs 와 같은 방식): 입구 뒤 테두리 · 안쪽 면이 다리를 덮었음 → 앞 테두리 위쪽에서 다리 자리만 비움
//  사용: NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/warmeropenfix.cjs <고치기 전 PNG 폴더>   (고친 파일에 다시 돌리지 않기)
const s = require('sharp'), path = require('path'), fs = require('fs');
const IN = process.argv[2], A = 'docs/art-ref/avatar51/', OUT = A + 'wear/C/doll/', W = 1024, H = 1536;
if (!IN || path.resolve(IN) === path.resolve(OUT)) throw new Error('고치기 전 PNG 를 따로 둔 폴더를 주세요');
const ld = (f) => s(f).ensureAlpha().raw().toBuffer();
// 앞 테두리 위 가장자리 (왼 다리, 오른 다리)
const LOOSE = [[[404, 1029], [412, 1036], [425, 1042], [440, 1045.5], [455, 1046.5], [470, 1045], [482, 1041], [491, 1035], [499, 1026]], [[525, 1026], [533, 1035], [542, 1041], [554, 1045], [569, 1046.5], [584, 1045.5], [599, 1042], [612, 1036], [620, 1029]]];
const XM = [[[407, 1024], [414, 1031], [420, 1035], [432, 1038], [450, 1040], [468, 1040], [482, 1038], [491, 1033], [498, 1025]], [[526, 1025], [533, 1032], [541, 1037], [556, 1040], [574, 1040], [592, 1038], [604, 1034], [610, 1031], [617, 1024]]];
const XB = [[[405, 1025], [411, 1031], [420, 1036], [437, 1039.5], [455, 1040], [472, 1038], [483, 1033], [497, 1022]], [[526, 1022], [541, 1032], [552, 1038], [570, 1040], [588, 1039.5], [604, 1036], [613, 1031], [619, 1025]]];
const FW = [[[407, 1027.5], [416, 1034.5], [428, 1040.5], [437, 1043.5], [452, 1044.5], [466, 1041.5], [478, 1040.5], [486, 1036.5], [498, 1027.5]], [[526, 1027.5], [538, 1036.5], [546, 1040.5], [558, 1041.5], [572, 1044.5], [586, 1043.5], [597, 1039.5], [608, 1034.5], [617, 1027.5]]];
const LX = [[[407, 1006], [411, 1010], [422, 1015], [434, 1020], [450, 1021], [464, 1018], [476, 1017], [484, 1012], [499, 1004]], [[524, 1004], [540, 1012], [548, 1017], [560, 1018], [574, 1021], [590, 1020], [602, 1015], [613, 1010], [618, 1006]]];
// 폭 (제작자 12/31 "얇아" → 12/30 확정된 니트 레그워머 폭 370~505 에 맞춤): 줄마다 왼 다리 [y, 지금 왼 · 오른 끝, 새 왼 · 오른 끝], 오른 다리는 512 거울. 입구(첫 줄 위)는 그대로, 리본 · 보석 층도 같이 옮김
const WIDE = {
  loose_socks: [[1062, 397, 495, 397, 495], [1155, 387, 497, 376, 502], [1290, 380, 500, 369, 505], [1430, 381, 499, 367, 506], [1500, 384, 498, 368, 506]],
  xmas_fur_warmer: [[1062, 404, 495, 404, 495], [1110, 401, 500, 388, 503], [1185, 398, 498, 376, 503], [1260, 394, 501, 368, 505], [1318, 398, 500, 368, 505]],
  back_xmas_fur_warmer: [[1062, 405, 486, 405, 486], [1110, 388, 494, 382, 500], [1185, 388, 490, 374, 503], [1260, 386, 494, 368, 505], [1318, 390, 491, 368, 505]],
  fur_warmer: [[1062, 403, 495, 403, 495], [1110, 386, 503, 380, 504], [1160, 385, 500, 374, 504], [1250, 376, 505, 365, 506], [1318, 378, 504, 365, 506]],
  fur_warmer_lux: [[1062, 389, 500, 389, 500], [1135, 388, 500, 378, 504], [1200, 384, 500, 372, 505], [1265, 376, 506, 365, 507], [1318, 380, 504, 365, 506]] };
const widen = (d, T) => { const o = Buffer.from(d);
  for (let y = T[0][0]; y < H; y++) { let i = 0; while (i < T.length - 2 && y > T[i + 1][0]) i++; const p = T[i], q = T[i + 1], u = Math.max(0, Math.min(1, (y - p[0]) / (q[0] - p[0]))), e = [1, 2, 3, 4].map((k) => p[k] + (q[k] - p[k]) * u), [l0, r0, l1, r1] = e;
    for (let x = 0; x < 512; x++) { const sx = x < l1 ? l0 - (l1 - x) : x > r1 ? r0 + (x - r1) : l0 + ((x - l1) * (r0 - l0)) / (r1 - l1), a = Math.floor(sx), f = sx - a;
      for (const m of [0, 1]) { const at = (v) => (v < 0 || v > 511 ? -1 : (y * W + (m ? 1023 - v : v)) * 4), A = at(a), B = at(a + 1), wa = A < 0 ? 0 : (d[A + 3] / 255) * (1 - f), wb = B < 0 ? 0 : (d[B + 3] / 255) * f, z = wa + wb, k = (y * W + (m ? 1023 - x : x)) * 4;
        for (let c = 0; c < 3; c++) o[k + c] = z ? Math.round(((A < 0 ? 0 : d[A + c] * wa) + (B < 0 ? 0 : d[B + c] * wb)) / z) : 0; o[k + 3] = Math.round(z * 255); } } }
  return o; };
// 앞 밑단 구멍 (제작자 12/31 "착용했는데 착용 전 이미지가 보이면 안 됨"): 벗어 놓은 그림의 아래 구멍을 천으로 덮음. 바깥 테두리는 그대로. 왼 다리 좌표, 오른 다리는 거울
const line = (P, x) => { let i = 0; while (i < P.length - 2 && x > P[i + 1][0]) i++; const [p, q] = [P[i], P[i + 1]]; return p[1] + (q[1] - p[1]) * Math.max(0, Math.min(1, (x - p[0]) / (q[0] - p[0]))); };
const px = (d, x, y, m) => (y * W + (m ? 1023 - x : x)) * 4;
const HOLE = {
  // 루즈삭스: 구멍 윗선(top) 위 골지 단을 바깥 테두리 안쪽(bot)까지 늘임
  loose_socks: (d) => { const top = [[392, 1476], [395, 1466], [400, 1456], [410, 1449], [420, 1444], [430, 1441.5], [448, 1440], [465, 1441.5], [475, 1446], [485, 1454], [490, 1463], [494, 1474]], bot = [[392, 1477], [396, 1481], [400, 1484], [410, 1488], [425, 1491], [440, 1492], [455, 1491], [470, 1488], [480, 1484], [489, 1477], [494, 1475]], o = Buffer.from(d);
    for (const m of [0, 1]) for (let x = 392; x <= 494; x++) { const E = line(top, x), B = line(bot, x), S = E - 24; for (let y = Math.ceil(S); y <= B; y++) { const v = S + ((y - S) * (E - 1 - S)) / (B - S), a = Math.floor(v), u = v - a, A = px(d, x, a, m), C = px(d, x, a + 1, m), k = px(d, x, y, m), wa = (d[A + 3] / 255) * (1 - u), wc = (d[C + 3] / 255) * u, z = wa + wc; for (let c = 0; c < 3; c++) o[k + c] = z ? Math.round((d[A + c] * wa + d[C + c] * wc) / z) : 0; o[k + 3] = Math.round(z * 255); } }
    return o; },
  // 퍼 레그워머: 같은 자리 뒷면 털로 덮음 (위 14px · 옆 6px · 아래 3px 부드럽게)
  fur_warmer: (d, b) => { const top = [[390, 1292], [410, 1282], [425, 1277], [446, 1266], [460, 1274], [475, 1279], [493, 1291]], bot = [[390, 1295], [396, 1298], [402, 1300], [410, 1303], [430, 1307], [445, 1308], [460, 1306], [475, 1303], [488, 1299], [493, 1296]], o = Buffer.from(d), cl = (v) => Math.max(0, Math.min(1, v));
    for (const m of [0, 1]) for (let x = 390; x <= 493; x++) { const T = line(top, x), B = line(bot, x), h = Math.min(cl((x - 389) / 6), cl((494 - x) / 6)); for (let y = Math.floor(T - 14); y <= B; y++) { const w = h * cl((y - T + 14) / 14) * cl((B - y) / 3), k = px(d, x, y, m), wa = (d[k + 3] / 255) * (1 - w), wc = (b[k + 3] / 255) * w, z = wa + wc; if (!w) continue; for (let c = 0; c < 3; c++) o[k + c] = z ? Math.round((d[k + c] * wa + b[k + c] * wc) / z) : 0; o[k + 3] = Math.round(z * 255); } }
    return o; } };
const JOBS = [['loose_socks', LOOSE], ['back_loose_socks', LOOSE], ['xmas_fur_warmer', XM], ['back_xmas_fur_warmer', XB], ['fur_warmer', FW], ['back_fur_warmer', FW], ['fur_warmer_lux', LX], ['back_fur_warmer_lux', LX]];
(async () => { const body = [await ld(A + 'bun/doll/body_orig.png'), await ld(A + 'face/doll2/back_body_orig.png')];
  for (const [id, P2] of JOBS) { const leg = body[id.startsWith('back_') ? 1 : 0];
    const T = WIDE[id] || WIDE[id.replace('back_', '')];
    for (const k of ['orig', 'mask', 'fixed', 'gloss', 'charm_orig', 'ribbon_orig']) { const f = path.join(IN, `${id}_${k}.png`); if (!fs.existsSync(f)) continue; let d = await ld(f);
      if (HOLE[id] && !/_/.test(k)) { const bf = path.join(IN, `back_${id}_${k}.png`); d = HOLE[id](d, fs.existsSync(bf) ? await ld(bf) : Buffer.alloc(W * H * 4)); }
      if (!/_/.test(k)) for (const P of P2) for (let x = P[0][0]; x <= P.at(-1)[0]; x++) { let i = 0; while (i < P.length - 2 && x > P[i + 1][0]) i++; const [p, q] = [P[i], P[i + 1]], c = p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]);
        for (let y = 960; y <= c + 1; y++) { const j = (y * W + x) * 4 + 3; d[j] = Math.round(d[j] * (1 - Math.max(0, Math.min(1, c + 0.5 - y)) * (leg[j] / 255))); } }
      await s(widen(d, T), { raw: { width: W, height: H, channels: 4 } }).png().toFile(`${OUT}${id}_${k}.png`); }
    console.log(id); } })();