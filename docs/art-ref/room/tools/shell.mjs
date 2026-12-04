import fs from 'fs'; import { PNG } from 'pngjs';
const [src, dst, ref] = process.argv.slice(2);
const p = PNG.sync.read(fs.readFileSync(src));
const w = p.width >> 1, h = p.height >> 1, o = new PNG({ width: w, height: h });
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = (y*w+x)*4; for (let c = 0; c < 3; c++) { let s = 0; for (const [dx,dy] of [[0,0],[1,0],[0,1],[1,1]]) s += p.data[((y*2+dy)*p.width + x*2+dx)*4+c]; o.data[d+c] = s/4; } o.data[d+3] = 255; }
// 배경 지우기: 바깥 모서리에서 배경색과 비슷한 픽셀을 이어서 투명으로
const bg = [o.data[0], o.data[1], o.data[2]], seen = new Uint8Array(w*h), st = [0, w-1, (h-1)*w, h*w-1];
const near = i => Math.abs(o.data[i*4]-bg[0]) + Math.abs(o.data[i*4+1]-bg[1]) + Math.abs(o.data[i*4+2]-bg[2]) < 40;
if (process.env.CUT) while (st.length) { const i = st.pop(); if (seen[i] || !near(i)) continue; seen[i] = 1; o.data[i*4+3] = 0; const x = i % w, y = (i / w) | 0;
  if (x) st.push(i-1); if (x < w-1) st.push(i+1); if (y) st.push(i-w); if (y < h-1) st.push(i+w); }
fs.writeFileSync(dst, PNG.sync.write(o));
// 기존 방과 모양 비교: 투명 영역이 얼마나 겹치는지
if (ref) { const r = PNG.sync.read(fs.readFileSync(ref)); let diff = 0; for (let i = 0; i < w*h; i++) if ((r.data[i*4+3] < 10) !== (o.data[i*4+3] < 10)) diff++; console.log(dst, 'silhouette diff %', (diff/(w*h)*100).toFixed(2)); }
