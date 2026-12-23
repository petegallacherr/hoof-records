# Hoof Records 2.6.5 — Release Testing Checklist

## 2.6.5 — Saved interdigital findings

Regenerate an older session with an explicit Interdigital claw. Check for the hyperplasia diamond or footrot circle in Complete animal record in both outputs. No precise tap is inferred. Entries without location stay in text. Follow-up list, CSV and stored records are unchanged.

## 2.6.4 — Interdigital hyperplasia

Tap the green IH diamond below the footrot circle. Tap again to remove it. Test with a second lesion, swap claw positions, and confirm the diamond stays centred in the complete animal record in both report formats. The Buttons option uses the same selection. Previously saved manual IH findings explicitly marked Interdigital also display the diamond. No storage changes.

## 2.6.3 — Farmer report diagrams

Check Complete animal record in the browser, print preview and shared PDF. Compare marked areas on left and right feet, mixed lesions and swapped entry view. Printed labels always use the standard sole view. The follow-up list stays text-only. Manual findings and older sessions without saved areas remain in writing. Test resending a session and confirm medicines, outcomes and notes. The shared hoof geometry lives in report-data.js.

## 2.6.2 — Multi-area hoof map

Test on each phone with fictional data before field use.

- Verify the version, older reports, photos, encrypted backups and offline restart.
- Check left and right labels, multiple regions, both claws, switching feet and clearing one region.
- Verify routine trims, scores 1–5, manual overrides and medication details. Confirm each actual treatment before saving.
- Check the CSV, both farmer report formats, previous sessions and follow-ups. Verify repeated areas count once per lesion per hoof.


## 2.6.1 — PDF row alignment

Labels and counts now share the centre of each alternating row in all four PDF breakdowns. Generate a fresh PDF to see the change. Check the second and fourth rows in each box.

## 2.6.0 — Claw selection and per-hoof reports

On each phone, use fictional records and check the following.

- Verify 2.6.0 online, then close and launch offline.
- View an older session and open its photos. Test sharing with a test recipient.
- Select Footrot, clear Interdigital, switch hooves and return. Verify the cleared claw stays clear.
- Save different findings on two hooves. Check the summary, CSV, both report formats and follow-ups.
- Verify Normal clears other treatments only on that hoof. Check medication and withholding rows.
- Verify backup restoration on a separate test installation.

## 2.5.18 — Animal photos and veterinary sharing

- Saved session cards have a direct **View animal photos** button with the number of animals carrying photo references. Browse a session by animal ID without reopening it, even after the Farmer Report has been sent or while another session is active. Photo access is also available from the session summary, recording screen/last saved animal and existing history/follow-up controls.
- Tap a newly captured photo to preview it before saving. The enlarged animal-photo viewer shows uncropped images along with recorded animal ID, farm, date and clinical details. Wait for photo processing to finish before saving or finishing a session; clearing the entry discards in-flight photo processing.
- Saved JPEG files are loaded before enabling Share with Vet. The share call runs directly from the operator's tap, with labelled attachments and clinical details. If file sharing is unavailable, download each image separately and open the vet email draft; attach the downloaded files manually and select the intended recipient. Nothing is sent automatically or included in the Farmer Report.
- This is a read-only photo-access update for saved sessions: no data migration or change to localStorage keys, IndexedDB database/store, storage schema, treatment logic or report design. Existing saved photo files remain accessible on the original browser/device if still present. Missing or partially available files are reported; deleted/lost files cannot be recreated from a previously sent PDF. Back up before updating and retain the same website address; do not uninstall or clear site data.


- [x] Node logic harness with mocked DOM, stored photos and share/email APIs: exact session scope, animal search, existing photo IDs, immediate staged sharing with correctly named attachments and date, fallback download bytes, email draft, missing/partial files, delayed-load cancellation, pending photo preview/processing cancellation and unchanged session/record storage.
- [x] JavaScript syntax, HTML ID uniqueness and release archive/checksum consistency.
- [ ] Test actual IndexedDB photos and native camera/Share with Vet on both Samsung devices, including direct Outlook sharing and manual download/email attachment. Local browser binary unavailable in this test environment; layout, installed PWA updating, offline use and native dialogs still require device verification.
- [ ] From Previous Sessions, select an already completed fictional session, open View animal photos, select the animal, inspect the image, share to a test recipient, then return without reopening or changing the session. Repeat with an active different session. Check Farmer Reports remain image-free.

