# Multi-garment customer booking — review branch

A single drop-off can contain several garment/service lines, including repeat services with different designs. Each line has its own quantity, design preferences, measurements, notes, and independent order number. Capacity is based on the combined number of garments (maximum 20 across all lines, consistent with the original customer quantity limit).

One line continues to use sp_create_booking_once. Two or more lines use sp_create_booking_batch with the same request-key/receipt recovery mechanism. The staged SQL reuses the existing booking action and transaction lock; an invalid or over-capacity line rolls back the entire batch. Owner order rows and existing per-order workflows remain compatible. After successful multi-line submission, the customer sees My orders, rather than opening only the first line.

## Release gate (not deployed)
- Apply supabase/migrations/20261215105813_customer_multi_garment.sql in a disposable database and verify successful mixed services, same-key replay, changed-payload rejection, anonymous denial, cross-customer receipt denial, over-capacity rollback and concurrent batches competing for the last slots.
- Browser test: select 2 blouses and 1 kurthi, confirm 3 slots required, remove/adjust line quantities, navigate between independent design/measurement editors, back/continue, save and restore a Google sign-in draft, submit once and see both independent references in customer/owner portals.
- Test single garment compatibility, a same-service second line, removal of unavailable service, 20-garment limit, English/Telugu, mobile layout, failure/retry and account switching.
- Source checks passed 17 assertions and combined JavaScript syntax. New SQL and authenticated browser execution remain unverified. Do not promote before these gates pass.

No Vercel API calls, production deployment, live database migrations or production data changes were performed for this feature. Changes are isolated from the customer-ui-cleanup and production branches.
