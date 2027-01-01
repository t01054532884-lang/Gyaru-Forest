// 상의 골반 맞춤 (제작자 12/31 "몸 모양에 옷이 튀어나오거나 안 맞는 부분"): 허리 아래가 일자라 골반 살이 옆으로 나오던 상의를, 확정된 기본 티처럼 몸 선을 OUT px 덮게 줄마다 넓힘
//  사용: NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/topfitfix.cjs <고치기 전 PNG 폴더> [옷 id ...]   (고친 파일에 다시 돌리지 않기)
//  몸통만 넓힘(소매는 그대로), 옆 테두리 LINE px 는 굵기 그대로. cut = 지울 다각형, line = 새 테두리 (왼쪽 좌표, 오른쪽은 1023 거울)
const s = require('sharp'), path = require('path'), fs = require('fs');
const [IN, ...only] = process.argv.slice(2), A = 'docs/art-ref/avatar51/', OUT = A + 'wear/C/doll/', W = 1024, H = 1536, LINE = 9, OUTPX = 9, INK = '#3f0a20';
if (!IN || path.resolve(IN) === path.resolve(OUT)) throw new Error('고치기 전 PNG 를 따로 둔 폴더를 주세요');
const ld = (f) => s(f).ensureAlpha().raw().toBuffer();
// from: 이 줄 아래부터 · ref: 옆선을 잴 수 있는 마지막 줄 (그 아래는 이어서 계산) · to: 밑단 끝
const JOBS = {
  fur_collar_jacket: { from: 650, ref: 728, to: 775, cut: [[[380, 780], [380, 742], [424, 741], [434, 738], [446, 738.5], [446, 780]]], end: [[[376, 752], [376, 729], [391, 729.5], [394, 734], [399, 737.5], [406, 739], [406, 752]]] }, // 밑단 양 끝 가시 · 넓힌 뒤 모서리 둥글게(end)
  off_shoulder: { from: 645, ref: 706, to: 740, cut: [[[412, 628], [412, 622], [424, 613], [438, 603], [440, 612], [441.5, 625], [442, 640], [425, 640]]], line: [[[414, 617], [425, 609.5], [438, 601.5], [440.5, 612], [442.5, 625], [442.5, 641]]] } }; // 겨드랑이 천 조각
// 겨드랑이 정리 (제작자 1/1 "겨드랑이 쪽 깔끔하고 선 일정하게"): 검은 덩어리·톱니를 천으로 메우고, 겨드랑이 점에서 갈라지는 선을 한 굵기로 새로 그림. 왼쪽 좌표, 오른쪽은 거울
//  arm: 진동선 · sleeve: 소매 안쪽/밑단 선 · body: 몸통 옆선 위쪽 (y 650 아래는 잰 옆선을 고르게 이어 감) · wipe: 묵은 선을 지울 곳 · fill: 통째로 메울 곳 · top: 이 줄 아래만
const PIT = {
  fur_collar_jacket: { end: 730, top: 566, ramp: 16, dil: 10, low: 9.5, hem: [[-0.8, 733.2], [1.6, 735.6], [6, 736.4], [14, 735.7], [26, 735]], aw: 3.8, sw: 5.8, tail: [416.2, 645.5], extra: [[[422, 690.5], [434, 690.8]]], fill: [[[446, 604], [453, 604], [458, 630], [455, 652], [446, 652]]], arm: [[430.8, 546], [432, 560], [433, 571], [435.6, 582], [437.8, 594], [438.8, 607]], sleeve: [[438.8, 607], [433.2, 615], [427.6, 625], [418.7, 640]], body: [[438.8, 607], [441, 615], [443.8, 625], [446, 634], [446.4, 641]], wipe: [[[428, 566], [440, 566], [449, 606], [440, 620], [428, 612]]] },
  back_fur_collar_jacket: { end: 730, top: 566, ramp: 16, dil: 4, low: 9.5, hem: [[-0.8, 733.2], [1.6, 735.6], [6, 736.4], [14, 735.7], [26, 735]], aw: 3.8, sw: 5.8, tail: [416.1, 645.5], arm: [[431.8, 546], [433.6, 560], [434.8, 571], [436.4, 582], [437.8, 594], [438.2, 605]], sleeve: [[438.2, 605], [432.4, 615], [426.8, 625], [418.6, 640]], body: [[438.2, 605], [440.6, 615], [443.4, 625], [446, 634], [446.4, 641]], wipe: [[[429, 566], [441, 566], [448, 604], [440, 618], [427, 610]]] },
  off_shoulder: { end: 716, top: 582, dil: 10, low: 14, hem: [[-2.4, 720.5]], left: 400, aw: 3.8, sw: 5.8, arm: [[431.5, 579], [434, 587], [436.4, 595], [438, 603]], sleeve: [[438, 603], [429, 608.8], [419, 614.6], [409, 619.6], [401, 622.6], [396, 623]], body: [[438, 603], [440.4, 612], [441.9, 625], [442.2, 640]], wipe: [[[412, 582], [440, 582], [446, 603], [426, 624], [400, 631], [400, 613], [411, 605]]], fill: [[[413, 582], [421, 582], [424, 606], [414, 606]], [[446, 629], [457, 629], [459, 641], [446, 641]]] },
  back_off_shoulder: { end: 716, top: 588, dil: 10, low: 14, hem: [[-2.4, 720.5]], left: 400, aw: 3.8, sw: 5.8, arm: [[427.5, 585], [431.5, 591], [435.2, 597], [438, 603]], sleeve: [[438, 603], [429, 608.8], [419, 614.6], [409, 619.6], [401, 622.6], [396, 623]], body: [[438, 603], [440.4, 612], [441.9, 625], [442.2, 640]], wipe: [[[411, 588], [440, 588], [446, 603], [426, 624], [400, 631], [400, 613], [411, 606]]], fill: [[[411, 588], [421, 588], [424, 607], [414, 607]]] } };
