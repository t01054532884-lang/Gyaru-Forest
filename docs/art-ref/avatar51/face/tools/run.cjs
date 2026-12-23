// 얼굴 부품 전부 다시 만들기: base → eyes → mouth → shapes → hair → expr → meta → compose(기본 검사) → sheet → exprsheet
const { execFileSync } = require('child_process'), path = require('path');
for (const f of ['base', 'eyes', 'mouth', 'shapes', 'hair', 'expr', 'meta', 'compose', 'sheet', 'exprsheet']) { console.log('▶', f); execFileSync(process.execPath, [path.join(__dirname, f + '.cjs')], { stdio: 'inherit' }); }
