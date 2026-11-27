# Hoof Records 2.5.7 — Release Notes

## Release status

IT handover / production deployment candidate.

## User-facing baseline retained

- Start Session and View Previous Sessions from the opening screen
- matched opening-screen button sizing
- independent LF/RF/LR/RR hoof plans
- Lameness Severity 1–5
- severity 3–5 automatic Block + NSAID defaults (manually deselectable)
- Footrot automatically adds Antibiotic to the active hoof (manually deselectable)
- NSAID, antibiotic and local-anaesthetic mL recording
- withholding-period recording
- Normal, Refil kit (CuSO4), Nerve block and existing treatment/outcome options
- cow-number keypad Next → Hoof selection fix
- optional cow photos and Share with Vet
- History and Resend Farmer Report
- CSV export
- Vetlife-branded Farmer Report and matching shared PDF layout
- medicines/withholding table high in the report
- portrait phone workflow
- offline PWA behaviour

## 2.5 handover improvements

- split monolithic `index.html` into maintainable HTML/CSS/JS files
- removed main inline CSS/JS and report inline event handlers
- external `report.css`
- external Vetlife logo used by preview/PDF; logo is precached for offline use
- central `config.js` for version, storage identifiers, photo settings, branding and medicine withholding defaults
- formal data-schema version and migration entry point
- full JSON Backup/Restore including IndexedDB cow photos
- device storage status on History
- strengthened service-worker precache for all runtime files
- IT architecture/security/deployment documentation
- release test checklist

No intended changes were made to the approved report wording or clinical recording workflow.


## 2.5.1 — Hooflife-aligned brand refresh

- Refreshed the app background, header, buttons, labels, accents and selected controls using the supplied palette.
- Refreshed the printable Farmer Report and shared PDF, including headings and print text.
- Updated PWA theme/background colours and service-worker cache version.
- Kept clinical severity amber/red cues, recording workflows, report wording, storage keys and schema unchanged.


## 2.5.2 — Typography update

- Archivo Narrow Bold for headings, Archivo for body/wordmark, IBM Plex Mono for labels, scores, cow numbers, dose/withholding values and numeric summaries.
- Applied the same font roles to browser Farmer Report preview and Print / Save PDF. The separate direct Email / Share PDF retains its built-in fonts and layout.
- Added optional Google Fonts loading and service-worker font caching, with system fallbacks when unavailable. No font binaries are included in the package.
- Updated release version and cache name; retained palette, data schema, storage keys, medicines and recording/report workflows.

## 2.5.3 — Clean field labels

- Removed the decorative taupe left border and its matching left padding from all app field labels.
- Kept the existing typography, palette, clinical cues, input styling and both report layouts.
- Bumped the app version and service-worker cache; no data or workflow changes.

## 2.5.4 — Font consistency

- Session banner and saved-session farm names now use Archivo Narrow Bold, matching other headings.
- Explicit Archivo defaults for ordinary buttons and form controls, with existing IBM Plex Mono label and numeric roles retained.
- Hoof codes in the assignment preview use IBM Plex Mono.
- No changes to the palette, report layouts, storage or clinical workflow.

2.5.5 — Mobile readability

- Larger headings, field labels, choice buttons and supporting text.
- Full-width left-aligned section headings with instructions underneath.
- Summary/history actions stack on phones.
- Existing fonts, palette, reports, storage and recording logic retained.

## 2.5.6 — Centred headings and highlighted instructions

- Centre section and card headings to match the Cow number alignment.
- Restore the taupe (#bcaa9b) instruction highlights underneath the headings, with dark text.
- Retain 2.5.5 font sizes, layout, clinical logic, storage and Farmer Report.

## 2.5.7 — App update reliability

- Start screen shows the running app version and Check for updates / Update now controls.
- Checks at startup, on reconnection, when returning to the foreground (30-second throttle), and every five minutes while visible. A new release is staged in a separate Cache Storage cache before activation.
- Update now is available only on the start screen. Finish the current session and return to the start screen first; complete any report sharing before updating. Other open tabs are not automatically reloaded. Close other Hoof Records tabs before updating where practical.
- HTML, CSS and JavaScript use matching release identifiers. Controlled navigation serves the installed shell rather than mixing network HTML with stale cached scripts. The worker checks the published VERSION and matching HTML/config markers before installation. The worker script bypasses the browser HTTP cache for update checks.
- No changes to recording logic, medicine defaults, saved records, sessions, photo DB, storage keys, or report appearance. Do not clear app storage or uninstall to update.
- First migration from 2.5.6 or earlier: open the same hosted URL online in the browser that installed the app, refresh, and check that the start screen shows 2.5.7. Older installed versions do not have the new controls until they load this release. CDN propagation or browser restrictions may delay an update.

Validation for this package: JavaScript syntax checks and simulated service-worker/UI lifecycle tests passed (staging, version mismatch rejection, cached HTML/CSS, explicit activation, and active-session reload guard). A real local browser service-worker test was blocked by the environment's browser policy. On-device migration, persisted data/photograph checks and offline installation still need verification on the hosted site.
