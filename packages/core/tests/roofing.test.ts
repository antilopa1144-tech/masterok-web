import { describe, expect, it } from "vitest";
import { computeRoofing, createDefaultRoofingInput } from "../src/calculators/roofing";

describe("computeRoofing", () => {
  it("applies exact pitch slope multiplier and computes US squares and bundles", () => {
    const res = computeRoofing(createDefaultRoofingInput("us")); // 6:12 pitch
    expect(res.slopeFactor).toBeCloseTo(Math.sqrt(1 + (6 / 12) ** 2), 4);
    expect(res.pitchAngleDeg).toBeCloseTo(26.6, 1);
    expect(res.scenarios.tight.bundlesOrUnits).toBeLessThanOrEqual(
      res.scenarios.recommended.bundlesOrUnits,
    );
    expect(res.scenarios.recommended.bundlesOrUnits).toBeLessThanOrEqual(
      res.scenarios.safe.bundlesOrUnits,
    );
  });

  it("adds +5% extra waste for hip roofs and warns on low-slope shingles", () => {
    const hipLow = computeRoofing({
      ...createDefaultRoofingInput("us"),
      roofType: "hip",
      pitchRisePer12: 2,
      materialType: "shingles",
    });
    expect(hipLow.activeScenario.wastePercent).toBe(15); // 10% + 5%
    expect(hipLow.warnings.some((w) => w.includes("too flat"))).toBe(true);
  });
});
