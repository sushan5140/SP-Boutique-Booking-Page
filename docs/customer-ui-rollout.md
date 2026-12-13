# Customer UI rollout — changes 9–14

**Review branch only.** This migration has not been applied to the live Supabase project.

## Deployment prerequisites
1. Inspect existing storage.objects policies for overly broad permissions. Postgres permissive policies are OR-combined. Test in an isolated Supabase environment; do not weaken booking RLS.
2. Apply the staged migration only after approval. Existing booking UUIDs remain primary keys and RPC identifiers. booking_number is a database-assigned identity with a unique index; sequence gaps are normal. The customer portal falls back to a shortened UUID display reference until the migration is applied; full UUID remains copyable. The shortened display reference is not guaranteed unique.
3. Owner workspace integration: load booking_number and customer_id, display SP- followed by booking_number padded to six digits (fallback to UUID), and add a private reference photo viewer to order details. Use the authorized owner's existing Supabase client: storage.from('sp-booking-references').createSignedUrl(customer_id + '/' + booking.id + '/reference.jpg', 60). Do not use public URLs. Never make owner access dependent on a display number.
4. Browser QA: authenticated customer creates a request, uploads a JPEG/PNG/WebP <=5 MB from order details; app resizes/re-encodes JPEG to max 1600 px. Reopen order and verify photo. Test replacement. Verify owner can read, second customer and anonymous cannot read or write, completed/cancelled orders reject writes. Verify no object can be written before a real booking exists.
5. Test booking numbers on existing and new records, the actual PostgREST RPC after migration, and two simultaneous bookings. Confirm unique IDs and no booking disruption.
6. Test English/Telugu switch on all five steps and across OAuth, with all 33 service values unchanged. Browser-native validation and backend error messages may fall back to English. Customer-authored design notes and names remain unchanged.
7. Test mobile widths, navigation, keyboard focus, review, back navigation, and successful/failed submission. Check that photo file selection survives background order refresh and sign-out clears access.
8. Only after tests pass, merge and deploy the approved customer and owner changes.

## Photo design
One optional reference photo per existing booking, replaced by its owner only while active; no photo is needed to submit a booking. Files are not stored in localStorage or the booking JSON. Private bucket, per-booking path, short-lived signed URLs. A retention/deletion policy and owner-side viewer should be finalized before production launch. The original boutique website contains external reference imagery, not verified photographs of its own work, so no stock photograph is represented as actual boutique work.
