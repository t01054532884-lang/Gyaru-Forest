-- ✅ A) 코인 상품 · B) 루비 상품 모두 운영 서버에 적용됨 (B = 관리자팀 12/23, 적용 전 함수 = schema-64 와 같음 확인)
-- schema-67 (초안 · 개발 1팀 12/18 · 관리자팀 검토 뒤 적용): 🐾 기획 49 7-2 겨울 퍼 묶음 (U3 코인 상품 · U4 루비 상품표)
-- 그림 ada4156 (그림 세션) · paperdoll 등록 3팀 · 화면 등록 1팀 (src/avatar.js CLOTHES · src/clothColors.js)
-- 가격 = 기획 49 4장 표 (제안값 — 바뀌면 avatar.js 와 이 파일을 같이 고침) · 판매 기간(갸루 윈터 줄 12/20~2/28)은 화면이 거름, 서버는 기간을 안 봄
-- 레그워머 일반판·헌팅캡·볼레로·클러치는 시즌 뒤에도 팜 (49번 7장: 시즌 한정은 롱 퍼 럭스·세트 C 만)
--
-- ⚠️ 나눠서 적용해 주세요
--   A) 코인 상품 — 이 옷이 들어간 앱(웹·토스·iOS)이 나간 뒤 (옛 앱은 모르는 옷 = 가방에서 안 보임)
--   B) 루비 상품 — 47번 일정대로 옷 루비 1.0.4 때. 그 전엔 화면도 숨김 (fur_warmer_lux = hidden, 세트 C 카드 없음)
-- 선행: schema-04(catalog) · 53(cloth_colors · eco_buy 색 검사) · 50(_ruby_spend) · 64(ruby_shop · ruby_shop_buy)
-- 색: 기존 팔레트 hex 만 씀 (브라운 #8a5533 · 베이지 #e8d5b5 · 블랙 #2b2230 · 화이트 #ffffff) → eco_color 안 고침
-- 확인: node server/tools/check-cloth-colors.mjs (schema-53 + 이 파일 덧붙임 = src/clothColors.js)

-- ════════ A) 코인 상품 (U3) ════════
insert into public.catalog (sku, kind, price) values
  ('cloth:fur_warmer', 'buy', 150),
  ('cloth:leopard_trapper', 'buy', 140),
  ('cloth:fur_bolero', 'buy', 170),
  ('cloth:fur_clutch', 'buy', 140)
on conflict (sku) do update set kind = excluded.kind, price = excluded.price;

-- 팔 수 있는 색 (cloth_colors 에 덧붙임 — 다른 옷 값은 그대로)
update public.catalog_meta set value = value || '{"fur_warmer":["#8a5533","#e8d5b5","#2b2230","#ffffff"],"fur_bolero":["#8a5533","#e8d5b5","#2b2230","#ffffff"],"fur_clutch":["#8a5533","#e8d5b5","#2b2230","#ffffff"]}'::jsonb
  where key = 'cloth_colors';

-- ════════ B) 루비 상품 (U4 · 1.0.4) ════════
-- 롱 퍼 럭스 💎20 (옷 1벌) · 세트 C 💎30 = 롱 퍼 럭스 + 호피 퍼 헌팅캡 + 퍼 클러치(브라운). 롱 퍼 럭스·헌팅캡은 색 고정 = #ffffff 로 저장 (코인 옷과 같은 규칙)
-- 🧮 기획 49 7-3 (b93eb1e): 세트는 옷마다 몫 — 럭스 💎20 · 헌팅캡 💎5 · 클러치 브라운 💎5 (합 30 = ruby_shop 'set:winter_fur')
--    낼 값 = 아직 없는 옷 몫의 합 · 0 이면 owned · ruby_shop 의 세트 값(30)은 '파는 중' 표시·화면 값으로만 씀
--    확인: node server/tools/check-ruby-sets.mjs (몫 합 = 세트 값 · src/rubySets.js 와 같음)
-- ruby_shop 은 다른 상품 값을 지우지 않게 덧붙임
update public.catalog_meta set value = value || '{"cloth:fur_warmer_lux":20,"set:winter_fur":30}'::jsonb where key = 'ruby_shop';
insert into public.catalog_meta (key, value) values
  ('ruby_sets', '{"winter_fur":[{"id":"fur_warmer_lux","color":"#ffffff","ruby":20},{"id":"leopard_trapper","color":"#ffffff","ruby":5},{"id":"fur_clutch","color":"#8a5533","ruby":5}]}'::jsonb)
on conflict (key) do update set value = excluded.value;