const curve = (P) => { let o = `M${P[0]}`; for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], e = P[i + 2] || c; o += ` C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6} ${c}`; } return o; };
async function pit(key, outs) {
  const J = PIT[key]; if (!J) return; const O = outs.orig, fx = outs.fixed, N = W * H, S = { line: '', arm: '', wipe: '', low: '', band: '', gap: '', fill: '' };
  for (const k of [0, 1]) { const m = (P) => (k ? P.map(([x, y]) => [1023 - x, y]) : P), at = (y) => { if (y > 720) return at(720) + ((at(720) - at(704)) / 16) * (y - 720); /* 밑단 모서리는 재지 않고 이어 감 */ let a = 0; for (let j = -7; j <= 7; j++) a += edges(O, y + j, 512)[k]; return a / 15 + (k ? -2.7 : 2.7); };
    const low = []; for (let y = 656; y <= J.end; y += 8) low.push([at(y), y]);
    const body = [...m(J.body), ...low], sl = m(J.sleeve), B = curve(body), L = curve(sl), A = curve(m(J.arm)), st = (d, w, c = 'butt') => `<path d="${d}" fill="none" stroke="#000" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="${c}"/>`, pg = (P) => `<polygon points="${m(P).join(' ')}"/>`;
    S.arm += st(A, J.aw); const e = body[body.length - 1], hem = [body[body.length - 2], e, ...J.hem.map(([x, y]) => [e[0] + (k ? -x : x), y])]; /* 밑단 모서리까지 이어 그림 */ S.line += st(B, J.sw) + st(curve(hem), J.sw, 'round') + st(J.tail ? curve([...sl, ...m([J.tail])]) : L, J.sw) + (J.extra || []).map((P) => st(curve(m(P)), 2.2)).join('') + `<circle cx="${sl[0][0]}" cy="${sl[0][1]}" r="${J.sw / 2}"/>`;
    S.wipe += J.wipe.map(pg).join('') + st(curve(m(J.body)), 18) + st(L, 18); S.low += st(B, J.low); S.band += st(B, 26) + st(L, 20) + J.wipe.map(pg).join('');
    S.gap += `<path d="${B} L${body[body.length - 1][0] + (k ? 15 : -15)} ${J.end} L${sl[sl.length - 1]} ${curve([...sl].reverse()).replace(/^M[^ ]+/, '')} Z"/>`; S.fill += (J.fill || []).map(pg).join(''); }
  const R = {}; for (const k in S) { const d = await svg(S[k]); R[k] = new Float32Array(N); for (let i = 0; i < N; i++) R[k][i] = d[i * 4 + 3] / 255; }
  const zone = (i) => { const y = (i / W) | 0, x = i % W; return y >= J.top && (!J.left || (x >= J.left && x <= 1023 - J.left)); };
  const wipe = new Uint8Array(N), ink = new Uint8Array(N), need = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (zone(i) && (R.wipe[i] > 0.5 || R.low[i] > 0.5 || R.fill[i] > 0.5)) wipe[i] = 1;
  for (let i = 0; i < N; i++) { const y = (i / W) | 0; R.line[i] = Math.max(R.line[i], R.arm[i] * (J.ramp ? Math.min(1, Math.max(0, (y - J.top + J.ramp) / J.ramp)) : 1)); }
  for (let i = 0; i < N; i++) if (fx[i * 4 + 3] > 12) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= J.dil) ink[i + y * W + x] = 1;
  for (const [kind, d] of Object.entries(outs)) { if (/buckle|fur/.test(kind)) continue;
    if (kind === 'orig' || kind === 'mask') { // 천 메우기: 둘레 천 색을 번지게
      const list = []; for (let i = 0; i < N; i++) { need[i] = wipe[i] && (ink[i] || d[i * 4 + 3] < 250 || R.fill[i] > 0.5 || d[i * 4] < 95) ? 1 : 0; if (need[i]) list.push(i); }
      const good = (i) => !need[i] && d[i * 4 + 3] >= 250 && !ink[i], v = new Float32Array(N * 3), on = new Uint8Array(N); for (let i = 0; i < N; i++) if (good(i)) { on[i] = 1; for (let c = 0; c < 3; c++) v[i * 3 + c] = d[i * 4 + c]; }
      let left = list; while (left.length) { const add = [], rest = []; for (const i of left) { let n = 0, a = [0, 0, 0]; for (const j of [i - 1, i + 1, i - W, i + W]) if (on[j]) { n++; for (let c = 0; c < 3; c++) a[c] += v[j * 3 + c]; } if (n) add.push([i, a.map((q) => q / n)]); else rest.push(i); } if (!add.length) break; for (const [i, a] of add) { on[i] = 1; v.set(a, i * 3); } left = rest; }
      for (let r = 0; r < 60; r++) for (const i of list) { let n = 0, a = [0, 0, 0]; for (const j of [i - 1, i + 1, i - W, i + W]) if (on[j]) { n++; for (let c = 0; c < 3; c++) a[c] += v[j * 3 + c]; } if (n) for (let c = 0; c < 3; c++) v[i * 3 + c] = a[c] / n; }
      for (const i of list) if (on[i]) { for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.round(v[i * 3 + c]); d[i * 4 + 3] = 255; } }
    else if (kind === 'fixed') { for (let i = 0; i < N; i++) if (wipe[i]) d[i * 4 + 3] = 0; }
    else for (let i = 0; i < N; i++) if (wipe[i] && (ink[i] || R.fill[i] > 0.5)) d[i * 4 + 3] = 0;
    const col = [1, 3, 5].map((c) => parseInt(INK.slice(c, c + 2), 16));
    for (let i = 0; i < N; i++) { const k = i * 4; if (zone(i) && R.gap[i] && R.band[i]) d[k + 3] = Math.round(d[k + 3] * (1 - R.gap[i]));
      const a = R.line[i]; if (a && (kind === 'orig' || kind === 'fixed')) { const p = (d[k + 3] / 255) * (1 - a), z = a + p; for (let c = 0; c < 3; c++) d[k + c] = Math.round((col[c] * a + d[k + c] * p) / z); d[k + 3] = Math.round(z * 255); } } } }
