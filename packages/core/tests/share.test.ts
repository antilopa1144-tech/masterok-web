import { describe, expect, it } from "vitest";
import { decodeShareState, encodeShareState } from "../src/share/codec";

describe("share codec", () => {
  it("round-trips compressed tool state cleanly", () => {
    const payload = {
      v: 1,
      market: "us",
      stockMm: 2438.4,
      parts: [
        { label: "Top Rail", lengthMm: 1219.2, quantity: 4 },
        { label: "Leg", lengthMm: 863.6, quantity: 4 },
      ],
    };
    const encoded = encodeShareState(payload);
    expect(encoded.startsWith("v1.")).toBe(true);
    expect(decodeShareState<typeof payload>(encoded)).toEqual(payload);
  });

  it("returns null on corrupted or unversioned tokens", () => {
    expect(decodeShareState("invalid")).toBeNull();
    expect(decodeShareState("v1.not-valid-base64!!!")).toBeNull();
  });
});
