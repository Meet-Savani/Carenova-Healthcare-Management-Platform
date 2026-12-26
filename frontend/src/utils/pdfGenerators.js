import jsPDF from "jspdf";
import "@fontsource/dancing-script/600.css";
import { formatDate } from "@/utils/dateUtils";

if (typeof document !== "undefined" && document.fonts?.load) {
  document.fonts.load('600 42px "Dancing Script"').catch(() => {});
}

const BRAND_TEAL = [20, 109, 105]; // #146D69
const BRAND_MINT = [46, 217, 195]; // #2ED9C3
const SLATE_900 = [15, 23, 42];
const SLATE_700 = [51, 65, 85];
const SLATE_500 = [100, 116, 139];
const SLATE_400 = [148, 163, 184];
const BORDER_LIGHT = [226, 232, 240];
const SURFACE_SOFT = [248, 250, 252];
const TEAL_SOFT = [240, 253, 250];
const TEAL_BORDER = [153, 246, 228];

const drawCurvedArcText = (ctx, text, cx, cy, radius, centerAngle, isBottom = false) => {
  const chars = text.split("");
  const widths = chars.map((ch) => ctx.measureText(ch).width + 1.2);
  const totalWidth = widths.reduce((sum, w) => sum + w, 0);
  const totalAngle = totalWidth / radius;
  let cursor = isBottom ? centerAngle + totalAngle / 2 : centerAngle - totalAngle / 2;

  chars.forEach((ch, idx) => {
    const step = widths[idx] / radius;
    const angle = isBottom ? cursor - step / 2 : cursor + step / 2;
    cursor = isBottom ? cursor - step : cursor + step;

    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(isBottom ? angle - Math.PI / 2 : angle + Math.PI / 2);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });
};

