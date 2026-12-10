import { describe, expect, it } from "vitest";
import { computeDrywall, createDefaultDrywallInput } from "../src/calculators/drywall";

describe("computeDrywall", () => {
  it("calculates US room drywall with openings deduction and monotonic scenarios", () => {
    const input = createDefaultDrywallInput("us");
    const result = computeDrywall(input);

    expect(result.scenarios.tight.purchaseSheets).toBeLessThanOrEqual(
      result.scenarios.recommended.purchaseSheets,
    );
    expect(result.scenarios.recommended.purchaseSheets).toBeLessThanOrEqual(
      result.scenarios.safe.purchaseSheets,
    );
    expect(result.geometry.openingsAreaM2).toBeGreaterThan(0);
    expect(result.materials.some((m) => m.id === "drywall-sheets")).toBe(true);
    expect(result.materials.some((m) => m.id === "joint-compound")).toBe(true);
    expect(result.materials.find((m) => m.id === "framing-plates")?.subtitle).toContain("Double top plate");
  });

  it("switches terminology and standards cleanly for UK and EU", () => {
    const uk = computeDrywall(createDefaultDrywallInput("uk"));
    expect(uk.materials[0]?.name).toContain("Plasterboard");
    expect(uk.materials.find((m) => m.id === "joint-tape")?.name).toContain("Scrim Tape");

    const eu = computeDrywall(createDefaultDrywallInput("eu"));
    expect(eu.materials[0]?.name).toContain("Gypsum Board");
    expect(eu.materials.find((m) => m.id === "framing-studs")?.name).toContain("CW Vertical Studs");
  });

  it("doubles cladding area for two-sided partitions without doubling framing", () => {
    const single = computeDrywall({
      ...createDefaultDrywallInput("eu"),
      scope: "single-wall",
      openings: [],
    });
    const partition = computeDrywall({
      ...createDefaultDrywallInput("eu"),
      scope: "partition",
      openings: [],
    });

    expect(partition.geometry.netAreaM2).toBeCloseTo(single.geometry.netAreaM2 * 2, 2);
    const singleStuds = single.materials.find((m) => m.id === "framing-studs")?.purchaseCount;
    const partStuds = partition.materials.find((m) => m.id === "framing-studs")?.purchaseCount;
    expect(partStuds).toBe(singleStuds);
  });
});
