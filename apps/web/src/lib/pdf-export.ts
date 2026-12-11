import {
  formatArea,
  formatLinear,
  formatLiquid,
  formatMm,
  formatVolume,
  formatWeight,
  SITE_CONFIG,
  type AiTakeoffResult,
  type BaseboardTrimResult,
  type ConcreteCalculatorResult,
  type DeckCalculatorResult,
  type DrywallCalculatorResult,
  type FenceCalculatorResult,
  type FramingCalculatorResult,
  type HvacCalculatorResult,
  type InsulationCalculatorResult,
  type LandscapeCalculatorResult,
  type LightingCalculatorResult,
  type LinearCutLayoutResult,
  type MaterialLineItem,
  type PaintCalculatorResult,
  type PanelCutResult,
  type PaperFormat,
  type PaverPatioResult,
  type QuoteResult,
  type RoofingCalculatorResult,
  type Room3DResult,
  type SidingResult,
  type StairCalculatorResult,
  type TileCalculatorResult,
  type UnitSystem,
  type WireGaugeResult,
} from "@kerfkit/core";
import type { StoredBomItem, StoredQuoteSettings } from "./db";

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
  triggerPdfDownload(bytes, "rookberry-cut-list.pdf");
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
  triggerPdfDownload(bytes, "rookberry-drywall-takeoff.pdf");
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
  triggerPdfDownload(bytes, "rookberry-project-bom.pdf");
}

