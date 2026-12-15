-- Preserve existing pickup dates; allow approval and progression without an estimate.
alter table public.bookings drop constraint bookings_check2;
CREATE OR REPLACE FUNCTION boutique_private.booking_action(p_action text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); adm boolean; opened boolean; d date; s public.booking_slots%rowtype; b public.bookings%rowtype; used integer; qty integer; sid text; next_status text; due date; mid uuid; nowday date:=(now() at time zone 'Asia/Kolkata')::date; meas jsonb; mode text; nm text; ph text;
begin
 if uid is null or not exists(select 1 from auth.users where id=uid) then raise exception 'Sign in first'; end if;
 select exists(select 1 from public.admin_members where user_id=uid) into adm;
 if p_action not in ('request','customer_cancel') and not adm then raise exception 'Owner access required'; end if;
 -- Serialize every capacity-changing operation, including settings.
 select accepting_bookings into opened from public.booking_settings where id=1 for update;
 if p_action='settings' then
  update public.booking_settings set accepting_bookings=(p->>'open')::boolean where id=1;
  return jsonb_build_object('ok',true);
 elsif p_action='slot' then
  d:=(p->>'date')::date; qty:=(p->>'capacity')::integer;
  if d is null or d<nowday or d>nowday+29 or qty is null or qty<0 or qty>100 then raise exception 'Invalid date or capacity'; end if;
  select coalesce(sum(quantity),0) into used from public.bookings where dropoff_date=d and status in ('requested','confirmed','stitching','ready','delivered');
  if qty<used then raise exception 'Capacity cannot be below reserved garments'; end if;
  insert into public.booking_slots(slot_date,capacity,closed) values(d,qty,(p->>'closed')::boolean) on conflict(slot_date) do update set capacity=excluded.capacity,closed=excluded.closed;
  return jsonb_build_object('ok',true);
 elsif p_action in ('request','manual') then
  d:=(p->>'date')::date; qty:=(p->>'quantity')::integer; sid:=p->>'service_id'; nm:=btrim(p->>'name'); ph:=nullif(p->>'phone',''); mode:=p->>'measurement_mode'; meas:=coalesce(p->'measurements','{}'::jsonb);
  if d is null or d<nowday or d>nowday+29 or qty is null or qty<1 or qty>100 then raise exception 'Invalid date or quantity'; end if;
  if not exists(select 1 from public.services where id=sid and active) then raise exception 'Choose an active service'; end if;
  if nm is null or length(nm) not between 1 and 70 or (p_action='request' and ph is null) or (ph is not null and ph !~ '^[0-9]{10}$') then raise exception 'Enter valid contact details'; end if;
  if mode is null or mode not in ('enter','visit','reference') or jsonb_typeof(meas)<>'object' then raise exception 'Invalid measurements'; end if;
  if mode='enter' and meas='{}'::jsonb then raise exception 'Enter measurements or choose another method'; end if;
  if mode<>'enter' then meas:='{}'::jsonb; end if;
  if exists(select 1 from jsonb_each(meas) x where jsonb_typeof(x.value)<>'number' or case when jsonb_typeof(x.value)='number' then (x.value::text)::numeric not between 0 and 120 else false end) then raise exception 'Measurements must be between 0 and 120 inches'; end if;
  if p_action='request' and not opened then raise exception 'Bookings are paused'; end if;
  select * into s from public.booking_slots where slot_date=d for update;
  if not found or s.closed then raise exception 'Date unavailable'; end if;
  select coalesce(sum(quantity),0) into used from public.bookings where dropoff_date=d and status in ('requested','confirmed','stitching','ready','delivered');
  if used+qty>s.capacity then raise exception 'Not enough available slots'; end if;
  if p_action='request' then
   insert into public.customer_profiles(user_id,full_name,whatsapp,language) values(uid,nm,ph,coalesce(p->>'language','English')) on conflict(user_id) do update set full_name=excluded.full_name,whatsapp=excluded.whatsapp,language=excluded.language;
  end if;
  insert into public.bookings(customer_id,service_id,contact_name,whatsapp,quantity,dropoff_date,design_preferences,measurement_mode,measurements,notes)
  values(case when p_action='request' then uid else null end,sid,nm,ph,qty,d,coalesce(p->'design','{}'::jsonb),mode,meas,coalesce(p->>'notes','')) returning * into b;
  insert into public.booking_events(booking_id,actor_id,status) values(b.id,uid,b.status);
  return jsonb_build_object('id',b.id);
 elsif p_action in ('customer_cancel','approve','decline','cancel','advance','pickup','measure') then
  select * into b from public.bookings where id=(p->>'id')::uuid for update;
  if not found then raise exception 'Booking unavailable'; end if;
  if p_action='customer_cancel' and (b.customer_id is distinct from uid or b.status<>'requested' or b.dropoff_date<nowday) then raise exception 'Cancellation not permitted'; end if;
  if p_action='measure' then
   meas:=p->'measurements';
   if meas is null or jsonb_typeof(meas)<>'object' or exists(select 1 from jsonb_each(meas) x where jsonb_typeof(x.value)<>'number' or case when jsonb_typeof(x.value)='number' then (x.value::text)::numeric not between 0 and 120 else false end) then raise exception 'Invalid measurements'; end if;
   update public.bookings set measurements=meas,updated_at=now() where id=b.id;
   if b.customer_id is not null then insert into public.measurement_profiles(customer_id,service_id,measurements,verified) values(b.customer_id,b.service_id,meas,true) on conflict(customer_id,service_id) do update set measurements=excluded.measurements,verified=true,updated_at=now(); end if;
   return jsonb_build_object('id',b.id);
  end if;
  due:=b.pickup_date;
  if p_action='approve' and p ? 'due' then due:=nullif(p->>'due','')::date; elsif p_action='pickup' then due:=(p->>'due')::date; if due is null then raise exception 'Invalid pickup date'; end if; end if;
  if due is not null and due<b.dropoff_date then raise exception 'Invalid pickup date'; end if;
  next_status:=case p_action when 'customer_cancel' then 'cancelled' when 'cancel' then case when b.status='confirmed' then 'cancelled' end when 'decline' then case when b.status='requested' then 'declined' end when 'approve' then case when b.status='requested' then 'confirmed' end when 'advance' then case b.status when 'confirmed' then 'stitching' when 'stitching' then 'ready' when 'ready' then 'delivered' end when 'pickup' then case when b.status in ('confirmed','stitching','ready') then b.status end end;
  if next_status is null then raise exception 'Invalid status transition'; end if;
  update public.bookings set status=next_status,pickup_date=due,updated_at=now() where id=b.id;
  if next_status<>b.status then insert into public.booking_events(booking_id,actor_id,status) values(b.id,uid,next_status);end if;
  return jsonb_build_object('id',b.id,'status',next_status);
 end if;
 raise exception 'Unknown action';
end $function$;
