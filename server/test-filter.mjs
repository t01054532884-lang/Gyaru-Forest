import { readFileSync } from 'node:fs';
import { checkChat } from './src/filter.js';
const t = JSON.parse(readFileSync(new URL('../docs/plan/chat-filter-tests.json', import.meta.url)));
const missed = t.block.filter((x) => !checkChat(x));
const wrong = t.pass.filter((x) => checkChat(x)).map((x) => `${x}  ← ${checkChat(x)}`);
console.log(`막아야 할 것 ${t.block.length - missed.length}/${t.block.length} 막음, 통과해야 할 것 ${t.pass.length - wrong.length}/${t.pass.length} 통과`);
if (missed.length) console.log('놓친 것:\n  ' + missed.join('\n  '));
if (wrong.length) console.log('잘못 막은 것:\n  ' + wrong.join('\n  '));
process.exit(missed.length || wrong.length ? 1 : 0);
