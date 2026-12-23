// 새 눈 구멍(_clip)에서 눈꺼풀 곡선 15점씩 뽑기 → src/eyeLids.js 와 같은 형식 (얼굴 좌표 512×448). 3팀이 연결할 때 이 값 쓰면 됨
// node lids.cjs <clip.png>  → JSON 출력 ([왼눈, 오른눈] 각 [위 x,y…, 아래 x,y…], 눈 앞머리 → 눈꼬리)
const sharp = require('sharp');
const FACE_S = 200 / 228, FACE_X = 412 - 142 * FACE_S, FACE_Y = 510 - 220 * FACE_S;
(async () => {
  const { data, info } = await sharp(process.argv[2]).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const A = (x, y) => data[(y * info.width + x) * 4 + 3];
  const col = (x) => { let t = -1, b = -1; for (let y = 380; y < 640; y++) if (A(x, y) > 127) { if (t < 0) t = y; b = y; } return [t, b]; };
  const eye = (x0, x1, innerRight) => { let a = x0, z = x1; while (col(a)[0] < 0) a++; while (col(z)[0] < 0) z--;
    const xs = Array.from({ length: 15 }, (_, i) => innerRight ? z - (z - a) * i / 14 : a + (z - a) * i / 14);
    const f = (v) => +v.toFixed(1), up = [], lo = [];
    for (const x of xs) { const X = Math.round(x), [t, b] = col(Math.min(Math.max(X, a), z)); const fx = f((x - FACE_X) / FACE_S); const mid = (t + b) / 2;
      const end = x === xs[0] || x === xs[14]; up.push(fx, f(((end ? mid : t) - FACE_Y) / FACE_S)); lo.push(fx, f(((end ? mid : b) - FACE_Y) / FACE_S)); }
    return [up, lo]; };
  console.log(JSON.stringify([eye(300, 511, true), eye(513, 724, false)]));
})();