const createSignatureImage = (name) => {
  if (typeof document === "undefined" || !name) return null;
  try {
    const scale = 3;
    const cssW = 360;
    const cssH = 136;
    const canvas = document.createElement("canvas");
    canvas.width = cssW * scale;
    canvas.height = cssH * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.scale(scale, scale);
    ctx.clearRect(0, 0, cssW, cssH);

    // 1. Translucent Carenova circular stamp behind the rotated signature
    const stampCx = cssW * 0.5;
    const stampCy = cssH * 0.5;
    const outerR = 43;
    const innerR = 30;

    ctx.save();
    ctx.translate(stampCx, stampCy);
    ctx.rotate(0.06);
    ctx.translate(-stampCx, -stampCy);

    // Outer & inner seal rings
    ctx.strokeStyle = "rgba(20, 109, 105, 0.25)";
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(stampCx, stampCy, outerR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(stampCx, stampCy, outerR - 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(stampCx, stampCy, innerR, 0, Math.PI * 2);
    ctx.stroke();

    // Circular stamp ring text
    ctx.fillStyle = "rgba(20, 109, 105, 0.32)";
    ctx.font = '700 6.3px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    drawCurvedArcText(ctx, "CARENOVA HOSPITAL", stampCx, stampCy, 35.2, -Math.PI / 2, false);
    drawCurvedArcText(ctx, "VERIFIED • E-RX", stampCx, stampCy, 36.2, Math.PI / 2, true);

    // Left & right divider dots on the seal ring
    [0, Math.PI].forEach((a) => {
      ctx.beginPath();
      ctx.arc(
        stampCx + Math.cos(a) * 35.5,
        stampCy + Math.sin(a) * 35.5,
        1.4,
        0,
        Math.PI * 2
      );
      ctx.fill();
    });

    // Subtle medical cross & center label inside the seal
    ctx.fillStyle = "rgba(20, 109, 105, 0.14)";
    ctx.fillRect(stampCx - 2, stampCy - 12, 4, 12);
    ctx.fillRect(stampCx - 6, stampCy - 8, 12, 4);

    ctx.fillStyle = "rgba(20, 109, 105, 0.25)";
    ctx.font = '700 5.8px "Segoe UI", Arial, sans-serif';
    ctx.fillText("AUTHORIZED", stampCx, stampCy + 9);
    ctx.restore();

    // 2. Rotated flowing cursive handwritten doctor signature layered over the stamp
    let fontSize = 40;
    const setSigFont = (size) => {
      ctx.font = `600 ${size}px "Dancing Script", "Segoe Script", "Lucida Handwriting", "Apple Chancery", cursive`;
    };
    setSigFont(fontSize);
    while (ctx.measureText(name).width > cssW - 82 && fontSize > 22) {
      fontSize -= 2;
      setSigFont(fontSize);
    }

    const sigTextWidth = Math.min(ctx.measureText(name).width, cssW - 82);

    ctx.save();
    ctx.translate(stampCx, stampCy - 2);
    ctx.rotate(-0.12); // Natural slight upward pen tilt (~ -7 deg)
    ctx.fillStyle = "#0B3936";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(name, 0, 0);

    // Subtle tapered curved pen-stroke flourish beneath the signature
    const lineHalf = Math.max(26, sigTextWidth * 0.48);
    ctx.strokeStyle = "rgba(11, 57, 54, 0.72)";
    ctx.lineCap = "round";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-lineHalf, 17);
    ctx.quadraticCurveTo(-lineHalf * 0.1, 22.5, lineHalf * 0.92, 13.5);
    ctx.stroke();

    ctx.lineWidth = 0.9;
    ctx.strokeStyle = "rgba(20, 109, 105, 0.55)";
    ctx.beginPath();
    ctx.moveTo(-lineHalf * 0.6, 21.5);
    ctx.quadraticCurveTo(lineHalf * 0.1, 23.5, lineHalf * 0.55, 19.5);
    ctx.stroke();
    ctx.restore();

    // Trim transparent margins for crisp right-aligned placement
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        if (data[(py * width + px) * 4 + 3] > 8) {
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return null;

    const pad = 3 * scale;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    out.getContext("2d").drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

    return { dataUrl: out.toDataURL("image/png"), width: sw, height: sh };
  } catch {
    return null;
  }
};

/**
 * Renders a stylish vector medical Rx emblem (gradient badge + classic crossed serif R/x).
 */
const createStylishRxIcon = () => {
  if (typeof document === "undefined") return null;
  try {
    const size = 160;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Rounded badge with rich teal-to-emerald gradient
    const r = 34;
    ctx.beginPath();
    ctx.moveTo(r, 4);
    ctx.lineTo(size - r, 4);
    ctx.quadraticCurveTo(size - 4, 4, size - 4, r);
    ctx.lineTo(size - 4, size - r);
    ctx.quadraticCurveTo(size - 4, size - 4, size - r, size - 4);
    ctx.lineTo(r, size - 4);
    ctx.quadraticCurveTo(4, size - 4, 4, size - r);
    ctx.lineTo(4, r);
    ctx.quadraticCurveTo(4, 4, r, 4);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, "#146D69");
    grad.addColorStop(1, "#0D9488");
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle mint inner border
    ctx.strokeStyle = "rgba(153, 246, 228, 0.55)";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Elegant serif italic "R"
    ctx.fillStyle = "#FFFFFF";
    ctx.font = 'italic 700 94px Georgia, "Times New Roman", serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("R", 26, 106);

    // Classic Rx crossed tail stroke (creates unmistakable ℞ symbol)
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(82, 126);
    ctx.lineTo(128, 86);
    ctx.stroke();

    ctx.strokeStyle = "#99F6E4";
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(92, 92);
    ctx.lineTo(126, 130);
    ctx.stroke();

    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
};

export const openPdfPlaceholderTab = () => {
  const win = window.open("", "_blank");
  if (win && !win.closed) {
    try {
      win.document.title = "Loading PDF - Carenova";
      win.document.body.innerHTML =
        '<p style="font-family:system-ui,sans-serif;padding:24px;color:#475569;">Preparing PDF preview...</p>';
    } catch {
      // Ignore cross-origin/document access issues
    }
  }
  return win;
};

const openPdfInNewTab = (pdf, targetWindow = null) => {
  const blob = pdf.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  if (targetWindow && !targetWindow.closed) {
    targetWindow.location.replace(blobUrl);
    return;
  }

  const win = window.open(blobUrl, "_blank");
  if (!win) {
    const link = document.createElement("a");
    link.href = blobUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};

/**
 * Draws the Carenova Hospital vector emblem, header info, and document badge.
 */
const drawCarenovaPdfHeader = (pdf, { docTitle, badgeLabel, refLabel, refValue, dateLabel, dateValue }) => {
  const pageWidth = pdf.internal.pageSize.getWidth();

  // Top Carenova dual accent strip
  pdf.setFillColor(...BRAND_TEAL);
  pdf.rect(0, 0, pageWidth, 4, "F");
  pdf.setFillColor(...BRAND_MINT);
  pdf.rect(0, 4, pageWidth, 1.1, "F");

  // Clean white header band
  pdf.setFillColor(255, 255, 255);
  pdf.rect(0, 5.1, pageWidth, 34, "F");

  // Vector Carenova Hospital Emblem (top-left)
  const logoX = 15;
  const logoY = 12;
  pdf.setFillColor(...BRAND_TEAL);
  pdf.roundedRect(logoX, logoY, 13, 13, 3.2, 3.2, "F");
  pdf.setFillColor(255, 255, 255);
  pdf.roundedRect(logoX + 5.1, logoY + 2.5, 2.8, 8, 0.9, 0.9, "F");
  pdf.roundedRect(logoX + 2.5, logoY + 5.1, 8, 2.8, 0.9, 0.9, "F");
  pdf.setFillColor(...BRAND_MINT);
  pdf.circle(logoX + 6.5, logoY + 6.5, 0.85, "F");

  // Hospital Title & Campus Contact
  pdf.setTextColor(...SLATE_900);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(17);
  pdf.text("Carenova Hospital", logoX + 16.5, logoY + 5.5);

  pdf.setTextColor(...BRAND_TEAL);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("MULTI-SPECIALTY CARE & MEDICAL CENTER", logoX + 16.5, logoY + 10);

  pdf.setTextColor(...SLATE_500);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.5);
  pdf.text("Ring Road, Near Majura Gate, Surat - 395002  |  support@carenova.com", logoX + 16.5, logoY + 14.5);

  // Right Document Pill Badge + Reference Metadata
  const rightX = pageWidth - 15;
  const badgeW = 54;
  pdf.setFillColor(...TEAL_SOFT);
  pdf.setDrawColor(...TEAL_BORDER);
  pdf.setLineWidth(0.3);
  pdf.roundedRect(rightX - badgeW, logoY - 0.5, badgeW, 7, 2, 2, "FD");
  pdf.setTextColor(...BRAND_TEAL);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7.5);
  pdf.text(badgeLabel, rightX - badgeW / 2, logoY + 4, { align: "center" });

  pdf.setTextColor(...SLATE_900);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  pdf.text(docTitle, rightX, logoY + 12.5, { align: "right" });

  pdf.setDrawColor(...BORDER_LIGHT);
  pdf.setLineWidth(0.3);
  pdf.line(15, 39, pageWidth - 15, 39);

  // Metadata Strip with dynamic label/value spacing (zero overlap)
  pdf.setFillColor(...SURFACE_SOFT);
  pdf.setDrawColor(...BORDER_LIGHT);
  pdf.roundedRect(15, 42, pageWidth - 30, 10, 2.2, 2.2, "FD");

  const refPrefix = `${refLabel}:`;
  const datePrefix = `${dateLabel}:`;
  const safeDateVal = String(dateValue || "-");

  pdf.setFontSize(8);
  pdf.setFont("helvetica", "bold");
  const dateValW = pdf.getTextWidth(safeDateVal);
  const dateValX = pageWidth - 20;
  const dateLabelRightX = dateValX - dateValW - 2.5;
  const dateLabelW = pdf.getTextWidth(datePrefix);
  const dateBlockLeftX = dateLabelRightX - dateLabelW;

  pdf.setTextColor(...SLATE_500);
  pdf.text(refPrefix, 20, 48.3);
  const refValX = 20 + pdf.getTextWidth(refPrefix) + 2.5;
  const maxRefWidth = Math.max(25, dateBlockLeftX - refValX - 6);
  let safeRefVal = String(refValue || "-");
  while (safeRefVal.length > 4 && pdf.getTextWidth(safeRefVal) > maxRefWidth) {
    safeRefVal = `${safeRefVal.slice(0, -4)}...`;
  }
  pdf.setTextColor(...SLATE_900);
  pdf.text(safeRefVal, refValX, 48.3);

  pdf.setTextColor(...SLATE_500);
  pdf.text(datePrefix, dateLabelRightX, 48.3, { align: "right" });
  pdf.setTextColor(...SLATE_900);
  pdf.text(safeDateVal, dateValX, 48.3, { align: "right" });

  return 58;
};

/**
 * Draws consistent multi-page Carenova Hospital PDF footer with page numbering.
 */
const drawCarenovaPdfFooters = (pdf, footerNote, verificationText) => {
  const totalPages = pdf.internal.getNumberOfPages();
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  for (let p = 1; p <= totalPages; p += 1) {
    pdf.setPage(p);
    const lineY = pageHeight - 19;

    pdf.setDrawColor(...BORDER_LIGHT);
    pdf.setLineWidth(0.3);
    pdf.line(15, lineY, pageWidth - 15, lineY);

    pdf.setTextColor(...SLATE_500);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    pdf.text(footerNote, 15, lineY + 5, { maxWidth: pageWidth - 65 });

    pdf.setTextColor(...SLATE_400);
    pdf.setFontSize(7);
    pdf.text(verificationText, 15, lineY + 10.5, { maxWidth: pageWidth - 65 });

    pdf.setTextColor(...SLATE_500);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7.5);
    pdf.text(`Page ${p} of ${totalPages}`, pageWidth - 15, lineY + 5, { align: "right" });

    // Bottom teal bar
    pdf.setFillColor(...BRAND_TEAL);
    pdf.rect(0, pageHeight - 3, pageWidth, 3, "F");
  }
};

