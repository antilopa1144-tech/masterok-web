import { describe, expect, it } from "vitest";
import { calculateSheetLayout } from "../src/layouts/sheet-cut";
import { MM_PER_FOOT } from "../src/units/dimension";

describe("calculateSheetLayout", () => {
  it("computes horizontal and vertical orientation comparisons", () => {
    const result = calculateSheetLayout({
      surfaceWidthMm: 12 * MM_PER_FOOT,
      surfaceHeightMm: 8 * MM_PER_FOOT,
      sheetWidthMm: 4 * MM_PER_FOOT,
      sheetLengthMm: 8 * MM_PER_FOOT,
      orientation: "auto",
      preferredAutoOrientation: "horizontal",
      stagger: "half",
      layers: 1,
      jointGapMm: 2,
      reservePercent: 10,
    });

    expect(result.comparisons).toHaveLength(2);
    expect(result.baseSheets).toBe(3);
    expect(result.purchaseSheets).toBe(4); // 3 + ceil(3*0.1)
    expect(result.orientation).toBe("horizontal");
  });

  it("warns when a narrow strip under 150 mm occurs", () => {
    const result = calculateSheetLayout({
      surfaceWidthMm: 2500,
      surfaceHeightMm: 2450,
      sheetWidthMm: 1200,
      sheetLengthMm: 2400,
      orientation: "vertical",
      stagger: "aligned",
      layers: 1,
      jointGapMm: 0,
      reservePercent: 0,
    });

    expect(result.warnings.length).toBeGreaterThanOrEqual(2);
  });
});
