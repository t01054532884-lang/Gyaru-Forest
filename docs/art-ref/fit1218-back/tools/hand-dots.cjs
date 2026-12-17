// 기본 몸 손 가장자리 흰 점·빈틈 정리 (12/18, 0크레딧)
// body(_back)_fixed 손 외곽선 안쪽 가장자리에 밝은 살색(밝은 피부용) 픽셀이 불투명으로 박혀 있어, 어두운 피부에서 흰 점으로 보임.
// 손 칸 안에서: (1) 밝은 fixed 픽셀(밝기>110) → 가장 가까운 어두운 선 색으로 (2) 선·살 사이 1~2px 빈틈(닫힘 R=2) → 이웃 선/살로 채움
// 사용: node hand-dots.cjs <public/doll> [--dry]
const sharp=require('sharp');const D=process.argv[2]+'/',dry=process.argv.includes('--dry');const W=1024,H=1536,N=W*H;
const BOX=[[130,850,220,200],[674,850,220,200]];const lum=(d,p)=>0.3*d[p*4]+0.59*d[p*4+1]+0.11*d[p*4+2];
(async()=>{for(const side of ['body','body_back']){const F=await sharp(D+side+'_fixed.png').ensureAlpha().raw().toBuffer(),M=await sharp(D+side+'_mask.png').ensureAlpha().raw().toBuffer();
 const inBox=(x,y)=>BOX.some(([bx,by,bw,bh])=>x>=bx&&x<bx+bw&&y>=by&&y<by+bh);
 const near=(p,test,r)=>{const x=p%W;let b=-1,bd=1e9;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const xx=x+dx;if(xx<0||xx>=W)continue;const q=p+dy*W+dx;if(q<0||q>=N)continue;const dd=dx*dx+dy*dy;if(dd&&dd<bd&&test(q)){bd=dd;b=q}}return b};
 const dark=q=>F[q*4+3]>200&&lum(F,q)<90;let recol=0,miss=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(!inBox(x,y))continue;const p=y*W+x;if(F[p*4+3]>20&&lum(F,p)>110&&M[p*4+3]<=200){const q=near(p,dark,3);if(q<0){miss++;continue}for(let c=0;c<3;c++)F[p*4+c]=F[q*4+c];recol++}}
 // holes: closing R=2 of opaque union inside boxes
 const U=new Uint8Array(N);for(let p=0;p<N;p++)U[p]=F[p*4+3]>100||M[p*4+3]>100?1:0;const R=2;
 const dil=s=>{const o=new Uint8Array(N);for(const [bx,by,bw,bh] of BOX)for(let y=by-4;y<by+bh+4;y++)for(let x=bx-4;x<bx+bw+4;x++){if(!s[y*W+x])continue;for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++)if(dx*dx+dy*dy<=R*R)o[(y+dy)*W+x+dx]=1}return o};
 const Dl=dil(U);const inv=new Uint8Array(N).fill(1);for(const [bx,by,bw,bh] of BOX)for(let y=by-8;y<by+bh+8;y++)for(let x=bx-8;x<bx+bw+8;x++){const p=y*W+x;inv[p]=Dl[p]?0:1}const C=dil(inv);
 let holes=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(!inBox(x,y))continue;const p=y*W+x;if(U[p]||C[p])continue;const q=near(p,q=>U[q],3);if(q<0)continue;if(F[q*4+3]>100){for(let c=0;c<4;c++)F[p*4+c]=F[q*4+c]}else{for(let c=0;c<4;c++)M[p*4+c]=M[q*4+c]}holes++}
 console.log(side,'recolor',recol,'miss',miss,'holes',holes);if(dry)continue;
 await sharp(F,{raw:{width:W,height:H,channels:4}}).png().toFile(D+side+'_fixed.png');await sharp(M,{raw:{width:W,height:H,channels:4}}).png().toFile(D+side+'_mask.png')}})();
