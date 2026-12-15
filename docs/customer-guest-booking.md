# CAPTCHA-free guest booking — security review

## Behavior
The customer can browse without an account. A Supabase anonymous identity is created only on an explicit booking request; the same browser can reopen My Orders using the persistent session. Existing authenticated sessions remain valid. Customer Google sign-in, sign-out and linking controls are removed; Google provider must remain enabled for owner access. No cross-device recovery or merge is offered. Previous Google customers whose session is lost need a separately designed recovery process. Clearing browser data, incognito expiry, revocation or a new device can lose guest access. A WhatsApp number is not verified and is never an access credential.

## Server safeguards (installed on production 2026-12-15)
- All customer inserts are capped at 20 garments per line, even through legacy booking RPCs.
- Anonymous accounts have a 20-garment pending-request cap and a 40-garment rolling 24-hour request cap, enforced independently by authenticated customer ID and entered phone number. Cancelled/declined requests count toward the rolling cap. Owner manual bookings are exempt.
- Existing capacity locks and idempotency receipts continue to apply. Batch violations roll back all lines.
- Existing RLS scopes customers, bookings, events, measurements and photos by identity; owner privileges require admin membership.
- No CAPTCHA dependency. These limits reduce abuse but cannot establish that visitors are human or prevent distributed bots using new identities and numbers. Phone quotas may also affect people sharing a number.

## Release gates
1. Confirm in Supabase Auth dashboard: anonymous sign-ins enabled, Google provider enabled (owner depends on it); manual identity linking is not required for guest-only customer flow. CAPTCHA disabled as selected by owner. Review auth rate limits: start with 5 anonymous signups per hour per IP, adjust for shared networks. Actual dashboard values not verified or changed by agent.
2. Deploy customer branch only. Database trigger already installed; existing bookings preserved. No owner deployment required.
3. Real device check: guest checkout with two services, owner acceptance, close/reopen browser, status refresh, invalid/expired session and retry. Confirm rate limit behavior. Real provider/browser end-to-end testing remains pending.
4. Monitor anonymous signup volume and pending bookings; if abuse emerges, temporarily disable anonymous signup or enable stronger bot protection. Do not delete anonymous accounts with bookings.

## Evidence
Two rollback-only live database exercises passed: single request and replay, direct quantity cap, UID/phone pending cap, cancellation/approval authorization, rolling limit, authenticated-role mixed batch creation, atomic rollback, cross-user RLS and receipt isolation. One existing booking preserved, no synthetic accounts or orders retained; sequence numbers can advance in rolled-back inserts. 15 mocked auth checks and combined syntax pass; these do not prove actual browser/provider integration. Security advisor warnings for intended anonymous access are explained by per-user RLS, private no-policy tables are intentional, leaked-password protection remains a dashboard consideration if password sign-in is used.
