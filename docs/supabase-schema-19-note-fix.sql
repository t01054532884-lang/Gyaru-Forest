-- 18번 보정: note_write의 인자 이름 owner가 표 칸과 겹쳐 '모호함' 오류 → 제약 이름으로
create or replace function public.note_write(owner uuid, text text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text := left(trim(coalesce(note_write.text, '')), 20); nid bigint; o uuid := note_write.owner;
begin
  if auth.uid() is null then return jsonb_build_object('error', 'login'); end if;
  if o = auth.uid() or not are_friends(auth.uid(), o) or is_blocked_either(auth.uid(), o) then return jsonb_build_object('error', 'unavailable'); end if;
  if t = '' then return jsonb_build_object('error', 'bad'); end if;
  if text_private(t) then return jsonb_build_object('error', 'private'); end if;
  insert into home_notes as h (owner, author, text) values (o, auth.uid(), t)
  on conflict on constraint home_notes_owner_author_key do update set text = excluded.text, status = 'pending', at = now() returning h.id into nid;
  return jsonb_build_object('ok', true, 'id', nid);
end $$;
notify pgrst, 'reload schema';
