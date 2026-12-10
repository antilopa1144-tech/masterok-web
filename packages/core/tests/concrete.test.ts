import { describe, expect, it } from "vitest";
import { computeConcrete, createDefaultConcreteInput } from "../src/calculators/concrete";

describe("computeConcrete", () => {
  it("computes US patio slab ready-mix yards and monotonic scenarios", () => {
    const input = createDefaultConcreteInput("us"); // 16' x 12' x 4" = 64 cu ft = 2.37 yd³
    const res = computeConcrete(input);

    expect(res.exactVolumeM3).toBeCloseTo(1.812, 2);
    expect(res.scenarios.tight.bagsCount).toBeLessThanOrEqual(res.scenarios.recommended.bagsCount);
    expect(res.scenarios.recommended.bagsCount).toBeLessThanOrEqual(res.scenarios.safe.bagsCount);
    expect(res.readyMixOrderUnits).toBe(3); // 2.37 * 1.1 = 2.61 yd³ -> rounded up to 0.5 yd³ = 3.0 yd³
    expect(res.warnings.length).toBe(0);
  });

  it("warns on short-load ready-mix orders and high bag counts", () => {
    const smallPour = computeConcrete({
      ...createDefaultConcreteInput("us"),
      lengthMm: 2000,
      widthMm: 2000,
      thicknessMm: 100,
      supplyMode: "ready-mix",
    });
    expect(smallPour.warnings.some((w) => w.includes("short-load"))).toBe(true);

    const hugeBags = computeConcrete({
      ...createDefaultConcreteInput("us"),
      supplyMode: "bags",
    });
    expect(hugeBags.activeScenario.bagsCount).toBeGreaterThan(45);
    expect(hugeBags.warnings.some((w) => w.includes("ready-mix truck"))).toBe(true);
  });

  it("computes cylindrical Sonotube pier and stepped stair volumes", () => {
    const piers = computeConcrete({
      ...createDefaultConcreteInput("eu"),
      shape: "column",
      diameterMm: 300,
      depthMm: 1000,
      quantity: 4,
    });
    // 4 * pi * 0.15^2 * 1 = 0.2827 m³
    expect(piers.exactVolumeM3).toBeCloseTo(0.283, 2);

    const steps = computeConcrete({
      ...createDefaultConcreteInput("eu"),
      shape: "steps",
      widthMm: 1000,
      stepCount: 3,
      stepRunMm: 300,
      stepRiseMm: 200,
      landingDepthMm: 0,
      quantity: 1,
    });
    // sum(1..3)=6 * 1 * 0.3 * 0.2 = 0.36 m³
    expect(steps.exactVolumeM3).toBeCloseTo(0.36, 3);
  });
});