const svg = (b) => s(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${b}</svg>`)).ensureAlpha().raw().toBuffer();
const both = (P, f) => P.map((p) => f(p) + f(p.map(([x, y]) => [1023 - x, y]))).join('');
const edges = (d, y, mid) => { const o = (x) => d[(y * W + x) * 4 + 3] > 128; let l = mid, r = mid; while (l > 0 && o(l - 1)) l--; while (r < W - 1 && o(r + 1)) r++; return [l, r]; };
(async () => { const bodies = { '': await ld(A + 'bun/doll/body_orig.png'), back_: await ld(A + 'face/doll2/back_body_orig.png') };
  for (const [id, J] of Object.entries(JOBS)) { if (only.length && !only.includes(id)) continue;
    for (const b of ['', 'back_']) {
      const poly = (P) => svg(both(P, (p) => `<polygon points="${p.join(' ')}" fill="#000"/>`)), cut = J.cut && await poly(J.cut), end = J.end && await poly(J.end), ln = J.line && await svg(both(J.line, (p) => `<polyline points="${p.join(' ')}" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round"/>`));
      const O = await ld(path.join(IN, `${b}${id}_orig.png`)), prep = (d) => { if (cut) for (let i = 3; i < d.length; i += 4) d[i] = Math.round(d[i] * (1 - cut[i] / 255)); return d; };
      prep(O); // 옆선은 다듬은 뒤에 잼
      const src = [], dst = [], outs = {};
      for (let y = J.from; y <= J.to; y++) { const B = edges(bodies[b], y, 512); let S; if (y <= J.ref) S = edges(O, y, 512); else { const p = src[J.ref - J.from], q = src[J.ref - J.from - 14]; S = [0, 1].map((k) => p[k] + ((p[k] - q[k]) / 14) * (y - J.ref)); }
        src.push(S); dst.push([Math.min(S[0], B[0] - OUTPX), Math.max(S[1], B[1] + OUTPX)]); }
      const sm = (T, i, k) => { let a = 0, n = 0; for (let j = -6; j <= 6; j++) { const v = T[Math.max(0, Math.min(T.length - 1, i + j))][k]; a += v; n++; } return a / n; };
      for (const f of fs.readdirSync(IN).filter((x) => x.startsWith(`${b}${id}_`) && x.endsWith('.png'))) { const kind = f.slice((b + id + '_').length, -4), d = prep(await ld(path.join(IN, f))), o = Buffer.from(d);
        for (let y = J.from; y <= J.to; y++) { const i = y - J.from, u = Math.min(1, i / 12), [l0, r0] = [sm(src, i, 0), sm(src, i, 1)], l1 = l0 + (sm(dst, i, 0) - l0) * u, r1 = r0 + (sm(dst, i, 1) - r0) * u;
          // 소매와 몸통 사이 빈 칸 가운데 (그림 orig 로 잼): 이 안쪽만 몸통
          let gl = Math.floor(l0) - 3, gr = Math.ceil(r0) + 3; const e = (x) => O[(y * W + x) * 4 + 3] < 20; while (gl > 0 && !e(gl) && gl > l0 - 14) gl--; while (gr < W - 1 && !e(gr) && gr < r0 + 14) gr++;
          const at = (x) => (x < gl || x > gr ? -1 : (y * W + x) * 4);
          for (let x = gl; x <= gr; x++) for (let c = 0; c < 4; c++) o[(y * W + x) * 4 + c] = 0;
          for (let x = Math.floor(l1) - 22; x <= Math.ceil(r1) + 22; x++) { const L0 = l0 + LINE, R0 = r0 - LINE, L1 = l1 + LINE, R1 = r1 - LINE, sx = x < L1 ? L0 - (L1 - x) : x > R1 ? R0 + (x - R1) : L0 + ((x - L1) * (R0 - L0)) / (R1 - L1);
            const a = Math.floor(sx), t = sx - a, P = at(a), Q = at(a + 1), wa = P < 0 ? 0 : (d[P + 3] / 255) * (1 - t), wb = Q < 0 ? 0 : (d[Q + 3] / 255) * t, z = wa + wb; if (z < 0.004) continue; const k = (y * W + x) * 4, bg = (o[k + 3] / 255) * (1 - z), n = z + bg;
            for (let c = 0; c < 3; c++) o[k + c] = Math.round(((P < 0 ? 0 : d[P + c] * wa) + (Q < 0 ? 0 : d[Q + c] * wb) + o[k + c] * bg) / n); o[k + 3] = Math.round(n * 255); } }
        if (end) for (let i = 3; i < o.length; i += 4) o[i] = Math.round(o[i] * (1 - end[i] / 255));
        if (ln) for (let i = 0; i < o.length; i += 4) { const a = ln[i + 3] / 255; if (!a) continue; if (kind === 'orig' || kind === 'fixed') { const z = a + (o[i + 3] / 255) * (1 - a); for (let c = 0; c < 3; c++) o[i + c] = Math.round((ln[i + c] * a + o[i + c] * (o[i + 3] / 255) * (1 - a)) / z); o[i + 3] = Math.round(z * 255); } else if (!/buckle/.test(kind)) o[i + 3] = Math.round(o[i + 3] * (1 - a)); }
        outs[kind] = o; }
      await pit(b + id, outs); for (const kind in outs) await s(outs[kind], { raw: { width: W, height: H, channels: 4 } }).png().toFile(`${OUT}${b}${id}_${kind}.png`);
      console.log(b + id); } } })();
