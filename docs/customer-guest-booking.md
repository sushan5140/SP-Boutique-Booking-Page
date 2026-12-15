# Guest booking release gate

Customer-only branch. Google sign-in remains supported. Guest sign-up happens only on an explicit booking request, not on every page visit. A persistent Supabase browser session keeps the same auth user and existing row-level ownership rules. Orders and private photos are never exposed by a phone number lookup. A pending request receipt is stored in browser storage without contact details; legacy tab receipts remain readable. No guest sign-out control is exposed. Browser data deletion, private browsing expiry, token revocation or a different browser can lose anonymous access. Linking an unused Google identity can preserve the same user ID; no merge of existing accounts is implemented.

## Required before enabling guest signup
1. Create a production Cloudflare Turnstile widget restricted to sp-boutique-booking-page.vercel.app. Do not commit its secret.
2. In the SP-Boutique Supabase dashboard enable anonymous sign-ins and manual identity linking; configure Turnstile CAPTCHA in Authentication / Attack Protection using the secret directly in the dashboard. Review anonymous signup rate limits. Confirm server rejects missing/invalid CAPTCHA tokens before release.
3. Set only the public site key in assets/auth-client.js guestConfig.turnstileSiteKey. The checked-in blank key intentionally keeps new guest checkout disabled, with existing Google sign-in fallback.
4. Test real guest signup, no-login single/mixed booking, request retry, same-browser reopen, owner status changes, cross-customer isolation, Google linking (including already-linked identity failure), denied CAPTCHA, storage disabled and session expiry. Confirm sign-out from a linked account and re-login preserve access. Review abuse monitoring and quota protections before public rollout.

Existing owner portal and live database are unchanged. No auth settings changed. No Vercel deploy. Local mock checks cover signup, storage/network failure, repeated calls and account linking; real provider integration remains pending. Anonymous signups are not proof of a verified WhatsApp number.
