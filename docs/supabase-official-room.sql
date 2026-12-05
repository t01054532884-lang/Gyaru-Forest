-- 🎀 공식 운영자 '갸루' 계정 준비 (제작자 12/6: "운영자 계정이니까 모든 소품이나 돈도 다 열려 있어야 되고, 오류 확인용")
-- 운영자 = 점검·쇼케이스 계정: 코인 넉넉히, 모든 방 소품 5개씩, 상점 옷 전부, 나나 머리·피부·별 렌즈, 나나 쇼케이스 방(전체 공개)
-- ⚠️ 나나 세트 옷(crop·shorts·legwarmer·ribbon_brown·bear_bag)은 개발팀이 CLOTHES 에 등록한 뒤 지급 (지금 주면 옷장이 깨짐)
do $$
declare me uuid := '5759eec7-7c22-4530-91ee-d56643893dc3'; n int;
begin
  select coalesce(max((x->>'uid')::int), 0) into n from player_economy e, jsonb_array_elements(e.items) x where e.user_id = me;
  update player_economy set
    coins = 99999,
    body = '{"hair":"#ffe38a","skin":"#c98b5e","faceShape":"round","hairStyle":"twin"}'::jsonb,
    makeup = makeup || '{"lens":{"color":"#4aa3ff","shape":"star"}}'::jsonb,
    room_items = (select jsonb_object_agg(split_part(sku, ':', 2), 5) from catalog where sku like 'room:%'),
    items = items || (
      select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'uid', n + c.k, 'color', c.color) order by c.k), '[]'::jsonb)
      from (values ('heart_tee', 1, '#ffffff'), ('jersey', 2, '#ff7fbf'), ('pleats', 3, '#ff7fbf'), ('tutu', 4, '#ffb3d9'),
                   ('platform', 5, '#2b2230'), ('ribbon', 6, '#ff4fa0'), ('sunglasses', 7, '#2b2230'), ('tiara', 8, '#ffe38a')) c(id, k, color)
      where not exists (select 1 from jsonb_array_elements(items) x where x->>'id' = c.id)),
    next_uid = n + 9,
    updated_at = now()
  where user_id = me;
  insert into rooms (owner) values (me) on conflict do nothing;
  update rooms set layout = '{"v":2,"floor":"FLR_Tile_Pink","wallpaper":"WP_Pink_Plain","items":[{"uid":1,"flip":false,"id":"RUG_Zebra_A","kind":"furniture","x":3,"z":3},{"uid":2,"flip":false,"id":"RUG_Heart_A","kind":"furniture","x":1,"z":5},{"uid":3,"flip":false,"id":"RUG_Fur_A","kind":"furniture","x":5,"z":5},{"uid":4,"flip":false,"id":"FUR_Bed_Heart_A","kind":"furniture","x":0,"z":0},{"uid":5,"flip":false,"id":"FUR_Nightstand_A","kind":"furniture","x":3,"z":0},{"uid":6,"flip":false,"id":"FUR_Desk_Pink_A","kind":"furniture","x":5,"z":0},{"uid":7,"flip":false,"id":"FUR_Chair_Heart_A","kind":"furniture","x":5,"z":1},{"uid":8,"flip":false,"id":"FUR_Wardrobe_Heart_A","kind":"furniture","x":7,"z":0},{"uid":9,"flip":true,"id":"FUR_Plant_Monstera_A","kind":"furniture","x":7,"z":1},{"uid":10,"flip":true,"id":"FUR_Vanity_Hollywood_A","kind":"furniture","x":0,"z":5},{"uid":11,"flip":false,"id":"FUR_Mirror_Full_A","kind":"furniture","x":0,"z":4},{"uid":12,"flip":true,"id":"FUR_Rack_Clothes_A","kind":"furniture","x":7,"z":3},{"uid":13,"flip":false,"id":"FUR_Shelf_Cube_A","kind":"furniture","x":0,"z":7},{"uid":14,"flip":false,"id":"FUR_Bookshelf_Cube_A","kind":"furniture","x":1,"z":7},{"uid":15,"flip":false,"id":"FUR_Beanbag_A","kind":"furniture","x":5,"z":6},{"uid":16,"flip":false,"id":"FUR_Table_Cake_A","kind":"furniture","x":6,"z":6},{"uid":17,"flip":false,"id":"WALL_Neon_Heart_A","kind":"wall","wall":"back","u":0,"v":2},{"uid":18,"flip":false,"id":"WALL_Poster_Bobo_A","kind":"wall","wall":"back","u":2,"v":2},{"uid":19,"flip":false,"id":"WALL_Lamp_Pendant_A","kind":"wall","wall":"back","u":3,"v":2},{"uid":20,"flip":false,"id":"WALL_Neon_Star_A","kind":"wall","wall":"back","u":4,"v":3},{"uid":22,"flip":false,"id":"WALL_Clock_Heart_A","kind":"wall","wall":"back","u":7,"v":3},{"uid":23,"flip":false,"id":"WALL_FairyLights_A","kind":"wall","wall":"left","u":1,"v":3},{"uid":24,"flip":false,"id":"WALL_Ribbon_Big_A","kind":"wall","wall":"left","u":0,"v":1},{"uid":26,"flip":false,"id":"WALL_Frame_Leopard_A","kind":"wall","wall":"left","u":7,"v":1},{"uid":28,"flip":false,"id":"PROP_Bear_Plush_A","kind":"prop","on":4,"dx":2,"dz":1},{"uid":29,"flip":false,"id":"PROP_Jelly_Plush_A","kind":"prop","on":4,"dx":2,"dz":0},{"uid":30,"flip":false,"id":"PROP_Lamp_Heart_A","kind":"prop","on":5,"dx":0,"dz":0},{"uid":31,"flip":false,"id":"PROP_Laptop_Pink_A","kind":"prop","on":6,"dx":0,"dz":0},{"uid":32,"flip":false,"id":"PROP_JewelryBox_A","kind":"prop","on":6,"dx":1,"dz":0},{"uid":33,"flip":false,"id":"PROP_Perfume_Collection_A","kind":"prop","on":10,"dx":0,"dz":0},{"uid":34,"flip":false,"id":"PROP_Palette_A","kind":"prop","on":10,"dx":0,"dz":1},{"uid":35,"flip":false,"id":"PROP_Nail_Trio_A","kind":"prop","on":16,"dx":0,"dz":0},{"uid":36,"flip":false,"id":"SMALL_Bag_Shopping_A","kind":"furniture","x":4,"z":1},{"uid":37,"flip":false,"id":"SMALL_Heels_A","kind":"furniture","x":6,"z":7},{"uid":38,"flip":false,"id":"SMALL_Cushion_Heart_A","kind":"furniture","x":3,"z":4},{"uid":39,"flip":false,"id":"SMALL_Bag_Leopard_A","kind":"furniture","x":7,"z":5},{"uid":40,"flip":false,"id":"SMALL_Lipstick_Big_A","kind":"furniture","x":2,"z":6},{"uid":41,"flip":false,"id":"SMALL_Headphones_A","kind":"furniture","x":4,"z":6}]}'::jsonb, visibility = 'public', version = version + 1, updated_at = now(), last_active = now() where owner = me;
end $$;
select coins, body, jsonb_array_length(items) items, (select count(*) from jsonb_object_keys(room_items)) room_kinds from player_economy where user_id = '5759eec7-7c22-4530-91ee-d56643893dc3';

-- (d384e7e 뒤) 나나 세트 5벌 지급 + acc_colors 에 ribbon_brown (적용 완료 12/6)
update catalog_meta set value = value || '{"ribbon_brown":"#8a5533"}'::jsonb where key = 'acc_colors';
-- 공식 계정 items 에 crop·shorts(#8a5533)·legwarmer(#fff3c4)·ribbon_brown(#8a5533)·bear_bag 추가 → 옷장에서 입힘
