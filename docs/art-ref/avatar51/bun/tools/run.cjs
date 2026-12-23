// 전부 다시 돌리기: node tools/run.cjs  (sharp 는 NODE_PATH = garu-forest/server/node_modules)
// 순서: frame → clean → layers → body(레이어 저장) → compose(옷 · 맨몸 · 색 바꿔 보기) → measure → outline → sheet
const { execFileSync } = require('child_process'); const path = require('path');
const T = (f, ...a) => { console.log('▶', f, a.join(' ')); execFileSync(process.execPath, [path.join(__dirname, f), ...a], { stdio: 'inherit' }); };
T('frame.cjs'); T('clean.cjs'); T('layers.cjs'); if (JSON.parse(require('fs').readFileSync(path.join(__dirname, '../config.json'), 'utf8')).body.fill === 'image') T('fill.cjs'); T('body.cjs'); T('compose.cjs'); T('compose.cjs', path.join(__dirname, '../work/nude.png'), '--nude');
T('compose.cjs', path.join(__dirname, '../work/map.png'), '--map');
// T('compose.cjs', path.join(__dirname, '../work/var.png'), JSON.stringify({ body: '#8a5533', face: '#8a5533', nails: '#ff4fa0', hair_back: '#f0d080', hair_front: '#f0d080', eyes_iris: '#3a8ad8', tee: '#202020', skirt: '#202020', legwarmer: '#c0c0c0', shoes: '#202020', lips: '#c03050' }));
T('measure.cjs'); T('outline.cjs'); T('sheet.cjs');
