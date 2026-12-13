# U01–U10 capacity release gate

Owner review branch only. No production mutation or deployment.

- Run existing database migration tests, then apply the staged 20261213041856_owner_capacity_batch.sql migration in a disposable project. Both Save day and Save all use this RPC; the previous production portal is unchanged.
- Verify both single and multiple edits, simultaneous reservations, invalid/zero open days, a stale expected capacity, duplicate dates, unauthorized callers, rollback of a mixed-validity batch, and concurrent changes by two owners. Confirm existing reservations are unchanged.
- Run the owner branch's qa/e2e.test.mjs with the separate customer review checkout. It now exercises actual +/− clicks (7 → 8 → 7), discard, save-all, and date jumps. Verify a real phone/tablet touch interaction separately.
- No optimistic claim of database success: failed/uncertain saves retain draft edits. A verified successful RPC clears saved drafts, and failed subsequent refresh is reported separately.
- Physical slots are capacity minus reservations; online slots additionally depend on the global online setting and the day being open. A closed day with zero capacity is valid. An open day with zero capacity is not.
- Save all includes edits across weeks and is an atomic batch, not a series of independent client calls.
- Existing owner bulk open/close RPC is a separate staged migration.
