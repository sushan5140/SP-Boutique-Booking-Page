-- Staged only. All selected capacity edits succeed together or roll back.
begin;
create or replace function boutique_private.save_slot_batch(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); today date:=(now() at time zone 'Asia/Kolkata')::date;
 r jsonb; d date; n int; c boolean; old_n int; old_c boolean; count_rows int;
begin
 if uid is null or not exists(select 1 from public.admin_members where user_id=uid) then raise exception 'Owner access required'; end if;
 if p_rows is null or jsonb_typeof(p_rows)<>'array' then raise exception 'Invalid capacity changes'; end if;
 count_rows:=jsonb_array_length(p_rows);
 if count_rows not between 1 and 30 or octet_length(p_rows::text)>12000 then raise exception 'Choose 1 to 30 dates'; end if;
 if (select count(distinct x->>'date') from jsonb_array_elements(p_rows) x)<>count_rows then raise exception 'Duplicate or missing dates'; end if;
 perform 1 from public.booking_settings where id=1 for update;
 if not found then raise exception 'Booking settings unavailable'; end if;
 for r in select value from jsonb_array_elements(p_rows) order by value->>'date' loop
  if jsonb_typeof(r->'capacity') is distinct from 'number' or jsonb_typeof(r->'closed') is distinct from 'boolean' or jsonb_typeof(r->'expected_capacity') is distinct from 'number' or jsonb_typeof(r->'expected_closed') is distinct from 'boolean' then raise exception 'Invalid capacity fields'; end if;
  d:=(r->>'date')::date; n:=(r->>'capacity')::int; c:=(r->>'closed')::boolean;
  if d is null or d<today or d>today+29 or n not between 0 and 100 or (n=0 and not c) then raise exception 'Invalid capacity or date'; end if;
  select capacity,closed into old_n,old_c from public.booking_slots where slot_date=d;
  if not found then old_n:=0; old_c:=true; end if;
  if old_n<>(r->>'expected_capacity')::int or old_c<>(r->>'expected_closed')::boolean then raise exception 'Capacity changed for %. Refresh and review before saving',d; end if;
  -- Reuse existing atomic validation and reservation protection.
  perform boutique_private.booking_action('slot',jsonb_build_object('date',d,'capacity',n,'closed',c));
 end loop;
 return jsonb_build_object('updated',count_rows);
end $$;
revoke all on function boutique_private.save_slot_batch(jsonb) from public,anon,authenticated;
grant execute on function boutique_private.save_slot_batch(jsonb) to authenticated;
create or replace function public.sp_save_slot_batch(p_rows jsonb)
returns jsonb language sql security invoker set search_path='' as $$select boutique_private.save_slot_batch(p_rows)$$;
revoke all on function public.sp_save_slot_batch(jsonb) from public,anon,authenticated;
grant execute on function public.sp_save_slot_batch(jsonb) to authenticated;
commit;
