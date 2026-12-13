-- STAGED ONLY: apply after isolated concurrency, authorization and rollback tests.
begin;
create table if not exists boutique_private.booking_receipts(
 actor_id uuid not null references auth.users(id) on delete cascade,
 request_key uuid not null,
 action_name text not null check(action_name in ('request','manual')),
 payload_digest bytea not null,
 result jsonb,
 created_at timestamptz not null default now(),
 primary key(actor_id,request_key)
);
alter table boutique_private.booking_receipts enable row level security;
revoke all on boutique_private.booking_receipts from public,anon,authenticated;
create or replace function boutique_private.create_booking_once(p_action text,p jsonb,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); h bytea; rec boutique_private.booking_receipts%rowtype; out_json jsonb;
begin
 if uid is null or not exists(select 1 from auth.users where id=uid) then raise exception 'Sign in first'; end if;
 if p_action is null or p_action not in ('request','manual') or p_key is null or p is null or jsonb_typeof(p)<>'object' or octet_length(p::text)>32000 then raise exception 'Invalid booking request'; end if;
 if p_action='manual' and not exists(select 1 from public.admin_members where user_id=uid) then raise exception 'Owner access required'; end if;
 h:=pg_catalog.sha256(pg_catalog.convert_to(p::text,'UTF8'));
 insert into boutique_private.booking_receipts(actor_id,request_key,action_name,payload_digest)
 values(uid,p_key,p_action,h) on conflict(actor_id,request_key) do nothing;
 select * into rec from boutique_private.booking_receipts where actor_id=uid and request_key=p_key for update;
 if rec.action_name<>p_action or rec.payload_digest<>h then raise exception 'Request key already used with different booking details'; end if;
 if rec.result is not null then return rec.result; end if;
 out_json:=boutique_private.booking_action(p_action,p);
 if out_json->>'id' is null then raise exception 'Booking creation returned no ID'; end if;
 update boutique_private.booking_receipts set result=out_json where actor_id=uid and request_key=p_key;
 return out_json;
end $$;
revoke all on function boutique_private.create_booking_once(text,jsonb,uuid) from public,anon,authenticated;
grant execute on function boutique_private.create_booking_once(text,jsonb,uuid) to authenticated;
create or replace function public.sp_create_booking_once(p_action text,p jsonb,p_key uuid)
returns jsonb language sql security invoker set search_path='' as $$select boutique_private.create_booking_once(p_action,p,p_key)$$;
revoke all on function public.sp_create_booking_once(text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.sp_create_booking_once(text,jsonb,uuid) to authenticated;
create or replace function boutique_private.booking_receipt(p_key uuid)
returns jsonb language sql stable security definer set search_path='' as $$
select result from boutique_private.booking_receipts where actor_id=auth.uid() and request_key=p_key
and (action_name='request' or exists(select 1 from public.admin_members where user_id=auth.uid()))
$$;
revoke all on function boutique_private.booking_receipt(uuid) from public,anon,authenticated;
grant execute on function boutique_private.booking_receipt(uuid) to authenticated;
create or replace function public.sp_booking_receipt(p_key uuid)
returns jsonb language sql stable security invoker set search_path='' as $$select boutique_private.booking_receipt(p_key)$$;
revoke all on function public.sp_booking_receipt(uuid) from public,anon,authenticated;
grant execute on function public.sp_booking_receipt(uuid) to authenticated;
commit;
