// ❄️ 13번 W 겨울 옷·소품 (12/13 GPT) → 2D 종이인형 레이어 (저장소 맨 위에서)
//   NODE_PATH=server/node_modules node server/tools/winter-wear.mjs --kind <top|bottom|dress|shoes|legs|acc|neck|hand> --src <edit-wear-*.png> --name <칸-id> [--donor <칸-id>|auto|none] [--dy N] [--out public/doll]
//   기본 옷 9종(12/14): --frame base (1696×2528 기본 몸 틀 좌표) — server/tools/basic-wear-20.sh
//   쓴 값: neck-fur_muffler·neck-check_scarf --dy 42 (나머지 0)
// 54종과 다른 점: 그림에 몸이 없고 옷만 있음(투명 바탕, 1027×1531) — 게임 몸 틀(1024×1536)에 그냥 늘리면 머리·몸 자리가 맞음 (관리자팀 확인 + 개발 1팀 겹쳐 봄)
// 나누기: 아주 어두운 선 → fixed · 무채색(흰~회색) 천 → mask(밝기, 옷 색 곱하기) · 그 밖의 색 → fixed
// 몸에는 기본 티·쇼츠가 칠해져 있고 그 밑에 맨살이 없음 → 옷 칸(top·bottom·dress)은 지우개(erase)+맨살(skin)이 필요
//   GPT 그림엔 맨살이 없어서, 이미 있는 54종 옷 중 '티·쇼츠가 덜 보이고 구멍이 덜 나는' 옷의 erase·skin 을 빌려 씀 (--donor auto)
//   점수 = 이 옷 밖으로 보이는 티·쇼츠(안 지움) + 지웠는데 맨살도 이 옷도 없는 구멍
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const { kind: KIND, src: SRC, name: NAME } = args, OUT = args.out || 'public/doll', DONOR = args.donor || 'auto';
const W = 1024, H = 1536, N = W * H;
const GARMENT = new Set(['top', 'bottom', 'dress']);
if (!KIND || !SRC || !NAME) { console.error('사용법: --kind 칸 --src 그림 --name 칸-id [--donor auto|none|칸-id]'); process.exit(1); }

// --frame base: 그림이 기본 몸 틀(nana-base-blank-v1, 1696×2528) 좌표일 때 — wear-layer 와 같은 배율·자리로 템플릿에 놓음
//   (기본 옷 9종 GPT 20번, 12/14: 1696×2528 투명 그림. 그냥 늘리면 0.607 배라 0.542 배인 몸과 어긋남)
async function rgbaBaseFrame(f) {
  const bi = await sharp(args.base || 'docs/art-ref/nana-base-blank-v1.png').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const BW = bi.info.width, BH = bi.info.height, b = bi.data;
  let by0 = BH, by1 = -1, bx0 = BW, bx1 = -1;
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const i = (y * BW + x) * 3; if (!(b[i] > 232 && b[i + 1] > 232 && b[i + 2] > 232)) { if (y < by0) by0 = y; if (y > by1) by1 = y; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; } }
  const st = (1480 - 196) / (by1 - by0), bcx = (bx0 + bx1) / 2;
  const m = await sharp(f).metadata();
  const sw = Math.round(m.width * (BW / m.width) * st), sh = Math.round(m.height * (BH / m.height) * st);
  const r = await sharp(f).toColourspace('srgb').ensureAlpha().resize(sw, sh, { fit: 'fill', kernel: 'lanczos3' }).raw().toBuffer();
  const ox = Math.round(512 - bcx * st), oy = Math.round(1480 - by1 * st);
  const out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < sh; y++) { const ty = y + oy; if (ty < 0 || ty >= H) continue; for (let x = 0; x < sw; x++) { const tx = x + ox; if (tx < 0 || tx >= W) continue; r.copy(out, (ty * W + tx) * 4, (y * sw + x) * 4, (y * sw + x) * 4 + 4); } }
  console.log('frame base: st', st.toFixed(4), 'off', ox, oy);
  return out;
}
const rgba = async (f) => (args.frame === 'base' ? rgbaBaseFrame(f) : await sharp(f).toColourspace('srgb').ensureAlpha().resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).raw().toBuffer());
const e = await rgba(SRC);
// --dy N: 그림을 아래로 N px (목도리처럼 GPT 그림이 얼굴 쪽으로 올라간 것 — 기존 퍼 머플러 높이에 맞춤)
const DY = +(args.dy || 0);
if (DY) { e.copyWithin(DY * W * 4, 0, (H - DY) * W * 4); e.fill(0, 0, DY * W * 4); }
const layers = { mask: Buffer.alloc(N * 4), skin: Buffer.alloc(N * 4), fixed: Buffer.alloc(N * 4) };
// 천 밝기 기준: 무채색 천 밝기의 92% → 흰색 (wear-layer 와 같음)
const isLine = (r, g, b) => Math.max(r, g, b) < 95;
const isCloth = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) < 26;
const vs = [];
for (let p = 0; p < N; p++) { const j = p * 4; if (e[j + 3] > 128 && !isLine(e[j], e[j + 1], e[j + 2]) && isCloth(e[j], e[j + 1], e[j + 2])) vs.push(Math.max(e[j], e[j + 1], e[j + 2])); }
vs.sort((a, b) => a - b);
const ref = vs[Math.floor(vs.length * 0.92)] || 255;
const cover = new Uint8Array(N);
const used = { mask: 0, fixed: 0 };
for (let p = 0; p < N; p++) {
  const j = p * 4, a = e[j + 3];
  if (a < 8) continue;
  if (a > 128) cover[p] = 1;
  const r = e[j], g = e[j + 1], b = e[j + 2];
  if (!isLine(r, g, b) && isCloth(r, g, b)) { const v = Math.round(255 * Math.min(1, Math.max(r, g, b) / ref)); layers.mask[j] = layers.mask[j + 1] = layers.mask[j + 2] = v; layers.mask[j + 3] = a; used.mask++; }
  else { layers.fixed[j] = r; layers.fixed[j + 1] = g; layers.fixed[j + 2] = b; layers.fixed[j + 3] = a; used.fixed++; }
}

