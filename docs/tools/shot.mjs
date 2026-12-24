// node shot.mjs <url> <out.png> <setup.js>  — headless chrome 360×640 캡처 (CDP)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [url, out, setupFile, W = '360', H = '640'] = process.argv.slice(2);
const setup = fs.readFileSync(setupFile, 'utf8');
const PORT = 9400 + Math.floor(Math.random() * 500);
const dir = process.env.TEMP + '/garu-shot-' + Date.now();
const ch = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, `--window-size=${W},${H}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
console.log('pid', ch.pid);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map();
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
try {
  let tgt;
  for (let i = 0; i < 40 && !tgt; i++) { await sleep(300); try { tgt = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === 'page'); } catch {} }
  ws = new WebSocket(tgt.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const errs = []; ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 200)); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push('ERR ' + d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200)); if (d.id && pend.has(d.id)) { pend.get(d.id)(d.result || d); pend.delete(d.id); } };
  await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 2, mobile: true });
  await send('Runtime.enable'); await send('Page.navigate', { url });
  await sleep(14000);
  if (process.env.SHOT_CPU) await send('Emulation.setCPUThrottlingRate', { rate: +process.env.SHOT_CPU });
  if (process.env.SHOT_NET) { const [kbps, lat] = process.env.SHOT_NET.split(','); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true }); await send('Network.emulateNetworkConditions', { offline: false, latency: +lat, downloadThroughput: (+kbps * 1024) / 8, uploadThroughput: (+kbps * 1024) / 8 }); }
  const r = await send('Runtime.evaluate', { expression: `(async()=>{${setup}})()`, awaitPromise: true, returnByValue: true });
  console.log('errors', errs.length, JSON.stringify(errs.slice(0, 5))); console.log('setup', JSON.stringify(r.result?.value ?? r.exceptionDetails?.exception?.description ?? r).slice(0, 3000));
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log('saved', out);
} finally {
  try { ws?.close(); } catch {}
  ch.kill();
  try { process.kill(ch.pid); } catch {}
}
process.exit(0);
