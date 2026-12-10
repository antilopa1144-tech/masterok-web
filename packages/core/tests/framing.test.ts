import { describe, expect, it } from "vitest";
import { computeFraming, createDefaultFramingInput } from "../src/calculators/framing";

describe("computeFraming", () => {
  it("computes US 2x6 framing studs, headers, board feet, and sheathing", () => {
    const res = computeFraming(createDefaultFramingInput("us"));
    expect(res.kingStudCount).toBe(4);
    expect(res.jackStudCount).toBe(4);
    expect(res.totalBoardFeet).toBeGreaterThan(100);
    expect(res.sheathingSheets).toBeGreaterThan(0);
    expect(res.materials.some((m) => m.id === "frame-headers")).toBe(true);
  });
});
