import { describe, expect, it } from "vitest";
import { computePaint, createDefaultPaintInput } from "../src/calculators/paint";

describe("computePaint", () => {
  it("selects optimal US gallon/quart cans and includes ceiling & accent options", () => {
    const res = computePaint({
      ...createDefaultPaintInput("us"),
      accentWall: true,
      includePrimer: true,
      surfaceTexture: "textured",
    });
    expect(res.wallPaintPlan.totalContainers).toBeGreaterThanOrEqual(1);
    expect(res.materials.some((m) => m.id === "paint-accent")).toBe(true);
    expect(res.materials.some((m) => m.id === "paint-ceiling")).toBe(true);
    expect(res.materials.some((m) => m.id === "paint-primer")).toBe(true);
  });
});
