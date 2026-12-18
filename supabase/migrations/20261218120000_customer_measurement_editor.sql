-- Permit customers (including anonymous authenticated guests) to save only their own
-- unverified measurements. Existing owner read policy is unchanged.
alter table public.measurement_profiles enable row level security;
grant insert (customer_id,service_id,measurements,verified,updated_at),
      update (measurements,verified,updated_at)
on public.measurement_profiles to authenticated;
create policy "customer_insert_own_measurements"
on public.measurement_profiles for insert to authenticated
with check (
  customer_id = (select auth.uid()) and verified is false
  and exists (select 1 from public.services s where s.id=service_id and s.active and s.requires_measurements)
  and jsonb_typeof(measurements)='object' and measurements <> '{}'::jsonb
  and (measurements - array['Chest','Waist','Hip','Shoulder','Blouse length','Front neck depth','Back neck depth','Sleeve length','Armhole','Garment length','Bottom length','Relevant length','Relevant circumference'])='{}'::jsonb
  and not jsonb_path_exists(measurements, '$.* ? (@.type() != "number" || @ < 0.25 || @ > 120)')
);
create policy "customer_update_own_measurements"
on public.measurement_profiles for update to authenticated
using (customer_id=(select auth.uid()))
with check (
  customer_id = (select auth.uid()) and verified is false
  and exists (select 1 from public.services s where s.id=service_id and s.active and s.requires_measurements)
  and jsonb_typeof(measurements)='object' and measurements <> '{}'::jsonb
  and (measurements - array['Chest','Waist','Hip','Shoulder','Blouse length','Front neck depth','Back neck depth','Sleeve length','Armhole','Garment length','Bottom length','Relevant length','Relevant circumference'])='{}'::jsonb
  and not jsonb_path_exists(measurements, '$.* ? (@.type() != "number" || @ < 0.25 || @ > 120)')
);