## 2.5.17 — Delete individual saved sessions

- Previous Sessions now includes a visually distinct Delete session button on each finished session. Finish any active session first. Confirmation identifies the farm, mob, date, animal count, associated photo references and follow-up count. Cancel leaves data unchanged.
- Deletion uses the exact session ID, removes its records and embedded follow-up tasks, and clears a matching finished active-session pointer. It never uses the farm name or animal number as the deletion key. Other sessions and their records are retained. Photos still referenced by other records are preserved.
- The metadata update is attempted before deleting photo files, with best-effort rollback if a storage write fails. If photo cleanup fails, the operator receives an explicit warning; some unreferenced photo files may remain. LocalStorage and IndexedDB are not a single atomic transaction. Use a single open app instance for data changes; concurrent tabs are not fully transactional.
- Deletion is permanent in the app. Previously exported reports, CSVs, calendar reminders and backup copies are not changed. Use an encrypted backup before deleting genuine farm records; restoring a full backup replaces current device data.
- No storage key/schema changes, report template changes or treatment logic changes. The release cache and fingerprint are updated.

- [x] Chromium DOM test with mocked localStorage and photo store: cancel, exact session scope, same animal ID in different sessions, shared photo preservation, finished active-pointer removal, empty session deletion, surviving follow-up count, blocking deletion during an active session, no horizontal overflow at 390px, no script errors.
- [x] JavaScript syntax and deployment archive integrity checks.
- [ ] Real Android/IndexedDB photo deletion, encrypted backup and restore, service worker update and offline tests on approved hosting. Local and live URL navigation blocked in the development environment.
- [ ] Verify cancelled deletion, deletion of one fictional session with photos and follow-ups, and preservation of a second session before using with genuine farm records.

## 2.5.16 — Reopen saved sessions

- Previous Sessions offers Reopen session (or Resume session for an unfinished session) and Resend Farmer Report. The session summary also offers Reopen session. Empty saved sessions can be resumed; report resend is disabled for these.
- Reopening keeps the existing session ID, original farm, mob, operator and start time. The last completion timestamp is retained in `lastCompletedAt`; finishing again records the new end time. Existing animal records, photo references and follow-up tasks are not copied or modified. The last saved animal and ID mode are restored. New entries append to the same session; reports and CSV exports generated afterwards include them. Previously sent reports and exported calendar events are not automatically revised.
- Confirmation identifies the session before reopening; another unfinished active session must be finished first. Finishing with an unsaved entry requires confirmation. Reopening does not edit individual historical records; use a separate new session for a separate visit. Approved hosting is still required for reopening. Storage keys/schema, Farmer Report templates, follow-up logic and backups remain unchanged.
- Back up the device before deploying. Test with fictional records first.

- [x] Chromium DOM simulation at 390px with mocked localStorage and approved hosting: history reopen/cancel, original session ID and count, restart recovery from stored snapshot, blocked switch to different active session, append numeric animal and follow-up, original records and photo IDs retained, finish and reopen from summary, unsaved-entry warning, history resend control present, no horizontal overflow or script errors.
- [ ] Live approved-site service worker and Android phone tests; test real stored photos, encrypted backup/restore, both generated reports, CSV and calendar exports with a reopened session. Navigation to the live URL was blocked in the test environment.


## 2.5.15 — Follow-up management (field-test release)

