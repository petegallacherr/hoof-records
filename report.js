// Browser report template and Print / Save PDF window. Edit structure here; styles in report.css.
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function openFarmerReportWindow(session, records) {
  const brand = getFarmerReportBrand();
  const { averageSeverity, highSeverity, treatmentCounts, lesionCounts, footCounts,
    outcomeCounts, revisitRecords, medicineRecords } = buildFarmerReportData(records);
  const medicines = medicineRecords.map(item => ({ ...item, dose: item.doseMl ? `${item.doseMl} mL` : "—" }));
  const BRAND_STYLESHEET_URL = new URL(`${CONFIG.brand.fontStylesheetUrl}?v=${APP_VERSION}`, window.location.href).href;
  const REPORT_STYLESHEET_URL = new URL(`./report.css?v=${APP_VERSION}`, window.location.href).href;
  const breakdownRows = (entries, emptyText = "None recorded") =>
    entries.length
      ? entries.map(([name, count]) =>
          `<tr><td>${escapeHtml(name)}</td><td class="number">${count}</td></tr>`
        ).join("")
      : `<tr><td colspan="2" class="empty">${emptyText}</td></tr>`;

  const medicineRows = medicines.length
    ? medicines.map(item => `
        <tr>
          <td>${escapeHtml(item.cow)}</td>
          <td>${escapeHtml(item.type)}</td>
          <td>${escapeHtml(item.drug)}</td>
          <td>${escapeHtml(item.dose || "—")}</td>
          <td>${escapeHtml(item.milk)}</td>
          <td>${escapeHtml(item.meat)}</td>
        </tr>`).join("")
    : `<tr><td colspan="6" class="empty">No medicines recorded.</td></tr>`;

  const followUpRows = revisitRecords.length
    ? revisitRecords.map(record => `
        <tr>
          <td>${escapeHtml(record.cow)}</td>
          <td>${escapeHtml(record.severity)}</td>
          <td>${escapeHtml(footText(record) || "—")}</td>
          <td>${escapeHtml(hoofDetailsText(record) || record.lesion || "—")}</td>
          <td>${escapeHtml((Array.isArray(record.outcome) ? record.outcome : (record.outcome ? [record.outcome] : [])).join(" + ") || "—")}</td>
          <td>${escapeHtml(photoReferenceText(record))}</td>
          <td>${escapeHtml(record.notes || "—")}</td>
        </tr>`).join("")
    : `<tr><td colspan="7" class="empty">No revisit, veterinary visit, or claw amputation candidates recorded.</td></tr>`;

  const recordRows = records.map(record => `
    <tr>
      <td>${escapeHtml(record.cow)}</td>
      <td>${escapeHtml(record.severity)}</td>
      <td>${escapeHtml(footText(record) || "—")}</td>
      <td>${escapeHtml(hoofDetailsText(record) || record.lesion || "—")}</td>
      <td>${escapeHtml((record.treatment || []).join(" + ") || "—")}</td>
      <td>${escapeHtml((Array.isArray(record.outcome) ? record.outcome : (record.outcome ? [record.outcome] : [])).join(" + ") || "—")}</td>
      <td>${escapeHtml(photoReferenceText(record))}</td>
      <td>${escapeHtml(record.notes || "—")}</td>
    </tr>`).join("");

  const reportDate = new Date(session.startDateTime).toLocaleDateString();
  const generatedDate = new Date().toLocaleString();

  const reportHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(brand.title)} - ${escapeHtml(session.farm)}</title>
