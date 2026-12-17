// 팔 외곽선 끊김 메우기 (12/18, 0크레딧)
// 원인: 소매 없는·짧은 소매 옷은 옷 _skin/_fixed가 윗팔을 다시 그리고, 아래팔은 기본 몸(body_mask/body_fixed)이 그림.
//       두 그림의 이음매(예전 티 소매 끝 높이)에서 1~4px 틈과 외곽선 계단이 생겨 배경이 비침(어두운 피부에서 잘 보임).
// 1) qa-armgap.html?holes=1 이 실제 렌더에서 닫힘(R=4)으로 틈을 찾아 holes-<item>.png로 저장 (빨강=외곽선 자리, 초록=맨살 자리)
// 2) 이 스크립트: 틈 덩어리 중 '옷이 그린 픽셀'과 '몸이 그린 픽셀'에 둘 다 닿는 것만(=이음매) 골라
//    외곽선 자리는 가까운 어두운 선 색을 옷 _fixed에, 맨살 자리는 가까운 맨살 값을 옷 _skin에 넣음. 퍼 가장자리 같은 옷 자체 오목한 곳은 안 건드림.
//    + 몸끼리 사이 틈이라도 전부 erase가 몸을 지운 자리면(몸 외곽선 끊김) 같이 메움.
// 사용: node armgap.cjs <public/doll> <holes dir> <item...> [--dry]
const sharp=require('sharp');const args=process.argv.slice(2);const [dir,hdir]=args;const dry=args.includes("--dry"),BODYONLY=args.includes("--bodyonly");const items=args.slice(2).filter(s=>!s.startsWith('--'));
const rd=f=>sharp(f).ensureAlpha().raw().toBuffer({resolveWithObject:true});const lum=(d,p)=>0.3*d[p*4]+0.59*d[p*4+1]+0.11*d[p*4+2];
(async()=>{const bm=(await rd(dir+'/body_mask.png')).data,bf=(await rd(dir+'/body_fixed.png')).data;const W=1024,H=1536,N=W*H;
for(const it of items){const L={};for(const k of ['erase','skin','fixed','mask'])L[k]=(await rd(dir+'/'+it+'_'+k+'.png')).data;const h=(await rd(hdir+'/holes-'+it+'.png')).data;
 const G=new Uint8Array(N),B=new Uint8Array(N),Hm=new Uint8Array(N);
 for(let p=0;p<N;p++){if(L.skin[p*4+3]>128||L.fixed[p*4+3]>128||L.mask[p*4+3]>128)G[p]=1;else if((bm[p*4+3]>128||bf[p*4+3]>128)&&L.erase[p*4+3]<=128)B[p]=1;if(h[p*4+3]>128)Hm[p]=h[p*4]>128?1:2}
 const near=(p,M,r)=>{const x=p%W;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const xx=x+dx;if(xx<0||xx>=W)continue;const q=p+dy*W+dx;if(q>=0&&q<N&&M[q])return true}return false};
 const seen=new Uint8Array(N);let kept=0,comps=0,keptC=0;const fillList=[];
 for(let s=0;s<N;s++){if(!Hm[s]||seen[s])continue;const c=[s];seen[s]=1;for(let i=0;i<c.length;i++){const p=c[i],x=p%W;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx;if(xx<0||xx>=W)continue;const q=p+dy*W+dx;if(q>=0&&q<N&&Hm[q]&&!seen[q]){seen[q]=1;c.push(q)}}}
  comps++;let tg=false,tb=false;for(const p of c){if(!tg&&near(p,G,2))tg=true;if(!tb&&near(p,B,2))tb=true;if(tg&&tb)break}const er=c.every(p=>L.erase[p*4+3]>128&&(bm[p*4+3]>128||bf[p*4+3]>128));if((!BODYONLY&&tg&&tb)||(tb&&er)){keptC++;kept+=c.length;fillList.push(...c)}}
 // fill
 const pick=(p,test,r)=>{const x=p%W;let best=-1,bd=1e9;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const xx=x+dx;if(xx<0||xx>=W)continue;const q=p+dy*W+dx;if(q<0||q>=N)continue;const dd=dx*dx+dy*dy;if(dd<bd&&test(q)){bd=dd;best=q}}return best};
 let fo=0,fs=0,miss=0;for(const p of fillList){if(Hm[p]===1){let q=pick(p,q=>L.fixed[q*4+3]>200&&lum(L.fixed,q)<110,5);let src=L.fixed;if(q<0){q=pick(p,q=>B[q]&&bf[q*4+3]>200&&lum(bf,q)<110,5);src=bf}
   if(q<0){miss++;continue}for(let c=0;c<4;c++)L.fixed[p*4+c]=src[q*4+c];fo++}
  else{let q=pick(p,q=>L.skin[q*4+3]>200,5);let src=L.skin;if(q<0){q=pick(p,q=>B[q]&&bm[q*4+3]>200&&bf[q*4+3]<60,5);src=bm}if(q<0){miss++;continue}for(let c=0;c<4;c++)L.skin[p*4+c]=src[q*4+c];fs++}}
 console.log(it,'comps',comps,'seam',keptC,'px',kept,'outline',fo,'skin',fs,'miss',miss);if(dry||!kept)continue;
 for(const k of ['skin','fixed'])await sharp(L[k],{raw:{width:W,height:H,channels:4}}).png().toFile(dir+'/'+it+'_'+k+'.png')}})();
