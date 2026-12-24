const {spawn}=require('child_process'),fs=require('fs');const S=process.argv[2];
const exe=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(f=>fs.existsSync(f));
const sl=t=>new Promise(r=>setTimeout(r,t));
(async()=>{const port=9377;const p=spawn(exe,['--headless=new','--remote-debugging-port='+port,'--user-data-dir='+S+'/prof'+Date.now(),'--window-size=402,874','--no-first-run','about:blank'],{stdio:'ignore'});
try{let v;for(let i=0;i<40;i++){try{v=await(await fetch(`http://127.0.0.1:${port}/json`)).json();break}catch{await sl(250)}}
const ws=new WebSocket(v.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const w={};ws.onmessage=m=>{const d=JSON.parse(m.data);if(w[d.id]){w[d.id](d);delete w[d.id]}};
const c=(method,params={})=>new Promise(r=>{w[++id]=r;ws.send(JSON.stringify({id,method,params}))});
await c('Page.enable');await c('Runtime.enable');
await c('Page.addScriptToEvaluateOnNewDocument',{source:`window.__f=[];(function t(){__f.push(performance.now());requestAnimationFrame(t)})();let d;Object.defineProperty(window,'__splashDone',{get:()=>d&&function(){window.__sd??=performance.now();return d.apply(this,arguments)},set:v=>{d=v}});`});
for(const run of ['first'])for(const u of ['https://gyaru-forest.pages.dev/','https://test.gyaru-forest.pages.dev/?a51=1']){await c('Page.navigate',{url:u});let r;for(let i=0;i<50;i++){await sl(500);r=await c('Runtime.evaluate',{returnByValue:true,expression:`JSON.stringify({host:location.host,splashDone:window.__sd|0,now:performance.now()|0,frames3s:__f.filter(t=>t<3000).length,frames:__f.length,net:Math.max(0,...performance.getEntriesByType('resource').filter(e=>e.responseEnd<(window.__sd||1e9)).map(e=>e.responseEnd))|0,vis:document.visibilityState})`});r=r.result.result.value;if(JSON.parse(r).splashDone)break}console.log(run,r);await sl(2500);const q=await c('Page.captureScreenshot',{format:'png'});fs.writeFileSync(S+'/ld'+(u.includes('test')?1:0)+'.png',Buffer.from(q.result.data,'base64'))}
ws.close()}finally{p.kill();console.log('killed',p.pid)}})().catch(e=>console.log(e));
