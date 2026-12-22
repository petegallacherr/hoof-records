// Shared Farmer Report calculations. Presentation belongs in report.js / report-pdf.js.
// Record formatting helpers remain in app.js; these functions run only after startup.
function countValues(values) {
  const counts = {};
  values.filter(Boolean).forEach(value => {
    counts[value] = (counts[value] || 0) + 1;
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}

function formatWithholding(value, unit) {
  if (value === "" || value === null || value === undefined) return "—";
  const numeric = Number(value);
  const label = numeric === 1
    ? String(unit || "").replace(/s$/, "")
    : (unit || "");
  return `${value} ${label}`.trim();
}

function buildFarmerReportData(records) {
  const averageSeverity = (records.reduce((sum, record) => sum + Number(record.severity || 0), 0) / records.length).toFixed(1);
  const highSeverity = records.filter(record => Number(record.severity) >= 4).length;
  const treatmentCounts = countValues(records.flatMap(record => (record.treatment || []).filter(t=>t!=="No" || record.treatment.length===1).map(t=>treatmentLabel([t]))));
  const lesionCounts = countValues(records.flatMap(record => hoofDetailArray(record).flatMap(findingNames)));
  const footCounts = countValues(records.flatMap(record => footArray(record).map(hoofName)));
  const outcomeCounts = countValues(records.flatMap(outcomeArray));
  const revisitRecords = records.filter(record => outcomeArray(record).some(outcome =>
    ["Revisit", "Arrange Vet Visit", "Claw Amp Candidate"].includes(outcome)));
  const medicineRecords = [];
  records.forEach(record => {
    for (const [prefix, type] of [["nsaid", "NSAID"], ["antibiotic", "Antibiotic"]]) {
      if (!record[prefix + "Drug"]) continue;
      medicineRecords.push({ cow: record.cow, type, drug: record[prefix + "Drug"],
        doseMl: record[prefix + "DoseMl"],
        milk: formatWithholding(record[prefix + "MilkWhp"], record[prefix + "MilkUnit"]),
        meat: formatWithholding(record[prefix + "MeatWhp"], record[prefix + "MeatUnit"]) });
    }
    if (record.localAnaestheticDoseMl) medicineRecords.push({ cow: record.cow,
      type: "Nerve block", drug: "Local anaesthetic", doseMl: record.localAnaestheticDoseMl,
      milk: "—", meat: "—" });
  });
  return { averageSeverity, highSeverity, treatmentCounts, lesionCounts, footCounts,
    outcomeCounts, revisitRecords, medicineRecords };
}

function getFarmerReportBrand() {
  const settings = globalThis.HOOF_RECORDS_REPORT_CONFIG;
  const brand = settings?.profiles[settings.activeProfile];
  if (!brand) throw new Error("Report clinic profile is not configured.");
  return { ...brand, logoUrl: new URL(brand.logoPath, window.location.href).href };
}

function hoofName(foot) {
  return ({LF:"Left front", RF:"Right front", LR:"Left rear", RR:"Right rear"})[normalizeFootCode(foot)] || foot || "—";
}
function treatmentLabel(values) {
  const items=Array.isArray(values)?values:values?[values]:[];
  return items.map(t=>({No:items.length>1?"Normal":"No treatment",Nerve:"Nerve block",Refil:"Refil kit (CuSO4)"})[t] || t).join(", ");
}
function farmerHoofRows(r) {
  const details=hoofDetailArray(r);
  // Older animal-level records cannot reliably associate a treatment with a particular foot.
  if (!r.hoofDetails || !details.length) return [[footArray(r).map(hoofName).join(", ") || "—",r.lesion || "—",treatmentLabel(r.treatment) || "—"]];
  return details.map(d=>Array.isArray(d.items)?[hoofName(d.foot),findingLines(d).join("\n"),treatmentLabel(d.treatment)||"—"]:[
    [hoofName(d.foot),d.claw].filter(Boolean).join("\n"),
    [d.lesion || "—",(d.descriptors || []).join(", ")].filter(Boolean).join("\n"),
    treatmentLabel(d.treatment) || "—"
  ]);
}
