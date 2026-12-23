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

  function animalRow({cells,sides,parts,findings}) {
    if(!parts)return '<tr>'+cells.map(value=>'<td>'+escapeHtml(value)+'</td>').join("")+'</tr>';
    const shapes=parts.map(p=>`<path transform="${p.mirror?'translate(368 0) scale(-1 1)':'translate(0 0)'}" fill="${p.color||'#f4f4ef'}" d="${p.path}"/>`).join("");
    const map=`<svg viewBox="0 0 368 382" aria-hidden="true"><g font-size="36" text-anchor="middle" fill="#404650"><text x="89" y="39">${sides[0]}</text><text x="279" y="39">${sides[1]}</text></g><g transform="translate(0 54)" stroke="#65707b" stroke-width="3" stroke-linejoin="round">${shapes}</g></svg>`;
    const labels=findings.map(g=>`<div class="finding"><strong>${g.color?'<i style="background:'+g.color+'"></i>':''}${escapeHtml(g.title)}</strong>${g.detail?'<br>'+escapeHtml(g.detail):''}</div>`).join("");
    return `<tr class="mapped"><td><b>${escapeHtml(cells[0])}</b>${map}</td><td>${labels}</td><td>${escapeHtml(cells[2])}</td></tr>`;
  }
  const card = (record,compact) => `<article class="animal-card">
    <h3>Animal ${escapeHtml(record.cow)} <span>Severity ${escapeHtml(record.severity)}/5</span></h3>
    <table><thead><tr><th>Hoof</th><th>Lesion and location</th><th>Treatment</th></tr></thead>
    <tbody>${illustratedRows(record,compact).map(animalRow).join("")}</tbody></table>
    <p><strong>Outcome:</strong> ${escapeHtml(outcomeText(record)||"—")}</p>
    ${record.notes?`<p><strong>Notes:</strong> ${escapeHtml(record.notes)}</p>`:""}
  </article>`;
  const followUpRows = revisitRecords.map(r=>card(r,true)).join("") || "<p>No follow-ups recorded.</p>";
  const recordRows = records.map(r=>card(r,false)).join("");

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
        <table><thead><tr><th>Lesion</th><th class="number">Hooves</th></tr></thead>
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
      ${followUpRows}
    </section>

    <section class="complete-section">
      <h2 class="section-title">Complete animal record</h2>
      ${records.some(r=>illustratedRows(r).some(row=>row.parts))?'<p class="guide">'+hoofGuide+'</p>':""}
      ${recordRows}
    </section>

    <div class="note">
      This report records the lesions and treatments entered during the hoof-trimming session.
      It does not include farm-management recommendations or results of a Hooflife investigation.
      Treatment and withholding information must be recorded and entered as per the farm’s animal health plan.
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


