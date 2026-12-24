// 그림 안쪽 투명 구멍 찾기: 바깥 투명과 이어지지 않은 반투명·투명 칸(알파 200 미만)을 셈. 읽기만 함
// 실행 (저장소 루트): NODE_PATH=server/node_modules node docs/tools/holes.cjs <그림.png|webp> [...]
const sharp = require('sharp');
(async () => {
  for (const f of process.argv.slice(2)) {
    const { data, info: { width: w, height: h } } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const seen = new Uint8Array(w * h), out = []; let px = 0;
    for (let i = 0; i < w * h; i++) {
      if (seen[i] || data[i * 4 + 3] >= 200) continue;
      const st = [i]; seen[i] = 1; let n = 0, edge = false, sx = 0, sy = 0;
      while (st.length) {
        const p = st.pop(), x = p % w, y = (p / w) | 0; n++; sx += x; sy += y;
        if (!x || !y || x === w - 1 || y === h - 1) edge = true;
        for (const q of [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < w * h && !seen[q] && data[q * 4 + 3] < 200) { seen[q] = 1; st.push(q); }
      }
      if (!edge) { px += n; out.push([Math.round(sx / n), Math.round(sy / n), n]); }
    }
    out.sort((a, b) => b[2] - a[2]);
    console.log(f, `${w}x${h}`, '구멍', out.length, '칸', px, '큰 것(x,y,칸):', out.slice(0, 12).map((o) => o.join(',')).join(' '));
  }
})();
