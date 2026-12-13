# Engineering cleanup 30–34: release checklist

Review only. No production migration or deployment performed.

- Both branches carry byte-identical auth-client.js; portal-specific authorization/UI remain separate. Keep shared copies synchronized on subsequent changes.
- The services table is the selectable catalogue; the four customer category positions and garment-specific design templates are UI conventions. Historical inactive service labels may fall back to IDs.
- New design_preferences JSON uses version, selections (field, option, custom), instructions and a compatibility summary; no existing records rewritten.
- Before merging or deploying either portal, apply and verify the staged booking_idempotency migration in an isolated database. Both review branches include the same migration; apply it only once. New request/manual creation deliberately does not fall back to the old RPC. Existing production clients are not protected by the new receipt wrapper until upgraded.
- Test simultaneous requests using the same actor/key and payload, same key with a different payload, two different actors, non-admin manual creation, unauthenticated calls, full capacity and rollback. Verify exactly one booking/event/capacity reservation for a repeated key and no receipt on rollback. Test the receipt lookup with another actor. Retry after simulating a committed transaction with a lost HTTP response.
- Receipt recovery is per signed-in actor and action in the same tab/session, using a request UUID and digest. It does not deduplicate distinct intentional requests, different tabs or different devices. No raw form payload is persisted in receipt storage. Review retention/deletion of server receipts before launch.
- Browser test: empty/failed catalogue, reload and changed availability, OAuth draft restoration, structured design display in both portals, owner authorization, failed/recovered booking, multilingual error states, and all existing photo and bulk-capacity migration requirements.
