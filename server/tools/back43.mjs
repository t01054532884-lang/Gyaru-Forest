// 👕 43번 뒷모습 옷 9종 (12/15, docs/art-ref/back43/<kind>-<id>_back.png, 1024×1536 투명, 뒷몸 B2 위에 맞춘 그림) → public/doll (저장소 맨 위에서)
//   NODE_PATH=server/node_modules node server/tools/back43.mjs [back43 back44] (기본: 둘 다)
// 44번(12/15): 맨몸 뒷모습 바탕 docs/art-ref/extra44/body_back_bare.png (뒷몸과 같은 자리, 회색 피부 + 몸 선)
//   → 지운 자리의 맨살·몸 선은 앞 그림을 안 빌리고 이 바탕에서 가져옴 (어깨·등·팔·크롭 허리 모두)
// 나누기: winter-wear 와 같음 — 아주 어두운 선 → fixed · 무채색 천 → mask(옷 색 곱하기) · 그 밖의 색 → fixed
// 뒷몸(body_back_fixed)에는 기본 티·쇼츠가 칠해져 있음 → <name>_back_erase: 상의 = 티, 하의 = 쇼츠, 원피스 = 둘 다 (천 + 천에 붙은 선, 맨살에 붙은 선은 남김)
// 지운 자리의 맨살·몸 옆선 (앞뒤 몸 테두리가 손가락 빼고 같음):
//   (43번 1차는 앞 그림 맨살·선을 빌렸음 → 44번부터 맨몸 바탕으로 바꿈, 43번 9종도 다시 만듦)
import sharp from 'sharp';
import fs from 'node:fs';
const W = 1024, H = 1536, N = W * H, OUT = 'public/doll';
const DIRS = (process.argv.slice(2).length ? process.argv.slice(2) : ['back43', 'back44']).map((d) => `docs/art-ref/${d}`);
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
// 맨몸 바탕: 선(어두움) / 피부(회색 → 92% 밝기를 255로 맞춘 회색, 피부색 곱하기)
const ba = await raw('docs/art-ref/extra44/body_back_bare.png'), bareSkin = new Uint8Array(N), bareLine = new Uint8Array(N);
let bref = 255; { const v = []; for (let p = 0; p < N; p++) { const j = p * 4; if (ba[j + 3] <= 128) continue; const m = Math.max(ba[j], ba[j + 1], ba[j + 2]); if (m < 120) bareLine[p] = 1; else { bareSkin[p] = 1; v.push(m); } } v.sort((a, b) => a - b); bref = v[Math.floor(v.length * 0.92)]; }
// 앞에서 흰 털·흰 줄이 고정색인 옷: 뒤 그림의 흰 부분도 고정 (염색 안 함)
const WHITE_FIXED = { 'top-jersey': 228 };
// 앞 그림에 회색 안쪽 티가 같이 그려진 옷: 뒤도 기본 티를 지우지 않음 (케이프만 위에)
const KEEP_TEE = new Set(['top-santa_cape']);
// 몸통 = 맨몸 바탕 실루엣에서 줄마다 x=512 를 포함한 구간 (겨드랑이 아래는 팔이 떨어져 나감)
const torso = new Uint8Array(N), TL = new Int32Array(H).fill(-9999), TR = new Int32Array(H).fill(-9999); for (let y = 0; y < H; y++) { const s = (x) => bareSkin[y * W + x] || bareLine[y * W + x]; if (!s(512)) continue; let a = 512, b = 512; while (a > 0 && s(a - 1)) a--; while (b < W - 1 && s(b + 1)) b++; TL[y] = a; TR[y] = b; for (let x = a; x <= b; x++) torso[y * W + x] = 1; }
const JOBS = DIRS.flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('_back.png')).map((f) => [d, f]));
for (const [DIR, f] of JOBS) {
  const name = f.replace(/_back\.png$/, ''), kind = name.split('-')[0];
  const e = await raw(`${DIR}/${f}`), wf = WHITE_FIXED[name] || 999;
  const L = { mask: Buffer.alloc(N * 4), fixed: Buffer.alloc(N * 4) }, art = new Uint8Array(N);
  const vs = []; for (let p = 0; p < N; p++) { const j = p * 4; if (e[j + 3] > 128 && !isLine(e[j], e[j + 1], e[j + 2]) && isCloth(e[j], e[j + 1], e[j + 2])) vs.push(Math.max(e[j], e[j + 1], e[j + 2])); }
  vs.sort((a, b) => a - b); const ref = vs[Math.floor(vs.length * 0.92)] || 255;
  for (let p = 0; p < N; p++) { const j = p * 4, a = e[j + 3]; if (a < 8) continue; if (a > 128) art[p] = 1; const r = e[j], g = e[j + 1], b = e[j + 2];
    if (!isLine(r, g, b) && isCloth(r, g, b) && Math.min(r, g, b) < wf) { const v = Math.round(255 * Math.min(1, Math.max(r, g, b) / ref)); L.mask[j] = L.mask[j + 1] = L.mask[j + 2] = v; L.mask[j + 3] = a; }
    else { L.fixed[j] = r; L.fixed[j + 1] = g; L.fixed[j + 2] = b; L.fixed[j + 3] = a; } }
  const er = Buffer.alloc(N * 4), reg = new Uint8Array(N);
  if (!KEEP_TEE.has(name)) for (let p = 0; p < N; p++) if ((kind !== 'bottom' && RT[p]) || (kind !== 'top' && RS[p])) { reg[p] = 1; er[p * 4 + 3] = 255; }
  const regD = dil(reg, 3), artD = dil(art, 2);
  const sk = Buffer.alloc(N * 4), wl = Buffer.alloc(N * 4); let ns = 0, nw = 0;
  // 맨몸 바탕을 쓰는 자리 Z = 지운 자리 + 그 옆 뒷몸 팔·다리 맨살(티 소매 밑 그림자 띠까지 덮음), 4px 넓힘
  const near = dil(reg, 40), z0 = new Uint8Array(N); for (let p = 0; p < N; p++) z0[p] = reg[p] || (skinB[p] && near[p]) ? 1 : 0;
  // 팔(몸통 밖) 맨살은 앞 그림에서도 맨살인 곳 근처나 원래 보이던 뒷몸 팔만 — 긴소매 소매·몸통 사이로 맨팔이 비치지 않게
  const own = fs.existsSync(`${OUT}/${name}_skin.png`) ? await raw(`${OUT}/${name}_skin.png`) : Buffer.alloc(N * 4), ownM = new Uint8Array(N); for (let p = 0; p < N; p++) ownM[p] = own[p * 4 + 3] > 128 ? 1 : 0;
  for (let p = 0; p < N; p++) if (torso[p]) ownM[p] = 0; // 앞 그림 맨살 중 팔(몸통 밖)만
  const ownD = dil(ownM, 8);
  // 소매 속 팔 조각: 몸통 밖 팔 맨살 중 뒷모습 옷에 막혀 손과 이어지지 않는 덩어리(소매·몸통 사이로 비친 팔) → 뒷몸에서도 지움 (선도 그 둘레만)
  const wedge = new Uint8Array(N); let rD = new Uint8Array(N);
  if (!KEEP_TEE.has(name)) {
    const A = new Uint8Array(N); for (let p = 0; p < N; p++) A[p] = (skinB[p] || bareSkin[p]) && !torso[p] && !art[p] && !ownD[p] ? 1 : 0;
    const lab = new Int32Array(N).fill(-1), q = new Int32Array(N), real = []; let nl = 0;
    for (let s = 0; s < N; s++) { if (!A[s] || lab[s] >= 0) continue; let h = 0, t = 0, ok = false; q[t++] = s; lab[s] = nl;
      while (h < t) { const p = q[h++], x = p % W, y = (p / W) | 0; if (TL[y] < 0 || x < TL[y] - 60 || x > TR[y] + 60) ok = true;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || xx >= W || yy < 0 || yy >= H) continue; const r = yy * W + xx; if (A[r] && lab[r] < 0) { lab[r] = nl; q[t++] = r; } } }
      real.push(ok); nl++; }
    for (let p = 0; p < N; p++) if (lab[p] >= 0 && !real[lab[p]]) wedge[p] = 1;
    const wD = dil(wedge, 3), rk = new Uint8Array(N); for (let p = 0; p < N; p++) rk[p] = lab[p] >= 0 && real[lab[p]] ? 1 : 0; rD = dil(rk, 2);
    for (let p = 0; p < N; p++) if (wD[p] && !wedge[p] && (lineB[p] || bareLine[p]) && !torso[p] && !art[p] && !rD[p]) wedge[p] = 1; }
  const okArm = new Uint8Array(N); for (let p = 0; p < N; p++) { if (wedge[p]) { er[p * 4 + 3] = 255; continue; } okArm[p] = torso[p] || ownD[p] || rD[p] || (skinB[p] && !reg[p]) ? 1 : 0; } const okD = dil(okArm, 3); // rD = 손까지 이어진 팔 (짧은 소매 밑 위팔)
  const Z = dil(z0, 4), other = dil(kind === 'top' ? fabS : kind === 'bottom' ? fabT : new Uint8Array(N), 3);
  for (let p = 0; p < N; p++) { if (!Z[p]) continue; const j = p * 4; // 맨살은 옷 밑까지 깔아 옷 가장자리 흰 틈을 막음 (선은 옷 밖만)
    if (bareSkin[p] && okArm[p]) { const v = Math.round(255 * Math.min(1, Math.max(ba[j], ba[j + 1], ba[j + 2]) / bref)); sk[j] = sk[j + 1] = sk[j + 2] = v; sk[j + 3] = ba[j + 3]; ns++; }
    else if (bareLine[p] && !artD[p] && okD[p]) { ba.copy(wl, j, j, j + 4); nw++; }
    if (lineB[p] && !other[p]) er[j + 3] = 255; } // 뒷몸 티·쇼츠 선은 지움 (몸 선은 바탕 선이 대신) — 다른 쪽 옷 경계선은 남김
  for (const k of ['mask', 'fixed']) await save(L[k], `${OUT}/${name}_back_${k}.png`);
  await save(er, `${OUT}/${name}_back_erase.png`); await save(sk, `${OUT}/${name}_back_skin.png`); await save(wl, `${OUT}/${name}_back_waist.png`);
  console.log(name, { ref, skin: ns, waist: nw });
}
