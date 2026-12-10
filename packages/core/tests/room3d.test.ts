import { describe, expect, it } from "vitest";
import { computeRoom3d, createDefaultRoom3dInput } from "../src/calculators/room3d";

describe("computeRoom3d", () => {
  it("deducts openings from wall area and door widths from baseboard runs", () => {
    const bath = computeRoom3d(createDefaultRoom3dInput("us"));
    expect(bath.materials.some((m) => m.id === "room-wall-tile")).toBe(true);
    expect(bath.materials.some((m) => m.id === "room-baseboard")).toBe(false);

    const bedroom = computeRoom3d({
      ...createDefaultRoom3dInput("us"),
      floorFinish: "lvp",
      wallFinish: "paint",
    });
    expect(bedroom.baseboardRunM).toBeLessThan(bedroom.perimeterM);
    expect(bedroom.materials.some((m) => m.id === "room-wall-paint")).toBe(true);
    expect(bedroom.materials.some((m) => m.id === "room-baseboard")).toBe(true);
  });
});
