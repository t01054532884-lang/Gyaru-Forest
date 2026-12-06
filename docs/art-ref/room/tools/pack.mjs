import fs from 'fs'; import { PNG } from 'pngjs';
const [src, dst] = process.argv.slice(2);
// id, 원본, 이름, 종류(floor 바닥 가구 / top 위에 올리는 소품 / wall 벽 / rug 러그 / small 바닥 소품), 칸(w,d)
const L = [
 ['bed_heart','furniture-01','하트 쿠션 침대','floor',[2,3]], ['vanity_hollywood','furniture-02','할리우드 화장대 세트','floor',[2,1]],
 ['mirror_full','furniture-03','전신 거울','floor',[1,1]], ['shelf_cube','furniture-05','큐브 선반','floor',[1,1]], ['rack_clothes','furniture-04','옷 행거','floor',[2,1]],
 ['nightstand','light-03','협탁','floor',[1,1]], ['beanbag','light-05','빈백','floor',[1,1]], ['side_table_cake','light-06','케이크 사이드 테이블','floor',[1,1]], ['plant_monstera','light-04','몬스테라 화분','floor',[1,1]],
 ['lamp_pendant','light-01','핑크 펜던트 조명','wall',[1,1]], ['lamp_heart','light-02','하트 스탠드 조명','top',[1,1]],
 ['perfume_tray','vanity-01','향수 트레이','top',[1,1]], ['brush_cup','vanity-02','브러시 꽂이','top',[1,1]], ['palette','vanity-03','섀도 팔레트','top',[1,1]],
 ['lipstick_trio','vanity-04','립스틱 3종','top',[1,1]], ['hand_mirror','vanity-05','손거울','top',[1,1]], ['straightener','vanity-06','고데기','top',[1,1]],
 ['nail_trio','vanity-08','네일 3종','top',[1,1]], ['jewelry_box','vanity-09','보석함','top',[1,1]],
 ['neon_heart','wall-01','하트 네온','wall',[1,1]], ['neon_star','wall-02','별 네온','wall',[1,1]], ['fairy_lights','wall-03','줄전구','wall',[2,1]],
 ['poster_bobo','wall-04','보보 포스터','wall',[1,1]], ['poster_jelly','wall-05','젤리 포스터','wall',[1,1]], ['polaroid_grid','wall-06','폴라로이드 4장','wall',[1,1]],
 ['frame_leopard','wall-08','호피 액자','wall',[1,1]], ['wall_shelf','wall-09','벽 선반','wall',[1,1]],
 ['rug_maze','rugs-01','핑크 미로 러그','rug',[3,2]], ['rug_zebra','rugs-02','지브라 원형 러그','rug',[2,2]], ['rug_fur','rugs-03','퍼 원형 러그','rug',[2,2]],
 ['rug_heart','rugs-04','하트 러그','rug',[2,2]], ['cushion_heart','rugs-05','하트 방석','small',[1,1]],
 ['laptop','floor-01','핑크 노트북','top',[1,1]], ['headphones','floor-02','헤드폰','small',[1,1]], ['heels','floor-03','통굽 구두','small',[1,1]],
 ['bag_leopard','floor-04','호피 핸드백','small',[1,1]], ['bag_shopping','floor-05','쇼핑백','small',[1,1]], ['lipstick_big','floor-06','대형 립스틱','small',[1,1]],
 ['plush_bobo','floor-07','보보 인형','top',[1,1]], ['plush_jelly','floor-08','젤리 인형','top',[1,1]], ['box_storage','floor-09','수납 박스','small',[1,1]],
 ['chair_heart','launch-01','하트 의자','floor',[1,1]], ['desk_pink','launch-02','핑크 책상','floor',[2,1]], ['bookshelf_plant','launch-03','화분 책장','floor',[1,1]],
 ['wardrobe_heart','launch-04','하트 옷장','floor',[1,1]], ['table_cloud','launch-05','구름 원탁','floor',[2,2]], ['clock_heart','launch-06','하트 벽시계','wall',[1,1]],
 ['plant_hanging','launch-07','행잉 화분','wall',[1,1]], ['bookshelf_cube','launch-08','큐브 책장','floor',[1,1]], ['ribbon_wall','launch-09','큰 리본 벽장식','wall',[1,1]],
 ['bed_canopy','new1a-01','레이스 캐노피 침대','floor',[2,3]], ['bed_leopard','new1a-02','호피 담요 침대','floor',[2,3]], ['sofa_heart','new1a-03','하트 러브 소파','floor',[2,1]],
 ['window_curtain','new1a-04','커튼 창문','wall',[2,2]], ['mirror_heart_wall','new1a-05','하트 전신 벽거울','wall',[1,2]], ['beanbag_fur','new1a-06','퍼 빈백','floor',[1,1]],
 ['sticker_wall','new1b-01','스티커 사진 벽','wall',[2,2]], ['deco_phone','new1b-02','큐빅 데코폰','top',[1,1]], ['lava_lamp','new1b-03','라바 램프','top',[1,1]],
 ['cake_strawberry','new1b-04','딸기 케이크','top',[1,1]], ['socks_basket','new1b-05','루즈삭스 바구니','small',[1,1]], ['rug_leopard','new1b-06','호피 러그','rug',[3,2]],
 ['bed_cloud','new2-01','구름 침대','floor',[2,3]], ['bed_bunk','new2-02','핑크 이층 침대','floor',[2,3]], ['stool_vanity','new2-03','화장대 스툴','floor',[1,1]],
 ['chair_gaming','new2-04','핑크 게이밍 의자','floor',[1,1]], ['showcase_dessert','new2-05','디저트 쇼케이스','floor',[2,1]], ['fridge_retro','new2-06','레트로 미니 냉장고','floor',[1,1]],
 ['claw_machine','new2-07','인형 뽑기 기계','floor',[1,1]], ['arch_flower','new2-08','꽃 아치','floor',[2,1]], ['turntable','new2-09','턴테이블','floor',[1,1]],
 ['poster_magazine','new3-01','갸루 잡지 포스터','wall',[1,2]], ['frame_checker','new3-02','체커 액자','wall',[1,1]], ['shelf_ribbon','new3-03','리본 벽선반','wall',[2,1]],
 ['clock_heart_gold','new3-04','하트 벽시계 골드','wall',[1,1]], ['butterfly_wall','new3-05','나비 스티커 벽','wall',[2,2]],
];
fs.mkdirSync(dst, { recursive: true });
const items = [];
for (const [id, f, name, kind, cells] of L) {
  const p = PNG.sync.read(fs.readFileSync(`${src}/${f}.png`));
  const w = p.width >> 1, h = p.height >> 1, o = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0, a = 0;
    for (const [dx, dy] of [[0,0],[1,0],[0,1],[1,1]]) { const s = ((y*2+dy) * p.width + x*2+dx) * 4, al = p.data[s+3]; r += p.data[s]*al; g += p.data[s+1]*al; b += p.data[s+2]*al; a += al; }
    const d = (y * w + x) * 4; if (a) { o.data[d] = r / a; o.data[d+1] = g / a; o.data[d+2] = b / a; } o.data[d+3] = a / 4; }
  fs.writeFileSync(`${dst}/${id}.png`, PNG.sync.write(o));
  items.push({ id, name, kind, cells, file: `props/${id}.png`, w, h, anchor: [Math.round(w / 2), h - 4], src: `docs/art-ref/room/props/${f}.png` });
}
fs.writeFileSync(`${dst}/../props.json`, JSON.stringify({ version: 1, note: 'AI 소품 v1 (관리자팀). anchor = 바닥에 닿는 아래 가운데. 벽 소품은 벽면 기준. 원본은 docs/art-ref/room', items }, null, 1));
console.log(items.length, 'items');
