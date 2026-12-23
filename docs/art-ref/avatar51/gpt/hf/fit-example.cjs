const s=require('C:/Users/t0105/garu-app/server/node_modules/sharp');const S=process.argv[2],O=S+'/hf1/',D='face/doll2/';
(async()=>{const L=n=>({input:D+n+'_orig.png'});const back=await s('gpt/01-a.webp').extract({left:0,top:470,width:1024,height:1066}).png().toBuffer();
const hair=await s(O+'H0b.png').resize(1024,1542,{fit:'fill',kernel:'lanczos3'}).extract({left:0,top:0,width:1024,height:1536}).png().toBuffer();
const k=300/2022;const eb=await s(O+'E0.png').extract({left:12,top:458,width:2024,height:456}).resize(Math.round(2024*k),Math.round(456*k),{kernel:'lanczos3'}).png().toBuffer();
const eye={input:eb,left:360,top:313};const bl=await s(D+'blush_orig.png').composite([{input:D+'face_base_default_orig.png',blend:'dest-in'}]).png().toBuffer();
const face=[L('face_base_default'),{input:bl},L('nose'),L('mouth'),L('brows')];
const bg=()=>s({create:{width:1024,height:1536,channels:4,background:'#c8d2dc'}});
const A=await s('gpt/01-a.webp').flatten({background:'#c8d2dc'}).png().toBuffer();
const B=await bg().composite([{input:back,left:0,top:470},L('neck_default'),...face,eye,{input:hair}]).png().toBuffer();
const C=await bg().composite([{input:back,left:0,top:470},L('neck_default'),...face,{input:hair},eye]).png().toBuffer();
const N=await bg().composite([{input:back,left:0,top:470},L('neck_default'),...face,eye]).png().toBuffer();
const c=(b,w)=>s(b).extract({left:250,top:w?200:0,width:520,height:w?300:530}).resize({width:950}).png().toBuffer();const v=[await c(A,1),await c(B,1),await c(C,1),await c(N,1)];
await s({create:{width:1910,height:1106,channels:3,background:'#fff'}}).composite(v.map((input,i)=>({input,left:(i%2)*960,top:(i>>1)*556}))).png().toFile(S+'/fit3.png');
const w=[await c(A),await c(C)];await s({create:{width:1910,height:968,channels:3,background:'#fff'}}).composite(w.map((input,i)=>({input,left:i*960,top:0}))).png().toFile(S+'/fit3b.png')})().catch(e=>console.log(e))
