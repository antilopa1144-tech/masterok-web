import { describe, expect, it } from "vitest";
import { calculateLinearCutLayout } from "../src/layouts/linear-cut";

describe("calculateLinearCutLayout", () => {
  it("packs parts efficiently with kerf and detects reusable offcuts", () => {
    const result = calculateLinearCutLayout({
      stockLengthMm: 2438.4, // 8 ft
      sawKerfMm: 3.175, // 1/8 in
      reusableOffcutMm: 304.8, // 12 in
      parts: [
        { id: "a", label: "Rail", lengthMm: 1200, quantity: 2 },
        { id: "b", label: "Brace", lengthMm: 500, quantity: 2 },
      ],
    });

    expect(result.errors).toHaveLength(0);
    expect(result.partCount).toBe(4);
    expect(result.stockCount).toBe(2);
    expect(result.wastePercent).toBeGreaterThan(0);
    expect(result.wastePercent).toBeLessThan(35);
    expect(result.reusableOffcuts).toBeGreaterThanOrEqual(1);
  });

  it("reports an error when a part exceeds stock length", () => {
    const result = calculateLinearCutLayout({
      stockLengthMm: 2400,
      sawKerfMm: 3,
      reusableOffcutMm: 300,
      parts: [{ id: "long", label: "Ridge Beam", lengthMm: 3100, quantity: 1 }],
    });

    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("Ridge Beam");
    expect(result.stockCount).toBe(0);
  });
});
