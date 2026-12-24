// 51 확인 시트 저장 서버 (3팀) — 브라우저 콘솔(sheet51.js 의 __S · __P)이 보낸 PNG 를 docs/art-ref/avatar51/<p> 에 저장
//   node docs/art-ref/avatar51/tools/sheet51/saver.cjs [포트=5199] [저장 기준 폴더=docs/art-ref/avatar51]
//   127.0.0.1 에서만 받음. p 는 기준 폴더 안의 상대 경로만 (.. · 절대 경로 거절), .png · .webp · .jpg 만
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = Number(process.argv[2]) || 5199;
const BASE = path.resolve(process.argv[3] || path.join(__dirname, '..', '..'));
const OK_EXT = new Set(['.png', '.webp', '.jpg']);
http.createServer((q, r) => {
  r.setHeader('Access-Control-Allow-Origin', '*');
  if (q.method === 'OPTIONS') return r.end();
  const u = new URL(q.url, 'http://127.0.0.1'), p = u.searchParams.get('p') || '';
  const f = path.resolve(BASE, p);
  if (q.method !== 'POST' || !p || path.isAbsolute(p) || !f.startsWith(BASE + path.sep) || !OK_EXT.has(path.extname(f).toLowerCase())) { r.statusCode = 400; return r.end('bad'); }
  const b = [];
  q.on('data', (c) => b.push(c));
  q.on('end', () => {
    let buf = Buffer.concat(b);
    if (u.searchParams.get('b64')) buf = Buffer.from(buf.toString().replace(/^data:[^,]*,/, ''), 'base64');
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, buf);
    r.end('ok ' + buf.length);
  });
}).listen(PORT, '127.0.0.1', () => console.log(`sheet51 saver: http://127.0.0.1:${PORT}/?p=<상대 경로>&b64=1 → ${BASE}`));
