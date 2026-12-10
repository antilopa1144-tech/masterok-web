import { describe, expect, it } from "vitest";
import { parseProjectBrief } from "../src";

describe("AI & Natural-Language Project Brief Parser", () => {
  it("parses multi-trade US basement remodel dimensions, doors, windows, and generates deep links", () => {
    const res = parseProjectBrief(
      "Remodel 12' x 16' basement bedroom with 9ft ceiling: drywall, R-13 insulation, paint, and tile (2 doors, 1 window)",
      "us",
      "imperial_frac",
    );

    expect(res.parsed.lengthMm).toBeCloseTo(16 * 304.8, 0);
    expect(res.parsed.widthMm).toBeCloseTo(12 * 304.8, 0);
    expect(res.parsed.heightMm).toBeCloseTo(9 * 304.8, 0);
    expect(res.parsed.doors).toBe(2);
    expect(res.parsed.windows).toBe(1);
    expect(res.detectedScopes).toEqual(expect.arrayContaining(["drywall", "paint", "tile", "insulation"]));
    expect(res.modules.length).toBeGreaterThanOrEqual(4);
    expect(res.modules.every((m) => m.deepLinkHref.includes("?s="))).toBe(true);
    expect(res.combinedMaterials.length).toBeGreaterThan(5);
  });

  it("parses EU metric EV charger + concrete slab + paver patio brief", () => {
    const res = parseProjectBrief(
      "50A 240V EV charger run 35 m + 5m x 4m x 120mm concrete slab + herringbone paver patio",
      "eu",
      "metric",
    );

    expect(res.parsed.amps).toBe(50);
    expect(res.parsed.voltage).toBe(240);
    expect(res.parsed.runDistanceMm).toBe(35_000);
    expect(res.parsed.thicknessMm).toBe(120);
    expect(res.detectedScopes).toEqual(expect.arrayContaining(["wire-gauge", "concrete", "paver-patio"]));
  });
});
