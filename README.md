# SP Boutique — Customer Booking Portal

V1.4 is a responsive, standalone HTML prototype for SP Boutique, Tandur. Open `index.html` in a browser. No build step or backend is required.

## Scope
- Book Slot: date, name, WhatsApp number, garment/service, quantity, optional notes.
- My Orders, order details and progress, saved measurements, design references, profile.
- 23 garment/service choices with progressive category selection, including Other.
- Nine typography presets, loaded on demand; Anitha-inspired preset is an approximation.
- Mineral Blue design system. No customer payments or worker module.

## Interaction and responsive improvements
Single-column mobile form, safe-area-aware bottom navigation, retained booking summary, 44px target sizes, sliding filter indicator, subtle button press, directional navigation, interruptible transitions and reversible demo cancellation. V1.4 adds Back/Forward history, focus management, quantity-aware dates, an explicit date choice, pre-submit mobile review, inline accessible validation, formatted Indian phone normalization, and retained cancelled orders. Reduced-motion preferences respected. Reference: user-supplied 83-second microinteraction video. Decorative magnetic effects and drag-and-drop intentionally omitted.

## Verification
Earlier V1.1 Chromium/Playwright local checks passed at 320, 360, 390, 430, 650, 760, 768, 820, 1024 and 1440 CSS px. Tested five main tabs, horizontal overflow, all nine font switches, booking validation, capacity rejection, cancel/undo, order filters and JS errors. Fonts were blocked in test environment, so live web-font appearance is not verified. Real iOS Safari and physical devices are not yet tested. V1.4 JavaScript parsing, eight phone-normalization cases and static source checks passed; the updated version still needs fresh interactive browser regression testing.

## Important limitations
All orders, booking drafts and capacities are fictional in-memory session data. Browser navigation within the portal retains the draft; reload or closing the page does not. Do not enter real customer data. Booking date means fabric drop-off; delivery is separately confirmed. No login, database, real notifications, persistent customer records, or server-side capacity enforcement. No real customer information should be entered into this prototype. The remaining production phases require explicit approval.

## Release
GitHub source only. No Vercel deployment requested or performed. Existing boutique website remains unchanged.
