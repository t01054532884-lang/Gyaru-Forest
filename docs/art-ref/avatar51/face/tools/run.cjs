// 얼굴 부품 전부 다시 만들기: base → eyes → mouth → shapes → hair → meta → compose(기본 검사) → sheet
const { execFileSync } = require('child_process'), path = require('path');
for (const f of ['base', 'eyes', 'mouth', 'shapes', 'hair', 'meta', 'compose', 'sheet']) { console.log('▶', f); execFileSync(process.execPath, [path.join(__dirname, f + '.cjs')], { stdio: 'inherit' }); }
