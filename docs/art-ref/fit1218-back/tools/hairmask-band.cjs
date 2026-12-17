// 앞머리 층 색 마스크: 선 밖으로 떨어져 나온 얇은 색 띠 지우기 (12/18, hairmask-inner.cjs 다음 단계)
// 색(mask) 중 선(_fixed 불투명) 픽셀을 벽으로 보고 4방향 덩어리로 나눔 → 덩어리 안 가장 두꺼운 곳(빈 곳까지 거리)이 T px 이하로 얇고
// 머리 밖 빈 곳에 닿으면 = 선 밖으로 번진 띠 → 통째로 지움. 머리 안쪽 굵은 색 덩어리(가닥 끝 포함)는 남음.
// 가닥(양옆이 선)과 구분: 덩어리 테두리 중 빈 곳에 닿는 비율이 RATIO 이상(띠는 한쪽 면 전체가 빈 곳)일 때만 지움.
// 빈 곳 = 앞머리·뒷머리 모두 없는 자리 (귀 위를 덮는 앞머리처럼 밑에 뒷머리가 있는 곳은 빈 곳 아님).
// 사용: node hairmask-band.cjs <public/doll> <id...> [--t=4] [--dry]
const sharp=require('sharp');const a=process.argv.slice(2);const D=a[0]+'/',ids=a.slice(1).filter(s=>!s.startsWith('--')),dry=a.includes('--dry');
const T=+(a.find(s=>s.startsWith('--t='))||'--t=8').slice(4);const RATIO=+(a.find(s=>s.startsWith('--ratio='))||'--ratio=0.35').slice(8);const W=1024,H=1536,N=W*H;
(async()=>{for(const id of ids){const name=`hair_${id}_front`;const M=await sharp(D+name+'_mask.png').ensureAlpha().raw().toBuffer(),L=await sharp(D+name+'_fixed.png').ensureAlpha().raw().toBuffer();
 const B1=await sharp(D+`hair_${id}_back_mask.png`).ensureAlpha().raw().toBuffer(),B2=await sharp(D+`hair_${id}_back_fixed.png`).ensureAlpha().raw().toBuffer();const S=new Uint8Array(N),E=new Uint8Array(N);for(let p=0;p<N;p++){S[p]=M[p*4+3]>40&&L[p*4+3]<=60?1:0;E[p]=M[p*4+3]<=40&&L[p*4+3]<=60&&B1[p*4+3]<=40&&B2[p*4+3]<=60?1:0}
 // chamfer distance inside S to non-S
 const dist=new Uint16Array(N);for(let p=0;p<N;p++)dist[p]=S[p]?999:0;
 for(let y=1;y<H;y++)for(let x=1;x<W-1;x++){const p=y*W+x;if(!S[p])continue;dist[p]=Math.min(dist[p],dist[p-1]+1,dist[p-W]+1,dist[p-W-1]+1,dist[p-W+1]+1)}
 for(let y=H-2;y>=0;y--)for(let x=W-2;x>0;x--){const p=y*W+x;if(!S[p])continue;dist[p]=Math.min(dist[p],dist[p+1]+1,dist[p+W]+1,dist[p+W+1]+1,dist[p+W-1]+1)}
 const lab=new Int32Array(N).fill(-1),q=new Int32Array(N);let cut=0,comps=0;
 for(let s=0;s<N;s++){if(!S[s]||lab[s]>=0)continue;let h=0,t=0;q[t++]=s;lab[s]=s;let mx=0,touch=false,be=0,bl=0;
  while(h<t){const p=q[h++],x=p%W;if(dist[p]>mx)mx=dist[p];for(const n of [x>0?p-1:-1,x<W-1?p+1:-1,p-W,p+W]){if(n<0||n>=N)continue;if(E[n]){touch=true;be++}else if(!S[n])bl++;if(S[n]&&lab[n]<0){lab[n]=s;q[t++]=n}}}
  if(mx<=T&&touch&&t<20000&&be/(be+bl)>=RATIO){for(let k=0;k<t;k++)M[q[k]*4+3]=0;cut+=t;comps++}}
 console.log(name,'bands',comps,'px',cut);if(!dry)await sharp(M,{raw:{width:W,height:H,channels:4}}).png({compressionLevel:9}).toFile(D+name+'_mask.png')}})();
