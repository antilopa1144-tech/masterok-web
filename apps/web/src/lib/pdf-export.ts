import {
  formatArea,
  formatMm,
  SITE_CONFIG,
  type DrywallCalculatorResult,
  type LinearCutLayoutResult,
  type PaperFormat,
  type UnitSystem,
} from "@kerfkit/core";
import type { StoredBomItem } from "./db";

function toPdfSafeText(text: string): string {
  return text
    .replace(/×/g, "x")
    .replace(/²/g, "2")
    .replace(/³/g, "3")
    .replace(/[—–]/g, "-")
    .replace(/•/g, "*")
    .replace(/€/g, "EUR ")
    .replace(/£/g, "GBP ")
    .replace(/[^\x20-\x7E]/g, " ");
}

function getPageDimensions(paper: PaperFormat): [number, number] {
  return paper === "letter" ? [612, 792] : [595.28, 841.89];
}

function triggerPdfDownload(bytes: Uint8Array, filename: string) {
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy.buffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function downloadLinearCutPdf(options: {
  result: LinearCutLayoutResult;
  unitSystem: UnitSystem;
  paperFormat: PaperFormat;
  stockLabel: string;
}) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const { result, unitSystem, paperFormat, stockLabel } = options;

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);
  const [pageW, pageH] = getPageDimensions(paperFormat);

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - 42;
  const margin = 40;
  const contentW = pageW - margin * 2;

  const newPage = () => {
    page = doc.addPage([pageW, pageH]);
    y = pageH - 42;
  };

  // Header
  page.drawText(toPdfSafeText(`${SITE_CONFIG.name} - Linear Cut List & Shop Sheet`), {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  y -= 18;
  page.drawText(
    toPdfSafeText(
      `Stock: ${stockLabel} | Kerf: ${formatMm(result.input.sawKerfMm, unitSystem, { style: "inches-only", metricUnit: "mm" })} | Boards needed: ${result.stockCount} | Waste: ${result.wastePercent}%`,
    ),
    { x: margin, y, size: 10, font, color: rgb(0.25, 0.3, 0.36) },
  );
  y -= 24;

  // Draw each board diagram
  for (const board of result.stock) {
    if (y < 90) newPage();

    page.drawText(
      toPdfSafeText(
        `Board #${board.index}   Offcut: ${formatMm(board.offcutMm, unitSystem, { style: "inches-only", metricUnit: "mm" })}${board.reusable ? " (Reusable)" : ""}`,
      ),
      { x: margin, y, size: 10, font: fontBold, color: rgb(0.1, 0.14, 0.18) },
    );
    y -= 10;

    const barH = 24;
    const barY = y - barH;
    page.drawRectangle({
      x: margin,
      y: barY,
      width: contentW,
      height: barH,
      color: rgb(0.95, 0.96, 0.97),
      borderColor: rgb(0.65, 0.72, 0.8),
      borderWidth: 0.75,
    });

    const scale = contentW / result.input.stockLengthMm;
    for (const piece of board.placements) {
      const px = margin + piece.xMm * scale;
      const pw = Math.max(1, piece.lengthMm * scale);
      page.drawRectangle({
        x: px,
        y: barY + 1,
        width: pw,
        height: barH - 2,
        color: rgb(0.88, 0.93, 0.99),
        borderColor: rgb(0.09, 0.3, 0.61),
        borderWidth: 0.6,
      });
      if (pw > 38) {
        const label = toPdfSafeText(
          formatMm(piece.lengthMm, unitSystem, { style: "inches-only", metricUnit: "mm" }),
        );
        page.drawText(label, {
          x: px + 3,
          y: barY + 8,
          size: 7.5,
          font: mono,
          color: rgb(0.07, 0.16, 0.3),
        });
      }
    }

    y = barY - 12;
    const cutsLine = board.placements
      .map(
        (p) =>
          `[ ] ${p.label}: ${formatMm(p.lengthMm, unitSystem, { style: "inches-only", metricUnit: "mm" })}`,
      )
      .join("   ");
    page.drawText(toPdfSafeText(cutsLine.slice(0, 105)), {
      x: margin,
      y,
      size: 8,
      font: mono,
      color: rgb(0.32, 0.37, 0.42),
    });
    y -= 18;
  }

  const bytes = await doc.save();
  triggerPdfDownload(bytes, "kerfkit-cut-list.pdf");
}

export async function downloadDrywallPdf(options: {
  result: DrywallCalculatorResult;
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const { result, paperFormat, currencySymbol } = options;
  const { unitSystem } = result.input;

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);
  const [pageW, pageH] = getPageDimensions(paperFormat);

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - 42;
  const margin = 40;
  const contentW = pageW - margin * 2;

  page.drawText(toPdfSafeText(`${SITE_CONFIG.name} - Drywall Takeoff & Shopping List`), {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  y -= 18;
  page.drawText(
    toPdfSafeText(
      `Net Area: ${formatArea(result.geometry.netAreaM2, unitSystem)} | Sheet: ${result.sheetPreset.shortLabel} | Scenario: ${result.activeScenario.label}`,
    ),
    { x: margin, y, size: 10, font, color: rgb(0.25, 0.3, 0.36) },
  );
  y -= 24;

  // Scaled 2D Wall Elevation
  const wallW = result.primarySheetLayout.input.surfaceWidthMm;
  const wallH = result.primarySheetLayout.input.surfaceHeightMm;
  const maxDrawH = 170;
  const scale = Math.min(contentW / wallW, maxDrawH / wallH);
  const drawW = wallW * scale;
  const drawH = wallH * scale;
  const originY = y - drawH;

  page.drawRectangle({
    x: margin,
    y: originY,
    width: drawW,
    height: drawH,
    borderColor: rgb(0.2, 0.25, 0.3),
    borderWidth: 1,
    color: rgb(0.97, 0.98, 0.99),
  });

  const layer1 = result.primarySheetLayout.layers[0]?.placements ?? [];
  for (const p of layer1) {
    const rx = margin + p.xMm * scale;
    const ry = originY + (wallH - p.yMm - p.heightMm) * scale;
    page.drawRectangle({
      x: rx,
      y: ry,
      width: p.widthMm * scale,
      height: p.heightMm * scale,
      color: p.whole ? rgb(0.89, 0.94, 1) : rgb(0.99, 0.95, 0.87),
      borderColor: rgb(0.15, 0.36, 0.65),
      borderWidth: 0.6,
    });
  }

  y = originY - 26;
  page.drawText("Store Shopping List (Check off as you load)", {
    x: margin,
    y,
    size: 12,
    font: fontBold,
    color: rgb(0.08, 0.12, 0.16),
  });
  y -= 18;

  for (const item of result.materials) {
    if (y < 60) {
      page = doc.addPage([pageW, pageH]);
      y = pageH - 42;
    }
    const line = `[ ] ${item.purchaseCount} ${item.purchaseUnitLabel} - ${item.name} (${item.packSizeLabel})`;
    const price = `${currencySymbol}${(item.purchaseCount * item.defaultUnitPrice).toFixed(0)}`;
    page.drawText(toPdfSafeText(line.slice(0, 74)), {
      x: margin,
      y,
      size: 9.5,
      font,
      color: rgb(0.12, 0.15, 0.2),
    });
    page.drawText(toPdfSafeText(price), {
      x: pageW - margin - 45,
      y,
      size: 9.5,
      font: mono,
      color: rgb(0.12, 0.15, 0.2),
    });
    y -= 16;
  }

  const bytes = await doc.save();
  triggerPdfDownload(bytes, "kerfkit-drywall-takeoff.pdf");
}

export async function downloadProjectBomPdf(options: {
  projectName: string;
  items: StoredBomItem[];
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const { projectName, items, paperFormat, currencySymbol } = options;

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);
  const [pageW, pageH] = getPageDimensions(paperFormat);

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - 42;
  const margin = 40;

  page.drawText(toPdfSafeText(`${SITE_CONFIG.name} - Project Bill of Materials`), {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  y -= 18;
  page.drawText(toPdfSafeText(`Project: ${projectName} | Items: ${items.length}`), {
    x: margin,
    y,
    size: 10,
    font,
    color: rgb(0.3, 0.35, 0.4),
  });
  y -= 24;

  let total = 0;
  for (const item of items) {
    if (y < 60) {
      page = doc.addPage([pageW, pageH]);
      y = pageH - 42;
    }
    const lineCost = item.purchaseCount * item.unitPrice;
    total += lineCost;
    const mark = item.checked ? "[x]" : "[ ]";
    page.drawText(
      toPdfSafeText(`${mark} ${item.purchaseCount} ${item.purchaseUnitLabel} - ${item.name}`.slice(0, 72)),
      { x: margin, y, size: 9.5, font, color: rgb(0.12, 0.16, 0.2) },
    );
    page.drawText(toPdfSafeText(`${currencySymbol}${lineCost.toFixed(2)}`), {
      x: pageW - margin - 60,
      y,
      size: 9.5,
      font: mono,
      color: rgb(0.12, 0.16, 0.2),
    });
    y -= 16;
  }

  y -= 10;
  page.drawText(toPdfSafeText(`Estimated Total: ${currencySymbol}${total.toFixed(2)}`), {
    x: margin,
    y,
    size: 12,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });

  const bytes = await doc.save();
  triggerPdfDownload(bytes, "kerfkit-project-bom.pdf");
}
