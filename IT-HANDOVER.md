# Hoof Records 2.6.5 — IT Handover

## 2.6.5 — Saved interdigital findings

Regenerate an older session with an explicit Interdigital claw. Check for the hyperplasia diamond or footrot circle in Complete animal record in both outputs. No precise tap is inferred. Entries without location stay in text. Follow-up list, CSV and stored records are unchanged.

## 2.6.4 — Interdigital hyperplasia

Tap the green IH diamond below the footrot circle. Tap again to remove it. Test with a second lesion, swap claw positions, and confirm the diamond stays centred in the complete animal record in both report formats. The Buttons option uses the same selection. Previously saved manual IH findings explicitly marked Interdigital also display the diamond. No storage changes.

## 2.6.3 — Farmer report diagrams

Check Complete animal record in the browser, print preview and shared PDF. Compare marked areas on left and right feet, mixed lesions and swapped entry view. Printed labels always use the standard sole view. The follow-up list stays text-only. Manual findings and older sessions without saved areas remain in writing. Test resending a session and confirm medicines, outcomes and notes. The shared hoof geometry lives in report-data.js.

## 2.6.2 — Multi-area hoof map

Deploy the complete package at the existing approved address. Keep storage keys unchanged. New hoofDetails entries contain an optional items array with id, area, lesion, claw and descriptors plus stone and sound flags at hoof level. Old records retain their previous structure. Back up each device before updating and avoid editing new records with an older build.

## 2.6.1 — PDF row alignment

Labels and counts now share the centre of each alternating row in all four PDF breakdowns. Generate a fresh PDF to see the change. Check the second and fourth rows in each box.

## 2.6.0 — Claw selection and per-hoof reports

Keep the same Pages URL and storage keys. Deploy all assets together. Verify the update online before testing offline. Check downstream CSV imports for the two additional columns.

## 2.5.18 — Animal photos and veterinary sharing

- Saved session cards have a direct **View animal photos** button with the number of animals carrying photo references. Browse a session by animal ID without reopening it, even after the Farmer Report has been sent or while another session is active. Photo access is also available from the session summary, recording screen/last saved animal and existing history/follow-up controls.
- Tap a newly captured photo to preview it before saving. The enlarged animal-photo viewer shows uncropped images along with recorded animal ID, farm, date and clinical details. Wait for photo processing to finish before saving or finishing a session; clearing the entry discards in-flight photo processing.
- Saved JPEG files are loaded before enabling Share with Vet. The share call runs directly from the operator's tap, with labelled attachments and clinical details. If file sharing is unavailable, download each image separately and open the vet email draft; attach the downloaded files manually and select the intended recipient. Nothing is sent automatically or included in the Farmer Report.
- This is a read-only photo-access update for saved sessions: no data migration or change to localStorage keys, IndexedDB database/store, storage schema, treatment logic or report design. Existing saved photo files remain accessible on the original browser/device if still present. Missing or partially available files are reported; deleted/lost files cannot be recreated from a previously sent PDF. Back up before updating and retain the same website address; do not uninstall or clear site data.

## 2.5.17 — Delete individual saved sessions

- Previous Sessions now includes a visually distinct Delete session button on each finished session. Finish any active session first. Confirmation identifies the farm, mob, date, animal count, associated photo references and follow-up count. Cancel leaves data unchanged.
- Deletion uses the exact session ID, removes its records and embedded follow-up tasks, and clears a matching finished active-session pointer. It never uses the farm name or animal number as the deletion key. Other sessions and their records are retained. Photos still referenced by other records are preserved.
- The metadata update is attempted before deleting photo files, with best-effort rollback if a storage write fails. If photo cleanup fails, the operator receives an explicit warning; some unreferenced photo files may remain. LocalStorage and IndexedDB are not a single atomic transaction. Use a single open app instance for data changes; concurrent tabs are not fully transactional.
- Deletion is permanent in the app. Previously exported reports, CSVs, calendar reminders and backup copies are not changed. Use an encrypted backup before deleting genuine farm records; restoring a full backup replaces current device data.
- No storage key/schema changes, report template changes or treatment logic changes. The release cache and fingerprint are updated.

