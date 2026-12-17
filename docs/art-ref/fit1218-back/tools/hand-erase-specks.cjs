// 손 자리 지우개 부스러기 정리 (12/18, 0크레딧)
// top/dress/bottom 의 _erase 가 기본 몸 손 픽셀을 지우는데 그 옷이 그 자리에 아무것도 안 그리면(skin·fixed·mask 0) 손에 구멍(배경 점)이 남음.
// 손 칸(HAND_BOX와 같은 자리 + 4px) 안에서 그런 지우개 픽셀만 지움(=몸 손이 다시 보임). 소품(hand) 칸은 건드리지 않음.
// 사용: node hand-erase-specks.cjs <public/doll> [--dry]
const sharp=require('sharp'),fs=require('fs');const D=process.argv[2]+'/',dry=process.argv.includes('--dry');const W=1024,H=1536;
const BOX=[[136,866,208,148],[680,866,208,148]];
(async()=>{const bm=await sharp(D+'body_mask.png').ensureAlpha().raw().toBuffer(),bf=await sharp(D+'body_fixed.png').ensureAlpha().raw().toBuffer();
 const SKIP=/(knit_onepiece|fur_collar_jacket|short_padding|cable_knit|rudolph_knit|ski_jacket|fur_coat|jersey)_erase/; // 긴소매는 소매 옆 손목 조각을 지우개가 가리고 있어 제외
 const files=fs.readdirSync(D).filter(f=>/^(top|dress|bottom)-.*_erase\.png$/.test(f)&&!f.includes('_back')&&!SKIP.test(f));
 for(const f of files){const it=f.slice(0,-10);const rd=async k=>fs.existsSync(D+it+'_'+k+'.png')?await sharp(D+it+'_'+k+'.png').ensureAlpha().raw().toBuffer():null;
  const E=await rd('erase'),S=await rd('skin'),F=await rd('fixed'),M=await rd('mask');let n=0;
  for(const [bx,by,bw,bh] of BOX)for(let y=by;y<by+bh;y++)for(let x=bx;x<bx+bw;x++){const p=(y*W+x)*4;if(E[p+3]<20)continue;if(!(bm[p+3]>100||bf[p+3]>100))continue;if((S&&S[p+3]>20)||(F&&F[p+3]>20)||(M&&M[p+3]>20))continue;E[p+3]=0;n++}
  if(n){console.log(it,n);if(!dry)await sharp(E,{raw:{width:W,height:H,channels:4}}).png().toFile(D+f)}}})();
// 추가(같은 날): 민소매 원피스 3종(black_onepiece·lace_babydoll·xmas_black_santa)의 _fixed/_skin 에 남은 '옷 그림 속 손 복사본'
// (손가락 주름 붉은 선·밝은 살 값)이 어두운 피부에서 붉은/흰 줄로 보여, 손 칸의 손목 아래(y≥915)에서 몸 손이 있는 자리만 지움.
// 실행: node -e "..." 로 한 번 처리함 (docs/art-ref/fit1218-back/README.md 참고)
