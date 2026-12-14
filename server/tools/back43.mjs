// 👕 43번 뒷모습 옷 9종 (12/15, docs/art-ref/back43/<kind>-<id>_back.png, 1024×1536 투명, 뒷몸 B2 위에 맞춘 그림) → public/doll (저장소 맨 위에서)
//   NODE_PATH=server/node_modules node server/tools/back43.mjs
// 나누기: winter-wear 와 같음 — 아주 어두운 선 → fixed · 무채색 천 → mask(옷 색 곱하기) · 그 밖의 색 → fixed
// 뒷몸(body_back_fixed)에는 기본 티·쇼츠가 칠해져 있음 → <name>_back_erase: 상의 = 티, 하의 = 쇼츠, 원피스 = 둘 다 (천 + 천에 붙은 선, 맨살에 붙은 선은 남김)
// 지운 자리의 맨살·몸 옆선 (앞뒤 몸 테두리가 손가락 빼고 같음):
//   <name>_back_skin = 앞 그림 맨살(+등 가운데 메움) ∩ 지운 자리 ∩ 뒷몸 테두리 · <name>_back_waist = 앞 그림 선 중 지운 자리·뒷모습 옷 밖
import sharp from 'sharp';
import fs from 'node:fs';
const W = 1024, H = 1536, N = W * H, DIR = 'docs/art-ref/back43', OUT = 'public/doll';
const raw = async (f) => sharp(f).toColourspace('srgb').ensureAlpha().raw().toBuffer();
const save = (b, f) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(f);
const dil = (m, r) => { const o = new Uint8Array(N); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!m[y * W + x]) continue; for (let dy = -r; dy <= r; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -r; dx <= r; dx++) { const xx = x + dx; if (xx >= 0 && xx < W) o[yy * W + xx] = 1; } } } return o; };
const bf = await raw('public/doll/body_back_fixed.png'), bm = await raw('public/doll/body_back_mask.png');
const isLine = (r, g, b) => Math.max(r, g, b) < 95, isCloth = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) < 26;
// 뒷몸 티·쇼츠 천 (선 아닌 곳), 티/쇼츠 경계 y = 티 밑단
const HEM = 992, TEE = [690, HEM], SHORTS = [HEM, 1150];
const skinB = new Uint8Array(N), sil = new Uint8Array(N), fabT = new Uint8Array(N), fabS = new Uint8Array(N), lineB = new Uint8Array(N);
for (let p = 0; p < N; p++) { const y = (p / W) | 0, j = p * 4; if (bm[j + 3]) skinB[p] = 1; if (bm[j + 3] || bf[j + 3]) sil[p] = 1; if (!bf[j + 3]) continue;
  if (isLine(bf[j], bf[j + 1], bf[j + 2])) { lineB[p] = 1; continue; }
  if (y >= TEE[0] && y < TEE[1]) fabT[p] = 1; else if (y >= SHORTS[0] && y < SHORTS[1]) fabS[p] = 1; }
const silD = dil(sil, 2), skinD = dil(skinB, 2);
const region = (fab) => { const d = dil(fab, 6), r = new Uint8Array(N); for (let p = 0; p < N; p++) if (fab[p] || (lineB[p] && d[p] && !skinD[p])) r[p] = 1; return r; };
const RT = region(fabT), RS = region(fabS);
const SYNTH = new Set(['dress-velvet_party']);
// 팔 바깥선을 위로 이어 티 소매가 팔 밖으로 튀어나온 곳을 뺌 (맨어깨 모양) — 소매 바로 아래 팔(y 850~900) 바깥 가장자리를 직선으로 맞춤
const ARM = [-1, 1].map((sd) => { const pts = []; for (let y = 850; y <= 900; y++) { let xo = -1; for (let i = 0; i < 300; i++) { const x = sd < 0 ? 200 + i : 823 - i; if (bm[(y * W + x) * 4 + 3]) { xo = x; break; } } if (xo >= 0) pts.push([y, xo]); }
  const n = pts.length, my = pts.reduce((a, p) => a + p[0], 0) / n, mx = pts.reduce((a, p) => a + p[1], 0) / n; let sxy = 0, syy = 0; for (const [y, x] of pts) { sxy += (y - my) * (x - mx); syy += (y - my) ** 2; } const k = sxy / syy; return (y) => mx + k * (y - my); });