## 2.5.16 — Reopen saved sessions

- Previous Sessions offers Reopen session (or Resume session for an unfinished session) and Resend Farmer Report. The session summary also offers Reopen session. Empty saved sessions can be resumed; report resend is disabled for these.
- Reopening keeps the existing session ID, original farm, mob, operator and start time. The last completion timestamp is retained in `lastCompletedAt`; finishing again records the new end time. Existing animal records, photo references and follow-up tasks are not copied or modified. The last saved animal and ID mode are restored. New entries append to the same session; reports and CSV exports generated afterwards include them. Previously sent reports and exported calendar events are not automatically revised.
- Confirmation identifies the session before reopening; another unfinished active session must be finished first. Finishing with an unsaved entry requires confirmation. Reopening does not edit individual historical records; use a separate new session for a separate visit. Approved hosting is still required for reopening. Storage keys/schema, Farmer Report templates, follow-up logic and backups remain unchanged.
- Back up the device before deploying. Test with fictional records first.


## 2.5.15 — Follow-up management (field-test release)

- Revisit, Arrange Vet Visit and Claw Amp Candidate outcomes preselect a follow-up task. Monitor is optional. One task per animal record; choose the action, responsible role, date and optional instructions. There is no default clinical interval. Undated tasks are shown under Needs scheduling. Changing outcomes updates the suggested action; verify it before saving. Repeat Last Treatment does not copy follow-up dates or notes.
- Follow-up Manager on the start screen and Session follow-ups on the summary screen group tasks by farm and show overdue, due today, upcoming and unscheduled counts. Edit, manually mark vet notified, complete or reopen tasks. Existing historical records are not automatically assigned retrospective tasks.
- Veterinary handover opens an editable draft for the selected farm and current filter/scope. The operator chooses recipients and sends it. Photos remain available through the separate existing Share with Vet flow, never in the Farmer Report or calendar export.
- Calendar reminders download an .ics file containing one event per farm/date for displayed open, dated tasks, at 09:00 local calendar time with a requested alert at event start. Import into an approved work calendar and verify the date, time and alert. Calendar clients may ignore alarms or duplicate re-imported events. Calendar events are not synchronised or cancelled by this app when a task changes. No automatic email or push notifications; role assignment is local and does not notify another person.
- `followup.js` contains the workflow; `record.followup` is an optional additive object stored with the animal. Existing storage keys and schema remain unchanged. Full backups include it through the records array, and undo/delete removes the corresponding task. No changes to the clinical recording rules, report renderers, CSV schema, photos, branding or approved hosting. New file is included in the release shell cache.
- Protect exported handover and calendar files as farm data. Calendar exports include farm and animal IDs; use approved work accounts only. Complete and back up active sessions before deployment.

## 2.5.14 — Automatic birth-ID separators

The Birth ID button no longer includes “/ letters”. Birth ID mode inserts hyphens after the four-letter participant code and two-digit year (e.g. `ABCD240123` → `ABCD-24-0123`). Backspace/Delete is not overridden; subsequent typing and saving complete matching IDs restore the format. Explicit four-digit-year IDs such as `ABCD-2024-0123` and other nonmatching tag formats are preserved. Number mode, leading zeros, original letter case, existing records and the storage schema are unchanged. No preparation or migration required.

## 2.5.13 — Animal identification

Number and Birth ID / letters modes share the existing string-valued `cow` field. Number is the default for new sessions; the mode stays selected when saving or clearing an animal and is inferred from the last saved ID when resuming. Letters, numbers, hyphens and single spaces are accepted (maximum 40 characters); leading zeros and entered case are preserved. No storage migration. The CSV column remains `Cow Number` for compatibility. Both report renderers use Animal ID terminology, and longer IDs have room in the medicine table. All existing clinic profiles, treatment logic, branding, backups and IP safeguards are retained.


## 2.5.12 — Modular reports & clinic branding

