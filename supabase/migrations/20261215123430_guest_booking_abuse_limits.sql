-- Applies even to the legacy direct booking endpoint.
create or replace function boutique_private.guard_customer_booking_insert()
returns trigger language plpgsql security definer set search_path='' as $$
declare guest boolean; uid_pending bigint; phone_pending bigint; uid_recent bigint; phone_recent bigint;
begin
 if new.customer_id is null then return new; end if;
 if new.quantity is null or new.quantity not between 1 and 20 then raise exception 'Choose no more than 20 garments'; end if;
 select u.is_anonymous into guest from auth.users u where u.id=new.customer_id;
 if not found then raise exception 'Customer account unavailable'; end if;
 if not guest then return new; end if;
 perform 1 from public.booking_settings where id=1 for update;
 if not found then raise exception 'Booking settings unavailable'; end if;
 select coalesce(sum(b.quantity) filter(where b.status='requested' and b.dropoff_date >= (now() at time zone 'Asia/Kolkata')::date),0),
 coalesce(sum(b.quantity) filter(where b.created_at >= now()-interval '24 hours'),0)
 into uid_pending,uid_recent from public.bookings b where b.customer_id=new.customer_id;
 select coalesce(sum(b.quantity) filter(where b.status='requested' and b.dropoff_date >= (now() at time zone 'Asia/Kolkata')::date),0),
 coalesce(sum(b.quantity) filter(where b.created_at >= now()-interval '24 hours'),0)
 into phone_pending,phone_recent from public.bookings b where b.whatsapp=new.whatsapp and b.customer_id is not null;
 if uid_pending+new.quantity>20 or phone_pending+new.quantity>20 then raise exception 'Too many pending garments. Please contact the boutique.'; end if;
 if uid_recent+new.quantity>40 or phone_recent+new.quantity>40 then raise exception 'Daily booking limit reached. Please contact the boutique.'; end if;
 return new;
end $$;
revoke all on function boutique_private.guard_customer_booking_insert() from public,anon,authenticated;
drop trigger if exists sp_guard_customer_booking_insert on public.bookings;
create trigger sp_guard_customer_booking_insert before insert on public.bookings for each row execute function boutique_private.guard_customer_booking_insert();
