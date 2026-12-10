import { describe, expect, it } from "vitest";
import { computeFence, createDefaultFenceInput } from "../src/calculators/fence";

describe("computeFence", () => {
  it("calculates posts, concrete bags, rails, pickets, and gate kits", () => {
    const privacy = computeFence(createDefaultFenceInput("us"));
    expect(privacy.postCount).toBeGreaterThan(10);
    expect(privacy.concreteBags).toBe(privacy.postCount * 2);
    expect(privacy.picketCount).toBeGreaterThan(200);
    expect(privacy.materials.some((m) => m.id === "fence-gates")).toBe(true);

    const shadow = computeFence({ ...createDefaultFenceInput("us"), style: "shadowbox" });
    expect(shadow.picketCount).toBeGreaterThan(privacy.picketCount);
  });
});
