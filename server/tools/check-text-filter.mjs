// 글 검사 규칙: src/textCheck.js → docs/supabase-schema-68-notices.sql notice_text_check 만들기 · 같은지 확인 · 시험 문장 돌리기
//   node server/tools/check-text-filter.mjs          → SQL 함수가 JS 규칙과 같은지 + 시험 문장 결과
//   node server/tools/check-text-filter.mjs --write  → SQL 함수 부분을 JS 규칙으로 다시 씀
import fs from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
const root = fileURLToPath(new URL('../..', import.meta.url));
const { PATTERNS: P, NUM_MAP, checkComment } = await import(pathToFileURL(root + 'src/textCheck.js'));
const sqlFile = root + 'docs/supabase-schema-68-notices.sql';
const q = (re) => `'${re.source.split("'").join("''")}'`;
const op = (re) => (re.flags.includes('i') ? '~*' : '~');
const test = (re, v = 's') => `${v} ${op(re)} ${q(re)}`;
const body = `create or replace function public.notice_text_check(t text) returns text
language plpgsql immutable as $$
declare
  s text := btrim(coalesce(t, ''));
  d text := regexp_replace(translate(btrim(coalesce(t, '')), ${q({ source: NUM_MAP[0] })}, ${q({ source: NUM_MAP[1] })}), '[\\s.\\-+()－·,]', '', 'g');
begin
  if s = '' then return 'empty'; end if;
  if char_length(s) > 100 then return 'too_long'; end if;
  if ${test(P.PHONE, 'd')}
     or ${test(P.RRN)}
     or ${test(P.ACCOUNT)}
     or ${test(P.EMAIL)}
     or ${test(P.ADDR)}
     or ${test(P.SCHOOL)}
     or ${test(P.NAME)} then
    return 'private';
  end if;
  if ${test(P.LINK)}
     or ${test(P.SNS)} then
    return 'link';
  end if;
  if ${test(P.BAD)} then
    return 'bad';
  end if;
  return null;
end $$;`;
const A = '-- [글 검사 시작 — server/tools/check-text-filter.mjs --write 로 만듦, 손으로 고치지 말 것]', Z = '-- [글 검사 끝]';
let sql = fs.readFileSync(sqlFile, 'utf8');
const [head, rest] = sql.split(A);
if (rest === undefined) throw new Error('표시 줄이 없어요');
const [cur, tail] = rest.split(Z);
if (process.argv.includes('--write')) {
  fs.writeFileSync(sqlFile, head + A + '\n' + body + '\n' + Z + tail);
  console.log('SQL 다시 씀');
} else console.log(cur.trim() === body.trim() ? 'SQL = JS 규칙 같아요' : '⚠️ SQL 이 JS 규칙과 달라요 → --write');
const T = JSON.parse(fs.readFileSync(root + 'docs/plan/chat-filter-tests.json', 'utf8'));
const bMiss = T.block.filter((s) => !checkComment(s)), pBad = T.pass.filter((s) => checkComment(s));
console.log(`chat-filter-tests: 막을 것 ${T.block.length - bMiss.length}/${T.block.length} · 통과할 것 ${T.pass.length - pBad.length}/${T.pass.length}`);
if (bMiss.length) console.log('  놓침:', bMiss.join(' / '));
if (pBad.length) console.log('  오탐:', pBad.join(' / '));
