// 신발 입구에서 종아리가 잘려 보이던 것 (제작자 12/29, 니하이 롱부츠와 같은 방식): 입구 안쪽 면 · 뒤 테두리가 다리를 덮었음
//  → 입구 앞 테두리 위쪽에서 다리 자리(외곽선 포함)만 신발 그림을 비움. 다리는 자르지 않고 신발이 위에 그려짐. 하트 힐은 스트랩 옆 각진 조각 · 발 옆 겹선을 빼고 앞코를 발가락 위까지 올림
//  사용: NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/openfix.cjs <고치기 전 PNG 폴더>   (고친 파일에 다시 돌리지 않기)
const s = require('sharp'), path = require('path'), fs = require('fs');
const IN = process.argv[2], A = 'docs/art-ref/avatar51/', OUT = A + 'wear/C/doll/', W = 1024, H = 1536;
const ld = (f) => s(f).ensureAlpha().raw().toBuffer(), RAW = { raw: { width: W, height: H, channels: 4 } };
const layers = async (n, more = []) => { const L = {}; for (const k of ['orig', 'mask', 'fixed', 'gloss', ...more]) { const f = path.join(IN, `${n}_${k}.png`); if (fs.existsSync(f)) L[k] = await ld(f); } return L; };
const save = async (n, L) => { for (const k in L) await s(L[k], RAW).png().toFile(`${OUT}${n}_${k}.png`); };
// band: 앞 테두리 선을 찾을 y 범위 · line: 손으로 짚은 앞 테두리 (왼 다리, dx 만큼 옮겨 오른 다리)
const JOBS = [['ugg_mini', '', { band: [1226, 1246] }], ['ugg_mini', 'back_', { band: [1236, 1258] }], ['buckle_boots', '', { band: [1127, 1144] }], ['buckle_boots', 'back_', { band: [1127, 1144] }],
  ['fur_boots', '', { band: [1199, 1216] }], ['fur_boots', 'back_', { band: [1197, 1216] }], ['fur_ugg', 'back_', { dx: 133, line: [[398, 1299], [405, 1302], [412, 1305], [424, 1306.5], [436, 1306], [450, 1307], [465, 1306.5], [476, 1304], [487, 1300]] }],
  ['fur_ugg', '', { mirror: 512, line: [[405, 1312], [416, 1307], [424, 1299], [434, 1295], [446, 1294], [458, 1296], [467, 1300], [474, 1307], [484, 1312]] }],
  ['platform', 'back_', { dx: 134, clear: 1201, line: [[395, 1211], [403, 1214], [416, 1218], [430, 1219], [461, 1219], [475, 1217], [488, 1213], [497, 1209]] }],
  // 왼 다리 · 오른 다리 앞 테두리를 따로 짚음. 투명 힐 뒤는 발목을 감싸는 끈을 다리 위에 그대로 두고(제작자), 끈 아래(under)부터 굽 윗선까지만 비워 발뒤꿈치가 이어지게 함
  ['chunky_sneakers', '', { pts: [[[408.7, 1282], [415.3, 1285.3], [420.3, 1293.7], [425.3, 1299.3], [435.3, 1296], [448.7, 1294.7], [462, 1295.3], [473.7, 1299.3], [478.7, 1302.7], [483.7, 1307]], [[542, 1301.3], [547, 1299.7], [552, 1297.7], [558.7, 1296], [565.3, 1294.7], [575.3, 1294.7], [583.7, 1296], [590.3, 1298.3], [596, 1301.7], [600.3, 1298.7], [604.7, 1290.3], [610.3, 1284.7], [618.7, 1282]]] }],
  ['chunky_sneakers', 'back_', { pts: [[[403.7, 1296.7], [408.7, 1301], [413, 1310], [414.3, 1320], [415.7, 1329.7], [425.3, 1329.3], [427.3, 1323.7], [430, 1321.7], [458.7, 1321.7], [462, 1324], [463.7, 1330], [477, 1330.3], [478.3, 1320], [479.7, 1310], [482.7, 1301.7], [488.7, 1296.7]], [[535.3, 1296.7], [540.3, 1301], [544.7, 1310], [546, 1320], [547.3, 1330], [559.3, 1329.3], [562, 1323.7], [564.7, 1321.7], [593.7, 1321.7], [596.7, 1324], [598.7, 1330], [610.3, 1330.3], [611.7, 1320], [613, 1310], [616, 1301.7], [620.3, 1296.7]]] }],
  ['ribbon_loafer', 'back_', { pts: [[[403.7, 1325.7], [407, 1330.7], [415.3, 1325], [422, 1320.7], [432, 1316.7], [442, 1314.7], [452, 1314.7], [462, 1316.3], [472, 1319.7], [480.3, 1324.7], [488.7, 1332.3]], [[537, 1334], [540.3, 1330.7], [547, 1325], [555.3, 1319.7], [565.3, 1316.3], [575.3, 1314.3], [585.3, 1315], [595.3, 1317.7], [605.3, 1322], [613.7, 1327], [618.7, 1331.7]]] }],
  ['legwarmer', '', { pts: [[[410.3, 1025], [414.7, 1029.3], [417, 1036], [422, 1041], [432, 1043.7], [445.3, 1045.7], [458.7, 1045], [472, 1043], [482, 1040.3], [487.3, 1036.3], [490.3, 1030.7], [496, 1025]], [[525.3, 1025], [532.7, 1026.7], [535.3, 1030.7], [538, 1036.7], [543.7, 1040.3], [555.3, 1043], [570.3, 1045], [582, 1044.3], [595.3, 1041.7], [603.7, 1038.3], [608, 1034], [611.3, 1028.3], [613.7, 1025]]] }],
  ['legwarmer', 'back_', { pts: [[[410.3, 1025], [414.3, 1029.3], [416.7, 1035.3], [422, 1040.7], [432, 1043.7], [445.3, 1045.3], [462, 1045.3], [475.3, 1042.3], [482.7, 1039], [486, 1034.7], [490.3, 1029.3], [496, 1025]], [[525.3, 1025], [532.7, 1026.7], [536.7, 1031.3], [539.3, 1037.3], [545.3, 1041], [558.7, 1044.3], [572, 1045.3], [588.7, 1043.7], [600.3, 1040.3], [607, 1036], [610.3, 1029.3], [613.7, 1025]]] }],
  ['clear_heels', 'back_', { pts: [[[393.5, 1382.7], [499, 1382.7]], [[522.5, 1382.7], [628, 1382.7]]], under: [[[393.7, 1366.7], [398.7, 1358.7], [405.3, 1351], [415.3, 1343.3], [428.7, 1337.7], [443.7, 1335.7], [458.7, 1337], [472, 1341.7], [480.3, 1348], [485.3, 1356], [488.7, 1364.3]], [[536, 1364.3], [540.3, 1355.3], [548.7, 1345], [562, 1338.3], [578.7, 1335.7], [595.3, 1338.3], [608.7, 1345.3], [618.7, 1354.7], [625.3, 1364.7], [628.7, 1371.3]]], metal: true, seat: 1021.5 }]];
