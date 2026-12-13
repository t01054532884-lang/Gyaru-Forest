// 👁️👃👄 얼굴 파츠 그림 → 레이어 (기획 23 추가 2 P-E/P-N/P-L, 그림 12/13 face-hair-15/face)
// 실행 (저장소 맨 위에서): NODE_PATH=server/node_modules node server/tools/face-part.mjs <face-eyes-big.png ...> [--out public/doll]
// 입력: 1696×2528 투명 PNG, 기본 몸 B1 얼굴 자리에 맞춰 그림 (eyes_basic 와 같은 정렬: 템플릿 배율 0.542, 왼쪽 위 (52,152))
// 출력: public/doll/face-<kind>-<id>_{mask,skin,fixed[,clip]}.png + face-parts.json(눈 홍채 자리)
//  눈  fixed = 선·흰자·속눈썹 그대로 / clip = 눈 안쪽 빈 곳(홍채가 들어갈 자리 — 렌즈 홍채를 여기로만 보이게)
//      eyes-big 에 같이 그려진 분홍 눈썹은 버림 (선은 진한 갈색, 눈썹은 밝은 분홍)
//  코  skin = 피부색 곱하기 회색 (번진 그림자·점), fixed = 피부보다 밝은 하이라이트(흰색 반투명)
//      → 그림자 둘레의 피부색 네모 번짐은 곱하기 1.0 이 되어 안 보임
//  입술 mask = 밝은 입술 면(회색 = 립 색 곱하기), fixed = 선 / lips-smile 은 벌린 입 안쪽이 이라서 흰색 고정(fixed), 립 색 없음
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const OUT = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : 'public/doll';
const files = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--out' && argv[i - 1] !== '--dy');
// --dy N: 위아래로 옮기기 (템플릿 px). 12/13 눈 6종(15번)은 01 몸 틀 기준이라 눈이 B1 요청 자리(y 660)보다 71px(1696 기준) 아래 → --dy -38
//   (배율·좌우는 이 틀 그대로 맞음 — 01 몸 머리 폭 471 → body_fixed 420 = 0.892 ≈ 0.542×1024/1696). 입력 크기는 1696×2528 비율이면 아무 크기나
const DY = argv.includes('--dy') ? Number(argv[argv.indexOf('--dy') + 1]) : 0;
const T = { w: 1024, h: 1536 }, ST = 0.542, OX = 52, OY = 152 + DY;
const REF = [246, 199, 168]; // 그림을 그린 피부색 근처 (기본 피부 #f6c7a8) — 코 그림자를 이 색에 대한 비율로
const TEETH = new Set(['smile']);

async function toTemplate(file) {
  const W = Math.round(1696 * ST), H = Math.round(2528 * ST);
  const r = await sharp(file).ensureAlpha().resize(W, H, { kernel: 'lanczos3' }).png().toBuffer();
  const { data } = await sharp({ create: { width: T.w, height: T.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: r, left: OX, top: OY }]).raw().toBuffer({ resolveWithObject: true });
  return data;
}
const save = (buf, name) => sharp(Buffer.from(buf), { raw: { width: T.w, height: T.h, channels: 4 } }).png().toFile(path.join(OUT, name));
const hsv = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return [mx ? (mx - mn) / mx : 0, mx / 255]; };

