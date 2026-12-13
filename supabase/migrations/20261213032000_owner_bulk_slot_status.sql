-- Staged migration: apply only after isolated database testing.
begin;
create or replace function boutique_private.bulk_slot_status(p_dates date[],p_closed boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); today date:=(now() at time zone 'Asia/Kolkata')::date; d date; n int; cap int;
begin
 if uid is null or not exists(select 1 from public.admin_members where user_id=uid) then raise exception 'Owner access required'; end if;
 if p_closed is null or coalesce(cardinality(p_dates),0) not between 1 and 30 or exists(select 1 from unnest(p_dates) as x(v) where v is null or v<today or v>today+29) then raise exception 'Choose valid dates within the next 30 days'; end if;
 -- Same lock as existing booking_action; never overwrite garment limits.
 perform 1 from public.booking_settings where id=1 for update;
 if not found then raise exception 'Booking settings unavailable'; end if;
 for d in select distinct v from unnest(p_dates) as x(v) order by v loop
  if not p_closed then
   select capacity into cap from public.booking_slots where slot_date=d;
   if not found or cap=0 then raise exception 'Set a positive capacity for % before opening it',d; end if;
  end if;
  insert into public.booking_slots(slot_date,capacity,closed) values(d,0,p_closed)
  on conflict(slot_date) do update set closed=excluded.closed;
 end loop;
 select count(distinct v) into n from unnest(p_dates) as x(v);
 return jsonb_build_object('updated',n,'closed',p_closed);
end $$;
revoke all on function boutique_private.bulk_slot_status(date[],boolean) from public,anon,authenticated;
grant execute on function boutique_private.bulk_slot_status(date[],boolean) to authenticated;
create or replace function public.sp_bulk_slot_status(p_dates date[],p_closed boolean)
returns jsonb language sql security invoker set search_path='' as $$ select boutique_private.bulk_slot_status(p_dates,p_closed) $$;
revoke all on function public.sp_bulk_slot_status(date[],boolean) from public,anon,authenticated;
grant execute on function public.sp_bulk_slot_status(date[],boolean) to authenticated;
commit;
