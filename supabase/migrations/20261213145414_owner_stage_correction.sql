-- Staged only: guarded status transitions and private correction audit.
begin;
alter table public.booking_events add column if not exists previous_status text;
create table if not exists boutique_private.status_corrections(
 event_id bigint primary key references public.booking_events(id) on delete cascade,
 reason text not null check(length(btrim(reason)) between 3 and 300)
);
alter table boutique_private.status_corrections enable row level security;
revoke all on boutique_private.status_corrections from public,anon,authenticated;
create or replace function boutique_private.change_order_stage(p_id uuid,p_expected text,p_expected_updated_at timestamptz,p_direction text,p_reason text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); b public.bookings%rowtype; target text; eid bigint;
begin
 if uid is null or not exists(select 1 from public.admin_members where user_id=uid) then raise exception 'Owner access required'; end if;
 perform 1 from public.booking_settings where id=1 for update;
 if not found then raise exception 'Booking settings unavailable'; end if;
 select * into b from public.bookings where id=p_id for update;
 if not found then raise exception 'Booking unavailable'; end if;
 if b.status is distinct from p_expected or b.updated_at is distinct from p_expected_updated_at then raise exception 'Order changed. Refresh before changing status'; end if;
 if p_direction='forward' then
  return boutique_private.booking_action('advance',jsonb_build_object('id',p_id));
 elsif p_direction='back' then
  target:=case b.status when 'stitching' then 'confirmed' when 'ready' then 'stitching' when 'delivered' then 'ready' end;
  if target is null or p_reason is null or length(btrim(p_reason)) not between 3 and 300 then raise exception 'Only one-step progress corrections with a reason are allowed'; end if;
  -- All of these states reserve capacity identically; do not reopen cancelled/declined bookings.
  update public.bookings set status=target,updated_at=now() where id=p_id;
  insert into public.booking_events(booking_id,actor_id,status,previous_status) values(p_id,uid,target,b.status) returning id into eid;
  insert into boutique_private.status_corrections(event_id,reason) values(eid,btrim(p_reason));
  return jsonb_build_object('id',p_id,'status',target);
 end if;
 raise exception 'Invalid direction';
end $$;
revoke all on function boutique_private.change_order_stage(uuid,text,timestamptz,text,text) from public,anon,authenticated;
grant execute on function boutique_private.change_order_stage(uuid,text,timestamptz,text,text) to authenticated;
create or replace function public.sp_change_order_stage(p_id uuid,p_expected text,p_expected_updated_at timestamptz,p_direction text,p_reason text default null)
returns jsonb language sql security invoker set search_path='' as $$select boutique_private.change_order_stage(p_id,p_expected,p_expected_updated_at,p_direction,p_reason)$$;
revoke all on function public.sp_change_order_stage(uuid,text,timestamptz,text,text) from public,anon,authenticated;
grant execute on function public.sp_change_order_stage(uuid,text,timestamptz,text,text) to authenticated;
create or replace function boutique_private.owner_correction_reasons(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.admin_members where user_id=auth.uid()) then raise exception 'Owner access required'; end if;
 return coalesce((select jsonb_object_agg(e.id::text,c.reason) from public.booking_events e join boutique_private.status_corrections c on c.event_id=e.id where e.booking_id=p_id),'{}'::jsonb);
end $$;
revoke all on function boutique_private.owner_correction_reasons(uuid) from public,anon,authenticated;
grant execute on function boutique_private.owner_correction_reasons(uuid) to authenticated;
create or replace function public.sp_owner_correction_reasons(p_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$select boutique_private.owner_correction_reasons(p_id)$$;
revoke all on function public.sp_owner_correction_reasons(uuid) from public,anon,authenticated;
grant execute on function public.sp_owner_correction_reasons(uuid) to authenticated;
commit;
