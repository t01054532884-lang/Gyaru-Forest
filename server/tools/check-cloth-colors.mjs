// src/clothColors.js 와 서버 SQL(schema-53 cloth_colors)이 같은지 확인: node server/tools/check-cloth-colors.mjs
import fs from 'node:fs';
import { CLOTH_COLOR_TABLE } from '../../src/clothColors.js';
const s = fs.readFileSync('docs/supabase-schema-53-cloth-colors.sql', 'utf8');
let sql = JSON.parse(s.match(/'cloth_colors', '(\{.*?\})'::jsonb/)[1]);
// 뒤 schema 의 덧붙임 (update catalog_meta set value = value || '{…}'::jsonb where key = 'cloth_colors') — 67번 겨울 퍼부터
for (const n of fs.readdirSync('docs').filter((x) => /^supabase-schema-\d+.*\.sql$/.test(x)).sort()) {
  for (const m of fs.readFileSync('docs/' + n, 'utf8').matchAll(/value = value \|\| '(\{[^']*\})'::jsonb\s+where key = 'cloth_colors'/g)) sql = { ...sql, ...JSON.parse(m[1]) };
}
const keys = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
const a = keys(CLOTH_COLOR_TABLE), b = keys(sql);
console.log(a === b ? `같아요 (${Object.keys(sql).length}종)` : '다름!');
process.exit(a === b ? 0 : 1);