export const generatePrescriptionPDF = (presc, targetWindow = null) => {
  try {
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    const refCode = presc?._id ? `#${String(presc._id).slice(-8).toUpperCase()}` : "#RX-CARE";
    const issuedDate = formatDate(presc?.createdAt) || formatDate(new Date());

    let y = drawCarenovaPdfHeader(pdf, {
      docTitle: "Medical Prescription",
      badgeLabel: "DIGITAL PRESCRIPTION",
      refLabel: "PRESCRIPTION ID",
      refValue: refCode,
      dateLabel: "ISSUED DATE",
      dateValue: issuedDate,
    });

    // Patient & Doctor Dual Info Cards
    const cardWidth = (pageWidth - 36) / 2;
    const rightCardX = 15 + cardWidth + 6;
    const infoTextWidth = cardWidth - 12;

    const patientNameRaw = presc.patientId?.fullName || "Patient";
    const rawDocName = presc.doctorId?.userId?.fullName || "Doctor";
    const doctorNameRaw = rawDocName.startsWith("Dr.") ? rawDocName : `Dr. ${rawDocName}`;

    pdf.setFontSize(11);
    pdf.setFont("helvetica", "bold");
    const patientNameLines = pdf.splitTextToSize(patientNameRaw, infoTextWidth);
    const doctorNameLines = pdf.splitTextToSize(doctorNameRaw, infoTextWidth);

    pdf.setFontSize(8.5);
    pdf.setFont("helvetica", "normal");
    const patientEmailLines = pdf.splitTextToSize(
      presc.patientId?.email?.toLowerCase() || "Registered Patient",
      infoTextWidth
    );
    const doctorSpecLines = pdf.splitTextToSize(
      presc.doctorId?.specialization || "Medical Specialist",
      infoTextWidth
    );

    const leftH = 14 + patientNameLines.length * 4.8 + patientEmailLines.length * 4 + 4;
    const rightH = 14 + doctorNameLines.length * 4.8 + doctorSpecLines.length * 4 + 4;
    const infoCardHeight = Math.max(30, leftH, rightH);

    const rightEdge = pageWidth - 15;
    const footerSafeBottom = pageHeight - 23;
    const sigBlockHeight = 31;

    // Pre-estimate whether content fits comfortably or tightly on 1 page
    const estimateSectionHeight = (text, padExtra = 12.5, lineStep = 4.4) => {
      if (!text || !String(text).trim()) return 0;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      const lines = pdf.splitTextToSize(String(text).trim(), pageWidth - 42);
      return Math.max(17, lines.length * lineStep + padExtra);
    };

    const estimateMedRowHeight = (med, compactMode = false) => {
      const medName = med.isAdded ? `${med.name} (Added)` : med.name;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8.5);
      const nameLines = pdf.splitTextToSize(medName || "-", 44);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      const qtyLines = pdf.splitTextToSize(med.quantity || "1", 25);
      const dosageParts = [];
      if (med.dosage?.morning) dosageParts.push("Morning");
      if (med.dosage?.noon) dosageParts.push("Noon");
      if (med.dosage?.evening) dosageParts.push("Evening");
      const dosageLines = pdf.splitTextToSize(dosageParts.join(" · ") || "As directed", 37);
      const durationLines = pdf.splitTextToSize(med.duration || "As directed", 24);
      const timingLines = pdf.splitTextToSize(med.mealTiming || "-", 26);
      pdf.setFontSize(7.5);
      const descLines = med.description
        ? pdf.splitTextToSize(`Note: ${med.description}`, pageWidth - 44)
        : [];
      const maxColLines = Math.max(
        nameLines.length,
        qtyLines.length,
        dosageLines.length,
        durationLines.length,
        timingLines.length
      );
      const lineStep = compactMode ? 3.8 : 4.2;
      const basePad = compactMode ? 3.0 : 4.5;
      const minH = compactMode ? 8.2 : 10.5;
      const mainH = Math.max(minH, maxColLines * lineStep + basePad);
      const noteH = descLines.length > 0 ? descLines.length * (compactMode ? 3.3 : 3.8) + (compactMode ? 1.8 : 2.5) : 0;
      return { rowHeight: mainH + noteH, mainBlockHeight: mainH, nameLines, qtyLines, dosageLines, durationLines, timingLines, descLines };
    };

    const availableSinglePageH = footerSafeBottom - y;
    const medList = Array.isArray(presc.medicines) ? presc.medicines : [];
    const normalContentH =
      infoCardHeight + 7 +
      (presc.diagnosis ? estimateSectionHeight(presc.diagnosis) + 5 : 0) +
      9 + 10.5 +
      medList.reduce((sum, m) => sum + estimateMedRowHeight(m, false).rowHeight, 0) +
      7 +
      (presc.generalNotes ? estimateSectionHeight(presc.generalNotes) + 5 : 0) +
      (presc.followUpInstructions ? estimateSectionHeight(presc.followUpInstructions) + 5 : 0) +
      sigBlockHeight;

    const compactContentH =
      infoCardHeight + 5 +
      (presc.diagnosis ? estimateSectionHeight(presc.diagnosis, 9.5, 4.0) + 3.5 : 0) +
      8 + 9.5 +
      medList.reduce((sum, m) => sum + estimateMedRowHeight(m, true).rowHeight, 0) +
      4.5 +
      (presc.generalNotes ? estimateSectionHeight(presc.generalNotes, 9.5, 4.0) + 3.5 : 0) +
      (presc.followUpInstructions ? estimateSectionHeight(presc.followUpInstructions, 9.5, 4.0) + 3.5 : 0) +
      sigBlockHeight;

    const useCompactFit = normalContentH > availableSinglePageH && compactContentH <= availableSinglePageH;
    const boxGap = useCompactFit ? 3.5 : 5;
    const sectionGap = useCompactFit ? 5 : 7;
    const boxPadExtra = useCompactFit ? 9.5 : 12.5;
    const boxLineStep = useCompactFit ? 4.0 : 4.4;

    // Left Card (Patient)
    pdf.setFillColor(...SURFACE_SOFT);
    pdf.setDrawColor(...BORDER_LIGHT);
    pdf.setLineWidth(0.3);
    pdf.roundedRect(15, y, cardWidth, infoCardHeight, 3, 3, "FD");
    pdf.setFillColor(...BRAND_TEAL);
    pdf.rect(15, y + 3, 1.8, infoCardHeight - 6, "F");

    // Right Card (Doctor)
    pdf.setFillColor(...SURFACE_SOFT);
    pdf.roundedRect(rightCardX, y, cardWidth, infoCardHeight, 3, 3, "FD");
    pdf.setFillColor(59, 130, 246);
    pdf.rect(rightCardX, y + 3, 1.8, infoCardHeight - 6, "F");

    pdf.setTextColor(...BRAND_TEAL);
    pdf.setFontSize(7.5);
    pdf.setFont("helvetica", "bold");
    pdf.text("PATIENT INFORMATION", 21, y + 7.5);
    pdf.setTextColor(37, 99, 235);
    pdf.text("PRESCRIBING PHYSICIAN", rightCardX + 6, y + 7.5);

    pdf.setTextColor(...SLATE_900);
    pdf.setFontSize(11);
    pdf.setFont("helvetica", "bold");
    pdf.text(patientNameLines, 21, y + 14.5);
    pdf.text(doctorNameLines, rightCardX + 6, y + 14.5);

    pdf.setTextColor(...SLATE_500);
    pdf.setFontSize(8.5);
    pdf.setFont("helvetica", "normal");
    pdf.text(patientEmailLines, 21, y + 14.5 + patientNameLines.length * 4.8 + 1);
    pdf.text(doctorSpecLines, rightCardX + 6, y + 14.5 + doctorNameLines.length * 4.8 + 1);
    y += infoCardHeight + sectionGap;

    const renderSectionBox = (title, text, fillColor, borderColor, titleColor) => {
      if (!text || !String(text).trim()) return;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      const lines = pdf.splitTextToSize(String(text).trim(), pageWidth - 42);
      const boxHeight = Math.max(useCompactFit ? 14 : 17, lines.length * boxLineStep + boxPadExtra);
      if (y + boxHeight > pageHeight - 30) {
        pdf.addPage();
        y = 18;
      }
      pdf.setFillColor(...fillColor);
      pdf.setDrawColor(...borderColor);
      pdf.setLineWidth(0.3);
      pdf.roundedRect(15, y, pageWidth - 30, boxHeight, 3, 3, "FD");

      pdf.setTextColor(...titleColor);
      pdf.setFontSize(8);
      pdf.setFont("helvetica", "bold");
      pdf.text(title, 20, y + (useCompactFit ? 5.6 : 6.8));

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.setTextColor(...SLATE_700);
      pdf.text(lines, 20, y + (useCompactFit ? 10.6 : 12.8));
      y += boxHeight + boxGap;
    };

    if (presc.diagnosis) {
      renderSectionBox("CLINICAL DIAGNOSIS", presc.diagnosis, TEAL_SOFT, TEAL_BORDER, BRAND_TEAL);
    }

    // Rx Section Header
    if (y + 24 > pageHeight - 30) {
      pdf.addPage();
      y = 18;
    }
    const rxIcon = createStylishRxIcon();
    if (rxIcon) {
      pdf.addImage(rxIcon, "PNG", 15, y - 0.8, 8.2, 8.2);
    } else {
      pdf.setFillColor(...BRAND_TEAL);
      pdf.roundedRect(15, y, 8.5, 6.5, 1.5, 1.5, "F");
      pdf.setTextColor(255, 255, 255);
      pdf.setFont("times", "bolditalic");
      pdf.setFontSize(9.5);
      pdf.text("Rx", 19.25, y + 4.7, { align: "center" });
    }

    pdf.setTextColor(...SLATE_900);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10.5);
    pdf.text("PRESCRIBED MEDICATIONS", 26, y + 4.8);

    const medCount = presc.medicines?.length || 0;
    pdf.setTextColor(...SLATE_500);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.text(`${medCount} ${medCount === 1 ? "Item" : "Items"}`, pageWidth - 15, y + 4.8, { align: "right" });
    y += useCompactFit ? 8 : 9;

    const drawTableHeader = () => {
      const headerH = useCompactFit ? 9 : 10;
      pdf.setFillColor(...BRAND_TEAL);
      pdf.roundedRect(15, y, pageWidth - 30, headerH, 2, 2, "F");
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(8);
      pdf.setFont("helvetica", "bold");
      const textY = y + (useCompactFit ? 6 : 6.6);
      pdf.text("#", 18, textY);
      pdf.text("Medication", 25, textY);
      pdf.text("Qty / Dose", 72, textY);
      pdf.text("Schedule (M-N-E)", 100, textY);
      pdf.text("Duration", 140, textY);
      pdf.text("Timing", 166, textY);
      y += headerH + 0.5;
    };

    drawTableHeader();

    // Medicine Rows
    medList.forEach((med, idx) => {
      const {
        rowHeight,
        mainBlockHeight,
        nameLines,
        qtyLines,
        dosageLines,
        durationLines,
        timingLines,
        descLines,
      } = estimateMedRowHeight(med, useCompactFit);

      if (y + rowHeight > pageHeight - 30) {
        pdf.addPage();
        y = 18;
        drawTableHeader();
      }

      const bgColor = idx % 2 === 0 ? SURFACE_SOFT : [255, 255, 255];
      pdf.setFillColor(...bgColor);
      pdf.setDrawColor(...BORDER_LIGHT);
      pdf.setLineWidth(0.2);
      pdf.rect(15, y, pageWidth - 30, rowHeight, "F");
      pdf.line(15, y + rowHeight, pageWidth - 15, y + rowHeight);

      const cellTextY = y + (useCompactFit ? 5.2 : 6.2);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(...BRAND_TEAL);
      pdf.text(`${idx + 1}.`, 18, cellTextY);

      pdf.setFontSize(8.5);
      pdf.setTextColor(...SLATE_900);
      pdf.text(nameLines, 25, cellTextY);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(...SLATE_700);
      pdf.text(qtyLines, 72, cellTextY);
      pdf.text(dosageLines, 100, cellTextY);
      pdf.text(durationLines, 140, cellTextY);
      pdf.text(timingLines, 166, cellTextY);

      if (descLines.length > 0) {
        pdf.setFontSize(7.5);
        pdf.setTextColor(...SLATE_500);
        pdf.text(descLines, 25, y + mainBlockHeight + 0.8);
      }

      y += rowHeight;
    });

    y += sectionGap;

    renderSectionBox(
      "CLINICAL ADVICE & NOTES",
      presc.generalNotes,
      SURFACE_SOFT,
      BORDER_LIGHT,
      SLATE_700
    );
    renderSectionBox(
      "FOLLOW-UP INSTRUCTIONS",
      presc.followUpInstructions,
      [239, 246, 255],
      [191, 219, 254],
      [37, 99, 235]
    );

    // Digital Signature Block (anchored cleanly above footer on single-page Rx)
    if (y + 34 > pageHeight - 25) {
      pdf.addPage();
      y = 22;
    } else if (pdf.internal.getNumberOfPages() === 1) {
      y = Math.max(y, pageHeight - 54);
    }
    const doctorSignatureName =
      rawDocName.replace(/^\s*dr\.?\s+/i, "").trim() || rawDocName;
    const sigImg = createSignatureImage(doctorSignatureName);

    if (sigImg) {
      const maxW = 66;
      const targetH = 21;
      let drawW = (sigImg.width / sigImg.height) * targetH;
      let drawH = targetH;
      if (drawW > maxW) {
        drawW = maxW;
        drawH = (sigImg.height / sigImg.width) * maxW;
      }
      pdf.addImage(
        sigImg.dataUrl,
        "PNG",
        rightEdge - drawW,
        y + (21 - drawH) / 2,
        drawW,
        drawH
      );
    } else {
      pdf.setDrawColor(...TEAL_BORDER);
      pdf.setLineWidth(0.35);
      pdf.circle(rightEdge - 24, y + 10.5, 9, "S");
      pdf.setTextColor(...BRAND_TEAL);
      pdf.setFont("times", "bolditalic");
      pdf.setFontSize(14.5);
      pdf.text(doctorSignatureName, rightEdge, y + 12.5, { align: "right", angle: 7 });
    }

    pdf.setTextColor(...SLATE_900);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8.5);
    pdf.text(doctorNameRaw, rightEdge, y + 23.5, { align: "right" });

    pdf.setTextColor(...BRAND_TEAL);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.text("DIGITALLY SIGNED · CARENOVA E-PRESCRIPTION", rightEdge, y + 28, {
      align: "right",
    });

    drawCarenovaPdfFooters(
      pdf,
      "This digital prescription is valid for dispensing and patient care records at Carenova Hospital.",
      `Verification ID: ${(presc?._id || "CARENOVA").toString().toUpperCase()}`
    );

    openPdfInNewTab(pdf, targetWindow);
  } catch (err) {
    if (targetWindow && !targetWindow.closed) targetWindow.close();
    console.error("PDF generation error:", err);
  }
};

