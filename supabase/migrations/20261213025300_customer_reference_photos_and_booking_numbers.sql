-- Review-only migration. Do not apply until staging security tests pass.
begin;
alter table public.bookings add column if not exists booking_number bigint generated always as identity (start with 100001);
create unique index if not exists bookings_booking_number_unique on public.bookings(booking_number);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('sp-booking-references','sp-booking-references',false,5242880,array['image/jpeg']::text[])
on conflict (id) do nothing;
-- Never reuse an accidentally public or incorrectly configured bucket.
do $$
begin
 if not exists(select 1 from storage.buckets where id='sp-booking-references' and public=false and file_size_limit=5242880 and allowed_mime_types=array['image/jpeg']::text[]) then
  raise exception 'Reference bucket configuration mismatch';
 end if;
end $$;
drop policy if exists sp_reference_read on storage.objects;
create policy sp_reference_read on storage.objects for select to authenticated using (
 bucket_id='sp-booking-references' and
 exists(select 1 from public.bookings b where b.customer_id is not null
  and storage.objects.name=b.customer_id::text||'/'||b.id::text||'/reference.jpg'
  and (b.customer_id=(select auth.uid()) or exists(select 1 from public.admin_members a where a.user_id=(select auth.uid()))))
);
drop policy if exists sp_reference_insert on storage.objects;
create policy sp_reference_insert on storage.objects for insert to authenticated with check (
 bucket_id='sp-booking-references' and
 exists(select 1 from public.bookings b where b.customer_id=(select auth.uid())
  and b.status in ('requested','confirmed','stitching','ready')
  and storage.objects.name=b.customer_id::text||'/'||b.id::text||'/reference.jpg')
);
drop policy if exists sp_reference_update on storage.objects;
create policy sp_reference_update on storage.objects for update to authenticated using (
 bucket_id='sp-booking-references' and
 exists(select 1 from public.bookings b where b.customer_id=(select auth.uid())
  and b.status in ('requested','confirmed','stitching','ready')
  and storage.objects.name=b.customer_id::text||'/'||b.id::text||'/reference.jpg')
) with check (
 bucket_id='sp-booking-references' and
 exists(select 1 from public.bookings b where b.customer_id=(select auth.uid())
  and b.status in ('requested','confirmed','stitching','ready')
  and storage.objects.name=b.customer_id::text||'/'||b.id::text||'/reference.jpg')
);
commit;
