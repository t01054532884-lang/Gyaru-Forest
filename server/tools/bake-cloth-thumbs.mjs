// 👚 옷 썸네일 미리 굽기 (관리자팀 12/23: 꾸미기샵 카드가 늦게 뜸 → 기본 색 그림을 파일로)
//   node server/tools/bake-cloth-thumbs.mjs [개발 서버 주소=http://localhost:5190] [id ...]
//   - 개발 서버(npx vite)가 떠 있어야 해요. 크롬(headless)으로 열어 src/clothThumb.js makeThumb 로 진짜 그림을 만들고
//     public/doll/th/<id>-<색 hex>.webp (128px) + public/doll/th/index.json 으로 저장
//   - 색 = 상점 카드 기본 색 (avatar.js shopColor · 색 고정 옷은 #ffffff). 다른 색·무늬는 화면이 그때그때 만듦
//   - id 를 주면 그 옷만 다시 구움 (옷 그림을 고친 뒤). 안 주면 전부 (지운 옷 파일도 정리)
//   - 맨 앞에 a51 을 붙이면 새 캐릭터(?a51=1) 상품 그림을 public/doll/th51 에 구움 (옷만 · 헤어 미리보기는 없음):
//     node server/tools/bake-cloth-thumbs.mjs a51 [개발 서버 주소] [id ...]
//   - 끝나면 장수와 전체 용량을 찍음 → README(public/doll/th/README.md)에 적기
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const sharp = createRequire(import.meta.url)('../node_modules/sharp');

const root = fileURLToPath(new URL('../..', import.meta.url));
const argv = process.argv.slice(2), N51 = argv[0] === 'a51'; if (N51) argv.shift();
const OUT = path.join(root, N51 ? 'public/doll/th51' : 'public/doll/th');
const [base = 'http://localhost:5190', ...only] = argv;
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9400 + Math.floor(Math.random() * 500);
const dir = path.join(process.env.TEMP || '/tmp', 'garu-bake-' + Date.now());
const ch = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0;
const pend = new Map();
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (js) => {
  const r = await send('Runtime.evaluate', { expression: `(async()=>{${js}\n})()`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval');
  return r.result?.value;
};
fs.mkdirSync(OUT, { recursive: true });
try {
  let tgt;
  for (let i = 0; i < 40 && !tgt; i++) { await sleep(300); try { tgt = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === 'page'); } catch {} }
  ws = new WebSocket(tgt.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d.result || d); pend.delete(d.id); } };
  await send('Page.navigate', { url: base + '/?skip=1' + (N51 ? '&a51=1' : '') });
  await sleep(8000);
  if (N51 !== await evalJs(`return (await import('/src/avatar51Flag.js')).A51;`)) throw new Error('새 캐릭터 켜짐이 폴더와 다름 — 그림을 섞지 않게 멈춤');
  const list = await evalJs(`
    const { CLOTHES, shopColor } = await import('/src/avatar.js');
    return Object.entries(CLOTHES).map(([id, c]) => [id, (c.fixedColor ? '#ffffff' : shopColor(c, id)).toLowerCase()]); /* 상점 카드 기본 색과 같게 */`);
  const doHair = !N51 && (!only.length || only.includes('hair')); // 'hair' = 헤어 미리보기만
  const want = only.length ? list.filter(([i]) => only.includes(i)) : list;
  const keys = new Set(only.length && fs.existsSync(path.join(OUT, 'index.json')) ? JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')).keys : []);
  let n = 0, miss = [];
  for (let i = 0; i < want.length; i += 10) {
    const part = want.slice(i, i + 10);
    const urls = await evalJs(`const { makeThumb } = await import('/src/clothThumb.js'); const out = []; for (const [id, col] of ${JSON.stringify(part)}) out.push(await makeThumb(id, col, 128)); return out;`);
    for (let k = 0; k < part.length; k++) {
      const [cid, col] = part[k], u = urls[k];
      if (!u) { miss.push(cid); keys.delete(`${cid}|${col}`); continue; }
      await sharp(Buffer.from(u.split(',')[1], 'base64')).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(path.join(OUT, `${cid}-${col.slice(1)}.webp`));
      keys.add(`${cid}|${col}`);
      n++;
    }
    process.stdout.write(`\r${Math.min(i + 10, want.length)}/${want.length}`);
  }
  // 💇 헤어 미리보기: 기본 얼굴(새 손님) × 머리색 9 × 헤어 (faceThumbs hairStandIn) — 내 얼굴 그림이 오기 전 먼저 보임
  if (doHair) {
    for (const k of [...keys]) if (k.startsWith('hair:')) keys.delete(k);
    const hs = await evalJs(`
      const { HAIR_STYLES, HAIR_COLORS, DEFAULT_LOOK } = await import('/src/avatar.js');
      const { faceThumb } = await import('/src/faceThumbs.js');
      const top = window.__game?.outfit?.()?.top || null;
      const out = [];
      for (const [id, v] of Object.entries(HAIR_STYLES)) { if (v.ready === false) continue;
        for (const hair of HAIR_COLORS) {
          const base = { ...DEFAULT_LOOK, hair, top, makeup: {} };
          const u = await new Promise((res) => { const now = faceThumb(base, 'hairStyle', id, res); if (now) res(now); });
          out.push([id, hair.toLowerCase(), u]); } }
      return out;`);
    for (const [hid, hc, u] of hs) {
      if (!u) { miss.push('hair-' + hid); continue; }
      await sharp(Buffer.from(u.split(',')[1], 'base64')).webp({ quality: 72, alphaQuality: 85, effort: 6 }).toFile(path.join(OUT, `hair-${hid}-${hc.slice(1)}.webp`));
      keys.add(`hair:${hid}|${hc}`);
      n++;
    }
  }
  // 전부 구울 때: 목록에 없는 옛 파일 정리
  if (!only.length) for (const f of fs.readdirSync(OUT)) if (f.endsWith('.webp')) { const m = f.match(/^(.+)-([0-9a-f]{6})\.webp$/), k = m && (m[1].startsWith('hair-') ? `hair:${m[1].slice(5)}|#${m[2]}` : `${m[1]}|#${m[2]}`); if (!k || !keys.has(k)) fs.unlinkSync(path.join(OUT, f)); }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ px: 128, at: new Date().toISOString().slice(0, 10), keys: [...keys].sort() }));
  const bytes = fs.readdirSync(OUT).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0);
  console.log(`\n구움 ${n}장 · 전체 ${keys.size}장 · ${(bytes / 1024).toFixed(0)}KB${miss.length ? ` · 그림 없음 ${miss.length}: ${miss.join(' ')}` : ''}`);
} finally {
  try { ws?.close(); } catch {}
  ch.kill();
  try { process.kill(ch.pid); } catch {}
}
