// 개발 2팀 화면 코드 점검 (node scripts/check-dev2-api.cjs) — 12/7 사고(f78b6e5 때 ServerDmApi.call·me 가 지워져 실서버 DM 이 멈춤) 재발 막기
// 1) 각 class 안에서 부르는 this.x(...) 가 그 class(또는 부모)에 있는지
// 2) 화면(dm·groups·phone)이 쓰는 api.x 가 MockDmApi·ServerDmApi 둘 다에 있는지 (한쪽만 있는 건 화면이 ?. 로 감싸야 함)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let bad = 0;
const classesOf = (s) => {
  const out = [];
  for (const m of s.matchAll(/class (\w+)(?: extends (\w+))?\s*\{/g)) {
    const a = s.indexOf('{', m.index);
    let d = 0, j = a;
    for (; j < s.length; j++) {
      if (s[j] === '{') d++;
      else if (s[j] === '}' && !--d) break;
    }
    out.push({ name: m[1], ext: m[2], body: s.slice(a, j) });
  }
  return out;
};
const methods = (b) => new Set([...b.matchAll(/^\s{2}(?:async\s+|get\s+|set\s+|static\s+)?(\w+)\s*\(/gm)].map((m) => m[1]));
for (const f of ['src/dmApi.js', 'src/dm.js', 'src/groups.js', 'src/phone.js', 'src/themeShop.js', 'src/propFx.js']) {
  const cls = classesOf(read(f));
  const by = Object.fromEntries(cls.map((c) => [c.name, c]));
  for (const c of cls) {
    const defs = new Set();
    for (let k = c; k; k = by[k.ext]) {
      methods(k.body).forEach((x) => defs.add(x));
      for (const m of k.body.matchAll(/this\.(\w+)\s*(?:=|\|\|=|\?\?=)/g)) defs.add(m[1]);
    }
    const missing = [...new Set([...c.body.matchAll(/(?<!['"`].*)this\.(\w+)\s*\(/g)].map((m) => m[1]))].filter((x) => !defs.has(x) && x !== 'select');
    if (missing.length) {
      bad++;
      console.log(`❌ ${f} ${c.name}: 없는 메서드 부름 → ${missing.join(', ')}`);
    }
  }
}
const api = classesOf(read('src/dmApi.js'));
const E = methods(api.find((c) => c.name === 'Emitter')?.body || ''); // on·emit (둘 다 Emitter 를 이어받음)
const M = new Set([...E, ...methods(api.find((c) => c.name === 'MockDmApi').body)]);
const S = new Set([...E, ...methods(api.find((c) => c.name === 'ServerDmApi').body)]);
const guarded = new Set(['resolvePhotos', 'attachNet', 'reset', 'friendData', 'friendAct']); // 화면이 ?. 또는 kind 확인으로 감싼 것
for (const f of ['src/dm.js', 'src/groups.js', 'src/phone.js']) {
  for (const m of read(f).matchAll(/api\.(\w+)\(/g)) {
    const x = m[1];
    if (guarded.has(x)) continue;
    if (!M.has(x) || !S.has(x)) {
      bad++;
      console.log(`❌ ${f}: api.${x}() 가 ${!S.has(x) ? 'ServerDmApi' : 'MockDmApi'} 에 없음`);
    }
  }
}
console.log(bad ? `\n❌ ${bad}개 문제` : '✅ 2팀 화면 ↔ dmApi 메서드 모두 있음');
process.exit(bad ? 1 : 0);
