// 👕 42번 저지 다듬기 (12/15, wear-layer.mjs 로 뽑은 뒤 한 번 돌림). 저장소 맨 위에서: NODE_PATH=server/node_modules node server/tools/jersey-42-fix.cjs
// 흰 줄무늬·지퍼 → fixed(옷 색 안 탐) · 밑단 아래 몸통 선 → top-jersey_waist.png(하의 아래) · 밑단 아래 반바지 조각 지움 · 소매 밖 몸 팔 선 지우개
const s=require('sharp');const fs=require('fs');
const P=k=>'public/doll/top-jersey_'+k+'.png';
const ld=async k=>{const r=await s(P(k)).ensureAlpha().raw().toBuffer({resolveWithObject:true});return r.data};
(async()=>{const W=1024,H=1536;const f=await ld('fixed'),m=await ld('mask'),k=await ld('skin'),e=await ld('erase');
const bf=(await s('public/doll/body_fixed.png').ensureAlpha().raw().toBuffer()),bm=(await s('public/doll/body_mask.png').ensureAlpha().raw().toBuffer());
const waist=Buffer.alloc(W*H*4);const mv=(src,dst,o)=>{dst[o]=src[o];dst[o+1]=src[o+1];dst[o+2]=src[o+2];dst[o+3]=src[o+3];src[o+3]=0};
let st=0,zp=0,wl=0,dl=0,er=0;
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const o=(y*W+x)*4;if(!m[o+3])continue;
 if(y>=755&&y<=812&&x>=380&&x<=644&&m[o]>=225){mv(m,f,o);st++}
 else if(x>=507&&x<=520&&y>=692&&y<=754){mv(m,f,o);zp++}}
const HEM=896;
{const on=p=>f[p*4+3]>0||m[p*4+3]>0;const lab=new Uint8Array(W*H);
for(let p0=HEM*W;p0<1160*W;p0++){if(lab[p0]||!on(p0))continue;const st=[p0],comp=[];lab[p0]=1;let out=false;while(st.length){const p=st.pop();comp.push(p);const x=p%W,y=(p/W)|0;if(x<372||x>652)out=true;for(const q of [p-1,p+1,p-W,p+W]){const qy=(q/W)|0;if(qy<HEM||qy>=1160||Math.abs((q%W)-x)>1)continue;if(!lab[q]&&on(q)){lab[q]=1;st.push(q)}}}
 if(out)continue;const cs=new Set(comp);
 for(const p of comp){const o=p*4;const x=p%W;let a=x,b=x;while(cs.has(p-(x-a)-1))a--;while(cs.has(p+(b-x)+1))b++;if(b-a+1<=16&&f[o+3]){mv(f,waist,o);wl++}else{dl++;f[o+3]=0}m[o+3]=0}}}
// 팔: 몸 팔이 저지 소매 밖으로 나온 곳 지움 (소매 밑단 높이까지)
const sil=new Uint8Array(W*H);for(let p=0;p<W*H;p++)if(f[p*4+3]||m[p*4+3]||k[p*4+3]||waist[p*4+3])sil[p]=1;
const sd=new Uint8Array(W*H);for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){let v=0;for(let dy=-2;dy<=2&&!v;dy++)for(let dx=-2;dx<=2;dx++)if(sil[(y+dy)*W+x+dx]){v=1;break}sd[y*W+x]=v}
const near=new Uint8Array(W*H);{const R=16;for(let y=R;y<H-R;y++)for(let x=R;x<W-R;x++){if(!sil[y*W+x])continue;if(sil[y*W+x-1]&&sil[y*W+x+1]&&sil[(y-1)*W+x]&&sil[(y+1)*W+x])continue;for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++)near[(y+dy)*W+x+dx]=1}}
for(let x=0;x<W;x++){if(x>=390&&x<=634)continue;let low=-1;for(let y=640;y<1100;y++){const o=(y*W+x)*4;if(m[o+3])low=y}if(low<0)continue;
 for(let y=650;y<=low;y++){const p=y*W+x;if(sd[p])continue;if(bf[p*4+3]&&near[p]){if(!e[p*4+3]){e[p*4]=e[p*4+1]=e[p*4+2]=0;e[p*4+3]=255;er++}}}}
const sv=async(b,key)=>{await s(b,{raw:{width:W,height:H,channels:4}}).png().toFile(P(key)+'.t');fs.renameSync(P(key)+'.t',P(key))};
await sv(f,'fixed');await sv(m,'mask');await sv(e,'erase');await s(waist,{raw:{width:W,height:H,channels:4}}).png().toFile(P('waist'));
console.log({줄무늬:st,지퍼:zp,허리선:wl,밑단아래지움:dl,팔지우개:er})})();