Built from the 2.5.11 Neutral Branding release. Current default is the existing Vetlife report with the same visual structure and clinical content. The HTML/print renderer (`report.js`), direct PDF renderer (`report-pdf.js`) and shared calculations (`report-data.js`) are separated from `app.js`. IT can configure clinic logos, title, subtitle and optional letterhead line in `report-config.js`. One approved clinic profile is selected per deployment; there is no operator-facing clinic switcher or session-level clinic identifier yet. All configured local JPEG logos and report scripts are precached. See `REPORT-CUSTOMISATION.md` for the exact workflow. No build step, external font requests or storage migration. Existing treatment order, app identity, IP safeguards and encrypted backups are retained. Finish sessions and verify a backup before updating.


## 2.5.11 — Neutral branding

Built from the direct-upload 2.5.10 release plus the operator’s treatment-button placement change. Launcher, maskable, browser and Apple touch icons retain the original artwork, with ash charcoal (#3b3e40) and warm cream (#f2ede0). Versioned icon URLs and offline precache entries support refreshing icon assets; installed launchers may retain an older icon until the browser applies a manifest update. The manifest identity, start URL, scope and approved hosting address are unchanged. Normal precedes Trim; all treatment identifiers and clinical logic are unchanged. The Vetlife Farmer Report logo, system-only fonts, encrypted backups, storage keys, schema and update controls are unchanged. No preparation script is required. Finish active sessions and verify a backup before updating. Do not uninstall or clear site data to refresh the launcher icon. Live device testing is still required.

## 2.5.10 — No-preparation deployment (system-font fallback)

This is an upload-ready release built from 2.5.9. No CMD, PowerShell, font downloads, or build step are required. The exact brand faces are used only if already installed on the device; otherwise system fonts are used. No web fonts are requested. The offline service worker no longer requires missing font binaries. The 2.5.8/2.5.9 preparation instructions below are historical, not applicable to this release. All IP safeguards, encrypted backups, approved host, update controls, clinical logic and storage keys remain as in 2.5.9. Direct PDF fonts remain unchanged. Finish active sessions and make a verified backup before updating. Upload all files to the existing site, check for updates, and test offline. Actual phone and live update testing remains required.

## Prior release documentation (historical)


## 1. Purpose

This 2.5.7 release adds safe, explicit app updates. The 2.5.6 release centres section headings and restores the taupe instruction highlights. The 2.5.5 release increases app heading, control and instruction text sizes and stacks section instructions below full-width headings. It retains the 2.5.4 font assignments. It retains the 2.5.3 clean labels, 2.5.2 font roles and 2.5.1 Hooflife/company palette. It does not change the data schema, storage keys, report styling or recording workflow.

### Brand palette

| Colour | Hex | Application |
|---|---|---|
| Charcoal | `#3b3e40` | App header/navigation and dark menu surfaces
| Slate | `#404650` | Dark report blocks, headings and printed body text
| Cream | `#f2ede0` | App/report background and light report panels
| Tan | `#c99e72` | Accent bars, focus accents and selected-control borders
| Taupe | `#bcaa9b` | Label accents and label backgrounds with dark text
| Sage | `#bcd09d` | Primary app/report buttons with dark text

The amber/red severity cues remain unchanged. Taupe and tan are used as accents rather than small text to preserve legibility.


Hoof Records is a private field-recording PWA used during dairy-cow hoof trimming. It is designed for fast portrait phone/tablet use, including poor or absent cell coverage.

It records sessions and cows, independent hoof lesions/treatments, medicines and withholding periods, outcomes, notes and optional reference photos. It can produce Farmer Reports, CSV exports and vet-reference photo shares.

## 2. Architecture

The release deliberately remains a no-build static application:

- HTML: `index.html`
- CSS: `styles.css`, `report.css`
- JavaScript: `config.js`, `app.js`, `report-config.js`, `report-data.js`, `report.js`, `report-pdf.js`
- PWA: `manifest.webmanifest`, `sw.js`
- Assets: Vetlife logo and install icons

There are no npm packages, framework dependencies, API keys or external JavaScript libraries.

### Typography

- Headlines: Archivo Narrow Bold (700)
- Body and wordmark: Archivo
- Labels, scores and numeric fields: IBM Plex Mono

The current no-preparation release uses locally installed brand fonts where available and system fallbacks otherwise. `brand-fonts.css` defines the stacks. No font binaries or external font downloads are required. Earlier font preparation instructions are historical.

## 3. Hosting

Recommended deployment is a dedicated HTTPS route such as `/hoof-records/` on the Vetlife site. All runtime paths are relative so a subdirectory deployment is supported.

Service workers require HTTPS (localhost is the normal development exception). The service worker scope follows the folder in which `sw.js` is served.

A normal top-level page is preferable to an iframe. If an iframe is required, IT should test browser policies around Web Share, popups/print windows, downloads, local storage, IndexedDB and PWA/service-worker behaviour.

## 4. Data storage

Operational data is local to the browser origin.

### localStorage

Configured in `config.js`:

- `hoofRecordsV2Records` — cow records
- `hoofRecordsV2Sessions` — session metadata
- `hoofRecordsV2ActiveSession` — unfinished active session
- `hoofRecordsDataSchemaVersion` — schema version marker

### IndexedDB

- database: `hoofRecordsPhotos`
- object store: `photos`
- key: photo `id`
- index: `recordId`

Each stored photo contains `id`, `recordId`, `blob` and `createdAt`.

## 5. Data schema and migrations

Release 2.5 introduces `DATA_SCHEMA_VERSION = 1`. Startup calls `runDataMigrations()` before restoring an active session.

Schema 1 accepts the existing 2.4.x data and normalises legacy foot codes (`LH` → `LR`, `RH` → `RR`), array fields and photo references without intentionally discarding data.

Future data-structure changes should increment `dataSchemaVersion` in `config.js` and add an explicit migration path before writing the new version marker.

## 6. Backup / restore

History now contains **Backup all data** and **Restore backup**.

The backup is a JSON file containing:

- cow records
- sessions
- unfinished active session (if present)
- all IndexedDB cow photos encoded inside the backup
- app/schema metadata and export timestamp

This is particularly important when moving from GitHub Pages to a Vetlife URL: browser storage is origin-specific and will **not** automatically move to the new domain/path origin. The intended migration procedure is:

1. Open the existing app and choose Backup all data.
2. Deploy/open Hoof Records on the final Vetlife origin.
3. Choose Restore backup.
4. Verify history, reports and photos before retiring the old URL.

Backups containing many photos can be large.

## 7. Offline behaviour

`sw.js` precaches the application shell, CSS, JavaScript, logo, manifest and icons. Navigation uses the installed cached `index.html`; release-specific CSS/JS URLs are cached together. A newly staged worker waits for user approval or for all old clients to close.

The app is usable offline after successful installation. The service worker caches all eight local WOFF2 files along with the versioned font CSS. Open online, apply the update, then verify offline before field use. The browser may evict caches under storage pressure.

## 8. Security model

There is no application-level authentication in this release. Access control is expected to be provided by the hosting environment if required.

Important consequence: because records and photos are intentionally available offline, a server login cannot revalidate access while the device is offline. Cached application files and browser-local records can remain accessible to a person who has access to that browser/device profile.

IT should explicitly approve this local/offline model and apply organisational controls appropriate to the device and site. Moving to centralised storage, audit logs, remote revocation or per-user cloud accounts would require a different backend architecture.

## 9. Content Security Policy compatibility

The main application has no inline `<style>`, inline application `<script>`, or inline event-handler attributes. This makes it substantially easier to host under a strict corporate CSP.

The printable report opens a same-origin blank window, loads `report.css` as an external stylesheet and has its Print/Close listeners attached programmatically by the opener.

If IT supplies CSP headers, test at minimum:

- `script-src 'self'`
- `style-src 'self'` (and `style-src-elem` if separately set)
- `font-src 'self'`
- `connect-src 'self'`
- `img-src 'self' blob: data:` (blob is used for local photo previews)
- normal form/download/share behaviour required by browser APIs

CSP should be tested against the final authenticated host rather than assumed from this development package.

## 10. Report generation

There are two presentation paths using the same stored data:

- Farmer Report preview/print: generated HTML in `report.js` using `report.css`
- Email/Share Farmer Report: client-side PDF generated in `report-pdf.js`

The default PDF includes the Vetlife JPEG from `vetlife-logo.jpg`; `report-config.js` supplies the active clinic logo, and all configured logos are precached.

Browser preview/print uses the new typography when fonts are available. The separate direct Email/Share PDF generator continues to use its existing built-in PDF fonts; no font embedding or report-layout changes were made in 2.5.2.

Reports intentionally do not include management recommendations or Hooflife investigation findings.

## 11. Photo workflow

Up to three photos can be stored per cow. Incoming images are resized to a maximum 1800 px long side and JPEG-compressed (quality 0.86) before IndexedDB storage. These values live in `config.js`.

Farmer Reports show a photo-reference indicator but do not embed the full images. History can view the photos and Share with Vet can share the actual image files with a cow summary where the browser supports file sharing.

## 12. Medicine defaults

Medicine withholding defaults are centralised in `config.js`:

- Metacam: Milk 84 h, Meat 10 d
- Key 10%: Milk 0 h, Meat 4 d
- Intracillin 300: Milk 96 h, Meat 10 d
- Depocillin: Milk 108 h, Meat 10 d

The operator can edit withholding values in the UI. Treatment records require mL amounts when the relevant medicine/treatment is selected.

Any production change to medicine defaults should be reviewed through the organisation's normal veterinary/medicines governance process.

## 13. Release management

For each release:

1. Update `appVersion` in `config.js`, `VERSION`, the HTML title/visible version and all `?v=` asset URLs in `index.html` to the same release.
2. Increment `DATA_SCHEMA_VERSION` only if the stored data structure changes, and add migration code.
3. Update `release` in `report-config.js` and `RELEASE` in `sw.js` to the same release (the scoped cache name and core asset URLs derive from it). Publish the complete package in one commit, including VERSION; verify CDN propagation.
4. Run `node --check` on every JavaScript file and the release smoke checks.
5. Test offline startup, save/undo, report preview, shared PDF, History, photo viewing/sharing, Backup/Restore, and PWA update behaviour on a real target phone.

## 14. No external integrations

Current release has no MINDA integration, server database, cloud photo storage, analytics, remote audit log or external API dependency.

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

## 2.5.8 — Local fonts and startup

- Keep existing typography, sizes, palette and layout. Local WOFF2 fonts for app and browser report, with Latin and Latin Extended subsets.
- No external font runtime requests. Require valid font assets in the staged offline shell.
- Defer automatic startup update check until after first frame plus one second; manual check remains available immediately after load.
- Recording logic, storage schema/keys, photo database and direct Email / Share PDF generator unchanged.
- Upload only the completed deployment ZIP created by the preparation tool (not the source kit). Verify online and offline on A55 and S24.


## 2.5.9 — IP and data protection
- Approved base is the existing GitHub Pages URL, exact origin and path. IT must add new approved bases in config.js before a hosting migration. A copied installation cannot start a new session without editing the guard. Existing active sessions and recovery tools remain available. This is a deterrent, not server-side access control.
- Release fingerprint HR-259-NZ-7F39C2A1 and neutral proprietary notice; ownership/licensing arrangements remain to be agreed. Do not apply this notice to third-party font licenses.
- Full device backups now require a password and use Web Crypto AES-256-GCM, random 96-bit IV and 128-bit salt, PBKDF2-SHA256 (600,000 iterations). No stored password, recovery key or network transmission. Existing plaintext backups can still be restored. Wrong password or tampering fails before restore. CSV/PDF/photo exports and live browser storage are NOT encrypted by this feature. Existing restore replaces records and photos; back up current data first.
- No storage keys/schema changes. No tracking, punitive code, or automatic data deletion. PIN and obfuscation deferred for IT review; static source and live data remain accessible to a determined person with device/source access.
- Test on approved URL with sample records: encrypted backup, wrong password, correct password, cancel, tampered file, legacy backup, photos, offline reopen, and ordinary CSV/PDF exports. On an unapproved test URL confirm warning and disabled Start session; confirm existing recovery remains available. Test large photo backups on each phone before production.
- Use Prepare-2.5.9.cmd in the outer preparation kit before deploying. Font assets and licenses are required for offline staging.
