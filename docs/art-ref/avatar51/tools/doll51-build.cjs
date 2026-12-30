// 51 새 아바타 그림 → public/doll51 (3팀 12/23, CONNECT-PLAN 1절 2번)
// bun/doll/*.png 를 그림 있는 칸만 잘라 무손실 webp 로, 자른 자리 · 가운데 톤을 public/doll51/layers51.json 에
// 실행 (garu-forest 에서): NODE_PATH=server/node_modules node docs/art-ref/avatar51/tools/doll51-build.cjs
// bun/doll 은 읽기만 (그림 세션 것). 다시 돌리면 public/doll51 의 파일을 새로 씀 (nail/ 폴더는 nail51-build.cjs 것이라 남김)
// 12/24 2차: 얼굴 · 머리는 face/doll2 새 층 (face/v2/compose2.cjs 순서). bun 의 얼굴 · 머리 층은 빼고 몸 · 옷만 씀
//  새 층은 색이 칠해진 _orig 한 장뿐이라, 색 바꿀 층(머리 · 피부 · 눈썹 · 입)은 여기서 톤 마스크(_mask, 바탕색 = 회색 200)와 선(_fixed, 원래 색)으로 나눔
//  선 = 밝기가 바탕색의 45% 아래인 점. 바탕색 = 무리에서 가장 많은 색 (머리 = hair_front, 피부 = face_base_default)
const path = require('path'), fs = require('fs'), sharp = require('sharp');
const ROOT = path.resolve(__dirname, '../../../..'), SRC = path.join(ROOT, 'docs/art-ref/avatar51/bun/doll'), D2 = path.join(ROOT, 'docs/art-ref/avatar51/face/doll2'), GPT = path.join(ROOT, 'docs/art-ref/avatar51/gpt'), OUT = path.join(ROOT, 'public/doll51');
// 머리 새 크기 (관리자팀 12/24, 그림 df122d5): face/hairfit/doll2 에 있는 층은 그것을, 없는 층만 face/doll2 (눈 · 속눈썹 폴더는 doll2 그대로)
const HF2 = path.join(ROOT, 'docs/art-ref/avatar51/face/hairfit/doll2');
const F2 = (name) => { const p = path.join(HF2, name); return fs.existsSync(p) ? p : path.join(D2, name); };
const LS2 = () => [...new Set([...fs.readdirSync(D2), ...(fs.existsSync(HF2) ? fs.readdirSync(HF2) : [])])].sort();
const W = 1024, H = 1536;
// 🔎 git 에 없는 그림 파일 경고 (관리자팀 12/24): 공유 폴더(OneDrive)에 지워진 파일이 남아 빌드에 섞이지 않게 — 그림 폴더에서 git 밖 png 목록을 찍음 (빌드는 그대로 진행)
{ try { const out = require('child_process').execSync('git ls-files --others --exclude-standard -- docs/art-ref/avatar51', { cwd: ROOT, encoding: 'utf8' }).split('\n').filter((p) => /\.png$/.test(p) && !/\/(face51|sheets)\//.test(p));
  if (out.length) console.warn('⚠ git 에 없는 그림 ' + out.length + '개 (빌드에 섞일 수 있음):\n  ' + out.join('\n  ')); } catch (e) { console.warn('⚠ git 밖 그림 확인 못 함:', e.message); } }
// 그 밖에도 불투명 칸이 이만큼보다 적은 색 고정 층은 경고 (자투리일 수 있음)
const TINY_PART = 200;
const tinyCheck = async (file) => { const { data } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); let n = 0; for (let i = 3; i < data.length; i += 4) if (data[i] > 20) n++; return n; };
// 판 번호: 파일 내용 sha1 앞 8자리. 게임이 그림 주소에 ?v= 로 붙임 (배포 직후 새 json + 옛 그림 섞임 막기)
const verOf = (dir) => Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith('.webp') && fs.statSync(path.join(dir, f)).isFile()).sort().map((f) => [f, require('crypto').createHash('sha1').update(fs.readFileSync(path.join(dir, f))).digest('hex').slice(0, 8)]));


const FACEPARTS = new Set(['hair_back', 'hair_front', 'face', 'blush', 'brows', 'lips', 'eyes_white', 'eyes_iris', 'eyes_line']); // compose2.cjs 와 같음
const SHAPES = ['default', 'baby', 'slim', 'heart', 'square', 'diva', 'idol', 'runway', 'catwalk'];
const EYESETS = ['default', 'puppy', 'cat', 'dolly', 'bigglam', 'sleepy', 'foxy'];
const lum = (d, j) => 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
async function raw(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== W || info.height !== H) throw new Error(`${file}: ${info.width}×${info.height}`);
  return data;
}
// 불투명한 점 중 가장 많은 색 (8 단위로 묶음)
async function baseColor(file) {
  const d = await raw(file), m = new Map();
  for (let j = 0; j < d.length; j += 4) { if (d[j + 3] < 250 || lum(d, j) < 60) continue; const k = ((d[j] >> 3) << 10) | ((d[j + 1] >> 3) << 5) | (d[j + 2] >> 3); m.set(k, (m.get(k) || 0) + 1); }
  const k = [...m].sort((a, b) => b[1] - a[1])[0][0];
  return [((k >> 10) & 31) * 8 + 4, ((k >> 5) & 31) * 8 + 4, (k & 31) * 8 + 4];
}
// 색 칠해진 한 장 → 톤 마스크 + 선
function splitTone(d, base, K = 0.45) {
  const L0 = 0.299 * base[0] + 0.587 * base[1] + 0.114 * base[2];
  const mask = Buffer.alloc(d.length), fixed = Buffer.alloc(d.length);
  for (let j = 0; j < d.length; j += 4) {
    if (!d[j + 3]) continue;
    const L = lum(d, j);
    if (L < L0 * K) { fixed[j] = d[j]; fixed[j + 1] = d[j + 1]; fixed[j + 2] = d[j + 2]; fixed[j + 3] = d[j + 3]; }
    else { const g = Math.min(255, Math.round((200 * L) / L0)); mask[j] = mask[j + 1] = mask[j + 2] = g; mask[j + 3] = d[j + 3]; }
  }
  return { mask, fixed };
}
// enc: undefined = 무손실, 'lossy' = 손실(q88, 알파 무손실) — 원래 색 한 장(_orig), 'near' = 거의 무손실(선 _fixed). 마스크(_mask)는 색 경계가 깨지지 않게 늘 무손실
const ENC = { lossy: { quality: 88, alphaQuality: 100, smartSubsample: true, effort: 6 }, near: { nearLossless: true, quality: 60, effort: 6 } };
const SLIM = process.env.SLIM51 !== '0';
// 머리 층(앞 · 뒤 · 뒷모습)은 마스크 · 선 모두 거의 무손실 (관리자팀 12/24 (a), 금발 · 검정 · 핫핑크 3배에서 색 경계 확인)
const HAIRNEAR = (name, k) => (/^(hair_(front|back)|back_hair)/.test(name) && (k === 'mask' || k === 'fixed') ? 'near' : undefined); // SLIM51=0 = 용량 줄이기 끔 (비교용 · 모두 무손실 · _orig · bun 옷 층 남김)
// 틀 위로 나가는 머리 소품(비니 · 고양이 귀 · 루돌프 뿔, 12/24 관리자팀): 1024×1686 그림, 위 150px = 01-a 틀 위 → box y 는 음수(oy = -150)
//  그림은 y -45(1686 그림의 105줄)부터 아래만: 인형 틀 위 여백이 51px(신발을 신으면 어떤 신발이든 같음, 맨발 149px) — 선이 잘리지 않게 5px 여유 (관리자팀 12/24 1번안)
const TALL_H = 1686, TALL_OY = -150;
// 리본 안쪽 찾기 (나나 털 레그워머, 관리자팀 12/24): 그림 _ribbon 층은 워머 밖으로 나온 고리 · 꼬리만 있음 → 선(_fixed) + 은 하트로 막힌 칸 중 부품에 닿는 칸 = 워머 위에 겹친 고리 · 매듭 · 꼬리
// 리본 안쪽 채우기: 부품(밖) + 선(fixed)으로 막힌 칸 중 부품에 닿는 칸
function ribFill(o, m, fx, W, H, opt = {}, wall = null) { // wall = 막는 점(은 하트) — 선처럼 막고, 부품처럼 이웃을 넓힘
  const N = W * H, isR = new Uint8Array(N), line = new Uint8Array(N);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let i = 0; i < N; i++) { if (o[i * 4 + 3] > 20) { isR[i] = 1; const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (fx[i * 4 + 3] > (opt.lineA || 110) || (wall && wall[i * 4 + 3] > 60)) line[i] = 1; }
  const bx0 = Math.max(0, x0 - 40), bx1 = Math.min(W - 1, x1 + 40), by0 = Math.max(0, y0 - 30), by1 = Math.min(H - 1, y1 + (opt.down || 90));
  const lab = new Int32Array(N).fill(-1), comps = [];
  const free = (i) => m[i * 4 + 3] > 100 && !line[i] && !isR[i];
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) { const s = y * W + x; if (lab[s] >= 0 || !free(s)) continue;
    const id = comps.length, st = [s], px = []; lab[s] = id; let edge = false;
    while (st.length) { const i = st.pop(); px.push(i); const cx = i % W, cy = (i / W) | 0; if (cx <= bx0 || cx >= bx1 || cy <= by0 || cy >= by1) edge = true;
      for (const j of [i - 1, i + 1, i - W, i + W]) { const jx = j % W, jy = (j / W) | 0; if (jx < bx0 || jx > bx1 || jy < by0 || jy > by1) continue; if (lab[j] < 0 && free(j)) { lab[j] = id; st.push(j); } } }
    comps.push({ px, edge }); }
  // 큰 칸(워머 바탕)은 버림: 가장 큰 칸들 · 테두리 닿는 칸
  const near = new Uint8Array(N); const R = opt.near || 6; // 부품 R px 안
  const grow = (src) => { for (const i of src) { const cx = i % W, cy = (i / W) | 0; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < W && y < H) near[y * W + x] = 1; } } };
  const rIdx = []; for (let i = 0; i < N; i++) if (isR[i] || (wall && wall[i * 4 + 3] > 60)) rIdx.push(i); grow(rIdx);
  const fill = new Uint8Array(N), maxPx = opt.max || 2500; let changed = true; const used = new Set();
  while (changed) { changed = false; for (const [k, c] of comps.entries()) { if (used.has(k) || c.edge || c.px.length > maxPx || c.px.length < 6) continue; if (c.px.some((i) => near[i])) { used.add(k); changed = true; for (const i of c.px) fill[i] = 1; grow(c.px); } } }
  // 칸 사이 선도 리본에 (선 바로 옆 두 쪽이 리본이면)
  return { fill, isR, line, box: [bx0, by0, bx1, by1] };
}

