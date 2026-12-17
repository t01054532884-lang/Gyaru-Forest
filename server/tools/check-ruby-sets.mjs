// 루비 세트 확인 (기획 49 7-3): ① 세트마다 몫(ruby) 합 = ruby_shop 'set:<id>' 값 ② src/rubySets.js 와 서버 SQL 의 옷·색·몫이 같음
// 실행 (저장소 맨 위): node server/tools/check-ruby-sets.mjs
import fs from 'node:fs';
import { RUBY_SETS } from '../../src/rubySets.js';
let sets = {}, shop = {}, bad = 0;
for (const n of fs.readdirSync('docs').filter((x) => /^supabase-schema-\d+.*\.sql$/.test(x)).sort()) {
  const s = fs.readFileSync('docs/' + n, 'utf8');
  for (const m of s.matchAll(/\('ruby_sets', '(\{[^']*\})'::jsonb\)/g)) sets = { ...sets, ...JSON.parse(m[1]) };
  for (const m of s.matchAll(/value = value \|\| '(\{[^']*\})'::jsonb where key = 'ruby_shop'/g)) shop = { ...shop, ...JSON.parse(m[1]) };
}
const say = (ok, t) => { console.log((ok ? '✅ ' : '❌ ') + t); if (!ok) bad++; };
for (const [id, items] of Object.entries(sets)) {
  const sum = items.reduce((n, it) => n + (it.ruby ?? NaN), 0), price = shop['set:' + id];
  say(sum === price, `set:${id} 몫 합 ${sum} = 세트 값 ${price}`);
  const c = RUBY_SETS[id];
  say(!!c && c.ruby === price && JSON.stringify(c.items) === JSON.stringify(items), `set:${id} 화면(src/rubySets.js) = 서버 SQL`);
}
for (const id of Object.keys(RUBY_SETS)) if (!sets[id]) say(false, `set:${id} 가 서버 SQL 에 없음`);
process.exit(bad ? 1 : 0);
