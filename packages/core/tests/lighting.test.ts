import { describe, expect, it } from "vitest";
import { computeLighting, createDefaultLightingInput } from "../src/layouts/lighting";

describe("computeLighting", () => {
  it("places recessed fixtures symmetrically with target lux met", () => {
    const res = computeLighting(createDefaultLightingInput("us"));
    expect(res.actualCount).toBeGreaterThanOrEqual(4);
    expect(res.points).toHaveLength(res.actualCount);
    expect(res.achievedLux).toBeGreaterThanOrEqual(res.targetLux * 0.85);
    expect(res.wallOffsetXmm).toBeCloseTo(res.spacingXmm / 2, 0);
  });
});
