# Authenticated staging browser regression tests

The suite runs against **a disposable Supabase staging project only**. It never connects to the production project. Tests are intentionally mutating and leave synthetic records for inspection. Do not reuse customer PII or production accounts.

## Setup
- Checkout `customer-ui-cleanup` and `owner-ui-cleanup` into separate local directories (for example, using git worktree).
- Create a disposable staging Supabase project with the B1/B4 schema, 33 services and all staged migrations (private photo bucket, booking numbers, bulk slots, idempotency). Enable password sign-in in staging and create three distinct dedicated test users: one with an admin_members record and two without one.
- In the review branch's `qa` directory run `npm install`, then `npx playwright install chromium`.
- Set SP_E2E_CUSTOMER_DIR and SP_E2E_OWNER_DIR to the two checkout paths. Set SP_E2E_STAGING_URL to the staging project URL and SP_E2E_PUBLISHABLE_KEY to its publishable key. Set SP_E2E_OWNER_EMAIL/PASSWORD, SP_E2E_CUSTOMER_EMAIL/PASSWORD, SP_E2E_SECOND_EMAIL/PASSWORD for test accounts. Set SP_E2E_ALLOW_MUTATIONS=YES_DISPOSABLE. Supply these as local environment variables or protected CI secrets, never commit them.
- Run `npm test`. The local servers substitute the staging project configuration in memory; no source or production deployment changes. Other third-party traffic is blocked except the pinned Supabase JS CDN.

## Scope
Actual browser controls and actual staging Supabase sessions, owner access denial, slot settings, booking review and submission, status transitions, cancellation, cross-customer isolation, same-key concurrent retries, mismatched payload rejection, and customer sign-out clearing. The suite is authored but has not been executed against staging yet. Password auth is a staging test mechanism; separately perform an interactive Google OAuth test for each portal. Photo upload/read permissions and bulk operation concurrency require additional staging verification. No traces, screenshots or recordings are captured.

A failed run must not be described as a passed end-to-end test. Do not merge or deploy until migration tests, browser QA and manual Google OAuth are complete.
