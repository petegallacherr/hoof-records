# Hoof Records 2.6.5 — report customisation for IT

## 2.6.5 — Saved interdigital findings

Regenerate an older session with an explicit Interdigital claw. Check for the hyperplasia diamond or footrot circle in Complete animal record in both outputs. No precise tap is inferred. Entries without location stay in text. Follow-up list, CSV and stored records are unchanged.

## 2.6.4 — Interdigital hyperplasia

Tap the green IH diamond below the footrot circle. Tap again to remove it. Test with a second lesion, swap claw positions, and confirm the diamond stays centred in the complete animal record in both report formats. The Buttons option uses the same selection. Previously saved manual IH findings explicitly marked Interdigital also display the diamond. No storage changes.

## 2.6.3 — Farmer report diagrams

Check Complete animal record in the browser, print preview and shared PDF. Compare marked areas on left and right feet, mixed lesions and swapped entry view. Printed labels always use the standard sole view. The follow-up list stays text-only. Manual findings and older sessions without saved areas remain in writing. Test resending a session and confirm medicines, outcomes and notes. The shared hoof geometry lives in report-data.js.

## 2.6.2 — Multi-area hoof map

Use findingLines for the individual findings and findingNames for distinct types per hoof. farmerHoofRows supplies the screen and PDF templates. Preserve line breaks within the lesion column.

## 2.6.1 — PDF row alignment

Labels and counts now share the centre of each alternating row in all four PDF breakdowns. Generate a fresh PDF to see the change. Check the second and fourth rows in each box.

## 2.6.0 — Claw selection and per-hoof reports

Claw and lesion details are optional for each hoof. Tap the chosen claw again to clear it. Footrot and interdigital hyperplasia suggest Interdigital. Toe ulcer has its own button. Record hoof wall cracks under Other. Normal clears other treatments on that hoof.

Farmer reports list each hoof alongside its lesion and treatment. Older animal-level entries stay grouped. Photos remain available separately for vets. CSV adds two columns at the end for claw and descriptors. Export filenames use the local date.

## Separation of responsibilities

| File | Purpose |
|---|---|
| `report-config.js` | Approved clinic profiles, active deployment profile, JPEG logo path and dimensions, title/subtitle, optional contact line |
| `report-data.js` | Shared clinical counts, follow-up selection and medicine/withholding data; no layout |
| `report.js` | HTML report sections and order; opens printable preview |
| `report.css` | Browser preview and printed letterhead layout, colours, typography, margins |
| `report-pdf.js` | Direct Email / Share PDF drawing commands, logo placement, headings, tables, pagination |
| `app.js` | Recording, storage and selection of session; launches and shares reports |
| `sw.js` | Offline precache of all report scripts and configured logo paths |

The default Vetlife report is unchanged. No alternative official clinic assets were provided, so no other clinic profile is enabled or invented. App branding remains independent of report branding.

## Add a new clinic

1. Obtain permission to use the official clinic logo and approved letterhead. Export an RGB JPEG (not PNG renamed to JPG), ideally with a white background; retain its original aspect ratio. Put it inside the app, e.g. `logos/clinic-a.jpg`.
2. Open `report-config.js`. Add a new key inside `profiles` using the existing Vetlife object as a model. Replace the example values below with the actual approved data.

```js
clinicA: Object.freeze({
  clinicName: "Example Clinic", // Replace with approved name
  logoPath: "./logos/clinic-a.jpg",
  logoWidth: 600,  // Actual image width in pixels
  logoHeight: 200, // Actual image height in pixels
  title: "Hoof Trimming Report",
  subtitle: "Session findings and treatment record",
  letterheadLine: "Example contact line" // Optional, keep short for PDF
})
```

3. Set `activeProfile: "clinicA"` for that deployment, retaining the existing Vetlife profile if needed. Both report methods use the selected profile. All configured logo files must be present even if not selected, as they are precached. Use only relative local JPEG paths without parent traversal. There is no separate manual logo list to maintain in `sw.js`.
4. For a new design, edit `report.js` and `report.css` for browser/print; edit `report-pdf.js` for the direct email/share layout. The PDF renderer currently uses built-in Helvetica and fixed positions. Keep report titles/contact lines short and verify they fit the header, including continuation pages. PDF text has the original ASCII-only limitation. Both output paths should retain the medicine and withholding table, follow-ups, complete records and important note. Do not add management advice to this report or change recorded medicine defaults as part of a visual redesign.
5. Increment the release consistently in `config.js`, `report-config.js`, `sw.js`, `VERSION`, `index.html`, `manifest.webmanifest` and the release identification/notice, and regenerate checksums. Publish all files together on the existing approved HTTPS base. For a new hosting address, IT must first configure the approved deployment base and plan backup/restore, since browser storage is origin-scoped.
6. Test new and previous sessions in both Print / Save PDF and Email / Share PDF, including offline startup and report creation, all medicines, multiple hooves, long names/notes and multipage reports. Check both phone and A4 print layout. Test backup and restore. Sign off the clinic letterhead before deployment.

## Current scope and future clinic selection

This is configuration-based branding, not a staff-facing clinic selector. Reports re-generated from history currently use the active deployment profile, not a profile recorded at the time of treatment. Do not change the active clinic on a shared recording installation if historical reports need their original letterhead. For shared Comhla installations, implement an explicit clinic selection stored with each session (and an agreed legacy-session default), then resolve report branding from that saved identifier. Establish access controls and data ownership with IT before introducing shared hosting or clinic accounts. This release intentionally does not add accounts or change the data schema.

## Verification for this refactor

Default report HTML and raw PDF output were identical to 2.5.11 except release-version strings for three synthetic fixtures, including a 50-cow multipage report, legacy hoof/outcome fields, multiple hoof lesions, photo references, notes, missing dose and nil withholding. A synthetic alternate JPEG profile verified both output titles, logo geometry and contact line. A simulated service-worker installation verified all report scripts and the default logo are present and precached. No test clinic assets are included. Live device/offline service-worker and share testing remain required.
