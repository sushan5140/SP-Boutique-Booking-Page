# Simple owner slot editor

Review branch only. Select one date in a seven-day tile grid, set garment limit with +/- buttons, toggle Open for bookings, and Save date. Booked and remaining garment counts update in the editor. Closed and globally paused dates show online availability separately. On small screens dates wrap into two rows; only one editable day is rendered.

Advanced multi-date operations are collapsed by default. Unsaved edits survive date navigation and can be saved together; the batch controls appear only when other dates have unsaved edits. Existing atomic slot RPC and reservation/stale-capacity guards are unchanged. No new migration. No Vercel or live database changes. Walk-in booking form unchanged.

Verification: 22 isolated source assertions, combined script syntax, updated synthetic Playwright and staging regression suites. Actual browser execution pending. Test at 320/390/768/1280 widths, opening/closing, date navigation, save failures and concurrent edits before promotion.
