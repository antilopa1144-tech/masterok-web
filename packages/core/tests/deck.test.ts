import { describe, expect, it } from "vitest";
import { computeDeck, createDefaultDeckInput } from "../src/layouts/deck";

describe("computeDeck", () => {
  it("packs US 12x16 deck boards with offcut reuse and monotonic scenarios", () => {
    const res = computeDeck(createDefaultDeckInput("us"));

    expect(res.rows).toBeGreaterThan(20);
    expect(res.baseBoards).toBeGreaterThan(0);
    expect(res.scenarios.tight.purchaseBoards).toBeLessThanOrEqual(
      res.scenarios.recommended.purchaseBoards,
    );
    expect(res.scenarios.recommended.purchaseBoards).toBeLessThanOrEqual(
      res.scenarios.safe.purchaseBoards,
    );
    expect(res.materials.some((m) => m.id === "deck-joists")).toBe(true);
    expect(res.materials.some((m) => m.id === "deck-screws")).toBe(true);
  });

  it("warns when composite decking uses wide joist spacing or narrow last row occurs", () => {
    const res = computeDeck({
      ...createDefaultDeckInput("uk"),
      boardPresetId: "uk-comp-140",
      boardWidthMm: 140,
      gapMm: 5,
      joistSpacingMm: 400, // composite wants <= 300/350
      deckWidthMm: 4 * (140 + 5) + 20, // 600mm -> 20mm narrow final strip
      orientation: "along-length",
    });

    expect(res.warnings.length).toBeGreaterThanOrEqual(2);
  });
});