-- ruby_shop_buy: schema-64 그대로 + 'set:<id>' 칸 (위 ruby_sets). 다른 칸(room·cloth·bubble)은 한 글자도 안 바뀜
create or replace function public.ruby_shop_buy(sku text, color text default null, pattern text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r player_economy; v_ruby integer; v_res jsonb; v_item jsonb := null; v_cid text; v_code text;
        v_allowed jsonb; v_col text; v_pat text := nullif(pattern, ''); v_acc text;
        v_set jsonb; v_add jsonb := '[]'::jsonb; v_e jsonb; v_uid bigint; v_sum integer := 0;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if sku is null or sku !~ '^(room|cloth|bubble|set):[A-Za-z0-9_]{1,60}$' then return jsonb_build_object('error', 'not_for_sale'); end if;
  select (cm.value ->> sku)::int into v_ruby from catalog_meta cm where cm.key = 'ruby_shop';
  if v_ruby is null or v_ruby <= 0 then return jsonb_build_object('error', 'not_for_sale'); end if;
  if sku like 'bubble:%' then return jsonb_build_object('error', 'not_ready'); end if;
  if v_pat is not null and sku not like 'cloth:%' then return jsonb_build_object('error', 'pattern'); end if;
  r := eco_row(); -- 행 잠금
  -- 🎁 49번 세트 (set:<id>): catalog_meta 'ruby_sets' 의 옷들을 한 번에 — 이미 가진 옷(같은 id·색, 무늬 없음)은 빼고 줌 · 다 가졌으면 owned
  --    값 = 없는 옷의 몫(ruby) 합 (기획 49 7-3) · 화면이 본 값보다 서버 값이 싸질 수만 있음(그 사이 옷을 얻음) → 그대로 진행, spent 로 실제 쓴 값을 돌려줌
  if sku like 'set:%' then
    if v_pat is not null or nullif(color, '') is not null then return jsonb_build_object('error', 'pattern'); end if;
    v_set := (select value -> substr(sku, 5) from catalog_meta where key = 'ruby_sets');
    if v_set is null or jsonb_typeof(v_set) <> 'array' or jsonb_array_length(v_set) = 0 then return jsonb_build_object('error', 'not_for_sale'); end if;
    v_uid := r.next_uid;
    for v_e in select e from jsonb_array_elements(v_set) e loop
      v_col := lower(coalesce(v_e ->> 'color', '#ffffff'));
      if not exists (select 1 from jsonb_array_elements(r.items) i where i->>'id' = v_e->>'id' and lower(i->>'color') = v_col and coalesce(i->>'pattern', '') = '') then
        if coalesce((v_e ->> 'ruby')::int, -1) < 0 then return jsonb_build_object('error', 'not_for_sale'); end if; -- 몫이 빠진 표 = 팔지 않음
        v_add := v_add || jsonb_build_array(jsonb_build_object('uid', v_uid, 'id', v_e->>'id', 'color', v_col));
        v_sum := v_sum + (v_e ->> 'ruby')::int;
        v_uid := v_uid + 1;
      end if;
    end loop;
    if jsonb_array_length(v_add) = 0 then return jsonb_build_object('error', 'owned'); end if;
    v_res := _ruby_spend(auth.uid(), v_sum, sku);
    if v_res ? 'error' then return v_res; end if;
    update player_economy set items = items || v_add, next_uid = v_uid, updated_at = now() where user_id = auth.uid();
    insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), sku || ':ruby:' || v_sum, jsonb_array_length(v_add), 0);
    return jsonb_build_object('ok', true, 'ruby', v_res -> 'ruby', 'items', v_add, 'spent', v_sum);
  end if;
  if sku like 'cloth:%' then
    v_cid := substr(sku, 7);
    if v_pat is not null then
      v_allowed := (select value -> v_cid from catalog_meta where key = 'cloth_patterns');
      if v_allowed is null or not exists (select 1 from jsonb_array_elements_text(v_allowed) a where a = v_pat) then
        return jsonb_build_object('error', 'pattern');
      end if;
      if exists (select 1 from jsonb_array_elements(r.items) e where e->>'id' = v_cid and e->>'pattern' = v_pat) then
        return jsonb_build_object('error', 'owned');
      end if;
      v_item := jsonb_build_object('uid', r.next_uid, 'id', v_cid, 'color', '#ffffff', 'pattern', v_pat);
    else
      v_acc := (select value ->> v_cid from catalog_meta where key = 'acc_colors');
      v_col := coalesce(v_acc, eco_color(color, '#ffffff'));
      v_allowed := (select value -> v_cid from catalog_meta where key = 'cloth_colors');
      if v_acc is null and v_allowed is not null
         and not exists (select 1 from jsonb_array_elements_text(v_allowed) a where lower(a) = v_col) then
        return jsonb_build_object('error', 'color');
      end if;
      if exists (select 1 from jsonb_array_elements(r.items) e where e->>'id' = v_cid and lower(e->>'color') = v_col and coalesce(e->>'pattern', '') = '') then
        return jsonb_build_object('error', 'owned');
      end if;
      v_item := jsonb_build_object('uid', r.next_uid, 'id', v_cid, 'color', v_col);
    end if;
  end if;
  v_res := _ruby_spend(auth.uid(), v_ruby, sku || coalesce(':' || v_pat, ''));
  if v_res ? 'error' then return v_res; end if;
  if v_cid is not null then
    update player_economy set items = items || jsonb_build_array(v_item), next_uid = next_uid + 1, updated_at = now() where user_id = auth.uid();
  else
    v_code := substr(sku, 6);
    update player_economy set room_items = room_items || jsonb_build_object(v_code, coalesce((room_items ->> v_code)::int, 0) + 1), updated_at = now()
      where user_id = auth.uid();
    v_item := jsonb_build_object('room', v_code, 'owned', coalesce((r.room_items ->> v_code)::int, 0) + 1);
  end if;
  insert into eco_log (user_id, sku, qty, delta) values (auth.uid(), sku || coalesce(':' || v_pat, '') || ':ruby', 1, 0);
  return jsonb_build_object('ok', true, 'ruby', v_res -> 'ruby', 'item', v_item);
end $$;

-- 권한 (schema-64 와 같음 — create or replace 라 그대로 남지만 한 번 더)
revoke execute on function public.ruby_shop_buy(text, text, text) from public, anon;
grant execute on function public.ruby_shop_buy(text, text, text) to authenticated;
