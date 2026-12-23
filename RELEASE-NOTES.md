# Hoof Records 2.6.5 — Release Notes

## 2.6.5 — Saved interdigital findings

Regenerate an older session with an explicit Interdigital claw. Check for the hyperplasia diamond or footrot circle in Complete animal record in both outputs. No precise tap is inferred. Entries without location stay in text. Follow-up list, CSV and stored records are unchanged.

## 2.6.4 — Interdigital hyperplasia

Tap the green IH diamond below the footrot circle. Tap again to remove it. Test with a second lesion, swap claw positions, and confirm the diamond stays centred in the complete animal record in both report formats. The Buttons option uses the same selection. Previously saved manual IH findings explicitly marked Interdigital also display the diamond. No storage changes.

## 2.6.3 — Farmer report diagrams

Check Complete animal record in the browser, print preview and shared PDF. Compare marked areas on left and right feet, mixed lesions and swapped entry view. Printed labels always use the standard sole view. The follow-up list stays text-only. Manual findings and older sessions without saved areas remain in writing. Test resending a session and confirm medicines, outcomes and notes. The shared hoof geometry lives in report-data.js.

## 2.6.2 — Multi-area hoof map

Choose the foot and check the claw labels. Tap one or more areas or use Buttons. Tap again to remove an area. Bruise fills unmarked sole areas on the chosen claw. Select a finding in the list to edit its lesion or description. Use No lesion found for a routine trim.

Severity remains an animal score. Crossing into 3–5 suggests Block and NSAID on the active affected hoof and when a new hoof gets its first finding. Earlier hooves retain their treatments. Footrot suggests Antibiotic. Review each hoof before saving. Removing the trigger clears untouched automatic choices. Entered medicines remain for review. The map is a recording shortcut and all suggested findings need checking.

The report counts each distinct lesion type once per hoof. The animal table and CSV Hoof Details column include the marked regions. Treatments apply to the hoof as a whole. Use last treatment omits specific map areas, stones and descriptions. Verify findings and doses for the new animal.

## 2.6.1 — PDF row alignment

Labels and counts now share the centre of each alternating row in all four PDF breakdowns. Generate a fresh PDF to see the change. Check the second and fourth rows in each box.

## 2.6.0 — Claw selection and per-hoof reports

Claw and lesion details are optional for each hoof. Tap the chosen claw again to clear it. Footrot and interdigital hyperplasia suggest Interdigital. Toe ulcer has its own button. Record hoof wall cracks under Other. Normal clears other treatments on that hoof.

Farmer reports list each hoof alongside its lesion and treatment. Older animal-level entries stay grouped. Photos remain available separately for vets. CSV adds two columns at the end for claw and descriptors. Export filenames use the local date.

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

## 2.5.8 — Local fonts and startup

- Keep existing typography, sizes, palette and layout. Local WOFF2 fonts for app and browser report, with Latin and Latin Extended subsets.
- No external font runtime requests. Require valid font assets in the staged offline shell.
- Defer automatic startup update check until after first frame plus one second; manual check remains available immediately after load.
- Recording logic, storage schema/keys, photo database and direct Email / Share PDF generator unchanged.
- Upload only the completed deployment ZIP created by the preparation tool (not the source kit). Verify online and offline on A55 and S24.

Validation of the preparation kit: JavaScript syntax, static font-path/version consistency, unchanged base styles/report assets, and mocked service-worker installation/cache hit/invalid-font rejection passed. Actual public font downloads, Windows preparation, real browser font rendering and device startup timings were not tested in this environment.


## 2.5.9 — IP and data protection
- Approved base is the existing GitHub Pages URL, exact origin and path. IT must add new approved bases in config.js before a hosting migration. A copied installation cannot start a new session without editing the guard. Existing active sessions and recovery tools remain available. This is a deterrent, not server-side access control.
- Release fingerprint HR-259-NZ-7F39C2A1 and neutral proprietary notice; ownership/licensing arrangements remain to be agreed. Do not apply this notice to third-party font licenses.
- Full device backups now require a password and use Web Crypto AES-256-GCM, random 96-bit IV and 128-bit salt, PBKDF2-SHA256 (600,000 iterations). No stored password, recovery key or network transmission. Existing plaintext backups can still be restored. Wrong password or tampering fails before restore. CSV/PDF/photo exports and live browser storage are NOT encrypted by this feature. Existing restore replaces records and photos; back up current data first.
- No storage keys/schema changes. No tracking, punitive code, or automatic data deletion. PIN and obfuscation deferred for IT review; static source and live data remain accessible to a determined person with device/source access.
- Test on approved URL with sample records: encrypted backup, wrong password, correct password, cancel, tampered file, legacy backup, photos, offline reopen, and ordinary CSV/PDF exports. On an unapproved test URL confirm warning and disabled Start session; confirm existing recovery remains available. Test large photo backups on each phone before production.
- Use Prepare-2.5.9.cmd in the outer preparation kit before deploying. Font assets and licenses are required for offline staging.

Validation in development: Node syntax checks; cryptographic roundtrip with synthetic photo data, random salt/IV, wrong password and modified ciphertext rejection, invalid KDF rejection; approved URL matching; static DOM ID checks; unchanged data and medicine config. Real phone/browser/Windows tests pending.