<link rel="stylesheet" href="${BRAND_STYLESHEET_URL}">
<link rel="stylesheet" href="${REPORT_STYLESHEET_URL}">
</head>
<body>
  <div class="toolbar">
    <button id="reportPrintBtn" class="print-btn" type="button">Print / Save PDF</button>
    <button id="reportCloseBtn" class="close-btn" type="button">Close</button>
  </div>

  <main class="page">
    <header class="report-header">
      <div class="brand">
        <img src="${escapeHtml(brand.logoUrl)}" alt="${escapeHtml(brand.clinicName)}" class="vetlife-report-logo">
        <div class="report-title-block">
          <h1>${escapeHtml(brand.title)}</h1>
          <p class="subtitle">${escapeHtml(brand.subtitle)}</p>${brand.letterheadLine ? `
          <p class="letterhead-line">${escapeHtml(brand.letterheadLine)}</p>` : ""}
        </div>
      </div>
      <div class="report-meta">
        <div><strong>Report date:</strong> ${escapeHtml(reportDate)}</div>
        <div><strong>Generated:</strong> ${escapeHtml(generatedDate)}</div>
      </div>
    </header>

    <div class="report-body">
    <section class="details">
      <div class="detail"><span>Farm</span><strong>${escapeHtml(session.farm || "—")}</strong></div>
      <div class="detail"><span>Mob</span><strong>${escapeHtml(session.mob || "—")}</strong></div>
      <div class="detail"><span>Operator</span><strong>${escapeHtml(session.operator || "—")}</strong></div>
      <div class="detail"><span>Session started</span><strong>${escapeHtml(new Date(session.startDateTime).toLocaleString())}</strong></div>
      <div class="detail"><span>Session completed</span><strong>${escapeHtml(session.endDateTime ? new Date(session.endDateTime).toLocaleString() : "Not recorded")}</strong></div>
    </section>

    <section class="metrics">
      <div class="metric"><span>Animals examined</span><strong>${records.length}</strong></div>
      <div class="metric"><span>Average severity</span><strong>${averageSeverity}</strong></div>
      <div class="metric"><span>Severity 4–5</span><strong>${highSeverity}</strong></div>
      <div class="metric"><span>Follow-up animals</span><strong>${revisitRecords.length}</strong></div>
    </section>

    <section class="medicine-section">
      <h2 class="section-title">Medicines and withholding periods</h2>
      <p class="section-help">Each row shows exactly which animal received each medicine or nerve block treatment.</p>
      <table>
        <thead><tr><th>Animal ID</th><th>Treatment</th><th>Medicine</th><th>Dose</th><th>Milk WHP</th><th>Meat WHP</th></tr></thead>
        <tbody>${medicineRows}</tbody>
      </table>
    </section>

    <section class="two-col avoid-break">
      <div class="report-card">
        <h2>Lesion breakdown</h2>
        <table><thead><tr><th>Lesion</th><th class="number">Animals</th></tr></thead>
        <tbody>${breakdownRows(lesionCounts)}</tbody></table>
      </div>
      <div class="report-card">
        <h2>Treatments provided</h2>
        <table><thead><tr><th>Treatment</th><th class="number">Animals</th></tr></thead>
        <tbody>${breakdownRows(treatmentCounts)}</tbody></table>
      </div>
    </section>

    <section class="two-col avoid-break">
      <div class="report-card">
        <h2>Affected feet</h2>
        <table><thead><tr><th>Hoof/Hooves</th><th class="number">Animals</th></tr></thead>
        <tbody>${breakdownRows(footCounts)}</tbody></table>
      </div>
      <div class="report-card">
        <h2>Recorded outcomes</h2>
        <table><thead><tr><th>Outcome</th><th class="number">Animals</th></tr></thead>
        <tbody>${breakdownRows(outcomeCounts)}</tbody></table>
      </div>
    </section>

    <section class="follow-up-section">
      <h2 class="section-title">Follow-up list</h2>
      <table>
        <thead><tr><th>Animal ID</th><th>Severity</th><th>Hoof/Hooves</th><th>Lesion</th><th>Outcome(s)</th><th>Photos</th><th>Notes</th></tr></thead>
        <tbody>${followUpRows}</tbody>
      </table>
    </section>

    <section class="complete-section">
      <h2 class="section-title">Complete animal record</h2>
      <table>
        <thead><tr><th>Animal ID</th><th>Severity</th><th>Hoof/Hooves</th><th>Lesion</th><th>Treatment</th><th>Outcome(s)</th><th>Photos</th><th>Notes</th></tr></thead>
        <tbody>${recordRows}</tbody>
      </table>
    </section>

    <div class="note">
      This report records the lesions and treatments entered during the hoof-trimming session.
      It does not include farm-management recommendations or results of a Hooflife investigation.
      Treatment and withholding information must be recorded and entered as per the farms animal health plan.
      All treatments and animal identity details are recorded to the best of our abilities.  
    </div>

    <footer class="footer">
      Generated by Hoof Records V${escapeHtml(APP_VERSION)}
    </footer>
    </div>
  </main>
</body>
</html>`;

  const reportWindow = window.open("", "_blank");
  if (!reportWindow) {
    alert("The report window was blocked. Allow pop-ups for this page, then try again.");
    return;
  }

  reportWindow.document.open();
  reportWindow.document.write(reportHtml);
  reportWindow.document.close();

  const reportPrintBtn = reportWindow.document.getElementById("reportPrintBtn");
  const reportCloseBtn = reportWindow.document.getElementById("reportCloseBtn");
  reportPrintBtn?.addEventListener("click", () => reportWindow.print());
  reportCloseBtn?.addEventListener("click", () => reportWindow.close());
}


