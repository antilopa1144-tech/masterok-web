import { describe, expect, it } from "vitest";
import { pickOptimalContainers } from "../src/engine/packaging";
import { DRYWALL_STANDARDS } from "../src/standards/materials";

describe("pickOptimalContainers", () => {
  it("picks a single small US quart when under 1 qt", () => {
    const res = pickOptimalContainers(0.7, DRYWALL_STANDARDS.us.primerContainers);
    expect(res.totalContainers).toBe(1);
    expect(res.displayName).toBe("1 qt");
  });

  it("picks optimal EU metric container combination", () => {
    const res = pickOptimalContainers(11.5, DRYWALL_STANDARDS.eu.primerContainers);
    expect(res.totalVolume).toBeGreaterThanOrEqual(11.5);
    expect(res.breakdown.length).toBeLessThanOrEqual(2);
  });
});