const inArm = (x, y) => y >= 900 || (x >= ARM[0](y) && x <= ARM[1](y));
let LINE = [74, 38, 44]; { const h = {}; for (let p = 0; p < N; p++) if (lineB[p]) { const j = p * 4, k = bf[j] + ',' + bf[j + 1] + ',' + bf[j + 2]; h[k] = (h[k] || 0) + 1; } LINE = Object.entries(h).sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number); }
for (const f of fs.readdirSync(DIR).filter((f) => f.endsWith('_back.png'))) {
  const name = f.replace(/_back\.png$/, ''), kind = name.split('-')[0];
  const e = await raw(`${DIR}/${f}`);
  const L = { mask: Buffer.alloc(N * 4), fixed: Buffer.alloc(N * 4) }, art = new Uint8Array(N);
  const vs = []; for (let p = 0; p < N; p++) { const j = p * 4; if (e[j + 3] > 128 && !isLine(e[j], e[j + 1], e[j + 2]) && isCloth(e[j], e[j + 1], e[j + 2])) vs.push(Math.max(e[j], e[j + 1], e[j + 2])); }
  vs.sort((a, b) => a - b); const ref = vs[Math.floor(vs.length * 0.92)] || 255;
  for (let p = 0; p < N; p++) { const j = p * 4, a = e[j + 3]; if (a < 8) continue; if (a > 128) art[p] = 1; const r = e[j], g = e[j + 1], b = e[j + 2];
    if (!isLine(r, g, b) && isCloth(r, g, b)) { const v = Math.round(255 * Math.min(1, Math.max(r, g, b) / ref)); L.mask[j] = L.mask[j + 1] = L.mask[j + 2] = v; L.mask[j + 3] = a; }
    else { L.fixed[j] = r; L.fixed[j + 1] = g; L.fixed[j + 2] = b; L.fixed[j + 3] = a; } }
  const er = Buffer.alloc(N * 4), reg = new Uint8Array(N);
  for (let p = 0; p < N; p++) if ((kind !== 'bottom' && RT[p]) || (kind !== 'top' && RS[p])) { reg[p] = 1; er[p * 4 + 3] = 255; }
  const regD = dil(reg, 3), artD = dil(art, 2);
  const sk = Buffer.alloc(N * 4), wl = Buffer.alloc(N * 4); let ns = 0, nw = 0;
  // 맨살 = 앞 그림의 맨살 + 같은 줄 양쪽에 맨살이 있으면 몸통 가운데(x 420~604)를 메움 (앞에선 옷이 덮던 등 가운데 — 어깨 드러낸 벨벳 등)
  const own = fs.existsSync(`${OUT}/${name}_skin.png`) ? await raw(`${OUT}/${name}_skin.png`) : Buffer.alloc(N * 4);
  const synth = SYNTH.has(name); // 어깨 드러낸 옷: 앞 맨살을 안 빌리고 뒷몸 실루엣(지운 티 자리) 전체를 피부로 + 바깥선만 (관리자팀 12/15 velvet)
  const skin = new Uint8Array(N); for (let p = 0; p < N; p++) if (synth ? reg[p] && sil[p] && inArm(p % W, (p / W) | 0) : regD[p] && silD[p] && own[p * 4 + 3] > 128) skin[p] = 1;
  for (let y = 0; y < H; y++) { let l = false, r = false; for (let x = 330; x < 512; x++) if (skin[y * W + x]) l = true; for (let x = 512; x < 694; x++) if (skin[y * W + x]) r = true;
    if (l && r && !synth) for (let x = 420; x <= 604; x++) { const p = y * W + x; if (reg[p] && silD[p]) skin[p] = 1; } }
  // 몸 선 = 앞 그림의 선(fixed 어두운 선 + 크롭 허리선) 중 지운 자리에 있고 뒷모습 옷 밖인 것 (목 아래 몸통 가운데 x 436~588 은 뺌 — 배꼽·앞 넥라인·리본)
  const ff = synth ? Buffer.alloc(N * 4) : await raw(`${OUT}/${name}_fixed.png`);
  if (!synth && fs.existsSync(`${OUT}/${name}_waist.png`)) { const w = await raw(`${OUT}/${name}_waist.png`); for (let p = 0; p < N; p++) if (w[p * 4 + 3]) w.copy(ff, p * 4, p * 4, p * 4 + 4); }
  for (let p = 0; p < N; p++) { const j = p * 4; if (skin[p]) { sk[j] = sk[j + 1] = sk[j + 2] = 255; sk[j + 3] = 255; ns++; }
    if (!regD[p] || !silD[p] || artD[p]) continue; const x = p % W, y = (p / W) | 0;
    if (ff[j + 3] > 128 && isLine(ff[j], ff[j + 1], ff[j + 2]) && !(y > 720 && x >= 436 && x <= 588)) { ff.copy(wl, j, j, j + 4); nw++; } }
  if (synth) { // 바깥선 = (맨살 + 티 밑 뒷몸 팔 맨살) 합친 모양의 가장자리 — 티를 지우면 소매 밑 팔 맨살(body_back_mask)이 드러남
    const U = new Uint8Array(N); for (let p = 0; p < N; p++) U[p] = skin[p] || (skinB[p] && reg[p]) ? 1 : 0;
    const vis = new Uint8Array(N); for (let p = 0; p < N; p++) vis[p] = U[p] || art[p] || (sil[p] && !reg[p]) ? 1 : 0;
    for (let p = 0; p < N; p++) { if (!U[p] || art[p] || !reg[p]) continue; const x = p % W, y = (p / W) | 0; let edge = false;
      for (let dy = -3; dy <= 3 && !edge; dy++) for (let dx = -3; dx <= 3; dx++) { if (dx * dx + dy * dy > 10) continue; const xx = x + dx, yy = y + dy; if (xx < 0 || xx >= W || yy < 0 || yy >= H || !vis[yy * W + xx]) { edge = true; break; } }
      if (edge) { const j = p * 4; wl[j] = LINE[0]; wl[j + 1] = LINE[1]; wl[j + 2] = LINE[2]; wl[j + 3] = 255; nw++; } }
    // 티 선 찌꺼기(맨살 옆이라 남긴 선 중 새 실루엣 밖) 지움
    const UD = dil(U, 4), TD = dil(fabT, 8); for (let p = 0; p < N; p++) if (lineB[p] && TD[p] && !UD[p] && !art[p]) er[p * 4 + 3] = 255; }
  for (const k of ['mask', 'fixed']) await save(L[k], `${OUT}/${name}_back_${k}.png`);
  await save(er, `${OUT}/${name}_back_erase.png`); await save(sk, `${OUT}/${name}_back_skin.png`); await save(wl, `${OUT}/${name}_back_waist.png`);
  console.log(name, { ref, skin: ns, waist: nw });
}
