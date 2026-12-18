-- Retire the customer-facing measurement editor; preserve all existing records.
drop policy if exists "customer_insert_own_measurements" on public.measurement_profiles;
drop policy if exists "customer_update_own_measurements" on public.measurement_profiles;
revoke insert (customer_id,service_id,measurements,verified,updated_at),
       update (measurements,verified,updated_at)
on public.measurement_profiles from authenticated;
