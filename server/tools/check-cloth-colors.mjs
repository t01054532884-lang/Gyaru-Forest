// src/clothColors.js 와 서버 SQL(schema-53 cloth_colors)이 같은지 확인: node server/tools/check-cloth-colors.mjs
import fs from 'node:fs';
import { CLOTH_COLOR_TABLE } from '../../src/clothColors.js';
const s = fs.readFileSync('docs/supabase-schema-53-cloth-colors.sql', 'utf8');
const sql = JSON.parse(s.match(/'cloth_colors', '(\{.*?\})'::jsonb/)[1]);
const a = JSON.stringify(CLOTH_COLOR_TABLE), b = JSON.stringify(sql);
console.log(a === b ? `같아요 (${Object.keys(sql).length}종)` : '다름!');
process.exit(a === b ? 0 : 1);