- Revisit, Arrange Vet Visit and Claw Amp Candidate outcomes preselect a follow-up task. Monitor is optional. One task per animal record; choose the action, responsible role, date and optional instructions. There is no default clinical interval. Undated tasks are shown under Needs scheduling. Changing outcomes updates the suggested action; verify it before saving. Repeat Last Treatment does not copy follow-up dates or notes.
- Follow-up Manager on the start screen and Session follow-ups on the summary screen group tasks by farm and show overdue, due today, upcoming and unscheduled counts. Edit, manually mark vet notified, complete or reopen tasks. Existing historical records are not automatically assigned retrospective tasks.
- Veterinary handover opens an editable draft for the selected farm and current filter/scope. The operator chooses recipients and sends it. Photos remain available through the separate existing Share with Vet flow, never in the Farmer Report or calendar export.
- Calendar reminders download an .ics file containing one event per farm/date for displayed open, dated tasks, at 09:00 local calendar time with a requested alert at event start. Import into an approved work calendar and verify the date, time and alert. Calendar clients may ignore alarms or duplicate re-imported events. Calendar events are not synchronised or cancelled by this app when a task changes. No automatic email or push notifications; role assignment is local and does not notify another person.
- `followup.js` contains the workflow; `record.followup` is an optional additive object stored with the animal. Existing storage keys and schema remain unchanged. Full backups include it through the records array, and undo/delete removes the corresponding task. No changes to the clinical recording rules, report renderers, CSV schema, photos, branding or approved hosting. New file is included in the release shell cache.
- Protect exported handover and calendar files as farm data. Calendar exports include farm and animal IDs; use approved work accounts only. Complete and back up active sessions before deployment.

- [x] Chromium DOM harness with mocked hosting approval and localStorage: outcome selection, saving animal/task, session manager, handover draft, downloadable ICS with alarm, notified/completed/reopened states, edit due date and stored task updates.
- [ ] Verify on both Samsung phones: real calendar import and alert, mail app draft, photo share, offline launch and update, actual encrypted backup/restore and previous-session data.
- [ ] Test multiple animals per farm, overlapping sessions, legacy records and full live clinical workflow before broad rollout.

## 2.5.14 — Automatic birth-ID separators

The Birth ID button no longer includes “/ letters”. Birth ID mode inserts hyphens after the four-letter participant code and two-digit year (e.g. `ABCD240123` → `ABCD-24-0123`). Backspace/Delete is not overridden; subsequent typing and saving complete matching IDs restore the format. Explicit four-digit-year IDs such as `ABCD-2024-0123` and other nonmatching tag formats are preserved. Number mode, leading zeros, original letter case, existing records and the storage schema are unchanged. No preparation or migration required.

- [x] JavaScript formatter and input-handler harness: automatic separators, leading zeros, deletion, caret position, compact and already formatted IDs, numeric mode and save normalisation.
- [ ] Live browser navigation blocked by environment; verify typing, pasting, Next and saving on both Samsung devices.

## 2.5.13 — Animal identification

Number and Birth ID / letters modes share the existing string-valued `cow` field. Number is the default for new sessions; the mode stays selected when saving or clearing an animal and is inferred from the last saved ID when resuming. Letters, numbers, hyphens and single spaces are accepted (maximum 40 characters); leading zeros and entered case are preserved. No storage migration. The CSV column remains `Cow Number` for compatibility. Both report renderers use Animal ID terminology, and longer IDs have room in the medicine table. All existing clinic profiles, treatment logic, branding, backups and IP safeguards are retained.


- [x] Chromium DOM harness: numeric and alphanumeric IDs saved in one session; leading zeros retained; keyboard mode selection and mode retention; 360px layout; history search, CSV output, HTML report and PDF generation. Hosting, storage and logo fetch mocked for this harness.
- [x] PDF text extraction confirmed full standard birth IDs in medicine table and wrapping of a longer test ID.
- [ ] On both Samsung devices, verify native keyboards, Next navigation, session resume, offline use and installed PWA update.
- [ ] Verify actual backup and restore of mixed IDs on a test device.

## 2.5.12 — Modular reports & clinic branding

Built from the 2.5.11 Neutral Branding release. Current default is the existing Vetlife report with the same visual structure and clinical content. The HTML/print renderer (`report.js`), direct PDF renderer (`report-pdf.js`) and shared calculations (`report-data.js`) are separated from `app.js`. IT can configure clinic logos, title, subtitle and optional letterhead line in `report-config.js`. One approved clinic profile is selected per deployment; there is no operator-facing clinic switcher or session-level clinic identifier yet. All configured local JPEG logos and report scripts are precached. See `REPORT-CUSTOMISATION.md` for the exact workflow. No build step, external font requests or storage migration. Existing treatment order, app identity, IP safeguards and encrypted backups are retained. Finish sessions and verify a backup before updating.


