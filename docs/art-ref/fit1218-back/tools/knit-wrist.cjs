// 니트 원피스 앞 손목 정리 (12/18, 0크레딧)
// 소매가 몸 팔보다 바깥으로 벌어져 있어, 손 보호 칸(HAND_BOX) 안에 소매 옆 아래팔 조각이 네모로 남던 것.
// 1) 조각(칸 안쪽 가장자리에서 이어지는 몸 픽셀, 소매 모서리 높이까지)은 _erase 에 더함 (knit-chunk.png, 렌더에서 뽑음)
// 2) 남는 손목 턱은 소매 모서리 P1 → 손 바깥 선 P2 사선으로 잘라 _erase 에 더하고, 그 사선에 몸 외곽선 색으로 선을 그어 _fixed 에 넣음
// 오른손은 왼손 좌우 대칭(x' = 1023 - x).
const sharp=require('sharp');const D=process.argv[2]+'/';const W=1024,H=1536;
const P1=[294,902],P2=[305,944],TH=5;
(async()=>{const E=await sharp(D+'dress-knit_onepiece_erase.png').ensureAlpha().raw().toBuffer();const F=await sharp(D+'dress-knit_onepiece_fixed.png').ensureAlpha().raw().toBuffer();
 const bf=await sharp(D+'body_fixed.png').ensureAlpha().raw().toBuffer();
 // outline colour: darkest opaque body_fixed pixel near hand edge
 let col=[74,35,40,255],best=1e9;for(let y=920;y<940;y++)for(let x=300;x<340;x++){const p=(y*W+x)*4;if(bf[p+3]>250){const s=bf[p]+bf[p+1]+bf[p+2];if(s<best){best=s;col=[bf[p],bf[p+1],bf[p+2],255]}}}
 const dx=P2[0]-P1[0],dy=P2[1]-P1[1],len=Math.hypot(dx,dy);let ne=0,nf=0;
 for(const mir of [false,true])for(let y=860;y<=P2[1]+3;y++)for(let x=200;x<=340;x++){
  // signed dist: >0 = outside (right/up of line for left hand)
  const sd=((x-P1[0])*dy-(y-P1[1])*dx)/len; // right of direction P1->P2 (down-right) => positive toward upper-right
  const t=((x-P1[0])*dx+(y-P1[1])*dy)/len;const X=mir?W-1-x:x,p=(y*W+X)*4;
  if(sd>0&&y<=P2[1]&&x>=P1[0]-2){if(E[p+3]<255){E[p]=E[p+1]=E[p+2]=255;E[p+3]=255;ne++}}
  if(sd<=0&&sd>-TH&&t>=-2&&t<=len+2){for(let c=0;c<4;c++)F[p+c]=col[c];nf++}}
 await sharp(E,{raw:{width:W,height:H,channels:4}}).png().toFile(D+'dress-knit_onepiece_erase.png');await sharp(F,{raw:{width:W,height:H,channels:4}}).png().toFile(D+'dress-knit_onepiece_fixed.png');
 console.log('erase+',ne,'line',nf,'col',col)})();