async function crop(file, outName, enc) {
  let data, Hh = H, oy = 0;
  if (Buffer.isBuffer(file)) data = file;
  else { const { data: d, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); if (info.width !== W || (info.height !== H && info.height !== TALL_H)) throw new Error(`${file}: ${info.width}×${info.height}`); data = d; if (info.height === TALL_H) { Hh = TALL_H; oy = TALL_OY; } }
  let x0 = W, y0 = Hh, x1 = -1, y1 = -1;
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  await sharp(data, { raw: { width: W, height: Hh, channels: 4 } }).extract({ left: x0, top: y0, width: w, height: h }).webp((SLIM && ENC[enc]) || { lossless: true }).toFile(path.join(OUT, outName));
  // 가운데 톤 (mask 만): 알파 200 넘는 점의 회색 가운데값 / 200 (compose.cjs 와 같음)
  let mid = null;
  if (outName.includes('_mask')) { const v = []; for (let j = 0; j < W * Hh; j++) if (data[j * 4 + 3] > 200) v.push(data[j * 4]); v.sort((a, b) => a - b); mid = Math.max(0.3, (v[v.length >> 1] || 200) / 200); }
  return { box: [x0, y0 + oy, w, h], mid };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (fs.statSync(path.join(OUT, f)).isFile()) fs.rmSync(path.join(OUT, f)); // nail/ 은 남김
  const meta = JSON.parse(fs.readFileSync(path.join(SRC, 'layers.json'), 'utf8'));
  const layers = {};
  for (const L of meta.layers) {
    if (FACEPARTS.has(L.name)) continue; // 얼굴 · 머리는 doll2 새 층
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
  // ── 얼굴 · 머리 새 층 (face/doll2) ──
  const HAIR0 = await baseColor(F2('hair_front_orig.png')), SKIN0 = await baseColor(F2('face_base_default_orig.png'));
  const hexOf = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  const face = {};
  // tone: 색 바꾸는 층 → { base, mask, fixed } (+ orig 를 둘지), plain: 그대로 한 장
  const addTone = async (name, base, keepOrig, K) => {
    const d = await raw(F2(name + '_orig.png'));
    if (name === 'hair_behind') { // 앞머리 층과 가로 직선으로 맞닿은 이음새(크기를 바꾸면 옅은 줄이 보임) → 앞머리 밑으로 6줄 이어 줌
      const f = await raw(F2('hair_front_orig.png')); let y0 = 0; for (let j = 3; j < d.length; j += 4) if (d[j]) { y0 = ((j / 4) / W) | 0; break; }
      for (let y = y0 - 6; y <= y0; y++) for (let x = 0; x < W; x++) { const j = (y * W + x) * 4; const q = ((y0 + 1) * W + x) * 4; if (d[j + 3] < 255 && f[j + 3] > 60 && d[q + 3] > 60) { for (let c = 0; c < 4; c++) d[j + c] = f[j + 3] > 250 ? f[j + c] : d[q + c]; } } }
    const b = base || (await baseColor(F2(name + '_orig.png'))), { mask, fixed } = splitTone(d, b, K);
    const e = { base: hexOf(b), mid: 1, files: {} };
    for (const [k, buf] of [['mask', mask], ['fixed', fixed], ...(keepOrig ? [['orig', d]] : [])]) { const r = await crop(buf, `${name}_${k}.webp`, HAIRNEAR(name, k)); if (r) e.files[k] = r.box; }
    face[name] = e;
  };
  const addPlain = async (name, src = F2(name + '_orig.png'), out = name) => { const r = await crop(src, out + '_orig.webp'); if (r) face[out] = { files: { orig: r.box } }; };
  for (const n of ['hair_back', 'hair_behind', 'hair_front']) await addTone(n, HAIR0, false);
  // 새 머리 (H1~H6 …, face/v2/README 짝 표): hair_front_<id> · hair_back_<id> (톤, 바탕 HAIR0) · hair_shade_<id> (그대로) + 뒷모습 back_hair_<id>
  //  검수 통과한 id 만 묶음: HAIR51_READY (기본 = 없음). 시험할 때만 HAIR51=all 또는 HAIR51=hime,wolf 로 실행
  const HAIR51_READY = ['hime', 'high_pony', 'side_wave', 'two_side_up', 'wolf', 'mori_curl', 'side_pony', 'long', 'bob', 'twin', 'updo'], HAIR_K = { hime: 0.62 }; // 히메는 그림 선이 밝아 선 기준 62%
  const hairOk = (id) => process.env.HAIR51 === 'all' || HAIR51_READY.includes(id) || (process.env.HAIR51 || '').split(',').includes(id);
  const hairs = [];
  for (const fn of LS2().sort()) { const m = /^hair_front_([a-z0-9_]+)_orig\.png$/.exec(fn); if (!m || !hairOk(m[1])) continue;
    const id = m[1]; await addTone('hair_front_' + id, HAIR0, false, HAIR_K[id]);
    if (fs.existsSync(F2(`hair_back_${id}_orig.png`))) await addTone('hair_back_' + id, HAIR0, false, HAIR_K[id]);
    if (fs.existsSync(F2(`hair_shade_${id}_orig.png`))) await addPlain('hair_shade_' + id);
    hairs.push(id); }
  for (const sh of SHAPES) { await addTone('face_base_' + sh, SKIN0, false); await addTone('neck_' + sh, SKIN0, false); await addPlain('blush_' + sh); }
  await addTone('brows', null, true);
  await addTone('mouth', null, true);
  for (const n of ['hair_shade', 'nose', 'eyes_over']) await addPlain(n);
  // 표정 (12/24): expr_<이름>_{eyes,mouth,hearts}_orig 를 그대로 한 장씩. 게임 짝 = paperdoll51.js EXPR51
  for (const fn of LS2().sort()) { const m = /^(expr_[a-z]+_(?:eyes|mouth|hearts))_orig\.png$/.exec(fn); if (m) await (m[1] === 'expr_laugh_mouth' ? addTone(m[1], null, true) : addPlain(m[1])); } // 웃는 입은 입술이라 고른 립 색을 입힘
  // 눈 7종: eyes51_<set>_{white,iris,line,clip}. iris = mask(톤) · gloss · fixed + orig
  const eyes = {};
  // 눈동자 흰 선 (12/24 관리자팀): iris · white 가 line 과 맞닿기만 해서 반투명 가장자리 사이로 피부가 비침
  //  → line 이 있는 칸(알파 > 0) 안에서만 iris 층(orig · mask · gloss · fixed)과 clip 을 4px, 흰자를 3px 넓혀 가장자리 색으로 채움 (line 밖 모양은 그대로)
  //  clip 의 떨어진 점(눈마다 가장 큰 덩어리의 2% 미만 조각)도 지움
  const underLine = (d, L, rr) => { const A = (j) => d[j * 4 + 3];
    for (let j = 0; j < W * H; j++) if (A(j) >= 200 || (A(j) && L[j * 4 + 3])) d[j * 4 + 3] = 255; // 그림 알파가 224~254 라 겹친 곳에서 비침 → 꽉 채움 (선 밑 반투명 가장자리 포함)
    for (let k = 0; k < rr; k++) { const add = [];
      for (let j = 0; j < W * H; j++) { if (A(j) || !L[j * 4 + 3]) continue; const x = j % W, y = (j / W) | 0; let src = -1;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx; if (A(q) >= 200) { src = q; break; } }
        if (src >= 0) add.push([j, src]); }
      for (const [j, q] of add) { for (let c = 0; c < 3; c++) d[j * 4 + c] = d[q * 4 + c]; d[j * 4 + 3] = 255; } }
    return d; };
  const despeckClip = (d) => { const lab = new Int32Array(W * H), sz = [0], side = [0]; const st = [];
    for (let j = 0; j < W * H; j++) { if (lab[j] || d[j * 4 + 3] < 8) continue; const Ln = sz.length; let n = 0; st.push(j); lab[j] = Ln;
      while (st.length) { const p = st.pop(), x = p % W, y = (p / W) | 0; n++; for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) { if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx; if (!lab[q] && d[q * 4 + 3] >= 8) { lab[q] = Ln; st.push(q); } } }
      sz.push(n); side.push(j % W < 512 ? 0 : 1); }
    const mx = [0, 0]; sz.forEach((n, i) => { if (i) mx[side[i]] = Math.max(mx[side[i]], n); });
    let gone = 0; for (let j = 0; j < W * H; j++) { const Ln = lab[j]; if (Ln && sz[Ln] < mx[side[Ln]] * 0.02) { d[j * 4 + 3] = 0; gone++; } else if (!Ln && d[j * 4 + 3]) { d[j * 4 + 3] = 0; gone++; } }
    return gone; };
  // 흰자 밑 채우기: 흰자 그림은 눈동자 자리가 비어 있어 눈동자와 맞닿기만 함(게임이 눈을 키워 그릴 때 그 틈으로 피부가 비침) → 눈동자 칸 밑을 흰자 가운데 색으로 채움
  const underIris = (d, I) => { const v = [[], [], []]; for (let j = 0; j < W * H; j++) if (d[j * 4 + 3] >= 200) for (let c = 0; c < 3; c++) v[c].push(d[j * 4 + c]); const med = v.map((a) => (a.sort((x, y) => x - y), a[a.length >> 1] || 255));
    for (let j = 0; j < W * H; j++) if (I[j * 4 + 3] && d[j * 4 + 3] < 255) { if (!d[j * 4 + 3]) for (let c = 0; c < 3; c++) d[j * 4 + c] = med[c]; d[j * 4 + 3] = 255; } return d; };
  for (const set of EYESETS) {
    const dir = path.join(D2, 'eyes51', set), e = {};
    const lineF = path.join(dir, 'eyes_line_orig.png'), LINE = fs.existsSync(lineF) ? await raw(lineF) : null, irisF = path.join(dir, 'eyes_iris_orig.png'), IRIS = fs.existsSync(irisF) ? await raw(irisF) : null;
    for (const [k, file] of [['white', 'eyes_white_orig'], ['line', 'eyes_line_orig'], ['clip', 'eyes_clip'], ['iris', 'eyes_iris_orig'], ['iris_mask', 'eyes_iris_mask'], ['iris_gloss', 'eyes_iris_gloss'], ['iris_fixed', 'eyes_iris_fixed']]) {
      const f = path.join(dir, file + '.png'); if (!fs.existsSync(f)) continue;
      let src = f; if (LINE && k !== 'line') { const d = await raw(f); if (k === 'clip') despeckClip(d); if (k === 'white' && IRIS) underIris(d, IRIS); src = underLine(d, LINE, k === 'white' ? 3 : 4); }
      const r = await crop(src, `eyes51_${set}_${k}${k.includes("_") ? "" : "_orig"}.webp`); // 원본 한 장 = _orig, iris_mask 등은 그 이름 그대로 if (!r) continue;
      e[k] = r.box; if (k === 'iris_mask') e.mid = +r.mid.toFixed(4);
    }
    // 눈꺼풀 곡선 (12/24): 눈 뜬 칸(eyes_clip)의 윗 · 아래 가장자리 15점, 눈 앞머리 → 눈꼬리 (01-a 좌표). 게임이 얼굴 좌표로 바꿔 drawFace opts.eye.lids 로 넘김
    //  → 고른 속눈썹 · 아이라인 · 애교살이 51 눈 모양을 따라감 (옛 코드 눈 자리에 그려져 막대처럼 튀던 것)
    const cf = path.join(dir, 'eyes_clip.png');
    const lf = path.join(dir, 'eyes_line_orig.png'), LD = fs.existsSync(lf) ? await raw(lf) : null;
    if (fs.existsSync(cf)) { const d = await raw(cf), A = (x, y) => d[(y * W + x) * 4 + 3];
      e.lids = [0, 1].map((side) => { let x0 = W, x1 = -1; for (let y = 200; y < 700; y++) for (let x = side ? 512 : 0; x < (side ? W : 512); x++) if (A(x, y) > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
        const up = [], lo = [];
        for (let k = 0; k <= 14; k++) { const t = k / 14, cx = (x0 + x1) / 2; let x = Math.round(side ? x0 + (x1 - x0) * t : x1 - (x1 - x0) * t), yu = -1, yl = -1;
          for (let n = 0; n < 40 && yu < 0; n++, x += x < cx ? 1 : -1) for (let y = 200; y < 700; y++) if (A(x, y) > 128) { if (yu < 0) yu = y; yl = y; } // 끝이 가늘어 빈 줄이면 안쪽으로 한 칸씩
          if (yu < 0) continue; up.push([x, yu]); lo.push([x, yl]); }
        // ln = 굵은 윗선의 바깥 가장자리: 눈 뜬 칸 윗변에서 위로 선(알파 > 100)이 이어지는 끝 (그림 속눈썹에 붙어 길게 가지 않게 18px 까지) → 51 속눈썹 뿌리
        const ln = up.map(([x, y]) => { let yy = y; if (LD) { let n = 0; while (n < 18 && yy > 1 && (LD[((yy - 1) * W + x) * 4 + 3] > 100 || A(x, yy - 1) > 128)) { yy--; n++; } } return [x, yy]; });
        { const dd = ln.map((p, i) => up[i][1] - p[1]), med = [...dd].sort((p, q) => p - q)[dd.length >> 1]; ln.forEach((p, i) => { p[1] = up[i][1] - Math.min(dd[i], med + 3); }); } // 튀는 점(그림 속눈썹에 붙은 곳)은 가운데값 + 3px 까지
        // lnl = 아랫선의 바깥(아래) 가장자리: 눈 뜬 칸 아랫변에서 아래로 선이 이어지는 끝 (14px 까지, 튀는 점은 가운데값 + 3) → 51 아래 속눈썹 뿌리 (12/24 관리자팀 "아래 가닥이 흰자 위에 뜸")
        const lnl = lo.map(([x, y]) => { let yy = y; if (LD) { let n = 0; while (n < 14 && yy < H - 2 && (LD[((yy + 1) * W + x) * 4 + 3] > 100 || A(x, yy + 1) > 128)) { yy++; n++; } } return [x, yy]; });
        { const dd = lnl.map((p, i) => p[1] - lo[i][1]), med = [...dd].sort((p, q) => p - q)[dd.length >> 1]; lnl.forEach((p, i) => { p[1] = lo[i][1] + Math.min(dd[i], med + 3); }); }
        return { up, lo, ln, lnl, box: [x0, x1] }; }); }
    eyes[set] = e;
  }
  // 속눈썹 그림 (12/24 a1788ff, 관리자팀 합격): face/doll2/eyes51/lash — 기본 눈(default) 위에 그린 01-a 층, L = 그림 왼쪽 눈 · R = 오른쪽 눈
  //  위 lash_<id>_L|R_orig (colortip 도 838eda6 새 그림 합격 → 11종 모두 그림), 아래 lashlow_<id>_L|R_orig
  //  눈 모양마다 자리 옮김(lashOff): 그 눈의 눈선 곡선(위 = lids.ln, 아래 = lids.lo) − 기본 눈 곡선, 15점 평균 (눈별로 손으로 고칠 값은 LASH_OFF)
  const LASH_SKIP = new Set(), LASH_OFF = {}; // 예: LASH_OFF.cat = { up: [[dx, dy], [dx, dy]] }
  const lash = { up: {}, low: {} }, LD2 = path.join(D2, 'eyes51', 'lash');
  if (fs.existsSync(LD2)) for (const fn of fs.readdirSync(LD2).sort()) {
    const m = /^(lash|lashlow)_([a-z]+)_([LR])_orig\.png$/.exec(fn); if (!m || LASH_SKIP.has(m[2])) continue;
    const r = await crop(path.join(LD2, fn), `${m[1]}51_${m[2]}_${m[3]}_orig.webp`, 'near'); if (!r) continue;
    ((lash[m[1] === 'lash' ? 'up' : 'low'][m[2]] ||= {})[m[3]] = r.box);
  }
  const D0 = eyes.default?.lids;
  if (D0) for (const [set, e] of Object.entries(eyes)) if (e.lids) {
    const off = (k) => e.lids.map((L, i) => { const A = L[k], B = D0[i][k], n = Math.min(A.length, B.length); let dx = 0, dy = 0; for (let j = 0; j < n; j++) { dx += A[j][0] - B[j][0]; dy += A[j][1] - B[j][1]; } return [+(dx / n).toFixed(1), +(dy / n).toFixed(1)]; });
    e.lashOff = { up: LASH_OFF[set]?.up || off('ln'), lo: LASH_OFF[set]?.lo || off('lo') };
  }
  // ── 뒷모습 (12/24 3차): 바탕 → (옷 뒷그림) → 머리, face/doll2 의 back_* (01-a 틀, 신발 밑 1517) ──
  //  back_base = 머리 없는 몸(옷 · 양말 · 신발까지 그려진 한 장). 피부 점만 톤 마스크(_mask)로 떼고 나머지(옷 · 선)는 _rest 원래 색
  //  back_body = 옷 없는 뒷몸(오면 back_base 대신 씀, 피부 나눔 같음). back_<몸 층 이름> = 옷 뒷그림(오면 앞모습과 같은 보이기 · 색으로 얹음)
  //  back_hair = 번헤어 뒤(머리 기준색 HAIR0 로 톤 나눔). back_hair_<hairStyle> 가 있으면 그 머리에 씀
  const isSkin = (d, j) => { const r = d[j], g = d[j + 1], b = d[j + 2]; return d[j + 3] && r > 150 && g > 80 && b < g && r - b > 55 && g - b > 12 && lum(d, j) >= 80; };
  const backSkin = async (name) => {
    const d = await raw(F2(name + '_orig.png')), m = new Map();
    for (let j = 0; j < d.length; j += 4) if (d[j + 3] > 250 && isSkin(d, j)) { const k = ((d[j] >> 3) << 10) | ((d[j + 1] >> 3) << 5) | (d[j + 2] >> 3); m.set(k, (m.get(k) || 0) + 1); }
    const k = [...m].sort((a, b) => b[1] - a[1])[0][0], b0 = [((k >> 10) & 31) * 8 + 4, ((k >> 5) & 31) * 8 + 4, (k & 31) * 8 + 4], L0 = 0.299 * b0[0] + 0.587 * b0[1] + 0.114 * b0[2];
    const mask = Buffer.alloc(d.length), rest = Buffer.from(d);
    for (let j = 0; j < d.length; j += 4) if (isSkin(d, j)) { const g = Math.min(255, Math.round((200 * lum(d, j)) / L0)); mask[j] = mask[j + 1] = mask[j + 2] = g; mask[j + 3] = d[j + 3]; rest[j + 3] = 0; }
    const e = { base: hexOf(b0), mid: 1, files: {} };
    for (const [kk, buf] of [['mask', mask], ['rest', rest]]) { const r = await crop(buf, `${name}_${kk}.webp`); if (r) e.files[kk] = r.box; }
    return e;
  };
  const back = { sole: 1517, bodySole: 1425, base: null, body: null, wear: {}, hair: {} }; // back_base = 신발 신은 그림(밑 1517), back_body = 맨발(발바닥 1425, 앞 맨몸과 같음)
  back.base = await backSkin('back_base');
  if (fs.existsSync(F2('back_body_orig.png'))) back.body = await backSkin('back_body');
  for (const n of meta.order) if (!FACEPARTS.has(n) && n !== 'body' && fs.existsSync(F2(`back_${n}_orig.png`))) { const r = await crop(F2(`back_${n}_orig.png`), `back_${n}_orig.webp`); if (r) back.wear[n] = r.box; }
  for (const f of LS2()) { const m = /^back_hair(?:_([a-z0-9_]+))?_orig\.png$/.exec(f); if (!m || f.includes('_src_') || (m[1] && !hairs.includes(m[1]))) continue;
    const name = m[1] ? 'back_hair_' + m[1] : 'back_hair', d = await raw(F2(f)), { mask, fixed } = splitTone(d, HAIR0, HAIR_K[m[1]]), e = { base: hexOf(HAIR0), mid: 1, files: {} };
    for (const [kk, buf] of [['mask', mask], ['fixed', fixed]]) { const r = await crop(buf, `${name}_${kk}.webp`, HAIRNEAR(name, kk)); if (r) e.files[kk] = r.box; }
    back.hair[m[1] || 'default'] = e; }
  // ── 옷 C1~C8 · 기본 옷 A (12/24): wear/A/doll · wear/C/doll 의 01-a 층 → 게임 id 별 (표 = wear/C/README.md · wear/A/README.md) ──
  //  파일은 w_<그림 이름>_{orig,mask,gloss,fixed}.webp (bun 의 tee_* 와 안 겹치게 w_), 뒤 = wb_<그림 이름>_*, 색 고정 층(<그림>_<부분>_orig) = w_<그림>_<부분>_orig
  //  검수 통과한 것만 묶음: WEAR51_READY (기본 = 없음). 시험할 때만 WEAR51=all 또는 WEAR51=jersey,tee 로 실행 (게임 id)
  //  over = 신발 위에 덧신음(퍼 워머), accent = 마스크 회색이 이 값 이상인 점(저지 흰 줄)은 밝은 옷색일 때 핫핑크로 (게임 paperdoll51)
  const WEAR51_READY = ['tee', 'skirt', 'leg_warmer_knit', 'maryjane_platform', 'jersey', 'heart_tee', 'fur_collar_jacket', 'fur_bolero', 'zip_hoodie', 'knit_crop', 'corset_top', 'off_shoulder', 'denim_mini', 'leather_pleats', 'slip_dress', 'black_onepiece', 'long_boots', 'chunky_sneakers', 'loose_socks', 'fur_warmer', // 관리자팀 12/24 합격(21edd7b)
    'leopard_tee', 'sailor_top', 'cargo_mini', 'low_jeans', 'frill_tiered', 'fur_mini', 'pleats', 'velvet_party', 'fur_boots', // 묶음 2 합격(a1b0f6d)
    'tennis_skirt', 'tutu', 'checker_mini', 'lace_babydoll', // 485c151 합격
    'cardigan_ribbon', 'lace_blouse', // f48f8db 합격
    'heart_heels', // 45ff5d2 합격 (버클 = metal 층, 신발 색 바꿔도 은색)
    'fur_warmer_lux', 'xmas_silver_crop', 'xmas_pink_coat', 'xmas_black_santa', // af89373 합격 (모두 색 고정, 럭스 워머 = _charm_orig 고정 층)
    'fur_coat', 'check_mini_winter', 'fishnet', 'snow_tights', // 95f0819 합격
    'short_padding', 'ski_jacket', 'cable_knit', // a7850aa 합격
    'boots', 'buckle_boots', 'fur_ugg', 'platform', 'ugg_mini', 'knee_socks', // 신발 묶음
    'ribbon_loafer', 'legwarmer', 'xmas_fur_warmer', 'santa_crop', 'rudolph_knit', 'santa_cape', 'santa_dress', 'crop', 'rudolph_knee', 'clear_heels', 'knit_onepiece', 'shorts']; // crop · rudolph_knee · clear_heels · knit_onepiece = e3e10a4e 합격, shorts = 730bafdb 합격 (벨트 가장자리 정리) // santa_crop · rudolph_knit = 129298c9 합격, santa_cape = 6850379a 합격, santa_dress = ed5d4674 합격 (관리자팀 12/24) · clear_heels 는 검정 분홍 조각 고치는 중이라 뺌 // 7d9bcc7 합격 (나나 털 레그워머 = 신발 칸, 리본은 워머 색 따라감 · 하트만 고정 / 호피 퍼 워머 = 색 고정 · 신발 위) // 신발 묶음 합격 (_metal · _stripe = 고정 층) // a7850aa 합격 (안감 · 지퍼 · 퍼 깃 · 흰 줄 · 버클 · 고리 = metal 고정 층, 두 재킷 깃 = 목 폭 안에서 목이 위) // 95f0819 합격 (퍼 코트 = 깃 목 옆 · 털은 무늬 빼기, 체크 · 망사 = 색 고정, 눈꽃 타이츠 레이스 = fixed 검정)
  // A2shape (12/29) = 티 · 치마 모양 고친 판 + 니트 워머(이름 knitwarmer) + 신발(뒤 버클). 그림 이름은 묶음끼리 겹치면 안 됨: A · C 둘 다 legwarmer 라 니트 워머 몸통이 덮어써졌음 → 아래에서 겹치면 멈춤
  const WEAR = [
    ['A2shape', 'tee', 'tee', 'top'], ['A2shape', 'skirt', 'skirt', 'bottom'], ['A2shape', 'knitwarmer', 'leg_warmer_knit', 'legs'], ['A2shape', 'shoes', 'maryjane_platform', 'shoes'],
    ...Object.entries({ jersey: 'top', heart_tee: 'top', fur_collar_jacket: 'top', fur_bolero: 'top', zip_hoodie: 'top', knit_crop: 'top', corset_top: 'top', off_shoulder: 'top',
      denim_mini: 'bottom', leather_pleats: 'bottom', slip_dress: 'dress', black_onepiece: 'dress', long_boots: 'shoes', chunky_sneakers: 'shoes', loose_socks: 'legs', fur_warmer: 'legs' ,
      // C9~C16 (12/24 a1b0f6d)
      leopard_tee: 'top', sailor_top: 'top', lace_blouse: 'top', cardigan_ribbon: 'top', cargo_mini: 'bottom', low_jeans: 'bottom', tennis_skirt: 'bottom', frill_tiered: 'bottom', tutu: 'bottom', fur_mini: 'bottom', checker_mini: 'bottom', pleats: 'bottom', lace_babydoll: 'dress', velvet_party: 'dress', fur_boots: 'shoes', heart_heels: 'shoes',
      // need-art 1차 (12/24 af89373)
      fur_warmer_lux: 'legs', xmas_silver_crop: 'top', xmas_pink_coat: 'top', xmas_black_santa: 'dress',
      // need-art 2차 (12/24 95f0819)
      fur_coat: 'top', check_mini_winter: 'bottom', fishnet: 'legs', snow_tights: 'legs',
      short_padding: 'top', ski_jacket: 'top', cable_knit: 'top',
      boots: 'shoes', buckle_boots: 'shoes', fur_ugg: 'shoes', platform: 'shoes', ugg_mini: 'shoes', knee_socks: 'legs',
      ribbon_loafer: 'shoes', legwarmer: 'shoes', xmas_fur_warmer: 'legs',
      // 남은 옷 (관리자팀 12/24): clear_heels 만 합격 · 나머지는 그림 고치는 중 → 합격하면 WEAR51_READY 에만 넣으면 됨. 색 고정 층(<그림>_print_orig: crop · shorts · knit_onepiece · rudolph_knee)은 parts('') 가 파일로 찾아 묶음
      clear_heels: 'shoes', crop: 'top', shorts: 'bottom', knit_onepiece: 'dress', rudolph_knee: 'legs', santa_crop: 'top', santa_dress: 'dress', santa_cape: 'top', rudolph_knit: 'top' }).map(([id, kind]) => ['C', id, id, kind]),
  ];
  const NECK_COL = new Set(['fur_collar_jacket', 'zip_hoodie', 'xmas_pink_coat', 'fur_coat', 'short_padding', 'ski_jacket']); // 'col' = 목 폭 안에서는 목이 위 (깃 안쪽 뒷면이 목을 가로로 끊음 — 관리자팀 12/24 2차), 니트 크롭은 목을 감싸서 전부 위
  const WEAR_OVERNECK = new Set(['fur_collar_jacket', 'zip_hoodie', 'knit_crop', 'xmas_pink_coat', 'fur_coat', 'short_padding', 'ski_jacket']); // 깃이 목 그림 위 (목 아래 끝이 깃 옆으로 살색 조각 — 관리자팀 12/24)
  const WEAR_OVER = new Set(['leg_warmer_knit', 'fur_warmer', 'fur_warmer_lux', 'xmas_fur_warmer']), WEAR_ACCENT = { jersey: 232 }, WEAR_FIXED = new Set(['xmas_fur_warmer', 'black_onepiece', 'leopard_tee', 'checker_mini', 'fur_warmer_lux', 'xmas_silver_crop', 'xmas_pink_coat', 'xmas_black_santa', 'check_mini_winter', 'fishnet', 'santa_crop', 'santa_dress', 'santa_cape', 'rudolph_knit']); // 블랙 원피스 · 호피 티 = 색 안 바뀜 (avatar.js fixedColor)
  const wearOk = (id) => process.env.WEAR51 === 'all' || WEAR51_READY.includes(id) || (process.env.WEAR51 || '').split(',').includes(id);
  const wear = {}, wl = {};
  // 용량 (관리자팀 12/24 "6MB 아래"): 색 바꾸는 옷 층은 _orig 를 안 묶음 — 색 안 고른 옷은 그림 기본색(base, fit-report)으로 색 바꿔 그림. 색 고정 옷 · 부분 층은 _orig 손실, 선은 거의 무손실, 마스크는 무손실
  const fitRep = Object.assign({}, ...['A', 'C', 'A2shape'].map((g) => { const p = path.join(ROOT, 'docs/art-ref/avatar51/wear', g, 'doll/fit-report.json'); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {}; }));
  // 털 마스크가 아직 없는 퍼 옷(FUR_AUTO): 그림 세션 furmask.cjs 와 같은 규칙으로 빌드가 만들어 씀 (그림 폴더에는 안 씀)
  //  털 = 원본 크림색(채도 < 0.28, 밝기 > 120) → 닫기 R=2 → 1200칸 미만 조각 버림 → 1px 넓힘, 값 = 옷 마스크 값
  const FUR_AUTO = new Set(['fur_coat']);
  const furMaskOf = async (po, pm) => { const N = W * H, o = await raw(po), m = await raw(pm);
    let F = new Uint8Array(N); for (let k = 0; k < N; k++) { if (o[k * 4 + 3] < 128) continue; const r = o[k * 4], g = o[k * 4 + 1], b = o[k * 4 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = 0.299 * r + 0.587 * g + 0.114 * b; if (mx && (mx - mn) / mx < 0.28 && l > 120) F[k] = 1; }
    const morph = (A, R, dil) => { const B = new Uint8Array(N); for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) { let v = dil ? 0 : 1; for (let dy = -R; dy <= R && v === (dil ? 0 : 1); dy++) for (let dx = -R; dx <= R; dx++) { if (dx * dx + dy * dy > R * R) continue; const q = A[(y + dy) * W + x + dx]; if (dil && q) { v = 1; break; } if (!dil && !q) { v = 0; break; } } B[y * W + x] = v; } return B; };
    F = morph(morph(F, 2, true), 2, false);
    const lab = new Int32Array(N).fill(-1); for (let k = 0; k < N; k++) { if (!F[k] || lab[k] >= 0) continue; const st = [k], mem = []; lab[k] = k; while (st.length) { const q = st.pop(); mem.push(q); for (const rr of [q - 1, q + 1, q - W, q + W]) if (F[rr] && lab[rr] < 0) { lab[rr] = k; st.push(rr); } } if (mem.length < 1200) for (const q of mem) F[q] = 0; }
    F = morph(F, 1, true);
    const out = Buffer.alloc(N * 4); for (let k = 0; k < N; k++) if (F[k] && m[k * 4 + 3]) m.copy(out, k * 4, k * 4, k * 4 + 4); return out; };
  // 쇠 장식 층이 아직 없는 옷(METAL_AUTO, 12/24 관리자팀 "퍼 코트 은 버클 · 큐빅 단추가 색 · 무늬를 따름, 검은 벨트도 고정"):
  //  원본에서 채도 낮은 칸(max - min < 20: 은색 · 검정, 털 크림색은 23+) → 털 마스크 칸은 뺌 → 40칸 미만 조각 버림 → 1px 넓혀 가장자리까지
  //  = 원본 색 그대로 그리는 _metal 층 (하트 힐 metal 과 같음). 그림 폴더에는 안 쓰고 임시 폴더에 써서 wearLayer 로 묶음
  // 'grey' = 채도 낮은 칸(은 · 검정)만, 'nonpink' = 분홍 천이 아닌 칸 전부(채도 낮음 또는 초록 ≥ 파랑인 노랑 · 갈색 · 크림: 호피 안감 · 퍼 깃 · 흰 줄 · 지퍼 · 버클)
  // 어그 = 호피 깃 · 크림 털. 자동 층 이름은 _fixauto (그림 세션 _metal 과 안 겹치게)
  const METAL_AUTO = new Map([['fur_coat', 'grey'], ['cable_knit', 'grey'], ['short_padding', 'nonpink'], ['ski_jacket', 'nonpink'], ['fur_ugg', 'nonpink'], ['ugg_mini', 'nonpink'], ['buckle_boots', 'band'], ['legwarmer', 'grey']]), METAL_TMP = path.join(require('os').tmpdir(), 'doll51-metal');
  const metalOf = async (dir, src) => { const po = path.join(dir, src + '_orig.png'), pm = path.join(dir, src + '_mask.png'); if (!fs.existsSync(po)) return null;
    const mode = METAL_AUTO.get(src.replace(/^back_/, '')), N = W * H, o = await raw(po), fur = FUR_AUTO.has(src.replace(/^back_/, '')) && fs.existsSync(pm) ? await furMaskOf(po, pm) : null;
    let F = new Uint8Array(N); for (let k = 0; k < N; k++) { const j = k * 4; if (o[j + 3] < 200 || (fur && fur[j + 3])) continue; const mx = Math.max(o[j], o[j + 1], o[j + 2]), mn = Math.min(o[j], o[j + 1], o[j + 2]); if (mx - mn < 20 || (mode !== 'grey' && o[j + 1] >= o[j + 2] && o[j] > o[j + 2] + 20)) F[k] = 1; }
    const lab = new Int32Array(N).fill(-1); for (let k = 0; k < N; k++) { if (!F[k] || lab[k] >= 0) continue; const st = [k], mem = []; lab[k] = k; while (st.length) { const q = st.pop(); mem.push(q); for (const rr of [q - 1, q + 1, q - W, q + W]) if (F[rr] && lab[rr] < 0) { lab[rr] = k; st.push(rr); } } if (mem.length < 40) for (const q of mem) F[q] = 0; }
    // 'band' (버클 부츠 퍼 깃, 12/24 관리자팀): 퍼 그늘이 연보라라 색 판정으로는 천으로 잡혀 신발 색이 물듦 →
    //  큰 털 덩어리(300칸+)가 걸친 줄 범위(발마다 x < 512 · ≥ 512)를 구하고, 그 줄의 칸은 색 판정 없이 전부 고정
    if (mode === 'band') {
      const top = [0, 512].map((x0) => { for (let y = 0; y < H; y++) for (let x = x0; x < x0 + 512; x++) if (o[(y * W + x) * 4 + 3] > 0) return y; return H; }); // 발마다 신발 윗단
      const lab2 = new Int32Array(N).fill(-1), big = new Uint8Array(N);
      for (let k = 0; k < N; k++) {
        if (!F[k] || lab2[k] >= 0) continue;
        const st = [k], mem = []; lab2[k] = k; while (st.length) { const q = st.pop(); mem.push(q); for (const rr of [q - 1, q + 1, q - W, q + W]) if (F[rr] && lab2[rr] < 0) { lab2[rr] = k; st.push(rr); } }
        if (mem.length < 300) continue;
        let my = H; for (const q of mem) my = Math.min(my, (q / W) | 0);
        if (my <= top[mem[0] % W < 512 ? 0 : 1] + 25) for (const q of mem) big[q] = 1; // 윗단에서 시작하는 털 덩어리만 (은 버클은 아래라 빠짐)
      }
      for (const [xa, xb] of [[0, 512], [512, W]]) {
        let y0 = H, y1 = -1; for (let y = 0; y < H; y++) for (let x = xa; x < xb; x++) if (big[y * W + x]) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (y1 < 0) continue; for (let y = y0; y <= y1; y++) for (let x = xa; x < xb; x++) { const k = y * W + x; if (o[k * 4 + 3] > 0) F[k] = 1; }
      }
    }
    const G = new Uint8Array(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; if (F[k] || F[k - 1] || F[k + 1] || F[k - W] || F[k + W]) G[k] = 1; }
    const out = Buffer.alloc(N * 4); let px = 0; for (let k = 0; k < N; k++) if (G[k] && o[k * 4 + 3]) { o.copy(out, k * 4, k * 4, k * 4 + 4); px++; }
    if (!px) return null; fs.mkdirSync(METAL_TMP, { recursive: true }); await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(METAL_TMP, src + '_fixauto_orig.png')); return px; };
  // TONE51: 마스크 명암 늘리기 (나나 털 레그워머 — 털결이 매끈한 천처럼 보였음, 관리자팀 12/24). 가운데값 기준 (g - mid) × k → 임시 폴더에 orig · gloss · fixed 와 같이 씀
  //  SHADE51: 그림 부품(_ribbon 등)을 회색 마스크로 바꿔 옷색보다 한 단계 진한 색(검정은 밝은 색)으로 칠함 → w.shade 목록 (paperdoll51 put)
  const TONE51 = { legwarmer: 2.2 }, SHADE51 = { legwarmer: ['ribbon'] }, TONE_TMP = path.join(require('os').tmpdir(), 'doll51-tone');
  const midOf = (d, f) => { const v = []; for (let j = 0; j < d.length; j += 4) if (d[j + 3] > 200) v.push(f(d, j)); v.sort((x, y) => x - y); return v[v.length >> 1] || 200; };
  const toneDir = async (dir, src, k) => { fs.mkdirSync(TONE_TMP, { recursive: true });
    for (const t of ['orig', 'gloss', 'fixed']) { const p = path.join(dir, `${src}_${t}.png`); if (fs.existsSync(p)) fs.copyFileSync(p, path.join(TONE_TMP, `${src}_${t}.png`)); }
    const pm = path.join(dir, src + '_mask.png'); if (fs.existsSync(pm)) { const d = await raw(pm), m = midOf(d, (a, j) => a[j]); for (let j = 0; j < d.length; j += 4) if (d[j + 3]) { const g = Math.max(0, Math.min(255, Math.round(m + (d[j] - m) * k))); d[j] = d[j + 1] = d[j + 2] = g; }
      await sharp(d, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(TONE_TMP, src + '_mask.png')); }
    return TONE_TMP; };
  const shadeOf = async (dir, src, art, wallP) => { const po = path.join(dir, src + '_orig.png'); if (!fs.existsSync(po)) return null; fs.mkdirSync(TONE_TMP, { recursive: true });
    const d = await raw(po), L = (a, j) => 0.299 * a[j] + 0.587 * a[j + 1] + 0.114 * a[j + 2], m = midOf(d, L), out = Buffer.alloc(W * H * 4), fxo = Buffer.alloc(W * H * 4);
    for (let j = 0; j < d.length; j += 4) if (d[j + 3]) { const g = Math.max(0, Math.min(255, Math.round(L(d, j) * 200 / m))); out[j] = out[j + 1] = out[j + 2] = g; out[j + 3] = d[j + 3]; }
    const pm = path.join(dir, art + '_mask.png'), pf = path.join(dir, art + '_fixed.png');
    if (art && fs.existsSync(pm) && fs.existsSync(pf)) { // 워머 위에 겹친 안쪽: 마스크 회색 그대로 + 그 둘레 선(_fixed)은 부품 _fixed 로
      const mk_ = await raw(pm), fx = await raw(pf), wall = wallP && fs.existsSync(wallP) ? await raw(wallP) : null, R = ribFill(d, mk_, fx, W, H, {}, wall), mm = midOf(mk_, (a, j) => a[j]);
      for (let i = 0; i < W * H; i++) if (R.fill[i]) { const j = i * 4, g = Math.max(0, Math.min(255, Math.round(mk_[j] * 200 / mm))); out[j] = out[j + 1] = out[j + 2] = g; out[j + 3] = 255; }
      for (let i = 0; i < W * H; i++) { if (!R.line[i] || !(fx[i * 4 + 3] > 0)) continue; const x = i % W, y = (i / W) | 0; let hit = false; for (let dy = -3; dy <= 3 && !hit; dy++) for (let dx = -3; dx <= 3; dx++) { const k = (y + dy) * W + x + dx; if (k >= 0 && k < W * H && (R.fill[k] || R.isR[k])) { hit = true; break; } } if (hit) fx.copy(fxo, i * 4, i * 4, i * 4 + 4); }
      await sharp(fxo, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(TONE_TMP, src + 'm_fixed.png')); }
    await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toFile(path.join(TONE_TMP, src + 'm_mask.png')); return TONE_TMP; };
  const wearLayer = async (dir, src, name, keepOrig = true) => { // src = 파일 앞이름(dir 안), name = 출력 앞이름
    const e = { files: {} }, hasMask = fs.existsSync(path.join(dir, src + '_mask.png'));
    if (fitRep[src]?.base) e.base = fitRep[src].base;
    for (const k of ['orig', 'mask', 'gloss', 'fixed']) { if (SLIM && k === 'orig' && hasMask && !keepOrig && e.base) continue; const p = path.join(dir, `${src}_${k}.png`); if (!fs.existsSync(p)) continue; const r = await crop(p, `${name}_${k}.webp`, k === 'orig' ? 'lossy' : k === 'fixed' ? 'near' : undefined); if (r) { e.files[k] = r.box; if (r.mid) e.mid = +r.mid.toFixed(4); } }
    { const p0 = path.join(dir, `${src}_fur_mask.png`), po = path.join(dir, `${src}_orig.png`); const p = fs.existsSync(p0) ? p0 : FUR_AUTO.has(src.replace(/^back_/, '')) && fs.existsSync(po) ? await furMaskOf(po, path.join(dir, `${src}_mask.png`)) : null; if (p) { const r = await crop(p, `${name}_fur.webp`); if (r) e.files.fur = r.box;
      if (fs.existsSync(po)) { const m = Buffer.isBuffer(p) ? p : await raw(p), o = await raw(po), ch = [[], [], []]; for (let j = 0; j < m.length; j += 4) if (m[j + 3] > 200 && o[j + 3] > 200) for (let c = 0; c < 3; c++) ch[c].push(o[j + c]); if (ch[0].length) e.fur = '#' + ch.map((a) => { a.sort((x, y) => x - y); return a[a.length >> 1].toString(16).padStart(2, '0'); }).join(''); } } } // 털 칸 (838eda6): 무늬는 이 칸 빼고, 털은 그림 속 털 색(가운데값, e.fur)으로
    if (!Object.keys(e.files).length) return null;
    wl[name] = e; return name;
  };
  { const seen = new Map(); for (const [grp, art] of WEAR) { if (seen.has(art)) throw new Error(`옷 그림 이름 겹침: ${art} (${seen.get(art)} · ${grp})`); seen.set(art, grp); } }
  for (const [grp, art, id, kind] of WEAR) {
    if (!wearOk(id)) continue;
    const dir = path.join(ROOT, 'docs/art-ref/avatar51/wear', grp, 'doll'); if (!fs.existsSync(path.join(dir, art + '_orig.png'))) continue;
    const parts = (pre) => fs.readdirSync(dir).filter((fn) => fn.startsWith(pre + art + '_') && fn.endsWith('_orig.png') && !fn.includes('pre1224')).map((fn) => fn.slice((pre + art + '_').length, -'_orig.png'.length)).filter((p) => /^[a-z]+$/.test(p) && !['orig', 'mask', 'gloss', 'fixed'].includes(p) && !WEAR51_READY.includes(`${art}_${p}`)).sort(); // 이름이 이어지는 다른 옷은 부품이 아님 (12/31: 퍼 레그워머 fur_warmer 위에 롱 퍼 럭스 fur_warmer_lux 가 통째로 덮였음)
    const w = { kind, layer: await wearLayer(TONE51[id] ? await toneDir(dir, art, TONE51[id]) : dir, art, 'w_' + art, WEAR_FIXED.has(id)), parts: [] };
    for (const p of SHADE51[id] || []) { const wallP = METAL_AUTO.has(id) && await metalOf(dir, art) ? path.join(METAL_TMP, `${art}_fixauto_orig.png`) : null; const td = await shadeOf(dir, `${art}_${p}`, art, wallP); const n = td && await wearLayer(td, `${art}_${p}m`, `w_${art}_${p}m`); if (n) { w.parts.push(n); (w.shade ||= []).push(n); } }
    // PART_SKIP: 그림 부품 층을 쓰지 않음 — 나나 털 레그워머 리본은 지금 상품 규칙(워머 하나 = 한 색)대로 워머 색을 따라감 (마스크에 리본이 들어 있음)
    const PART_SKIP = new Set(['legwarmer_ribbon']);
    for (const p of parts('')) { if (PART_SKIP.has(`${art}_${p}`)) continue; const n = await wearLayer(dir, `${art}_${p}`, `w_${art}_${p}`); if (n) w.parts.push(n); }
    if (METAL_AUTO.has(id) && await metalOf(dir, art)) { const n = await wearLayer(METAL_TMP, `${art}_fixauto`, `w_${art}_fixauto`); if (n) w.parts.push(n); }
    if (fs.existsSync(path.join(dir, `back_${art}_orig.png`))) { w.back = await wearLayer(TONE51[id] ? await toneDir(dir, 'back_' + art, TONE51[id]) : dir, 'back_' + art, 'wb_' + art, WEAR_FIXED.has(id)); w.backParts = []; for (const p of parts('back_')) { const n = await wearLayer(dir, `back_${art}_${p}`, `wb_${art}_${p}`); if (n) { w.backParts.push(n); if (p === 'heel') { wl[n].mid = 1; w.skinBack = n; } } } // heel = 신발 밑에 까는 피부색 발뒤꿈치 (투명 힐): 회색 200 = 피부색
      if (METAL_AUTO.has(id) && await metalOf(dir, 'back_' + art)) { const n = await wearLayer(METAL_TMP, `back_${art}_fixauto`, `wb_${art}_fixauto`); if (n) w.backParts.push(n); } }
    if (WEAR_OVER.has(id)) w.over = true;
    if (WEAR_ACCENT[id]) w.accent = WEAR_ACCENT[id];
    if (WEAR_FIXED.has(id)) w.fixedColor = true;
    if (WEAR_OVERNECK.has(id)) w.overNeck = NECK_COL.has(id) ? 'col' : true;
    wear[id] = w;
  }
  // 새 머리 · 몸 소품 (01-a, 틀 위로 나가는 것은 1024×1686 · oy -150): wear/<묶음>/doll/<id>_orig.png 등 → acc[id] = { layer, back, fixedColor }
  //  paperdoll51 acc51 이 M.acc 를 보면 옛 소품(oldLayer) 대신 이 그림을 01-a 그대로 그림 (최종 캔버스에 바로 → 틀 위 여백까지)
  // 12/24 관리자팀: B 머리 · 귀 소품 21종 (그림 8c5535b6) + 모자 4종 (그림 d2136c6f), 두피 97 맞춤 · 1024×1686
  // + 목걸이 4 · 귀걸이 3 (그림 409788f9, 관리자팀 12/24): 머플러 3종은 그림 d836b3e2
  const ACC51_READY = ['leopard_tote', 'stud_box', 'zebra_bowling', 'gift_box_bag', 'enamel_mini_shoulder', 'fur_bag', 'hotpack', 'phone_pouch', 'phone_deco', 'chain_bag', 'mini_bag_heart', 'plush_bag_bunny', 'bear_bag', 'fur_clutch', 'mittens', 'onsen_towel', 'gem_strap', 'check_scarf', 'fur_muffler', 'fur_scarf', 'choker_heart', 'cross_chain', 'cross_layer', 'pearl_necklace', 'hoop_big', 'star_drop', 'star_hoop', 'knit_beanie', 'leopard_trapper', 'santa_hat', 'bandana', 'big_ribbon', 'leopard_ribbon', 'ribbon', 'ribbon_brown', 'hair_clips', 'heart', 'snow_pin', 'star_clip', 'sunglasses', 'sunglasses_pink',
    'tiara', 'tiara_heart', 'ruby_tiara', 'flower', 'headband_pearl', 'cat_ears', 'xmas_star_band', 'rudolph_band', 'fur_earmuff', 'gem_earring', 'xmas_ornament_ear'];
  const acc = {}, ACC_PARTS = ['metal', 'lens']; // 색 고정 층: _metal(은 · 진주 · 큐빅) · _lens(선글라스 반투명 렌즈) → 색 바꾼 몸 위에 원본 그대로
  // 층 한 벌(그림 + 색 고정 부품): src 앞이름(dir 안) → 출력 앞이름. 작은 색 고정 층은 경고 (자투리일 수 있음 — 12/24 머플러 분홍 점)
  const accSet = async (dir, src, out) => { if (!fs.existsSync(path.join(dir, src + '_orig.png'))) return null; const layer = await wearLayer(dir, src, out); if (!layer) return null; const parts = [];
    for (const p of ACC_PARTS) if (fs.existsSync(path.join(dir, `${src}_${p}_orig.png`))) { const nn = await tinyCheck(path.join(dir, `${src}_${p}_orig.png`)); if (nn && nn < TINY_PART) console.warn(`⚠ 작은 색 고정 층 ${src}_${p}: ${nn}칸`); const n = await wearLayer(dir, `${src}_${p}`, `${out}_${p}`); if (n) parts.push(n); }
    return { layer, parts }; };
  // 손 칸 (가방 4종 3cb6951e, 관리자팀 12/24): under_<id> = 몸(손)보다 아래 (손잡이가 손가락 뒤) · back_under_<id> = 뒷몸 아래 → under · underParts / backUnder · backUnderParts
  //  장갑용 손 지우는 층 (<id>_erase · back_<id>_erase, 손목까지 — 아직 그림 없음, 오면 erase / backErase 로 묶임 → 몸 · 손톱에서 그 자리를 지움)
  for (const id of ACC51_READY) { const grp = ['B', 'A', 'C'].find((g) => fs.existsSync(path.join(ROOT, 'docs/art-ref/avatar51/wear', g, 'doll', id + '_orig.png'))); if (!grp) continue; const dir = path.join(ROOT, 'docs/art-ref/avatar51/wear', grp, 'doll');
    const F = await accSet(dir, id, 'a_' + id); if (!F) continue;
    const e = { layer: F.layer, parts: F.parts };
    const Bk = await accSet(dir, 'back_' + id, 'ab_' + id); if (Bk) { e.back = Bk.layer; e.backParts = Bk.parts; }
    const U = await accSet(dir, 'under_' + id, 'au_' + id); if (U) { e.under = U.layer; e.underParts = U.parts; }
    const BU = await accSet(dir, 'back_under_' + id, 'abu_' + id); if (BU) { e.backUnder = BU.layer; e.backUnderParts = BU.parts; }
    for (const [src, out, k] of [[id + '_erase', 'ae_' + id, 'erase'], ['back_' + id + '_erase', 'abe_' + id, 'backErase']]) if (fs.existsSync(path.join(dir, src + '_orig.png'))) { const n = await wearLayer(dir, src, out); if (n) e[k] = n; }
    acc[id] = e; }
  // 🧖 온천 수건 머리별 지우기 층 (그림 2판 57471f98 · towelerase.cjs): 합격한 머리만 TOWEL_ERASE51 에 넣음 → acc.onsen_towel.eraseBy[머리] = { f, b } (없는 머리는 기본 erase)
  const TOWEL_ERASE51 = ['default', 'bob', 'high_pony', 'hime', 'long', 'mori_curl', 'side_pony', 'side_wave', 'twin', 'two_side_up', 'updo', 'wolf']; // 관리자팀 12/24: 수건 밖 머리 조각 고친 새 erase 가 오면 묶기 (57471f98 · 39a289fc)
  if (acc.onsen_towel && TOWEL_ERASE51.length) { const dir = path.join(ROOT, 'docs/art-ref/avatar51/wear/B/doll'), by = {}; for (const st of TOWEL_ERASE51) { const e = {}; for (const [src, out, k] of [['onsen_towel_erase_' + st, 'ae_onsen_towel_' + st, 'f'], ['back_onsen_towel_erase_' + st, 'abe_onsen_towel_' + st, 'b']]) if (fs.existsSync(path.join(dir, src + '_orig.png'))) { const n = await wearLayer(dir, src, out); if (n) e[k] = n; } if (e.f || e.b) by[st] = e; } acc.onsen_towel.eraseBy = by; }
  // 지우는 층만 먼저 (그림은 다시 그리는 중, 관리자팀 12/24): mittens — acc[id] = { erase, backErase } (layer 없음 → 게임은 옛 그림 그대로 · 지우기는 새 그림이 올 때 켜짐)
  for (const id of ['mittens']) { if (acc[id]) continue; const grp = ['B', 'A', 'C'].find((g) => fs.existsSync(path.join(ROOT, 'docs/art-ref/avatar51/wear', g, 'doll', id + '_erase_orig.png'))); if (!grp) continue; const dir = path.join(ROOT, 'docs/art-ref/avatar51/wear', grp, 'doll'), e = {};
    for (const [src, out, k] of [[id + '_erase', 'ae_' + id, 'erase'], ['back_' + id + '_erase', 'abe_' + id, 'backErase']]) if (fs.existsSync(path.join(dir, src + '_orig.png'))) { const n = await wearLayer(dir, src, out); if (n) e[k] = n; }
    if (e.erase || e.backErase) acc[id] = e; }
  // 기본 옷 A 4개가 다 묶이면 bun 옛 옷 층(tee · skirt · legwarmer · shoes …)은 게임이 안 씀(bodySteps51 이 A 로 대신) → 빼서 용량 줄임
  if (SLIM && ['tee', 'skirt', 'leg_warmer_knit', 'maryjane_platform'].every((id) => wear[id])) for (const n of ['tee', 'skirt', 'legwarmer', 'legwarmer_pearl', 'shoes', 'shoes_buckle']) {
    for (const k of Object.keys(layers[n]?.files || {})) fs.rmSync(path.join(OUT, `${n}_${k}.webp`), { force: true });
    delete layers[n]; }
  const out = {
    note: '51 새 아바타 레이어 (bun/doll 에서 doll51-build.cjs 로 만듦 — 직접 고치지 말 것). 좌표 = 01-a 픽셀 (1024×1536). box = [x, y, w, h]',
    frame: { w: W, h: H }, ground: 1523, barefoot: 1425,
    order: meta.order.filter((n) => !FACEPARTS.has(n)), layers, line: meta.line,
    face, eyes, lash, hairs, hair0: hexOf(HAIR0), skin0: hexOf(SKIN0), shapes: SHAPES,
    back, wear, wl, acc,
  };
  // 💎 큐빅 얹기 네일(관리자팀 12/24, nailgem/README.md): nailgem/out/nail-gem-{len}-{shape}-{v}.png 48장(손톱 마스크 128 의 4배 틀 512) → ng_{len}_{shape}_{v}.webp (무손실, 화질 그대로). 손가락: 엄지 t · 검지 a · 중지 b · 약지 c · 새끼 a
  { const GD = path.join(ROOT, 'docs/art-ref/avatar51/nailgem/out'); let ng = 0; if (fs.existsSync(GD)) for (const f of fs.readdirSync(GD)) { const m = /^nail-gem-(short|mid|long)-(round|almond|square|stiletto)-([abct])\.png$/.exec(f); if (!m) continue; await sharp(path.join(GD, f)).webp({ lossless: true, effort: 6 }).toFile(path.join(OUT, `ng_${m[1]}_${m[2]}_${m[3]}.webp`)); ng++; } out.nailgem = ng === 48; }
  out.v = verOf(OUT);
  fs.writeFileSync(path.join(OUT, 'layers51.json'), JSON.stringify(out));
  const size = fs.readdirSync(OUT).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0);
  console.log('ok', Object.keys(layers).length, 'layers', Object.keys(wear).length, 'wear', (size / 1024).toFixed(0) + 'KB');
})();
