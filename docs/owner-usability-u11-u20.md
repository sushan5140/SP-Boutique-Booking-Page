# U11–U20 owner usability release checklist

Review branch only; no live database or deployment changes. These ten changes introduce no new database migration, but the existing review-branch migrations must be applied and tested in the disposable staging project before the end-to-end suite runs.

- U11/U12: calendar is limited to the next 30 days; closed or insufficient-capacity dates cannot be selected. Owner walk-ins remain possible while online booking is paused. Quantity changes clear an invalid selected date. The backend must still revalidate capacity on submission.
- U13/U14: design instructions remain in the open form; exact matching design choices are retained across service changes. Existing measurements require confirmation before being cleared. Incompatible choices are dropped; old measurements are not transferred to a different service.
- U15/U16: design fields are optional (custom selection still requires text); the optional phone field validates inline.
- U17/U18: dirty walk-in form prompts before navigation, refresh, sign-out or browser unload; no permanent draft storage. Review captures the exact payload, and any edit invalidates it. A confirmed save blocks repeat submission even if refresh fails.
- U19: prior measurements shown inline for the explicitly matched customer and same service; copying overwrites existing values only after confirmation. Fit must be verified.
- U20: status advancement is blocked while the pickup date is modified but unsaved; save it first. This does not add a status rollback feature.

Run owner branch qa/e2e.test.mjs against staging with both review checkouts. Check mobile calendar, keyboard focus, cancelled confirmation, browser back, shared-phone recognition, existing measurement overwrite, review and save retry, and status transitions. The existing staged SQL migration and authenticated browser release gates still apply. No production credentials or customer data should be used.