const info = fs.existsSync(path.join(OUT, 'face-parts.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'face-parts.json'), 'utf8')) : {};
for (const f of files) {
  const m = path.basename(f, '.png').match(/^face-(eyes|nose|lips)-(\w+)$/);
  if (!m) { console.error('이름이 face-<eyes|nose|lips>-<id>.png 가 아님:', f); continue; }
  const [, kind, id] = m, name = `face-${kind}-${id}`;
  const d = await toTemplate(f), N = T.w * T.h;
  const mask = new Uint8ClampedArray(N * 4), skin = new Uint8ClampedArray(N * 4), fixed = new Uint8ClampedArray(N * 4), white = new Uint8ClampedArray(N * 4);
  // 12/13 눈 6종: 흰자가 칠해져 있음 → 흰자는 white 레이어(홍채 밑), 선·속눈썹만 fixed(홍채 위), clip = 흰자 자리
  // 흰자 = 밝은 회백색(흰자 그림자 포함). 선·속눈썹(진한 갈색)만 fixed 에 남겨야 홍채 위에 회색 줄이 안 생김
  const isWhite = (r, g, b, a) => a > 60 && 0.3 * r + 0.59 * g + 0.11 * b > 140 && Math.max(r, g, b) - Math.min(r, g, b) < 70;
  const isWhiteCore = (r, g, b, a) => a > 120 && Math.min(r, g, b) > 185 && Math.max(r, g, b) - Math.min(r, g, b) < 40;
  let whites = 0;
  if (kind === 'eyes') for (let p = 0; p < N; p++) if (isWhiteCore(d[p * 4], d[p * 4 + 1], d[p * 4 + 2], d[p * 4 + 3])) whites++;
  const filled = whites > 2000;
  const put = (L, p, r, g, b, a) => { L[p * 4] = r; L[p * 4 + 1] = g; L[p * 4 + 2] = b; L[p * 4 + 3] = a; };
  let brow = 0;
  for (let p = 0; p < N; p++) {
    const r = d[p * 4], g = d[p * 4 + 1], b = d[p * 4 + 2], a = d[p * 4 + 3];
    if (a < 8) continue;
    const [s, v] = hsv(r, g, b);
    if (kind === 'eyes') {
      if (v > 0.55 && s > 0.3 && r > g + 40) { brow++; continue; } // 분홍 눈썹
      if (filled && isWhite(r, g, b, a)) put(white, p, r, g, b, a);
      else put(fixed, p, r, g, b, a);
    } else if (kind === 'nose') {
      const k = (r / REF[0] + g / REF[1] + b / REF[2]) / 3;
      if (k > 1.04) put(fixed, p, 255, 255, 255, Math.min(255, Math.round(a * Math.min(1, (k - 1) * 4)))); // 하이라이트
      else {
        // 채널별 비율 → 피부 위에서 갈색 톤 유지. 옅은 번짐(k>0.7: 점·선이 아닌 그림자)은 반만 — 그림의 네모난 번짐이 얼룩처럼 안 보이게
        const soft = k > 0.7 ? 0.5 : 1, ch = (c, R) => Math.round(255 - (255 - 255 * Math.min(1, c / R)) * soft);
        put(skin, p, ch(r, REF[0]), ch(g, REF[1]), ch(b, REF[2]), a);
      }
    } else {
      if (v < 0.5) put(fixed, p, r, g, b, a); // 선
      else if (TEETH.has(id)) put(fixed, p, 255, 255, 255, a); // 이
      else { const gr = Math.round(255 * Math.min(1, 0.55 + 0.45 * v)); put(mask, p, gr, gr, gr, a); }
    }
  }
  if (kind === 'nose' && id !== 'dot') {
    // 기본 코(몸 그림 body_fixed 의 점·하이라이트)를 피부색(흰색 = 곱하기 1)으로 덮음 — 안 덮으면 코가 두 개
    const bf = await sharp('public/doll/body_fixed.png').ensureAlpha().raw().toBuffer();
    const R = 3;
    for (let y = 540; y < 600; y++) for (let x = 490; x < 534; x++) {
      let hit = false;
      for (let j = -R; j <= R && !hit; j++) for (let i = -R; i <= R; i++) if (bf[((y + j) * T.w + x + i) * 4 + 3] > 10) { hit = true; break; }
      if (!hit) continue;
      const p = y * T.w + x, a = skin[p * 4 + 3] / 255;
      for (let c = 0; c < 3; c++) skin[p * 4 + c] = Math.round(skin[p * 4 + c] * a + 255 * (1 - a));
      skin[p * 4 + 3] = 255;
    }
  }
  if (kind === 'eyes') {
    // 눈 안쪽 = 바깥에서 투명한 곳을 따라 못 닿는 투명 픽셀. 눈마다 가장 큰 덩어리 (속눈썹 사이 작은 구멍은 뺌)
    const solid = filled ? (p) => white[p * 4 + 3] < 100 : (p) => fixed[p * 4 + 3] >= 100; // 칠한 흰자면: 흰자가 아닌 곳이 '벽'
    const out = new Uint8Array(N), q = new Int32Array(N); let t = 0;
    const push = (p) => { if (!out[p] && !solid(p)) { out[p] = 1; q[t++] = p; } };
    for (let x = 0; x < T.w; x++) { push(x); push((T.h - 1) * T.w + x); }
    for (let y = 0; y < T.h; y++) { push(y * T.w); push(y * T.w + T.w - 1); }
    for (let i = 0; i < t; i++) { const p = q[i], x = p % T.w; if (x > 0) push(p - 1); if (x < T.w - 1) push(p + 1); if (p >= T.w) push(p - T.w); if (p < N - T.w) push(p + T.w); }
    const comp = new Int32Array(N).fill(-1), comps = [];
    for (let p = 0; p < N; p++) if (!out[p] && !solid(p) && comp[p] < 0) {
      const c = { n: 0, x0: T.w, x1: 0, y0: T.h, y1: 0, id: comps.length }, st = [p]; comp[p] = c.id;
      while (st.length) {
        const c2 = st.pop(), x = c2 % T.w, y = (c2 / T.w) | 0; c.n++;
        if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
        for (const nb of [c2 - 1, c2 + 1, c2 - T.w, c2 + T.w]) if (nb >= 0 && nb < N && !out[nb] && !solid(nb) && comp[nb] < 0) { comp[nb] = c.id; st.push(nb); }
      }
      comps.push(c);
    }
    const two = comps.sort((a, b) => b.n - a.n).slice(0, 2).sort((a, b) => a.x0 - b.x0);
    const keep = new Set(two.map((c) => c.id)), clip = new Uint8ClampedArray(N * 4);
    // 안쪽 + 선 밑 2px (홍채 가장자리가 선 아래로 들어가 틈이 안 보이게)
    for (let p = 0; p < N; p++) if (keep.has(comp[p])) for (const nb of [p, p - 1, p + 1, p - T.w, p + T.w, p - 2, p + 2, p - 2 * T.w, p + 2 * T.w]) put(clip, nb, 255, 255, 255, 255);
    await save(clip, `${name}_clip.png`);
    info[`eyes-${id}`] = two.map((c) => ({ cx: (c.x0 + c.x1) / 2, cy: (c.y0 + c.y1) / 2, w: c.x1 - c.x0 + 1, h: c.y1 - c.y0 + 1 }));
  }
  if (kind === 'eyes') {
    if (filled) await save(white, `${name}_white.png`);
    else if (fs.existsSync(path.join(OUT, `${name}_white.png`))) fs.unlinkSync(path.join(OUT, `${name}_white.png`));
  }
  await save(mask, `${name}_mask.png`);
  await save(skin, `${name}_skin.png`);
  await save(fixed, `${name}_fixed.png`);
  console.log(name, brow ? `눈썹 ${brow}px 버림` : '', kind === 'eyes' ? JSON.stringify(info[`eyes-${id}`]) : '');
}
fs.writeFileSync(path.join(OUT, 'face-parts.json'), JSON.stringify(info, null, 2));
