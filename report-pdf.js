// Direct Email / Share PDF renderer. Page layout and PDF drawing commands live here.
function pdfPlainText(value) {
  return String(value ?? "")
    .replace(/[·•]/g, " - ").replace(/[\r\n\t]/g, " ")
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E]/g, "?");
}

function pdfEscapeText(value) {
  return pdfPlainText(value)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapPdfText(value, maxChars = 88) {
  const text = pdfPlainText(value).trim();
  if (!text) return [""];

  const words = text.split(/\s+/);
  const lines = [];
  let line = "";

  words.forEach(word => {
    if (!line) {
      line = word;
      return;
    }
    if ((line + " " + word).length <= maxChars) {
      line += " " + word;
    } else {
      lines.push(line);
      line = word;
    }
  });

  if (line) lines.push(line);
  return lines;
}

async function buildFarmerReportPdfBlob(session, records) {
  if (!session || !Array.isArray(records) || !records.length) return null;
  const brand = getFarmerReportBrand();
  const logoResponse = await fetch(brand.logoUrl);
  if (!logoResponse.ok) throw new Error("Clinic report logo could not be loaded.");
  const logoBytes = new Uint8Array(await logoResponse.arrayBuffer());
  const logoPdfHex = Array.from(logoBytes, byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  const { averageSeverity, highSeverity, treatmentCounts, lesionCounts, footCounts,
    outcomeCounts, revisitRecords, medicineRecords } = buildFarmerReportData(records);
  const medicines = medicineRecords.map(item => ({ cow: String(item.cow || "-"),
    treatment: item.type, medicine: item.drug, dose: `${item.doseMl || "-"} mL`, milk: item.milk, meat: item.meat }));
  // Fit any clinic logo into the original 145 x 63 point letterhead area without stretching it.
  const logoScale = Math.min(145 / brand.logoWidth, 63 / brand.logoHeight);
  const logoW = Math.round(brand.logoWidth * logoScale);
  const logoH = Math.round(brand.logoHeight * logoScale);
  const logoX = 42 + (145 - logoW) / 2;
  const logoY = 764 + (63 - logoH) / 2;

  const pages = [[]];
  let pageIndex = 0;
  let y = 800;
  const left = 42;
  const bottom = 48;

  const currentPage = () => pages[pageIndex];

  function newPage() {
    pages.push([]);
    pageIndex += 1;
    y = 800;

    // Continuation-page header so shared PDFs retain the same report identity.
    fillRect(0, 812, 595, 30, 0.949, 0.929, 0.878);
    fillRect(0, 812, 8, 30, 0.788, 0.620, 0.447);
    currentPage().push(
      `BT /F2 9 Tf 0.251 0.275 0.314 rg ${left} 823 Td (${pdfEscapeText(brand.title.toUpperCase())} - ${pdfEscapeText(session.farm || "Farm")}) Tj ET`
    );
    currentPage().push(
      `BT /F1 8 Tf 0.369 0.392 0.420 rg 465 823 Td (Page ${pageIndex + 1}) Tj ET`
    );
    y = 794;
  }

  function ensureSpace(height) {
    if (y - height < bottom) newPage();
  }

  function addText(value, size = 10, bold = false, x = left) {
    ensureSpace(size + 7);
    currentPage().push(
      `BT /${bold ? "F2" : "F1"} ${size} Tf 0.251 0.275 0.314 rg ${x} ${y} Td (${pdfEscapeText(value)}) Tj ET`
    );
    y -= size + 5;
  }

  function addWrapped(value, size = 9, bold = false, x = left, maxChars = 88) {
    wrapPdfText(value, maxChars).forEach(line => addText(line, size, bold, x));
  }

  function addGap(amount) {
    ensureSpace(amount);
    y -= amount;
  }

  function addRule() {
    ensureSpace(8);
    currentPage().push(`0.55 w 0.737 0.667 0.608 RG ${left} ${y} m 553 ${y} l S`);
    y -= 8;
  }

  function fillRect(x, yPos, width, height, r, g, b) {
    currentPage().push(`q ${r} ${g} ${b} rg ${x} ${yPos} ${width} ${height} re f Q`);
  }

  function strokeRect(x, yPos, width, height, r = 0.847, g = 0.820, b = 0.773) {
    currentPage().push(`q 0.65 w ${r} ${g} ${b} RG ${x} ${yPos} ${width} ${height} re S Q`);
  }

  function addMetricBox(label, value, x, width, fillR, fillG, fillB) {
    fillRect(x, y - 54, width, 50, fillR, fillG, fillB);
    currentPage().push(`BT /F2 8 Tf 1 1 1 rg ${x + 9} ${y - 17} Td (${pdfEscapeText(label)}) Tj ET`);
    currentPage().push(`BT /F2 18 Tf 1 1 1 rg ${x + 9} ${y - 40} Td (${pdfEscapeText(value)}) Tj ET`);
  }

  function addHeading(value) {
    addGap(9);
    ensureSpace(32);

    // Small Vetlife-style section tab, matching the visual report more closely.
    fillRect(left, y - 23, 250, 23, 0.251, 0.275, 0.314);
    fillRect(left, y - 23, 6, 23, 0.788, 0.620, 0.447);
    currentPage().push(
      `BT /F2 10 Tf 1 1 1 rg ${left + 14} ${y - 15.5} Td (${pdfEscapeText(value)}) Tj ET`
    );
    y -= 31;
  }

  function addPdfCellText(value, x, yPos, size = 7.2, bold = false, white = false) {
    const color = white ? "1 1 1 rg" : "0.251 0.275 0.314 rg";
    currentPage().push(
      `BT /${bold ? "F2" : "F1"} ${size} Tf ${color} ${x} ${yPos} Td (${pdfEscapeText(value)}) Tj ET`
    );
  }

  function addMedicineTableHeader(widths) {
    const labels = ["ANIMAL ID", "TREATMENT", "MEDICINE", "DOSE", "MILK WHP", "MEAT WHP"];
    const rowHeight = 20;

    fillRect(left, y - rowHeight, 511, rowHeight, 0.251, 0.275, 0.314);

    let x = left;
    labels.forEach((label, index) => {
      addPdfCellText(label, x + 5, y - 13.5, 7, true, true);
      x += widths[index];
    });

    y -= rowHeight;
  }

  function addMedicineTable(rows) {
    // Give longer animal IDs room without changing the numeric-only table width.
    const wideIds = rows.some(row => String(row.cow).length > 6);
    const widths = wideIds ? [110, 82, 118, 62, 67, 72] : [48, 82, 118, 62, 98, 103];

    addMedicineTableHeader(widths);

    rows.forEach((row, rowIndex) => {
      const idText = pdfPlainText(row.cow || "-");
      const idLines = idText.match(wideIds ? /.{1,14}/g : /.{1,6}/g) || ["-"];
      const rowHeight = 20 + (idLines.length - 1) * 10;
      if (y - rowHeight < bottom) {
        newPage();
        addHeading("MEDICINES AND WITHHOLDING PERIODS - CONTINUED");
        addMedicineTableHeader(widths);
      }

      if (rowIndex % 2 === 1) {
        fillRect(left, y - rowHeight, 511, rowHeight, 0.949, 0.929, 0.878);
      }

      strokeRect(left, y - rowHeight, 511, rowHeight);

      const values = [
        row.cow,
        row.treatment,
        row.medicine,
        row.dose,
        row.milk,
        row.meat
      ];

      let x = left;
      values.forEach((value, index) => {
        if (index === 0) {
          idLines.forEach((line, lineIndex) => addPdfCellText(line, x + 5, y - 13.5 - lineIndex * 10, 7.2, true));
        } else {
          addPdfCellText(value || "-", x + 5, y - 13.5, index === 2 ? 6.9 : 7.2, index === 1, false);
        }
        x += widths[index];
      });

      y -= rowHeight;
    });

    addGap(3);
  }

  const breakdownRowHeight = 18;
  function breakdownCardHeight(entries) {
    return 30 + Math.max(1, entries.length) * breakdownRowHeight + 8;
  }

  function drawBreakdownCard(title, entries, x, width, topY, height) {
    // Card background and border.
    fillRect(x, topY - height, width, height, 0.992, 0.988, 0.973);
    strokeRect(x, topY - height, width, height);

    // Header strip.
    fillRect(x, topY - 25, width, 25, 0.404, 0.443, 0.502);
    fillRect(x, topY - 25, 5, 25, 0.788, 0.620, 0.447);
    addPdfCellText(title, x + 12, topY - 16.5, 8.3, true, true);

    const bodyTop = topY - 30;
    const rows = entries.length ? entries : [["None recorded", ""]];

    rows.forEach(([name, count], index) => {
      const rowBottom = bodyTop - (index + 1) * breakdownRowHeight;
      // PDF y coordinates increase upwards. Centre the visible glyphs above their baseline.
      const rowY = rowBottom + breakdownRowHeight / 2 - 2.7;
      if (index % 2 === 1) {
        fillRect(x + 1, rowBottom, width - 2, breakdownRowHeight, 0.949, 0.929, 0.878);
      }

      addPdfCellText(name, x + 10, rowY, 7.8, false, false);

      if (count !== "") {
        addPdfCellText(String(count), x + width - 25, rowY, 8, true, false);
      }

    });
  }

  function addBreakdownCardPair(leftTitle, leftEntries, rightTitle, rightEntries) {
    addGap(10);

    const gap = 12;
    const width = (511 - gap) / 2;
    const height = Math.max(
      breakdownCardHeight(leftEntries),
      breakdownCardHeight(rightEntries)
    );

    ensureSpace(height + 4);

    const topY = y;
    drawBreakdownCard(leftTitle, leftEntries, left, width, topY, height);
    drawBreakdownCard(
      rightTitle,
      rightEntries,
      left + width + gap,
      width,
      topY,
      height
    );

    y -= height + 6;
  }

  const rgb=hex=>hex.slice(1).match(/../g).map(v=>+(parseInt(v,16)/255).toFixed(3));
  // Convert the absolute M/L/C/Q/Z paths from the entry screen to PDF curves.
  function drawMap(row,top) {
    addPdfCellText(row.cells[0],left+41,top-13,9,true);
    row.sides.forEach((side,i)=>addPdfCellText(side,left+27+i*46,top-25,8));
    for(const part of row.parts){
      const ops=["q",part.mirror?"-.25 0 0 -.25":" .25 0 0 -.25",left+(part.mirror?110:18),top-28,"cm",
        ...rgb(part.color||"#f4f4ef"),"rg .396 .439 .482 RG 3 w 1 j"];
      let x=0,y=0;
      for(const [,cmd,args] of part.path.matchAll(/([MLCQZ])([^MLCQZ]*)/g)){
        if(cmd==="Z"){ops.push("h");continue}
        const a=args.trim().split(/ +/).map(Number);
        if(cmd==="Q"){
          const [u,v,h,k]=a;
          ops.push((x+2*u)/3,(y+2*v)/3,(h+2*u)/3,(k+2*v)/3,h,k,"c");
        }else ops.push(...a,cmd.toLowerCase());
        [x,y]=a.slice(-2);
      }
      currentPage().push(ops.join(" ")+" B Q");
    }
  }
  const showGuide=records.some(r=>illustratedRows(r).some(row=>row.parts));
  function addRecordCard(record, compact=false, heading="") {
    const title = `Animal ${record.cow}  |  Severity ${record.severity}/5`;
    const xs=[left+11,left+137,left+355];
    const linesFor=(value,limit)=>String(value).split("\n").flatMap(part=>wrapPdfText(part,limit))
      .flatMap(line=>line.match(new RegExp(".{1,"+limit+"}","g")) || [""]);
    const guide=heading&&!compact&&showGuide;
    const rows=illustratedRows(record,compact).map(row=>{
      const columns=row.cells.map((v,i)=>linesFor(v,[22,39,25][i]));
      if(row.parts){
        columns[1]=row.findings.flatMap((g,i)=>[
          ...(i?[{text:""}]:[]),
          ...linesFor(g.title,32).map((text,n)=>({text,bold:true,color:n?null:g.color})),
          ...(g.detail?linesFor(g.detail,36).map(text=>({text})):[])
        ]);
        columns[2]=linesFor(row.cells[2],23);
      }
      return {...row,columns,height:Math.max(row.parts?117:0,Math.max(...columns.map(c=>c.length))*11+9)};
    });
    const tail=[...linesFor("Outcome: "+(outcomeText(record)||"-"),80),
      ...(record.notes?linesFor("Notes: "+record.notes,80):[])];
    const base=44+rows.reduce((n,r)=>n+r.height,0);
    const total=base+tail.length*11+12;
    ensureSpace(Math.min(738,total+8+(heading?40:0)+(guide?18:0)));
    if(heading) addHeading(heading);
    if(guide){addPdfCellText(hoofGuide,left,y-9,9);y-=18;}
    function banner(continued) {
      fillRect(left,y-24,511,24,.404,.443,.502);
      fillRect(left,y-24,6,24,.788,.620,.447);
      addPdfCellText(title+(continued?" (continued)":""),left+12,y-16,9,true,true);
      y-=24;
    }
    function tableHeader(continued){
      banner(continued);
      fillRect(left,y-20,511,20,.949,.929,.878);
      ["HOOF","LESION AND LOCATION","TREATMENT"].forEach((label,i)=>addPdfCellText(label,xs[i],y-13,8,true));
      y-=20;
    }
    tableHeader(false);
    for (const row of rows) {
      if(y-bottom<Math.min(698,row.height)){newPage();tableHeader(true)}
      let offset=0;
      const totalLines=Math.max(...row.columns.map(c=>c.length));
      while(offset<totalLines){
        const count=Math.min(totalLines-offset,Math.floor((y-bottom-9)/11));
        if(count<=0){newPage();tableHeader(true);continue}
        const height=Math.max(row.parts?117:0,count*11+9);
        if(row.parts){
          fillRect(left,y-height,128,height,.98,.98,.97);
          drawMap(row,y-(height-117)/2);
        }
        strokeRect(left,y-height,511,height);
        row.columns.forEach((lines,i)=>{
          if(row.parts&&i===0)return;
          const chunk=offset&&i===0?[lines[0]+" (cont.)"]:lines.slice(offset,offset+count);
          const start=y-(height-chunk.length*11)/2-8.5;
          chunk.forEach((line,j)=>{
            const pos=start-j*11;
            if(typeof line==="string") addPdfCellText(line,xs[i],pos,row.parts?9.5:8.5,i===0&&!j);
            else {
              if(line.color)fillRect(xs[i],pos,8,8,...rgb(line.color));
              addPdfCellText(line.text,xs[i]+13,pos,line.bold?10:9,!!line.bold);
            }
          });
        });
        y-=height;
        offset+=count;
      }
    }
    while(tail.length){
      if(y-bottom<24){newPage();banner(true)}
      const chunk=tail.splice(0,Math.max(1,Math.floor((y-bottom-11)/11)));
      const h=chunk.length*11+10;
      fillRect(left,y-h,511,h,.992,.988,.973);
      strokeRect(left,y-h,511,h);
      chunk.forEach((line,j)=>addPdfCellText(line,left+11,y-14-j*11,8.5,line.startsWith("Outcome:")));
      y-=h;
    }
    y-=8;
  }

  function addNoteCard(text) {
    const lines = wrapPdfText(text, 92);
    const height = 25 + lines.length * 10 + 13;

    ensureSpace(height + 5);

    fillRect(left, y - height, 511, height, 0.949, 0.929, 0.878);
    strokeRect(left, y - height, 511, height);
    fillRect(left, y - height, 6, height, 0.788, 0.620, 0.447);

    addPdfCellText("IMPORTANT NOTE", left + 14, y - 17, 8.5, true, false);

    let textY = y - 31;
    lines.forEach(line => {
      addPdfCellText(line, left + 14, textY, 7.1, false, false);
      textY -= 10;
    });

    y -= height + 5;
  }

  fillRect(0, 742, 595, 100, 0.949, 0.929, 0.878);
  fillRect(0, 742, 8, 100, 0.788, 0.620, 0.447);
  currentPage().push(`q ${logoW} 0 0 ${logoH} ${logoX} ${logoY} cm /Im1 Do Q`);
  currentPage().push(`BT /F2 20 Tf 0.251 0.275 0.314 rg ${left + 168} 796 Td (${pdfEscapeText(brand.title.toUpperCase())}) Tj ET`);
  currentPage().push(`BT /F1 10 Tf 0.369 0.392 0.420 rg ${left + 168} 778 Td (${pdfEscapeText(brand.subtitle)}) Tj ET`);

  if (brand.letterheadLine) {
    currentPage().push(`BT /F1 8 Tf 0.369 0.392 0.420 rg ${left + 168} 762 Td (${pdfEscapeText(brand.letterheadLine)}) Tj ET`);
  }

  y = 724;
  fillRect(left, y - 72, 511, 68, 0.949, 0.929, 0.878);
  strokeRect(left, y - 72, 511, 68);
  currentPage().push(`BT /F2 10 Tf 0.251 0.275 0.314 rg ${left + 12} ${y - 20} Td (Farm: ${pdfEscapeText(session.farm || "-")}) Tj ET`);
  currentPage().push(`BT /F1 9 Tf 0.251 0.275 0.314 rg ${left + 12} ${y - 37} Td (Mob: ${pdfEscapeText(session.mob || "-")}) Tj ET`);
  currentPage().push(`BT /F1 9 Tf 0.251 0.275 0.314 rg ${left + 12} ${y - 53} Td (Operator: ${pdfEscapeText(session.operator || "-")}) Tj ET`);
  currentPage().push(`BT /F1 8 Tf 0.369 0.392 0.420 rg ${left + 260} ${y - 22} Td (Started: ${pdfEscapeText(new Date(session.startDateTime).toLocaleString())}) Tj ET`);
  currentPage().push(`BT /F1 8 Tf 0.369 0.392 0.420 rg ${left + 260} ${y - 39} Td (Completed: ${pdfEscapeText(session.endDateTime ? new Date(session.endDateTime).toLocaleString() : "Not recorded")}) Tj ET`);

  y -= 86;
  const metricGap = 8;
  const metricWidth = (511 - metricGap * 3) / 4;
  addMetricBox("ANIMALS EXAMINED", String(records.length), left, metricWidth, 0.251, 0.275, 0.314);
  addMetricBox("AVG SEVERITY", String(averageSeverity), left + (metricWidth + metricGap), metricWidth, 0.231, 0.243, 0.251);
  addMetricBox("SEVERITY 4-5", String(highSeverity), left + (metricWidth + metricGap) * 2, metricWidth, 0.251, 0.275, 0.314);
  addMetricBox("FOLLOW-UP", String(revisitRecords.length), left + (metricWidth + metricGap) * 3, metricWidth, 0.231, 0.243, 0.251);
  y -= 66;

  addHeading("MEDICINES AND WITHHOLDING PERIODS");
  if (!medicines.length) {
    y-=6;
    addText("No medicines recorded.", 9, false, left + 8);
  } else {
    addMedicineTable(medicines);
  }

  addBreakdownCardPair(
    "LESION BREAKDOWN (HOOVES)",
    lesionCounts,
    "TREATMENTS PROVIDED",
    treatmentCounts
  );

  addBreakdownCardPair(
    "AFFECTED FEET",
    footCounts,
    "RECORDED OUTCOMES",
    outcomeCounts
  );

  if (!revisitRecords.length) {
    ensureSpace(82);
    addHeading("FOLLOW-UP LIST");
    fillRect(left, y - 34, 511, 34, 0.992, 0.988, 0.973);
    strokeRect(left, y - 34, 511, 34);
    addPdfCellText(
      "No revisit, veterinary visit, or claw amputation candidates recorded.",
      left + 12,
      y - 21,
      8,
      false,
      false
    );
    y -= 40;
  } else {
    revisitRecords.forEach((record,i) => addRecordCard(record, true, i?"":"FOLLOW-UP LIST"));
  }

  records.forEach((record,i) => addRecordCard(record, false, i?"":"COMPLETE ANIMAL RECORD"));


  addNoteCard(
    "This report records the lesions and treatments entered during the hoof-trimming session. It does not include farm-management recommendations or results of a Hooflife investigation. Treatment and withholding information must be recorded and entered as per the farm's animal health plan. All treatments and animal identity details are recorded to the best of our abilities."
  );

  const totalPages = pages.length;
  pages.forEach((commands, index) => {
    commands.push(
      `BT /F1 8 Tf ${left} 24 Td (Generated by Hoof Records V${pdfEscapeText(APP_VERSION)} - Page ${index + 1} of ${totalPages}) Tj ET`
    );
  });

  const objects = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>";
  objects[5] =
    `<< /Type /XObject /Subtype /Image /Width ${brand.logoWidth} /Height ${brand.logoHeight} ` +
    `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${logoPdfHex.length + 1} >>\nstream\n${logoPdfHex}>\nendstream`;

  const kids = [];
  pages.forEach((commands, index) => {
    const pageId = 6 + index * 2;
    const contentId = pageId + 1;
    kids.push(`${pageId} 0 R`);
    const stream = commands.join("\n");

    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Im1 5 0 R >> >> ` +
      `/Contents ${contentId} 0 R >>`;

    objects[contentId] =
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  objects[2] =
    `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${pages.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  const maxId = objects.length - 1;

  for (let id = 1; id <= maxId; id += 1) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${maxId + 1}\n`;
  pdf += "0000000000 65535 f \n";

  for (let id = 1; id <= maxId; id += 1) {
    pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }

  pdf +=
    `trailer\n<< /Size ${maxId + 1} /Root 1 0 R >>\n` +
    `startxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

