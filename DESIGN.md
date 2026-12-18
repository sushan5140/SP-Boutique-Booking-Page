# SP Studio — Soft Rose V2

Owner workspace only. The customer site, booking schema, Supabase integration, sign-in and server-side authorization are outside this design change.

## Visual system
- Porcelain #FBFAF9, silk blush #F4ECEB, dusty rose #C6808C, deep rose #813B47, soft ink #2C2627.
- White sheets on porcelain; deep rose for actions, dusty rose for chart emphasis, soft ink for the capacity widget and readable text. Green is reserved for ready/success.
- Plus Jakarta Sans, system fallback, tabular numerals, consistent optical hierarchy.
- Existing SP brand mark; outline navigation icons, no emoji or decorative illustration.

## Design references applied as guidance
- Taste Skill: restrained, differentiated hierarchy and intentional spacing, avoid generic dashboard card repetition.
- Impeccable: simplify and normalize surfaces, improve responsive behavior, reinforce states and focus visibility.
- Emil Kowalski: direct manipulation, subtle press feedback, reduced-motion support and no unnecessary entrance animations.
- Interface Design: coherent primitives and an operational dashboard driven by real data.
- UI/UX Pro Max and Vercel web design guidelines: touch targets, responsive layout, legible contrast, explicit status labels and accessible controls.
- Reference image: prioritize the functional capacity ring and calendar over decorative graphics; original SP layout and palette rather than duplicate the reference interface.

These are design principles, not bundled third-party code, installed skills, or claims of formal certification.

## Verification
Run `node --check assets/portal.js` and `node tests/overview.test.cjs` from the repository root for offline rendering and filter assertions. Browser layout, interaction and Google OAuth must be checked on the preview before production promotion. No live data is required by this test.

## Fluid Motion
- Reviewed Emil Kowalski's animate, interrupt-ui, mobile-native, animation-performance and review-animations source skills; applied Impeccable's motion guidance.
- Pointer press 100 ms, release 150 ms, tab/content continuity 180 ms, dialogs/feedback 220 ms, real capacity changes 250 ms. Keyboard navigation and reduced-motion preferences suppress nonessential movement.
- Persistent navigation nodes, compositor-friendly transforms, transient feedback, no business-state delays. No new npm dependencies.
- Preview-only `motion-demo.html` uses synthetic fixtures and does not load the Supabase client or production auth. Never merge demo files into production.