- [x] Default HTML and PDF output matched 2.5.11 apart from release version for sample, empty-breakdown and 50-cow fixtures.
- [x] Alternate test profile generated its own PDF title, contact line and aspect-correct JPEG.
- [ ] Verify both report outputs and offline logo availability on a real phone.
- [ ] Verify saved-session report re-sharing, encrypted backup/restore, version updates and recording on target devices.
- [ ] Before a new clinic goes live, check the actual approved letterhead and all historical report reprints.

## 2.5.11 — Neutral branding (historical)

Built from the direct-upload 2.5.10 release plus the operator’s treatment-button placement change. Launcher, maskable, browser and Apple touch icons retain the original artwork, with ash charcoal (#3b3e40) and warm cream (#f2ede0). Versioned icon URLs and offline precache entries support refreshing icon assets; installed launchers may retain an older icon until the browser applies a manifest update. The manifest identity, start URL, scope and approved hosting address are unchanged. Normal precedes Trim; all treatment identifiers and clinical logic are unchanged. The Vetlife Farmer Report logo, system-only fonts, encrypted backups, storage keys, schema and update controls are unchanged. No preparation script is required. Finish active sessions and verify a backup before updating. Do not uninstall or clear site data to refresh the launcher icon. Live device testing is still required.

- [ ] On start screen confirm 2.5.11, then check Normal appears before Trim.
- [ ] Confirm the ash/cream launcher icon and unchanged Vetlife report logo; allow for launcher refresh delay.
- [ ] Check online and offline startup after update, and that previous records/photos remain accessible.

## 2.5.10 — No-preparation deployment (system-font fallback)

This is an upload-ready release built from 2.5.9. No CMD, PowerShell, font downloads, or build step are required. The exact brand faces are used only if already installed on the device; otherwise system fonts are used. No web fonts are requested. The offline service worker no longer requires missing font binaries. The 2.5.8/2.5.9 preparation instructions below are historical, not applicable to this release. All IP safeguards, encrypted backups, approved host, update controls, clinical logic and storage keys remain as in 2.5.9. Direct PDF fonts remain unchanged. Finish active sessions and make a verified backup before updating. Upload all files to the existing site, check for updates, and test offline. Actual phone and live update testing remains required.

## Prior release documentation (historical)


Use a target phone/tablet as well as a desktop browser. Complete this checklist on the final IT-hosted HTTPS URL before production sign-off.

## Installation and offline

- [ ] App loads from final HTTPS path.
- [ ] PWA installs / Add to Home Screen works on the supported device.
- [ ] Installed app opens in portrait presentation.
- [ ] After one successful online load, app reopens and records data with network disabled.
- [ ] Vetlife logo still appears in offline Farmer Report preview and shared PDF.

## Start / History

- [ ] Start Session and View Previous Sessions buttons are the same size.
- [ ] View Previous Sessions works without creating a session.
- [ ] History Back returns to Start when no session is active.
- [ ] Historical Farmer Report can be resent.

## Recording workflow

- [ ] Cow number keypad Next closes keyboard and moves to Hoof selection, not Notes.
- [ ] LF/RF/LR/RR tabs store independent lesion/treatment details.
- [ ] Multiple hooves can be recorded on one cow.
- [ ] Severity 3/4/5 adds Block + NSAID and both can be deselected.
- [ ] Footrot adds Antibiotic to that hoof and it can be deselected.
- [ ] Different treatments on different hooves save correctly.
- [ ] Multiple outcomes save correctly.
- [ ] Use Last Treatment restores the previous plan and medicine mL values.
- [ ] Undo Last Cow removes the cow and associated photos.

## Medicines

- [ ] Metacam defaults to Milk 84 h / Meat 10 d.
- [ ] Key 10% defaults to Milk 0 h / Meat 4 d.
- [ ] Intracillin 300 defaults to Milk 96 h / Meat 10 d.
- [ ] Depocillin defaults to Milk 108 h / Meat 10 d.
- [ ] NSAID requires a drug and mL dose.
- [ ] Antibiotic requires a drug and mL dose.
- [ ] Nerve block requires local-anaesthetic mL.
- [ ] Edited withholding values save/export/report correctly.

## Photos / Vet Reference

- [ ] Camera capture works.
- [ ] Existing-photo selection works.
- [ ] Maximum three photos is enforced.
- [ ] History photo count opens the correct cow photos.
- [ ] Share with Vet includes correct cow summary and images where browser file-share is supported.

## Farmer Report

- [ ] Phone Farmer Report displays Vetlife branding, summary boxes and section cards.
- [ ] Medicines and withholding table is above Lesion breakdown.
- [ ] Medicine table clearly identifies Cow / Treatment / Medicine / Dose / Milk WHP / Meat WHP.
- [ ] Follow-up and Complete Cow Record sections are correct.
- [ ] Photo reference count appears without embedding full photos.
- [ ] Email / Share Farmer Report PDF matches the approved branded layout.
- [ ] Multi-page PDF has continuation branding and sensible page breaks.

## Export / data resilience

- [ ] CSV contains current fields including medicine mL values and independent hoof details.
- [ ] Backup all data downloads JSON successfully.
- [ ] Backup includes photos (test with at least one cow photo).
- [ ] Restore backup replaces test data and restores records, sessions and photos.
- [ ] Migration from the previous 2.4.x browser data opens without losing history.
- [ ] Clear All removes records/sessions/photos after confirmation.

## Final IT checks

- [ ] No browser console errors during normal workflow.
- [ ] Corporate CSP/authentication headers do not break app.js, styles, report preview, PDF generation, sharing or photo previews.
- [ ] Service worker scope/cache behaviour is correct at the final path.
- [ ] Organisational decision on offline/local-data access has been documented and accepted.

## 2.5.1 brand refresh checks
- [ ] Confirm charcoal header/navigation and cream app background.
- [ ] Confirm primary app buttons use soft green with readable dark text.
- [ ] Confirm label accents and tan highlights are visible without being used as low-contrast body text.
- [ ] Confirm Farmer Report print preview and shared PDF use the refreshed palette.
- [ ] Confirm severity 1–5 colours and meanings are unchanged.


## 2.5.2 typography checks

- [ ] Headings use Archivo Narrow Bold; header wordmark and body use Archivo.
- [ ] Labels, scores, cow numbers, dose/withholding values and numeric summaries use IBM Plex Mono.
- [ ] Long labels and table headings wrap without clipping on target phones/tablets.
- [ ] Open online, reload after the service worker is active, then go offline and verify cached fonts and recording.
- [ ] Verify no requests to Google Fonts or other external font origins, both on app and report.
- [ ] Farmer Report preview/print uses the new fonts when available; direct Email / Share PDF remains unchanged.
- [ ] Verify final hosting CSP allows same-origin font requests.

## 2.5.3 clean field label checks

- [ ] Farm, Mob, Operator, Cow number, medicine and Notes labels have no decorative left border or extra left padding.
- [ ] Cow number label is centred; input borders, severity colours and report styling remain unchanged.
- [ ] Update from 2.5.2 on the same URL, verify version 2.5.3 and confirm existing history and offline access.

## 2.5.4 font consistency checks

- [ ] Verify farm-name headings in the recording banner and saved-session list use Archivo Narrow Bold (700).
- [ ] Verify ordinary buttons, wordmark, subtitle, text fields and drug selectors use Archivo.
- [ ] Verify labels, hoof codes, severity buttons and numeric inputs use IBM Plex Mono.
- [ ] Verify no decorative label borders return; check long farm names and phone/tablet layouts.
- [ ] Update from 2.5.3 on the same URL; verify existing records and offline access.

## 2.5.5 mobile readability checks

- [ ] Verify full-width headings and instructions below on phone and tablet.
- [ ] Check long choice buttons, cow number placeholder, medicine fields and sticky actions at narrow widths.
- [ ] Verify existing records, report output and offline behaviour after update.

## 2.5.6 — Centred headings and highlighted instructions

- [ ] Check centred recording headings and taupe instruction pills at narrow phone and tablet widths.
- [ ] Verify instructions wrap without displacing headings; confirm data and offline access remain intact.

## 2.5.7 — App update reliability

- Start screen shows the running app version and Check for updates / Update now controls.
- Checks at startup, on reconnection, when returning to the foreground (30-second throttle), and every five minutes while visible. A new release is staged in a separate Cache Storage cache before activation.
- Update now is available only on the start screen. Finish the current session and return to the start screen first; complete any report sharing before updating. Other open tabs are not automatically reloaded. Close other Hoof Records tabs before updating where practical.
- HTML, CSS and JavaScript use matching release identifiers. Controlled navigation serves the installed shell rather than mixing network HTML with stale cached scripts. The worker checks the published VERSION and matching HTML/config markers before installation. The worker script bypasses the browser HTTP cache for update checks.
- No changes to recording logic, medicine defaults, saved records, sessions, photo DB, storage keys, or report appearance. Do not clear app storage or uninstall to update.
- First migration from 2.5.6 or earlier: open the same hosted URL online in the browser that installed the app, refresh, and check that the start screen shows 2.5.7. Older installed versions do not have the new controls until they load this release. CDN propagation or browser restrictions may delay an update.

- [ ] Upgrade an existing 2.5.6 installation with saved sessions/photos on the same origin. Confirm version and data remain.
- [ ] Publish a test newer release on a test origin; check automatically and manually, verify waiting notification and update from start screen.
- [ ] Keep a cow form open in another tab; ensure no automatic reload while recording.
- [ ] Confirm incomplete releases fail staging without breaking current offline use.
- [ ] Test offline startup and reconnect on both Samsung A55 and S24, including installed home-screen apps.

## 2.5.8 — Local fonts and startup

- Keep existing typography, sizes, palette and layout. Local WOFF2 fonts for app and browser report, with Latin and Latin Extended subsets.
- No external font runtime requests. Require valid font assets in the staged offline shell.
- Defer automatic startup update check until after first frame plus one second; manual check remains available immediately after load.
- Recording logic, storage schema/keys, photo database and direct Email / Share PDF generator unchanged.
- Upload only the completed deployment ZIP created by the preparation tool (not the source kit). Verify online and offline on A55 and S24.

- [ ] Prepare deployment ZIP successfully, confirm eight WOFF2 assets and three license files.
- [ ] Apply update from 2.5.7 with existing saved records; verify history and photos.
- [ ] Compare cold start times online/offline on A55 and S24; check computed font faces and macrons.
- [ ] Verify no third-party font requests; confirm missing font stops update installation.


## 2.5.9 — IP and data protection
- Approved base is the existing GitHub Pages URL, exact origin and path. IT must add new approved bases in config.js before a hosting migration. A copied installation cannot start a new session without editing the guard. Existing active sessions and recovery tools remain available. This is a deterrent, not server-side access control.
- Release fingerprint HR-259-NZ-7F39C2A1 and neutral proprietary notice; ownership/licensing arrangements remain to be agreed. Do not apply this notice to third-party font licenses.
- Full device backups now require a password and use Web Crypto AES-256-GCM, random 96-bit IV and 128-bit salt, PBKDF2-SHA256 (600,000 iterations). No stored password, recovery key or network transmission. Existing plaintext backups can still be restored. Wrong password or tampering fails before restore. CSV/PDF/photo exports and live browser storage are NOT encrypted by this feature. Existing restore replaces records and photos; back up current data first.
- No storage keys/schema changes. No tracking, punitive code, or automatic data deletion. PIN and obfuscation deferred for IT review; static source and live data remain accessible to a determined person with device/source access.
- Test on approved URL with sample records: encrypted backup, wrong password, correct password, cancel, tampered file, legacy backup, photos, offline reopen, and ordinary CSV/PDF exports. On an unapproved test URL confirm warning and disabled Start session; confirm existing recovery remains available. Test large photo backups on each phone before production.
- Use Prepare-2.5.9.cmd in the outer preparation kit before deploying. Font assets and licenses are required for offline staging.