export const generateInvoicePDF = ({
  patientName,
  doctorName,
  date,
  bookingDate,
  paymentDate,
  amount,
  paymentStatus,
  transactionId,
  targetWindow = null,
}) => {
  try {
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = pdf.internal.pageSize.getWidth();

    const invoiceRef = transactionId
      ? String(transactionId).toUpperCase()
      : `INV-${Date.now().toString().slice(-6)}`;
    const appointmentDateStr = formatDate(date) || formatDate(new Date());
    const bookingDateStr = bookingDate ? formatDate(bookingDate) : appointmentDateStr;
    const normalizedDoctor = doctorName
      ? doctorName.startsWith("Dr.")
        ? doctorName
        : `Dr. ${doctorName}`
      : "Medical Specialist";
    const parsedAmount = Number(amount);
    const amountVal = Number.isFinite(parsedAmount) ? parsedAmount.toFixed(2) : "0.00";
    const formattedInr = `Rs. ${Number(amountVal).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
    const normalizedStatus = (paymentStatus || "PAID").toString().toUpperCase();
    const isPaid = ["PAID", "SUCCESS", "SUCCESSFUL", "COMPLETED"].includes(normalizedStatus);
    const paymentDateStr = isPaid
      ? (paymentDate ? formatDate(paymentDate) : appointmentDateStr)
      : "Pending";
    const headerBillDate = isPaid ? paymentDateStr : appointmentDateStr;

    let y = drawCarenovaPdfHeader(pdf, {
      docTitle: "Tax Invoice & Receipt",
      badgeLabel: "OFFICIAL BILLING RECEIPT",
      refLabel: "INVOICE / TXN ID",
      refValue: invoiceRef,
      dateLabel: "BILLING DATE",
      dateValue: headerBillDate,
    });

    // Dual Billing Info Cards
    const cardWidth = (pageWidth - 36) / 2;
    const rightCardX = 15 + cardWidth + 6;
    const textW = cardWidth - 12;

    pdf.setFontSize(11);
    pdf.setFont("helvetica", "bold");
    const patLines = pdf.splitTextToSize(patientName || "Patient", textW);
    const docLines = pdf.splitTextToSize(normalizedDoctor, textW);

    const cardH = Math.max(34, 15 + Math.max(patLines.length, docLines.length) * 5 + 10);

    // Left Card: Bill To
    pdf.setFillColor(...SURFACE_SOFT);
    pdf.setDrawColor(...BORDER_LIGHT);
    pdf.setLineWidth(0.3);
    pdf.roundedRect(15, y, cardWidth, cardH, 3, 3, "FD");
    pdf.setFillColor(...BRAND_TEAL);
    pdf.rect(15, y + 3, 1.8, cardH - 6, "F");

    // Right Card: Consultation Provider & Status
    pdf.setFillColor(...SURFACE_SOFT);
    pdf.roundedRect(rightCardX, y, cardWidth, cardH, 3, 3, "FD");
    pdf.setFillColor(59, 130, 246);
    pdf.rect(rightCardX, y + 3, 1.8, cardH - 6, "F");

    pdf.setTextColor(...BRAND_TEAL);
    pdf.setFontSize(7.5);
    pdf.setFont("helvetica", "bold");
    pdf.text("BILLED TO (PATIENT)", 21, y + 7.5);
    pdf.setTextColor(37, 99, 235);
    pdf.text("CONSULTING PHYSICIAN", rightCardX + 6, y + 7.5);

    pdf.setTextColor(...SLATE_900);
    pdf.setFontSize(11);
    pdf.setFont("helvetica", "bold");
    pdf.text(patLines, 21, y + 14.5);
    pdf.text(docLines, rightCardX + 6, y + 14.5);

    pdf.setTextColor(...SLATE_500);
    pdf.setFontSize(8);
    pdf.setFont("helvetica", "normal");
    pdf.text("Department: Outpatient Consultation (OPD)", 21, y + 14.5 + patLines.length * 5 + 2);
    pdf.text(`Booking Date: ${bookingDateStr}`, rightCardX + 6, y + 14.5 + docLines.length * 5 + 2);

    y += cardH + 9;

    // Itemized Services Table
    const apptDateColX = 114;
    const statusColX = 148;
    const amountColX = pageWidth - 28;

    pdf.setFillColor(...BRAND_TEAL);
    pdf.roundedRect(15, y, pageWidth - 30, 10.5, 2.2, 2.2, "F");
    pdf.setTextColor(255, 255, 255);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8.5);
    pdf.text("Service Description", 20, y + 6.8);
    pdf.text("Appointment Date", apptDateColX, y + 6.8, { align: "center" });
    pdf.text("Status", statusColX, y + 6.8, { align: "center" });
    pdf.text("Amount", amountColX, y + 6.8, { align: "center" });
    y += 11;

    // Service Line Item Row (dynamic height & dynamic status pill width)
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    const serviceSubLines = pdf.splitTextToSize(`OPD Consultation with ${normalizedDoctor}`, 74);
    const lineRowH = Math.max(20, 12 + serviceSubLines.length * 4 + 3);

    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(...BORDER_LIGHT);
    pdf.setLineWidth(0.3);
    pdf.roundedRect(15, y, pageWidth - 30, lineRowH, 2.2, 2.2, "FD");

    pdf.setTextColor(...SLATE_900);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9.5);
    pdf.text("Specialist Consultation Fee", 20, y + 7.5);

    pdf.setTextColor(...SLATE_500);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text(serviceSubLines, 20, y + 12.8);

    const rowMidY = y + lineRowH / 2 + 1;
    pdf.setTextColor(...SLATE_700);
    pdf.setFontSize(8.5);
    pdf.text(appointmentDateStr, apptDateColX, rowMidY, { align: "center" });

    // Status Pill inside row (centered under Status column)
    const statusFill = isPaid ? [220, 252, 231] : [254, 243, 199];
    const statusText = isPaid ? [21, 128, 61] : [180, 83, 9];
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7.2);
    const pillW = Math.min(28, Math.max(18, pdf.getTextWidth(normalizedStatus) + 7));
    const pillX = statusColX - pillW / 2;
    pdf.setFillColor(...statusFill);
    pdf.roundedRect(pillX, rowMidY - 4.3, pillW, 6.2, 2, 2, "F");
    pdf.setTextColor(...statusText);
    pdf.text(normalizedStatus, statusColX, rowMidY, { align: "center" });

    pdf.setTextColor(...SLATE_900);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9.5);
    pdf.text(formattedInr, amountColX, rowMidY, { align: "center" });

    y += lineRowH + 8;

    // Right-aligned Summary Breakdown Card & Left Payment Metadata Box (matched dynamic height)
    const summaryW = 86;
    const summaryX = pageWidth - 15 - summaryW;
    const metaW = pageWidth - 30 - summaryW - 6;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    const refMetaLines = pdf.splitTextToSize(`Reference: ${invoiceRef}`, metaW - 10);
    const settlementH = Math.max(40, 27 + refMetaLines.length * 4 + 8);

    pdf.setFillColor(...SURFACE_SOFT);
    pdf.setDrawColor(...BORDER_LIGHT);
    pdf.roundedRect(summaryX, y, summaryW, settlementH, 3, 3, "FD");

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.5);
    pdf.setTextColor(...SLATE_500);
    pdf.text("Consultation Subtotal", summaryX + 5, y + 8.5);
    pdf.setTextColor(...SLATE_900);
    pdf.setFont("helvetica", "bold");
    pdf.text(formattedInr, pageWidth - 20, y + 8.5, { align: "right" });

    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...SLATE_500);
    pdf.text("Healthcare GST", summaryX + 5, y + 15.5);
    pdf.setTextColor(...SLATE_700);
    pdf.text("Rs. 0.00 (Exempt)", pageWidth - 20, y + 15.5, { align: "right" });

    pdf.setDrawColor(...BORDER_LIGHT);
    pdf.line(summaryX + 5, y + 20, pageWidth - 20, y + 20);

    pdf.setTextColor(...BRAND_TEAL);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.text(isPaid ? "TOTAL PAID" : "TOTAL DUE", summaryX + 5, y + 28.5);
    pdf.text(formattedInr, pageWidth - 20, y + 28.5, { align: "right" });

    // Left Payment Metadata Box beside summary
    pdf.setFillColor(...TEAL_SOFT);
    pdf.setDrawColor(...TEAL_BORDER);
    pdf.roundedRect(15, y, metaW, settlementH, 3, 3, "FD");

    pdf.setTextColor(...BRAND_TEAL);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.text("PAYMENT SETTLEMENT DETAILS", 20, y + 8.5);

    pdf.setTextColor(...SLATE_700);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text(`Status: ${normalizedStatus}`, 20, y + 14.5);
    pdf.text(`Date: ${paymentDateStr}`, 20, y + 20);
    pdf.text(refMetaLines, 20, y + 25.5);
    pdf.text("Channel: Carenova Digital Billing Portal", 20, y + 25.5 + refMetaLines.length * 4 + 1.5);

    y += settlementH + 10;

    // Authorized Billing Stamp Notice (dynamic height so wrapped note fits with padding)
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    const noticeLines = pdf.splitTextToSize(
      "Note: Medical consultation services are GST-exempt under healthcare regulations. Please retain this receipt for insurance or hospital records.",
      pageWidth - 40
    );
    const noticeBoxH = Math.max(14, noticeLines.length * 4 + 7);
    pdf.setFillColor(...SURFACE_SOFT);
    pdf.setDrawColor(...BORDER_LIGHT);
    pdf.roundedRect(15, y, pageWidth - 30, noticeBoxH, 2.5, 2.5, "FD");
    pdf.setTextColor(...SLATE_500);
    pdf.text(noticeLines, 20, y + 6);

    drawCarenovaPdfFooters(
      pdf,
      "Thank you for choosing Carenova Hospital. This is an electronically verified tax invoice.",
      `Billing Ref: ${invoiceRef}`
    );

    openPdfInNewTab(pdf, targetWindow);
  } catch (err) {
    if (targetWindow && !targetWindow.closed) targetWindow.close();
    console.error("PDF Failed:", err);
  }
};
