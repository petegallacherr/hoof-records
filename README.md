# Hoof Records 2.5.6

Vetlife IT handover release with Hooflife-aligned colours and typography.

Hoof Records is a static, offline-capable PWA for recording dairy-cow hoof trimming and lameness sessions. It has no framework, build step, server database, account system or cloud sync. All operational data remains in browser storage on the device unless the operator explicitly exports, backs up or shares it.

## Deploy

Serve the complete contents of this folder together from a dedicated HTTPS path, for example `/hoof-records/`. Do not rename or omit the runtime files without updating the references in `index.html` and `sw.js`.

Recommended: serve it as a normal authenticated page/path rather than inside an iframe. If an iframe is mandatory, IT will need to allow the capabilities used by the app, including local browser storage, downloads/popups where applicable, Web Share, and service-worker/PWA behaviour.

## Runtime files

- `index.html` — semantic UI only
- `styles.css` — application styling
- `report.css` — printable Farmer Report styling
- `config.js` — release/storage/medicine configuration
- `app.js` — application behaviour and report generation
- `sw.js` — offline cache/service worker
- `manifest.webmanifest` — PWA manifest
- `vetlife-logo.jpg` — report branding
- icon PNG files — install icons

See `IT-HANDOVER.md` for architecture, security/storage notes and migration guidance.


## Typography

Archivo Narrow Bold (headlines), Archivo (body and wordmark), IBM Plex Mono (labels, scores and numeric fields). Fonts are requested from Google Fonts and cached by the service worker when available. Open the updated app online before field use; if fonts cannot be fetched or cached, readable system fallbacks are used. The direct Email / Share PDF keeps its existing built-in PDF fonts; browser preview and Print / Save PDF use the new typography when available.

## 2.5.3 label cleanup

Removed the decorative left border and matching padding from app field labels. Fonts, palette, Farmer Report and recording/storage behaviour are unchanged from 2.5.2.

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