export async function downloadClientQuotePdf(options: {
  projectName: string;
  quote: QuoteResult;
  settings: StoredQuoteSettings;
  taxLabel: string;
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const { projectName, quote, settings, taxLabel, paperFormat, currencySymbol } = options;

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);
  const [pageW, pageH] = getPageDimensions(paperFormat);

  let page = doc.addPage([pageW, pageH]);
  const margin = 42;
  const contentW = pageW - margin * 2;
  let y = pageH - 46;

  const issuer = settings.companyName.trim() || `${SITE_CONFIG.name} Estimate`;
  const client = settings.clientName.trim() || "Valued Client";
  const quoteNum = settings.quoteNumber.trim() || "Q-1001";
  const todayStr = new Date().toISOString().slice(0, 10);

  page.drawText(toPdfSafeText(issuer), {
    x: margin,
    y,
    size: 18,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  page.drawText(toPdfSafeText(`PROPOSAL #${quoteNum}`), {
    x: pageW - margin - 130,
    y,
    size: 12,
    font: fontBold,
    color: rgb(0.12, 0.16, 0.22),
  });
  y -= 18;
  page.drawText(
    toPdfSafeText(`Prepared for: ${client}  |  Project: ${projectName}`),
    { x: margin, y, size: 10, font, color: rgb(0.25, 0.3, 0.36) },
  );
  y -= 14;
  page.drawText(
    toPdfSafeText(`Date: ${todayStr}  |  Valid for ${settings.validDays} days`),
    { x: margin, y, size: 9, font, color: rgb(0.4, 0.45, 0.5) },
  );
  y -= 24;

  // Table header
  page.drawRectangle({
    x: margin,
    y: y - 4,
    width: contentW,
    height: 18,
    color: rgb(0.93, 0.96, 0.99),
  });
  page.drawText("Description", { x: margin + 6, y: y + 1, size: 9, font: fontBold, color: rgb(0.1, 0.16, 0.24) });
  page.drawText("Qty", { x: pageW - margin - 175, y: y + 1, size: 9, font: fontBold, color: rgb(0.1, 0.16, 0.24) });
  page.drawText("Unit", { x: pageW - margin - 120, y: y + 1, size: 9, font: fontBold, color: rgb(0.1, 0.16, 0.24) });
  page.drawText("Amount", { x: pageW - margin - 56, y: y + 1, size: 9, font: fontBold, color: rgb(0.1, 0.16, 0.24) });
  y -= 20;

  for (const line of quote.lines) {
    if (y < 110) {
      page = doc.addPage([pageW, pageH]);
      y = pageH - 46;
    }
    page.drawText(toPdfSafeText(line.name.slice(0, 54)), {
      x: margin + 6,
      y,
      size: 9,
      font,
      color: rgb(0.12, 0.16, 0.2),
    });
    page.drawText(toPdfSafeText(`${line.quantity} ${line.unitLabel}`.slice(0, 12)), {
      x: pageW - margin - 175,
      y,
      size: 9,
      font: mono,
      color: rgb(0.25, 0.3, 0.36),
    });
    page.drawText(toPdfSafeText(`${currencySymbol}${line.clientUnitPrice.toFixed(2)}`), {
      x: pageW - margin - 120,
      y,
      size: 9,
      font: mono,
      color: rgb(0.25, 0.3, 0.36),
    });
    page.drawText(toPdfSafeText(`${currencySymbol}${line.clientLineTotal.toFixed(2)}`), {
      x: pageW - margin - 62,
      y,
      size: 9,
      font: mono,
      color: rgb(0.1, 0.14, 0.2),
    });
    y -= 15;
  }

  if (quote.laborTotal > 0) {
    if (y < 110) {
      page = doc.addPage([pageW, pageH]);
      y = pageH - 46;
    }
    const laborDesc =
      quote.input.laborHours > 0 && quote.input.laborFlatFee > 0
        ? `Installation Labor (${quote.input.laborHours} hrs @ ${currencySymbol}${quote.input.laborRate}/hr + ${currencySymbol}${quote.input.laborFlatFee} flat)`
        : quote.input.laborHours > 0
          ? `Installation Labor (${quote.input.laborHours} hrs @ ${currencySymbol}${quote.input.laborRate}/hr)`
          : "Installation & Project Labor (Flat Fee)";
    page.drawText(toPdfSafeText(laborDesc.slice(0, 62)), {
      x: margin + 6,
      y,
      size: 9,
      font: fontBold,
      color: rgb(0.12, 0.16, 0.2),
    });
    page.drawText(toPdfSafeText(`${currencySymbol}${quote.laborTotal.toFixed(2)}`), {
      x: pageW - margin - 62,
      y,
      size: 9,
      font: mono,
      color: rgb(0.1, 0.14, 0.2),
    });
    y -= 18;
  }

  // Totals block
  y -= 8;
  page.drawLine({
    start: { x: pageW - margin - 220, y: y + 6 },
    end: { x: pageW - margin, y: y + 6 },
    thickness: 0.8,
    color: rgb(0.75, 0.8, 0.86),
  });

  const totalsX = pageW - margin - 210;
  const valX = pageW - margin - 68;

  page.drawText("Subtotal:", { x: totalsX, y: y - 8, size: 9.5, font, color: rgb(0.25, 0.3, 0.36) });
  page.drawText(toPdfSafeText(`${currencySymbol}${quote.preTaxSubtotal.toFixed(2)}`), {
    x: valX,
    y: y - 8,
    size: 9.5,
    font: mono,
    color: rgb(0.12, 0.16, 0.22),
  });

  page.drawText(toPdfSafeText(`${taxLabel} (${quote.input.taxPercent}%):`), {
    x: totalsX,
    y: y - 24,
    size: 9.5,
    font,
    color: rgb(0.25, 0.3, 0.36),
  });
  page.drawText(toPdfSafeText(`${currencySymbol}${quote.taxAmount.toFixed(2)}`), {
    x: valX,
    y: y - 24,
    size: 9.5,
    font: mono,
    color: rgb(0.12, 0.16, 0.22),
  });

  page.drawText("Total Estimate:", {
    x: totalsX,
    y: y - 44,
    size: 12,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  page.drawText(toPdfSafeText(`${currencySymbol}${quote.grandTotal.toFixed(2)}`), {
    x: valX,
    y: y - 44,
    size: 12,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });

  y -= 74;
  if (settings.notes.trim() && y > 80) {
    page.drawText("Scope & Terms:", { x: margin, y, size: 9.5, font: fontBold, color: rgb(0.15, 0.2, 0.28) });
    y -= 13;
    page.drawText(toPdfSafeText(settings.notes.trim().slice(0, 180)), {
      x: margin,
      y,
      size: 8.5,
      font,
      color: rgb(0.3, 0.35, 0.4),
    });
    y -= 28;
  }

  if (y > 60) {
    page.drawText("Client Acceptance Signature: ___________________________    Date: _______________", {
      x: margin,
      y: Math.max(46, y),
      size: 9,
      font,
      color: rgb(0.25, 0.3, 0.36),
    });
  }

  const bytes = await doc.save();
  triggerPdfDownload(bytes, "rookberry-client-quote.pdf");
}

async function appendMaterialChecklistToPdf(
  doc: import("pdf-lib").PDFDocument,
  startPage: import("pdf-lib").PDFPage,
  startY: number,
  pageSize: [number, number],
  margin: number,
  materials: MaterialLineItem[],
  currencySymbol: string,
  font: import("pdf-lib").PDFFont,
  fontBold: import("pdf-lib").PDFFont,
  mono: import("pdf-lib").PDFFont,
  rgb: typeof import("pdf-lib").rgb,
) {
  const [pageW, pageH] = pageSize;
  let page = startPage;
  let y = startY;

  page.drawText("Store Shopping List", {
    x: margin,
    y,
    size: 12,
    font: fontBold,
    color: rgb(0.08, 0.12, 0.16),
  });
  y -= 18;

  for (const item of materials) {
    if (y < 60) {
      page = doc.addPage([pageW, pageH]);
      y = pageH - 42;
    }
    const line = `[ ] ${item.purchaseCount} ${item.purchaseUnitLabel} - ${item.name} (${item.packSizeLabel})`;
    const price = `${currencySymbol}${(item.purchaseCount * item.defaultUnitPrice).toFixed(0)}`;
    page.drawText(toPdfSafeText(line.slice(0, 72)), {
      x: margin,
      y,
      size: 9.5,
      font,
      color: rgb(0.12, 0.15, 0.2),
    });
    page.drawText(toPdfSafeText(price), {
      x: pageW - margin - 50,
      y,
      size: 9.5,
      font: mono,
      color: rgb(0.12, 0.15, 0.2),
    });
    y -= 16;
  }
}

export async function downloadConcretePdf(options: {
  result: ConcreteCalculatorResult;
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
  const pageSize = getPageDimensions(paperFormat);
  const [pageW, pageH] = pageSize;
  const page = doc.addPage([pageW, pageH]);
  const margin = 40;
  let y = pageH - 42;

  page.drawText(toPdfSafeText(`${SITE_CONFIG.name} - Concrete Volume & Materials Sheet`), {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  y -= 18;
  page.drawText(
    toPdfSafeText(
      `Shape: ${result.input.shape.toUpperCase()} | Net: ${formatVolume(result.exactVolumeM3, unitSystem)} | Order: ${result.activeScenario.orderDisplay} (${result.activeScenario.label})`,
    ),
    { x: margin, y, size: 10, font, color: rgb(0.25, 0.3, 0.36) },
  );
  y -= 28;

  await appendMaterialChecklistToPdf(
    doc,
    page,
    y,
    pageSize,
    margin,
    result.materials,
    currencySymbol,
    font,
    fontBold,
    mono,
    rgb,
  );
  const bytes = await doc.save();
  triggerPdfDownload(bytes, "rookberry-concrete-takeoff.pdf");
}

export async function downloadDeckPdf(options: {
  result: DeckCalculatorResult;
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
  const pageSize = getPageDimensions(paperFormat);
  const [pageW, pageH] = pageSize;
  const page = doc.addPage([pageW, pageH]);
  const margin = 40;
  const contentW = pageW - margin * 2;
  let y = pageH - 42;

  page.drawText(toPdfSafeText(`${SITE_CONFIG.name} - Deck Board Layout & Framing Plan`), {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  y -= 18;
  page.drawText(
    toPdfSafeText(
      `Area: ${formatArea(result.deckAreaM2, unitSystem)} | Boards: ${result.activeScenario.purchaseBoards} (${result.wastePercent}% cut waste) | Joists: ${result.joistCount}`,
    ),
    { x: margin, y, size: 10, font, color: rgb(0.25, 0.3, 0.36) },
  );
  y -= 24;

  // Scaled deck board layout
  const maxDrawH = 180;
  const scale = Math.min(contentW / result.runLengthMm, maxDrawH / result.crossWidthMm);
  const drawW = result.runLengthMm * scale;
  const drawH = result.crossWidthMm * scale;
  const originY = y - drawH;

  page.drawRectangle({
    x: margin,
    y: originY,
    width: drawW,
    height: drawH,
    borderColor: rgb(0.2, 0.25, 0.3),
    borderWidth: 1,
    color: rgb(0.96, 0.97, 0.98),
  });

  for (const p of result.placements.slice(0, 600)) {
    page.drawRectangle({
      x: margin + p.xMm * scale,
      y: originY + (result.crossWidthMm - p.yMm - p.widthMm) * scale,
      width: p.lengthMm * scale,
      height: p.widthMm * scale,
      color: p.cut ? rgb(0.99, 0.95, 0.87) : rgb(0.89, 0.94, 1),
      borderColor: rgb(0.15, 0.36, 0.65),
      borderWidth: 0.4,
    });
  }

  y = originY - 26;
  await appendMaterialChecklistToPdf(
    doc,
    page,
    y,
    pageSize,
    margin,
    result.materials,
    currencySymbol,
    font,
    fontBold,
    mono,
    rgb,
  );
  const bytes = await doc.save();
  triggerPdfDownload(bytes, "rookberry-deck-plan.pdf");
}

export async function downloadTilePdf(options: {
  result: TileCalculatorResult;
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
  const pageSize = getPageDimensions(paperFormat);
  const [pageW, pageH] = pageSize;
  const page = doc.addPage([pageW, pageH]);
  const margin = 40;
  const contentW = pageW - margin * 2;
  let y = pageH - 42;

  page.drawText(toPdfSafeText(`${SITE_CONFIG.name} - Tile Layout & Materials Sheet`), {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  y -= 18;
  page.drawText(
    toPdfSafeText(
      `Area: ${formatArea(result.roomAreaM2, unitSystem)} | Boxes: ${result.activeScenario.purchaseBoxes} (${result.activeScenario.purchaseTiles} tiles) | Pattern: ${result.input.pattern}`,
    ),
    { x: margin, y, size: 10, font, color: rgb(0.25, 0.3, 0.36) },
  );
  y -= 24;

  if (result.previewCells.length > 0) {
    const maxDrawH = 180;
    const scale = Math.min(contentW / result.input.roomLengthMm, maxDrawH / result.input.roomWidthMm);
    const drawW = result.input.roomLengthMm * scale;
    const drawH = result.input.roomWidthMm * scale;
    const originY = y - drawH;

    page.drawRectangle({
      x: margin,
      y: originY,
      width: drawW,
      height: drawH,
      borderColor: rgb(0.2, 0.25, 0.3),
      borderWidth: 1,
      color: rgb(0.96, 0.97, 0.98),
    });

    for (const c of result.previewCells.slice(0, 600)) {
      page.drawRectangle({
        x: margin + c.xMm * scale,
        y: originY + (result.input.roomWidthMm - c.yMm - c.heightMm) * scale,
        width: c.widthMm * scale,
        height: c.heightMm * scale,
        color: c.whole ? rgb(0.89, 0.94, 1) : rgb(0.99, 0.95, 0.87),
        borderColor: rgb(0.15, 0.36, 0.65),
        borderWidth: 0.4,
      });
    }
    y = originY - 26;
  }

  await appendMaterialChecklistToPdf(
    doc,
    page,
    y,
    pageSize,
    margin,
    result.materials,
    currencySymbol,
    font,
    fontBold,
    mono,
    rgb,
  );
  const bytes = await doc.save();
  triggerPdfDownload(bytes, "rookberry-tile-layout.pdf");
}

export async function downloadStairsPdf(options: {
  result: StairCalculatorResult;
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
  const pageSize = getPageDimensions(paperFormat);
  const [pageW, pageH] = pageSize;
  const page = doc.addPage([pageW, pageH]);
  const margin = 40;
  let y = pageH - 42;

  page.drawText(toPdfSafeText(`${SITE_CONFIG.name} - Stair Stringer Blueprint & Cut Sheet`), {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  y -= 18;
  page.drawText(
    toPdfSafeText(
      `Risers: ${result.riserCount} @ ${formatMm(result.actualRiserMm, unitSystem, { style: "inches-only", metricUnit: "mm" })} | Treads: ${result.treadCount} @ ${formatMm(result.input.treadRunMm, unitSystem, { style: "inches-only", metricUnit: "mm" })} | Throat: ${formatMm(result.throatDepthMm, unitSystem, { style: "inches-only", metricUnit: "mm" })}`,
    ),
    { x: margin, y, size: 9.5, font, color: rgb(0.25, 0.3, 0.36) },
  );
  y -= 28;

  await appendMaterialChecklistToPdf(
    doc,
    page,
    y,
    pageSize,
    margin,
    result.materials,
    currencySymbol,
    font,
    fontBold,
    mono,
    rgb,
  );
  const bytes = await doc.save();
  triggerPdfDownload(bytes, "rookberry-stair-stringer.pdf");
}

export async function downloadRoofingPdf(options: {
  result: RoofingCalculatorResult;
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
  const pageSize = getPageDimensions(paperFormat);
  const [pageW, pageH] = pageSize;
  const page = doc.addPage([pageW, pageH]);
  const margin = 40;
  let y = pageH - 42;

  page.drawText(toPdfSafeText(`${SITE_CONFIG.name} - Roofing Pitch & Materials Takeoff`), {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  y -= 18;
  page.drawText(
    toPdfSafeText(
      `Area: ${formatArea(result.roofAreaM2, unitSystem)} (${result.roofSquares} sq) | Pitch: ${result.input.pitchRisePer12}:12 (${result.pitchAngleDeg} deg) | Order: ${formatArea(result.activeScenario.areaM2, unitSystem)}`,
    ),
    { x: margin, y, size: 9.5, font, color: rgb(0.25, 0.3, 0.36) },
  );
  y -= 28;

  await appendMaterialChecklistToPdf(
    doc,
    page,
    y,
    pageSize,
    margin,
    result.materials,
    currencySymbol,
    font,
    fontBold,
    mono,
    rgb,
  );
  const bytes = await doc.save();
  triggerPdfDownload(bytes, "rookberry-roofing-takeoff.pdf");
}

export async function downloadLandscapePdf(options: {
  result: LandscapeCalculatorResult;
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
  const pageSize = getPageDimensions(paperFormat);
  const [pageW, pageH] = pageSize;
  const page = doc.addPage([pageW, pageH]);
  const margin = 40;
  let y = pageH - 42;

  page.drawText(toPdfSafeText(`${SITE_CONFIG.name} - ${result.materialSpec.label} Takeoff`), {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  y -= 18;
  page.drawText(
    toPdfSafeText(
      `Footprint: ${formatArea(result.totalAreaM2, unitSystem)} | Order: ${result.activeScenario.orderDisplay} (${formatWeight(result.activeScenario.weightKg, result.input.marketStandard)})`,
    ),
    { x: margin, y, size: 9.5, font, color: rgb(0.25, 0.3, 0.36) },
  );
  y -= 28;

  await appendMaterialChecklistToPdf(
    doc,
    page,
    y,
    pageSize,
    margin,
    result.materials,
    currencySymbol,
    font,
    fontBold,
    mono,
    rgb,
  );
  const bytes = await doc.save();
  triggerPdfDownload(bytes, "rookberry-landscape-takeoff.pdf");
}

export async function downloadRoom3dPdf(options: {
  result: Room3DResult;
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
  const pageSize = getPageDimensions(paperFormat);
  const [pageW, pageH] = pageSize;
  const page = doc.addPage([pageW, pageH]);
  const margin = 40;
  let y = pageH - 42;

  page.drawText(toPdfSafeText(`${SITE_CONFIG.name} - 3D Room & Finish Schedule`), {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  y -= 18;
  page.drawText(
    toPdfSafeText(
      `Room: ${formatMm(result.input.roomLengthMm, unitSystem)} x ${formatMm(result.input.roomWidthMm, unitSystem)} x ${formatMm(result.input.ceilingHeightMm, unitSystem)} | Floor: ${formatArea(result.floorAreaM2, unitSystem)} | Net Walls: ${formatArea(result.netWallAreaM2, unitSystem)}`,
    ),
    { x: margin, y, size: 9.5, font, color: rgb(0.25, 0.3, 0.36) },
  );
  y -= 28;

  await appendMaterialChecklistToPdf(
    doc,
    page,
    y,
    pageSize,
    margin,
    result.materials,
    currencySymbol,
    font,
    fontBold,
    mono,
    rgb,
  );
  const bytes = await doc.save();
  triggerPdfDownload(bytes, "rookberry-room-3d-schedule.pdf");
}

async function downloadSimpleChecklistPdf(options: {
  title: string;
  subtitle: string;
  filename: string;
  materials: MaterialLineItem[];
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);
  const pageSize = getPageDimensions(options.paperFormat);
  const [pageW, pageH] = pageSize;
  const page = doc.addPage([pageW, pageH]);
  const margin = 40;
  let y = pageH - 42;

  page.drawText(toPdfSafeText(`${SITE_CONFIG.name} - ${options.title}`), {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  y -= 18;
  page.drawText(toPdfSafeText(options.subtitle), {
    x: margin,
    y,
    size: 9.5,
    font,
    color: rgb(0.25, 0.3, 0.36),
  });
  y -= 28;

  await appendMaterialChecklistToPdf(
    doc,
    page,
    y,
    pageSize,
    margin,
    options.materials,
    options.currencySymbol,
    font,
    fontBold,
    mono,
    rgb,
  );
  const bytes = await doc.save();
  triggerPdfDownload(bytes, options.filename);
}

export async function downloadFramingPdf(options: {
  result: FramingCalculatorResult;
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { result } = options;
  await downloadSimpleChecklistPdf({
    title: "Wall Framing & Board Feet Sheet",
    subtitle: `Wall: ${formatMm(result.input.wallLengthMm, result.input.unitSystem)} x ${formatMm(result.input.wallHeightMm, result.input.unitSystem)} | Studs: ${result.totalStudSticks} | Volume: ${result.totalBoardFeet} BF`,
    filename: "rookberry-wall-framing.pdf",
    materials: result.materials,
    paperFormat: options.paperFormat,
    currencySymbol: options.currencySymbol,
  });
}

export async function downloadPaintPdf(options: {
  result: PaintCalculatorResult;
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { result } = options;
  await downloadSimpleChecklistPdf({
    title: "Paint & Primer Shopping Sheet",
    subtitle: `Net Walls: ${formatArea(result.netWallAreaM2, result.input.unitSystem)} | Paint: ${formatLiquid(result.wallPaintLiters, result.input.marketStandard)} (${result.wallPaintPlan.displayName})`,
    filename: "rookberry-paint-takeoff.pdf",
    materials: result.materials,
    paperFormat: options.paperFormat,
    currencySymbol: options.currencySymbol,
  });
}

export async function downloadFencePdf(options: {
  result: FenceCalculatorResult;
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { result } = options;
  await downloadSimpleChecklistPdf({
    title: "Fence Post, Picket & Concrete Sheet",
    subtitle: `Run: ${formatLinear(result.totalRunMm / 1000, result.input.unitSystem)} | Posts: ${result.postCount} | Pickets: ${result.picketCount} | Concrete: ${result.concreteBags} bags`,
    filename: "rookberry-fence-takeoff.pdf",
    materials: result.materials,
    paperFormat: options.paperFormat,
    currencySymbol: options.currencySymbol,
  });
}

export async function downloadLightingPdf(options: {
  result: LightingCalculatorResult;
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { result } = options;
  await downloadSimpleChecklistPdf({
    title: "Recessed Lighting Ceiling Plan",
    subtitle: `Room: ${formatArea(result.roomAreaM2, result.input.unitSystem)} | Fixtures: ${result.actualCount} (${result.columns}x${result.rows}) | Output: ${result.achievedLux} lx (${result.achievedFootCandles} fc)`,
    filename: "rookberry-lighting-plan.pdf",
    materials: result.materials,
    paperFormat: options.paperFormat,
    currencySymbol: options.currencySymbol,
  });
}

export async function downloadWireGaugePdf(options: {
  result: WireGaugeResult;
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { result } = options;
  await downloadSimpleChecklistPdf({
    title: "Wire Gauge & Voltage Drop Sheet",
    subtitle: `Circuit: ${result.input.loadAmps}A @ ${result.input.voltage}V (${result.input.phase}) | Wire: ${result.recommendedSize?.shortLabel ?? "Exceeds table"} | Drop: ${result.voltageDropPercent}% (${result.deliveredVoltage}V) | Breaker: ${result.breakerRatingAmps}A`,
    filename: "rookberry-wire-gauge.pdf",
    materials: result.materials,
    paperFormat: options.paperFormat,
    currencySymbol: options.currencySymbol,
  });
}

export async function downloadInsulationPdf(options: {
  result: InsulationCalculatorResult;
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { result } = options;
  await downloadSimpleChecklistPdf({
    title: "Insulation R-Value & Takeoff Sheet",
    subtitle: `Effective Area: ${formatArea(result.effectiveAreaM2, result.input.unitSystem)} | Spec: ${result.spec.shortLabel} (R-${result.rValueUs} / U=${result.uValueWm2K}) | Order: ${result.activeScenario.purchasePacks} packs`,
    filename: "rookberry-insulation-takeoff.pdf",
    materials: result.materials,
    paperFormat: options.paperFormat,
    currencySymbol: options.currencySymbol,
  });
}

export async function downloadPaverPatioPdf(options: {
  result: PaverPatioResult;
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { result } = options;
  await downloadSimpleChecklistPdf({
    title: "Paver Patio, Base & Edging Takeoff",
    subtitle: `Area: ${formatArea(result.areaM2, result.input.unitSystem)} | Pavers: ${result.activeScenario.purchasePavers} (${result.activeScenario.purchasePacks} packs) | Base: ${formatVolume(result.gravelBaseVolumeM3, result.input.unitSystem)}`,
    filename: "rookberry-paver-patio.pdf",
    materials: result.materials,
    paperFormat: options.paperFormat,
    currencySymbol: options.currencySymbol,
  });
}

export async function downloadHvacPdf(options: {
  result: HvacCalculatorResult;
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { result } = options;
  await downloadSimpleChecklistPdf({
    title: "HVAC BTU & Mini-Split Sizing Sheet",
    subtitle: `Area: ${formatArea(result.areaM2, result.input.unitSystem)} | Peak Load: ${result.adjustedBtuPerHr} BTU/h (${result.adjustedKw} kW) | Recommended Unit: ${result.activeScenario.equipmentLabel}`,
    filename: "rookberry-hvac-sizing.pdf",
    materials: result.materials,
    paperFormat: options.paperFormat,
    currencySymbol: options.currencySymbol,
  });
}

export async function downloadAiTakeoffPdf(options: {
  result: AiTakeoffResult;
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { result } = options;
  await downloadSimpleChecklistPdf({
    title: "Multi-Trade Project Takeoff Summary",
    subtitle: `Trades: ${result.modules.map((m) => m.title).join(", ")} | Total Lines: ${result.combinedMaterials.length}`,
    filename: "rookberry-project-takeoff.pdf",
    materials: result.combinedMaterials,
    paperFormat: options.paperFormat,
    currencySymbol: options.currencySymbol,
  });
}

export async function downloadPanelCutPdf(options: {
  result: PanelCutResult;
  stockLabel: string;
  unitSystem: UnitSystem;
  paperFormat: PaperFormat;
  currencySymbol: string;
  unitPrice: number;
}) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const { result, stockLabel, unitSystem, paperFormat, currencySymbol, unitPrice } = options;

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);
  const [pageW, pageH] = getPageDimensions(paperFormat);
  const margin = 38;
  const contentW = pageW - margin * 2;

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - 42;

  page.drawText(toPdfSafeText(`${SITE_CONFIG.name} - 2D Plywood & Sheet Cut Plan`), {
    x: margin,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.08, 0.22, 0.45),
  });
  y -= 18;
  page.drawText(
    toPdfSafeText(
      `Sheet: ${stockLabel} | Kerf: ${formatMm(result.input.kerfMm, unitSystem, { style: "inches-only", metricUnit: "mm" })} | Total Sheets: ${result.totalSheets} (${currencySymbol}${(result.totalSheets * unitPrice).toFixed(0)}) | Waste: ${result.wastePercent}%`,
    ),
    { x: margin, y, size: 9.5, font, color: rgb(0.25, 0.3, 0.36) },
  );
  y -= 24;

  const stockW = result.input.stockWidthMm;
  const stockH = result.input.stockHeightMm;
  const maxDrawW = contentW * 0.65;
  const maxDrawH = 220;

  for (const sheet of result.sheets) {
    const scale = Math.min(maxDrawW / stockW, maxDrawH / stockH);
    const drawW = stockW * scale;
    const drawH = stockH * scale;
    const neededH = drawH + 54;

    if (y - neededH < 48) {
      page = doc.addPage([pageW, pageH]);
      y = pageH - 42;
    }

    page.drawText(
      toPdfSafeText(
        `Sheet #${sheet.index} - ${sheet.placements.length} pieces | Used: ${sheet.usedAreaM2} m2 | Waste: ${sheet.wastePercent}%`,
      ),
      { x: margin, y, size: 10.5, font: fontBold, color: rgb(0.1, 0.14, 0.2) },
    );
    y -= 12;

    const originY = y - drawH;
    page.drawRectangle({
      x: margin,
      y: originY,
      width: drawW,
      height: drawH,
      color: rgb(0.97, 0.98, 0.99),
      borderColor: rgb(0.22, 0.27, 0.34),
      borderWidth: 1,
    });

    for (const offcut of sheet.offcuts) {
      if (!offcut.reusable) continue;
      const ox = margin + offcut.xMm * scale;
      const oy = originY + (stockH - offcut.yMm - offcut.heightMm) * scale;
      page.drawRectangle({
        x: ox,
        y: oy,
        width: offcut.widthMm * scale,
        height: offcut.heightMm * scale,
        color: rgb(0.89, 0.98, 0.92),
        borderColor: rgb(0.1, 0.55, 0.3),
        borderWidth: 0.5,
      });
    }

    for (const piece of sheet.placements) {
      const px = margin + piece.xMm * scale;
      const py = originY + (stockH - piece.yMm - piece.heightMm) * scale;
      const pw = piece.widthMm * scale;
      const ph = piece.heightMm * scale;

      page.drawRectangle({
        x: px,
        y: py,
        width: pw,
        height: ph,
        color: rgb(0.88, 0.94, 1),
        borderColor: rgb(0.09, 0.3, 0.61),
        borderWidth: 0.8,
      });

      if (pw > 38 && ph > 18) {
        const labelText = toPdfSafeText(
          `${piece.label.slice(0, 12)}${piece.rotated ? " (R)" : ""}`,
        );
        page.drawText(labelText, {
          x: px + 4,
          y: py + ph - 11,
          size: 7,
          font: fontBold,
          color: rgb(0.06, 0.12, 0.22),
        });
        const dimText = toPdfSafeText(
          `${formatMm(piece.widthMm, unitSystem, { style: "inches-only", metricUnit: "mm" })}x${formatMm(piece.heightMm, unitSystem, { style: "inches-only", metricUnit: "mm" })}`,
        );
        if (ph > 26) {
          page.drawText(dimText, {
            x: px + 4,
            y: py + ph - 20,
            size: 6.5,
            font: mono,
            color: rgb(0.22, 0.28, 0.36),
          });
        }
      }
    }

    // Side checklist beside diagram
    const listX = margin + drawW + 16;
    let listY = y - 10;
    page.drawText("Cut Checklist:", {
      x: listX,
      y: listY,
      size: 8.5,
      font: fontBold,
      color: rgb(0.15, 0.2, 0.28),
    });
    listY -= 12;
    for (const piece of sheet.placements.slice(0, 14)) {
      if (listY < originY + 4) break;
      const dim = `${formatMm(piece.widthMm, unitSystem, { style: "inches-only", metricUnit: "mm" })} x ${formatMm(piece.heightMm, unitSystem, { style: "inches-only", metricUnit: "mm" })}`;
      page.drawText(
        toPdfSafeText(`[ ] ${piece.label.slice(0, 14)} (${dim})${piece.rotated ? " R" : ""}`),
        { x: listX, y: listY, size: 7.5, font: mono, color: rgb(0.18, 0.23, 0.3) },
      );
      listY -= 10.5;
    }

    y = originY - 26;
  }

  const bytes = await doc.save();
  triggerPdfDownload(bytes, "rookberry-sheet-cut-plan.pdf");
}

export async function downloadSidingPdf(options: {
  result: SidingResult;
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { result } = options;
  await downloadSimpleChecklistPdf({
    title: "Siding, Cladding & Exterior Trim Takeoff",
    subtitle: `Net Area: ${formatArea(result.netAreaM2, result.input.unitSystem)} (${result.squaresUs} sq) | Wall: ${formatArea(result.wallAreaM2, result.input.unitSystem)} | Gable: ${formatArea(result.gableAreaM2, result.input.unitSystem)}`,
    filename: "rookberry-siding-takeoff.pdf",
    materials: result.materials,
    paperFormat: options.paperFormat,
    currencySymbol: options.currencySymbol,
  });
}

export async function downloadBaseboardTrimPdf(options: {
  result: BaseboardTrimResult;
  paperFormat: PaperFormat;
  currencySymbol: string;
}) {
  const { result } = options;
  await downloadSimpleChecklistPdf({
    title: "Baseboard, Crown & Trim Cut List",
    subtitle: `Net Run: ${formatLinear(result.netLinearM, result.input.unitSystem)} | Corners: ${result.insideCorners} in / ${result.outsideCorners} out | Exact Sticks: ${result.cutList.stockCount}`,
    filename: "rookberry-baseboard-trim.pdf",
    materials: result.materials,
    paperFormat: options.paperFormat,
    currencySymbol: options.currencySymbol,
  });
}
