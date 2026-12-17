// 새 머리 7종 색 마스크를 선 안쪽으로 (12/18, 0크레딧)
// 색 마스크가 선(_fixed) 바깥으로 1~2px 나가 있던 것을, 3팀 hair-trim.mjs 와 같은 규칙으로 그림 자체에서 잘라 냄:
//   '바깥'(그림 테두리에서 이어지는 빈 곳 · 같은 머리 다른 층 밑은 바깥 아님)에서 R px 이내 + 머리 선에서 3px 이내인 색만 지움.
//   선이 없는 머리끝·안쪽 구멍은 안 건드림. 잘린 가장자리는 선 밑으로 1px 들어가서 선 반투명 테두리 밖으로 색이 안 비침.
// 앞머리 층(front)은 얼굴 쪽 가장자리도 보이므로 빈 곳 전부(뒷머리가 있는 자리는 빼고)를 바깥으로 보고 2px만 깎음 (뒷머리 층·뒷모습은 그림 테두리에서 이어지는 바깥만, 3px).
// 사용: node hairmask-inner.cjs <public/doll> <id...> [--r=3]
const sharp=require('sharp');const args=process.argv.slice(2);const D=args[0]+'/';const ids=args.slice(1).filter(s=>!s.startsWith('--'));
const R=+(args.find(s=>s.startsWith('--r='))||'--r=3').slice(4),NEAR=3,W=1024,H=1536,N=W*H;const fs=require('fs');
const rd=async f=>fs.existsSync(D+f)?(await sharp(D+f).ensureAlpha().raw().toBuffer({resolveWithObject:true})):null;
const bfs=(dist,q,t,limit)=>{for(let h=0;h<t;){const p=q[h++],x=p%W,d=dist[p]+1;if(d>limit)continue;for(const n of [x>0?p-1:-1,x<W-1?p+1:-1,p-W,p+W])if(n>=0&&n<N&&dist[n]>d){dist[n]=d;q[t++]=n}}};
(async()=>{for(const id of ids)for(const [ly,others] of [['front','frontAll'],['back',['front_mask','front_fixed']],['backview',[]]]){
 const name=`hair_${id}_${ly}`;const M=await rd(name+'_mask.png'),L=await rd(name+'_fixed.png');if(!M||!L)continue;if(M.info.width!==W||M.info.height!==H){console.log(name,'size',M.info.width,M.info.height);continue}
 const allEmpty=others==='frontAll';const ot=allEmpty?(await Promise.all(['back_mask','back_fixed'].map(o=>rd(`hair_${id}_${o}.png`)))).filter(Boolean):(await Promise.all(others.map(o=>rd(`hair_${id}_${o}.png`)))).filter(Boolean);const RR=allEmpty?2:R;const m=M.data,l=L.data;
 const sol=new Uint8Array(N);for(let p=0;p<N;p++)sol[p]=m[p*4+3]>40||l[p*4+3]>100||ot.some(o=>o.data[p*4+3]>40)?1:0;
 const dOut=new Uint8Array(N).fill(255),q=new Int32Array(N);let t=0;const seed=p=>{if(dOut[p]===255&&!sol[p]){dOut[p]=0;q[t++]=p}};
 if(allEmpty){for(let p=0;p<N;p++)seed(p)}else{for(let x=0;x<W;x++){seed(x);seed((H-1)*W+x)}for(let y=0;y<H;y++){seed(y*W);seed(y*W+W-1)}}
 for(let h=0;h<t;){const p=q[h++],x=p%W;for(const n of [x>0?p-1:-1,x<W-1?p+1:-1,p-W,p+W])if(n>=0&&n<N&&dOut[n]===255&&!sol[n]){dOut[n]=0;q[t++]=n}}
 bfs(dOut,q,t,RR);const dL=new Uint8Array(N).fill(255);t=0;for(let p=0;p<N;p++)if(l[p*4+3]>100){dL[p]=0;q[t++]=p}bfs(dL,q,t,NEAR);
 let n=0;for(let p=0;p<N;p++)if(m[p*4+3]>0&&dOut[p]>=1&&dOut[p]<=RR&&dL[p]<=NEAR){m[p*4+3]=0;n++}
 await sharp(m,{raw:{width:W,height:H,channels:4}}).png({compressionLevel:9}).toFile(D+name+'_mask.png');console.log(name,'cut',n)}})();
