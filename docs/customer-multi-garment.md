# Multi-garment customer booking — review branch

The customer booking wizard has four steps: Garment → Date → Contact → Review. The design and measurements page was removed at the owner's request. New booking payloads use measurement_mode='visit', empty measurements/design preferences and notes. Design and measurements will be discussed at fabric drop-off. Existing order history, owner measurements and post-booking reference-photo uploads remain supported. Old OAuth drafts restore garment/date/contact fields but omit removed design inputs.

A single drop-off may contain multiple service lines. Each receives its own quantity and booking number. Combined capacity limit: 20 garments. Single-line checkout retains the existing RPC; multi-line checkout uses the staged atomic batch RPC and shared request receipt mechanism. No partially saved batch should survive an error.

## Release gate
- Apply and test supabase/migrations/20261215105813_customer_multi_garment.sql in a disposable database: mixed services, replay, changed payload, authorization, capacity rollback and concurrent last-slot batches.
- Verify four-step customer wizard, combined capacity, single/multiple services, back/continue, OAuth draft migration, English/Telugu, mobile, and single submission with independent references. Update the shared staging suite as needed when pairing with the owner review branch.
- Actual authenticated browser and new migration execution remain pending.

GitHub only; no Vercel or live database changes.
