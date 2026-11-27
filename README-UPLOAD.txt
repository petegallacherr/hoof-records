HOOF RECORDS 2.5.6 — CENTRED HEADINGS

This package is intended to be handed to Vetlife IT as the production deployment candidate.

IMPORTANT
- Deploy the entire folder together; do not upload only index.html.
- Host on HTTPS at a dedicated path such as /hoof-records/.
- Read IT-HANDOVER.md before changing hosting/security policy.
- Complete TESTING-CHECKLIST.md on the final hosted URL.

2.5.1 BRAND REFRESH AND 2.5 HANDOVER FEATURES
- index.html split into maintainable static assets: styles.css, report.css, config.js and app.js.
- No npm/build system/framework required.
- Full Backup all data / Restore backup added, including cow photos.
- Data schema versioning/migration entry point added.
- Central configuration added for storage/photo settings/medicine withholding defaults.
- Vetlife logo and all runtime files are service-worker precached for offline operation.
- Main inline CSS/JS and report inline onclick handlers removed for easier corporate CSP hosting.
- IT/security/deployment documentation and release test checklist included.

DATA MIGRATION NOTE
Browser data is origin-specific. Existing GitHub Pages data will not automatically appear on a Vetlife domain. Before moving, use Backup all data on the old URL, then Restore backup on the new URL and verify History/photos/reports.

APPROVED USER WORKFLOW/REPORT CONTENT
2.5.3 preserves the approved recording workflow, palette, typography and report wording while removing decorative left borders from app field labels.

BRAND REFRESH
- Updated app, navigation, controls, Farmer Report and shared PDF to the supplied Hooflife/company palette.
- Preserved clinical severity colours and all recording/data workflows.
- No data-schema or storage-key changes.


2.5.2 TYPOGRAPHY
- Archivo Narrow Bold for headings; Archivo for body and wordmark; IBM Plex Mono for labels, scores and numeric fields.
- Fonts load from Google Fonts and are cached when available. Open online, allow the fonts to load, then test offline.
- If the font provider is unavailable or blocked, system fallbacks keep the app usable.
- Browser Farmer Report preview/print uses the same typography; direct Email / Share PDF retains its built-in fonts.
- IT: allow the font origins in CSP or arrange approved self-hosting. See IT-HANDOVER.md.

2.5.4 FONT CONSISTENCY
- Session and history farm-name headings now use Archivo Narrow Bold.
- Explicit body/control font defaults; numeric and label exceptions retained.
- No data, clinical workflow or report changes.

2.5.5 — Mobile readability

- Larger headings, field labels, choice buttons and supporting text.
- Full-width left-aligned section headings with instructions underneath.
- Summary/history actions stack on phones.
- Existing fonts, palette, reports, storage and recording logic retained.

2.5.6 — Centred headings and highlighted instructions

- Centre section and card headings to match the Cow number alignment.
- Restore the taupe (#bcaa9b) instruction highlights underneath the headings, with dark text.
- Retain 2.5.5 font sizes, layout, clinical logic, storage and Farmer Report.