(async () => {
  const body = { '': await ld(A + 'bun/doll/body_orig.png'), back_: await ld(A + 'face/doll2/back_body_orig.png') };
  for (const [id, b, J] of JOBS) { const L = await layers(b + id, J.metal ? ['metal_orig'] : []), o = L.orig, leg = body[b]; let n = 0;
    const lum = (x, y) => { const i = (y * W + x) * 4; return 0.3 * o[i] + 0.59 * o[i + 1] + 0.11 * o[i + 2]; };
    for (const [x0, x1, side] of [[355, 512, 0], [512, 670, 1]]) { const Y = [];
      let l = 9999, r = 0; const y0 = J.band ? J.band[0] : 1205, pts = J.pts?.[side]; for (let x = x0; x < x1; x++) if (pts ? x >= pts[0][0] - 2 && x <= pts.at(-1)[0] + 2 : leg[(y0 * W + x) * 4 + 3] > 8) { l = Math.min(l, x); r = Math.max(r, x); }
      for (let x = l; x <= r; x++) { if (J.line || pts) { const P = pts || (J.mirror && side ? J.line.map(([p, q]) => [1024 - p, q]).reverse() : J.line.map(([p, q]) => [p + (side ? J.dx || 0 : 0), q])); let i = 0; while (i < P.length - 2 && x > P[i + 1][0]) i++; const [a, c] = [P[i], P[i + 1]], t = Math.max(0, Math.min(1, (x - a[0]) / (c[0] - a[0]))); Y.push(a[1] + (c[1] - a[1]) * t); continue; }
        let m = 1e9, my = 0; for (let y = J.band[0]; y <= J.band[1]; y++) { const v = lum(x, y); if (v < m) { m = v; my = y; } } while (my > J.band[0] - 4 && lum(x, my - 1) < m + 45) my--; Y.push(my); }
      const Z = J.line || pts ? Y : Y.map((_, i) => [...Y.slice(Math.max(0, i - 3), i + 4)].sort((p, q) => p - q)[Math.min(3, Y.slice(Math.max(0, i - 3), i + 4).length >> 1)]);
      for (let x = l; x <= r; x++) { const c = Z[x - l]; let top = -1; if (J.under) { const U = J.under[side]; let i = 0; while (i < U.length - 2 && x > U[i + 1][0]) i++; const [a, d] = [U[i], U[i + 1]]; top = a[1] + (d[1] - a[1]) * Math.max(0, Math.min(1, (x - a[0]) / (d[0] - a[0]))); }
        for (let y = 1000; y <= c + 1; y++) { const i = (y * W + x) * 4, f = Math.max(0, Math.min(1, y - top)) * Math.max(0, Math.min(1, c + 0.5 - y)) * (J.seat ? 1 : leg[i + 3] / 255); if (!f) continue; for (const k in L) L[k][i + 3] = Math.round(L[k][i + 3] * (1 - f)); n++; } } }
    if (J.clear) for (let i = 3; i < J.clear * W * 4; i += 4) for (const k in L) L[k][i] = 0; // 다리 옆에 남은 혀 끝 조각
    // 굽 윗선이 일자로 잘려 보이던 것(제작자): 발뒤꿈치가 앉는 오목한 곡선 + 얇은 깔창 테두리로 바꿈. 왼발 좌표, 오른발은 거울
    if (J.seat) { const up = 'M390.5 1374 C399 1392 421 1396 446 1396 C471 1396 493 1392 501.5 1374', lo = 'M390.5 1388 C401 1402 423 1405.5 446 1405.5 C469 1405.5 491 1402 501.5 1388', back = 'L501.5 1388 C491 1402 469 1405.5 446 1405.5 C423 1405.5 401 1402 390.5 1388 Z';
      const svg = (d) => s(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${d}<g transform="matrix(-1 0 0 1 ${J.seat} 0)">${d}</g></svg>`)).ensureAlpha().raw().toBuffer();
      const cut = await svg(`<path d="${up} L501.5 1372 L390.5 1372 Z"/>`), rim = await svg(`<path d="${up} ${back}"/>`), ln = await svg(`<g fill="none" stroke="#3e111f" stroke-linecap="round"><path d="${up}" stroke-width="5.5"/><path d="${lo}" stroke-width="2.6"/><path d="M404 1349 C398 1355 392 1364 389.5 1374 M489 1358.5 L494 1360 C498 1362 501 1369 500.5 1376" stroke-width="5.5"/></g>`);
      for (let y = 1344; y < 1412; y++) for (let x = 380; x < 645; x++) { const i = (y * W + x) * 4, c = cut[i + 3] / 255, m = rim[i + 3] / 255, a = ln[i + 3] / 255;
        for (const k in L) { const d = L[k]; d[i + 3] = Math.round(d[i + 3] * (1 - c)); const put = (col, u) => { const q = d[i + 3] / 255, t = u + q * (1 - u); if (u <= 0) return; col.forEach((v, j) => { d[i + j] = Math.round((v * u + d[i + j] * q * (1 - u)) / t); }); d[i + 3] = Math.round(t * 255); };
          if (k === 'orig') put([240, 156, 177], m); else if (k === 'mask') put([206, 206, 206], m); else d[i + 3] = Math.round(d[i + 3] * (1 - m));
          if (k === 'orig' || k === 'fixed') put([62, 17, 31], a); } } }
    await save(b + id, L); console.log(b + id, n); }
  // 투명 힐 뒤 발뒤꿈치: 제작자가 보낸 기준 그림(guide/clear_heels_back_ref.webp)의 발 · 음영을 그대로 옮김. 신발 아래에 까는 피부색 층(back_clear_heels_heel)
  //  밝은 곳 = 마스크 회색(200 = 피부 기본색) · 어두운 음영과 선 = _fixed 반투명 (기본 피부에서 기준 그림과 같은 색, 다른 피부색에도 얹힘)
  { const K = 2.081, AX = -36.77, AY = -2490.677, M = 1021.5, SK = [252, 156, 124], lumOf = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b, L0 = lumOf(...SK), Y1 = 1232, body = await ld(A + 'face/doll2/back_body_orig.png');
    const { data: R, info: { width: rw, height: rh } } = await s(A + 'wear/C/guide/clear_heels_back_ref.webp').removeAlpha().raw().toBuffer({ resolveWithObject: true });
    // 바깥 흰 바탕을 발목 옆에서 번져 지움 (외곽선 가장자리는 반투명으로)
    const out = new Uint8Array(rw * rh), st = [], Yt = Math.ceil(AY + K * Y1) - 2, Yb = Math.round(AY + K * 1316), px = (i) => [R[i * 3], R[i * 3 + 1], R[i * 3 + 2]], lum = (i) => lumOf(...px(i)), pale = (i) => Math.min(...px(i)) > 150 && Math.max(...px(i)) - Math.min(...px(i)) < 34;
    for (const x of [395, 511, 626]) st.push(Math.round(AY + K * 1245) * rw + Math.round(AX + K * x));
    while (st.length) { const i = st.pop(), y = (i / rw) | 0; if (out[i] || y < Yt || y > Yb || !pale(i)) continue; out[i] = 1; st.push(i - 1, i + 1, i - rw, i + rw); }
    const at = (X, Y) => { const i = Y * rw + X; if (out[i]) return null; let e = 0; for (const d of [-1, 1, -2, 2, -rw, rw]) if (out[i + d]) e = 1; const c = px(i); return e ? [62, 10, 24, Math.max(0, Math.min(1, (250 - lum(i)) / 215))] : [...c, 1]; };
    const OPN = 'M392 1372 C396 1350 418 1329 446 1327 C474 1329 492 1345 501 1362 L503 1374 C493 1392 471 1397 446 1397 C421 1397 399 1393 389 1374 Z';
    const opn = await s(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><path d="${OPN}"/><g transform="matrix(-1 0 0 1 ${M} 0)"><path d="${OPN}"/></g></svg>`)).ensureAlpha().raw().toBuffer();
    const orig = Buffer.alloc(W * H * 4), mask = Buffer.alloc(W * H * 4), fixed = Buffer.alloc(W * H * 4), N = 4;
    for (let y = 1190; y < 1400; y++) for (let x = 385; x < 637; x++) { const i = (y * W + x) * 4, mx = x < 511 ? x : M - x, ank = y < 1314 && mx > 401 && mx < 488; let w = opn[i + 3] / 255; if (ank) w = 1; if (!w) continue;
      if (y < Y1 + 4) w *= Math.max(0, Math.min(1, (y - 1196) / 34)) * (body[i] > 180 && body[i + 3] > 250 ? 1 : y < Y1 ? 0 : 1); if (!w) continue;
      let r = 0, g = 0, b = 0, q = 0; for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) { const c = at(Math.round(AX + K * (x + (u + 0.5) / N - 0.5)), Math.round(AY + K * (Math.max(y, Y1) + (v + 0.5) / N - 0.5))); if (c) { r += c[0] * c[3]; g += c[1] * c[3]; b += c[2] * c[3]; q += c[3]; } }
      if (!q) continue; const T = [r / q, g / q, b / q], al = Math.round((255 * w * q) / (N * N)), Lt = lumOf(...T);
      T.forEach((v, c) => { orig[i + c] = Math.round(v); }); orig[i + 3] = al;
      const m = Lt > L0 + 1 ? Math.round(200 * (1.05 + 0.35 * Math.min(0.64, (Lt - L0) / (0.4 * (255 - L0))))) : 200; /* paperdoll51 ramp 의 밝은 쪽 거꾸로 */ mask[i] = mask[i + 1] = mask[i + 2] = m; mask[i + 3] = al;
      const t = Math.max(0, Math.min(1, (L0 - Lt) / (L0 - 32))); if (t > 0.01) { T.forEach((v, c) => { fixed[i + c] = Math.max(0, Math.min(255, Math.round((v - SK[c] * (1 - t)) / t))); }); fixed[i + 3] = Math.round(al * t); } }
    await save('back_clear_heels_heel', { orig, mask, fixed }); console.log('back_clear_heels_heel'); }
  // 하트 힐 앞: 왼발 좌표로 그리고 오른발은 거울
  { const L = await layers('heart_heels'), LN = '#3f0318', svg = (d) => s(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${d}</svg>`)).ensureAlpha().raw().toBuffer(), both = (d) => d + `<g transform="matrix(-1 0 0 1 1024 0)">${d}</g>`;
    const strap = 'M409.5 1307.5 Q447 1316.5 484 1307.5', toe = 'M392 1424 C392 1412 394 1404 400 1400 C420 1389 478 1389 496 1399 C502 1403 504 1412 504.5 1424';
    const er = await svg(both(`<path d="${strap} L511.5 1307 L511.5 1425 L380 1425 L380 1307 Z" fill="#000"/>`)), vm = await svg(both(`<path d="${toe} Z" fill="#000"/>`)), ln = await svg(both(`<g fill="none" stroke="${LN}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="${strap}"/><path d="${toe}"/></g>`));
    const ref = {}; for (const k in L) ref[k] = Buffer.from(L[k]);
    for (const k in L) { const d = L[k]; for (let y = 1290; y < 1430; y++) for (let x = 370; x < 655; x++) { const i = (y * W + x) * 4, v = vm[i + 3] / 255, e = er[i + 3] / 255;
      if (v > 0 && y < 1422) { const j = (1422 * W + Math.max(397, Math.min(627, x < 512 ? Math.min(x, 498) : Math.max(x, 526)))) * 4; for (let c = 0; c < 3; c++) d[i + c] = ref[k][j + c]; d[i + 3] = Math.round(ref[k][j + 3] * v); } else if (v < 0.5 && y < (x > 500 && x < 524 ? 1424 : 1418)) d[i + 3] = Math.round(d[i + 3] * (1 - e));
      if ((k === 'orig' || k === 'fixed') && ln[i + 3]) { const a = ln[i + 3] / 255, q = d[i + 3] / 255, t = a + q * (1 - a); for (let c = 0; c < 3; c++) d[i + c] = Math.round((ln[i + c] * a + d[i + c] * q * (1 - a)) / t); d[i + 3] = Math.round(t * 255); }
      if (k === 'mask' && ln[i + 3] && y < 1422) d[i + 3] = Math.round(d[i + 3]); } }
    await save('heart_heels', L); console.log('heart_heels'); }
})();