let donor = null, score = null;
if (GARMENT.has(KIND) && DONOR !== 'none') {
  // 몸의 티·쇼츠 = body_fixed 의 무채색 천 (선 말고)
  const bf = await sharp('public/doll/body_fixed.png').toColourspace('srgb').ensureAlpha().raw().toBuffer();
  const tee = new Uint8Array(N);
  for (let p = 0; p < N; p++) { const j = p * 4; if (bf[j + 3] > 128 && !isLine(bf[j], bf[j + 1], bf[j + 2]) && isCloth(bf[j], bf[j + 1], bf[j + 2])) tee[p] = 1; }
  // 칸마다 볼 범위: 상의 = 티(쇼츠 위), 하의 = 쇼츠, 원피스 = 둘 다
  const SHORTS_Y = 1000; // 템플릿에서 티 밑단 ≈ y 1000
  const inKind = (y) => (KIND === 'top' ? y < SHORTS_Y : KIND === 'bottom' ? y >= SHORTS_Y - 20 : true);
  // 겨울 것(이 도구로 만든 것)은 빌려 오지 않음 — 54종 화가 그림만
  const isWinter = (n) => { try { return JSON.parse(fs.readFileSync(path.join(OUT, `${n}.json`), 'utf8')).tool === 'server/tools/winter-wear.mjs'; } catch { return false; } };
  const kinds = KIND === 'dress' ? ['dress', 'top'] : [KIND];
  const cands = DONOR === 'auto' ? fs.readdirSync(OUT).filter((f) => kinds.some((k) => f.startsWith(k + '-')) && f.endsWith('_erase.png')).map((f) => f.replace('_erase.png', '')).filter((n) => n !== NAME && !isWinter(n)) : [DONOR];
  for (const c of cands) {
    const er = await sharp(path.join(OUT, `${c}_erase.png`)).ensureAlpha().raw().toBuffer();
    const sk = await sharp(path.join(OUT, `${c}_skin.png`)).ensureAlpha().raw().toBuffer();
    let show = 0, hole = 0;
    for (let p = 0; p < N; p++) {
      if (cover[p]) continue;
      const y = (p / W) | 0;
      if (!inKind(y)) continue;
      const erased = er[p * 4 + 3] > 128, skin = sk[p * 4 + 3] > 128; // 54종 맨살은 티 위에 칠함
      if (tee[p] && !erased && !skin) show++;
      if (erased && !skin) hole++;
    }
    const s = show + hole * 2;
    if (!score || s < score.s) score = { s, show, hole, c };
  }
  donor = score?.c || null;
  if (donor) {
    const er = await sharp(path.join(OUT, `${donor}_erase.png`)).ensureAlpha().raw().toBuffer();
    const sk = await sharp(path.join(OUT, `${donor}_skin.png`)).ensureAlpha().raw().toBuffer();
    // 맨살은 이 옷이 덮지 않는 곳만 (옷 아래 맨살은 필요 없음)
    for (let p = 0; p < N; p++) if (sk[p * 4 + 3] > 0 && !cover[p]) for (let k = 0; k < 4; k++) layers.skin[p * 4 + k] = sk[p * 4 + k];
    // 그래도 남은 티·쇼츠(빌린 맨살과 이 옷 사이 틈)는 맨살로 채움 — 티·쇼츠 모양이 몸통·허벅지와 거의 같음 (wear-layer 의 배 채우기와 같은 밝기 248)
    let fill = 0;
    for (let p = 0; p < N; p++) if (tee[p] && !cover[p] && inKind((p / W) | 0) && layers.skin[p * 4 + 3] < 128) { const j = p * 4; layers.skin[j] = layers.skin[j + 1] = layers.skin[j + 2] = 248; layers.skin[j + 3] = 255; fill++; }
    score.fill = fill;
    await sharp(er, { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, `${NAME}_erase.png`));
  }
}
for (const k of ['mask', 'skin', 'fixed']) await sharp(layers[k], { raw: { width: W, height: H, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(OUT, `${NAME}_${k}.png`));
fs.writeFileSync(path.join(OUT, `${NAME}.json`), JSON.stringify({ name: NAME, kind: KIND, tool: 'server/tools/winter-wear.mjs', src: SRC, donor, score, px: used }, null, 2));
console.log(NAME, used, donor ? `donor ${donor} (보이는 티 ${score.show}, 구멍 ${score.hole})` : '');
