// 얼굴 부품 목록 → ../doll/layers.json (각 도구가 work/*.json 에 남긴 rep 를 모음)
const path = require('path'), fs = require('fs'); const FACE = path.resolve(__dirname, '..');
const layers = []; for (const f of ['base', 'eyes', 'mouth', 'shapes', 'hair', 'expr', 'hands', 'back']) { const p = path.join(FACE, 'work', f + '.json'); if (!fs.existsSync(p)) continue; for (const r of JSON.parse(fs.readFileSync(p, 'utf8')).rep || []) { const i = layers.findIndex((l) => l.name === r.name); if (i >= 0) layers[i] = r; else layers.push(r); } }
fs.writeFileSync(path.join(FACE, 'doll/layers.json'), JSON.stringify({ note: '얼굴 부품 · 네일 손 · 뒷모습 레이어. 파일 꼴은 bun/doll 과 같음(_orig = 기본 색, 다른 색은 _mask 3단계 + _gloss + _fixed). 쌓는 순서는 tools/compose.cjs order()', layers }, null, 1));
console.log('layers', layers.length);
