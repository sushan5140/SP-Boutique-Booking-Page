-- Review-only. Apply and test before deploying the multi-garment customer UI.
-- Existing booking rows, numbering, owner workflow and receipt recovery remain compatible.
begin;
create or replace function boutique_private.create_booking_batch(p jsonb,p_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); h bytea; rec boutique_private.booking_receipts%rowtype;
 item jsonb; common jsonb; one_result jsonb; ids jsonb:='[]'::jsonb; out_json jsonb;
 total_qty integer:=0; q integer;
begin
 if uid is null or not exists(select 1 from auth.users where id=uid) then raise exception 'Sign in first'; end if;
 if p_key is null or p is null or jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>256000 or jsonb_typeof(p->'items') is distinct from 'array' then raise exception 'Invalid garment list'; end if;
 if jsonb_array_length(p->'items') not between 2 and 20 then raise exception 'Choose 2 to 20 garment lines'; end if;
 for item in select value from jsonb_array_elements(p->'items') loop
  if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->'quantity') is distinct from 'number' or (item->>'quantity') !~ '^[0-9]{1,2}$' then raise exception 'Invalid garment quantity'; end if;
  q:=(item->>'quantity')::integer;
  if q not between 1 and 20 or total_qty+q>20 then raise exception 'Choose no more than 20 garments'; end if;
  total_qty:=total_qty+q;
 end loop;
 h:=pg_catalog.sha256(pg_catalog.convert_to(p::text,'UTF8'));
 insert into boutique_private.booking_receipts(actor_id,request_key,action_name,payload_digest)
 values(uid,p_key,'request',h) on conflict(actor_id,request_key) do nothing;
 select * into rec from boutique_private.booking_receipts where actor_id=uid and request_key=p_key for update;
 if rec.action_name<>'request' or rec.payload_digest<>h then raise exception 'Request key already used with different booking details'; end if;
 if rec.result is not null then return rec.result; end if;
 -- Serialize against all existing slot and booking mutations.
 perform 1 from public.booking_settings where id=1 for update;
 if not found then raise exception 'Booking settings unavailable'; end if;
 common:=jsonb_build_object('name',p->'name','phone',p->'phone','date',p->'date','language',coalesce(p->'language','"English"'::jsonb));
 for item in select value from jsonb_array_elements(p->'items') loop
  -- Explicit whitelist: an item cannot override contact or shared drop-off.
  one_result:=boutique_private.booking_action('request',common||jsonb_build_object(
   'service_id',item->'service_id','quantity',item->'quantity','design',coalesce(item->'design','{}'::jsonb),
   'measurement_mode',item->'measurement_mode','measurements',coalesce(item->'measurements','{}'::jsonb),
   'notes',coalesce(item->'notes','""'::jsonb)));
  if one_result->>'id' is null then raise exception 'Booking creation returned no ID'; end if;
  ids:=ids||jsonb_build_array(one_result->>'id');
 end loop;
 out_json:=jsonb_build_object('id',ids->>0,'ids',ids);
 update boutique_private.booking_receipts set result=out_json where actor_id=uid and request_key=p_key;
 return out_json;
end $$;
revoke all on function boutique_private.create_booking_batch(jsonb,uuid) from public,anon,authenticated;
grant execute on function boutique_private.create_booking_batch(jsonb,uuid) to authenticated;
create or replace function public.sp_create_booking_batch(p jsonb,p_key uuid)
returns jsonb language sql security invoker set search_path='' as $$select boutique_private.create_booking_batch(p,p_key)$$;
revoke all on function public.sp_create_booking_batch(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.sp_create_booking_batch(jsonb,uuid) to authenticated;
commit;
