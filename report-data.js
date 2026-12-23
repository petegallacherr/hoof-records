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

// Single geometry for input, print and direct PDF.
const hoofZones=[['Heel end',0,'M21 81C34 20 89 1 130 24Q158 39 155 99Q99 62 51 93Z',91,52],
['Outer quarter',0,'M21 81L51 93Q74 132 52 162L35 183Q1 134 21 81Z',34,128],
['Outer edge',0,'M35 183L52 162Q80 209 120 250L99 271Q56 225 35 183Z',74,219],
['Toe edge',0,'M99 271L120 250Q156 290 150 232L146 207L170 202L179 294Q181 328 149 311Q126 299 99 271Z',148,292],
['Central sole',1,'M51 93Q99 62 155 99L162 151Q132 200 111 199Q87 198 52 162Q74 132 51 93Z',110,133],
['Forward sole',2,'M52 162Q87 198 111 199Q132 200 162 151L170 202L146 207L150 232Q156 290 120 250Q80 209 52 162Z',128,220]];
// Reuse the existing manual key so Buttons and Diagram toggle one finding.
const ihMarker={id:"manual-Interdigital-Interdigital hyperplasia",path:"M184 108L204 132L184 156L164 132Z"};
const hoofGuide = "Heels at top, toes below. Lateral = outside claw. Medial = inside claw. Colour shows location only.";
// Legacy foot/claw rows and manual items can identify an interdigital symbol.
// Do not infer a sole zone or change any saved data.
function reportItems(d) {
  const entries=d.items?.length?d.items:[d];
  return entries.map(item=>{
    if(item.claw!=="Interdigital" || (item.id && !String(item.id).startsWith("manual-")) ||
       (item.area && item.area!=="Between claws"))return item;
    if(item.lesion==="Interdigital hyperplasia")return {...item,id:ihMarker.id};
    if(item.lesion==="Footrot")return {...item,id:"fr"};
    return item;
  });
}
function illustratedRows(record, compact=false) {
  const details=hoofDetailArray(record);
  return farmerHoofRows(record).map((cells,i)=>{
    const d=details[i], plain={cells};
    if(compact || !d || !record.hoofDetails || !["LF","RF","LR","RR"].includes(d.foot)) return plain;
    const sides=["Lateral","Medial"];
    if(d.foot.startsWith("R")) sides.reverse();
    const parts=sides.flatMap((side,index)=>hoofZones.map(([area,,path],j)=>({
      side,area,path,mirror:!!index,id:side+j
    })));
    parts.push({id:"dd",path:"M184 6L206 44L162 44Z"},
      {id:"fr",path:"M184 58C212 58 212 100 184 100C156 100 156 58 184 58Z"},{...ihMarker});
    const palette=new Map(Object.entries({"White line":"#087d7c","Sole ulcer":"#435ca4",
      Bruising:"#db9433","Sole abscess":"#936327","Digital dermatitis":"#bf4844",Footrot:"#9455a6",
      "Toe ulcer":"#20466f","Interdigital hyperplasia":"#327949"}));
    const groups=new Map();
    for(const item of reportItems(d)) {
      const part=parts.find(p=>p.side ? p.side===item.claw && p.area===item.area : p.id===item.id);
      const color=part?(palette.get(item.lesion)||"#566c47"):null;
      if(part)part.color=color;
      const title=part?.id===ihMarker.id ? item.lesion : [item.lesion==="White line"?"White line disease":item.lesion,item.claw].filter(Boolean).join(" · ");
      const descriptors=(item.descriptors||[]).join(", ");
      const key=JSON.stringify([title,descriptors,color]);
      if(!groups.has(key))groups.set(key,{title,descriptors,color,areas:[]});
      if(part?.id===ihMarker.id)groups.get(key).areas.push("Between claws");
      else if(item.area)groups.get(key).areas.push(item.area);
    }
    if(!parts.some(p=>p.color))return plain;
    const findings=Array.from(groups.values(),g=>({...g,detail:[g.areas.join(", "),g.descriptors].filter(Boolean).join(" · ")}));
    if(d.stone)findings.push({title:"Stone between claws",detail:""});
    return {cells:[hoofName(d.foot),cells[1],cells[2].split(", ").join("\n")],sides,parts:parts.filter(p=>p.side||p.color),findings};
  });
}
