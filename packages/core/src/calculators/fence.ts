import { REGION_PRESETS, type MarketStandard, type UnitSystem } from "../types/region";
import { SCENARIOS, type ScenarioId } from "../engine/scenarios";
import { pickOptimalSinglePack } from "../engine/packaging";
import type { MaterialLineItem, MathProofStep } from "./drywall";
import { formatLinear, formatMm, MM_PER_FOOT, MM_PER_INCH } from "../units/dimension";

export type FenceStyle = "privacy" | "spaced" | "shadowbox" | "post-and-rail";

export interface FenceRunInput {
  id: string;
  label: string;
  lengthMm: number;
}

export interface FenceCalculatorInput {
  marketStandard: MarketStandard;
  unitSystem: UnitSystem;
  style: FenceStyle;
  runs: FenceRunInput[];
  fenceHeightMm: number;
  postSpacingMm: number;
  picketWidthMm: number;
  picketGapMm: number;
  railsPerBay: 2 | 3;
  gateCount: number;
  gateWidthMm: number;
  bagsPerPost: 2 | 3;
  scenario: ScenarioId;
}

export interface FenceCalculatorResult {
  input: FenceCalculatorInput;
  totalRunMm: number;
  netFencedMm: number;
  postCount: number;
  bayCount: number;
  railCount: number;
  picketCount: number;
  concreteBags: number;
  materials: MaterialLineItem[];
  mathProof: MathProofStep[];
}

export interface FencePreset {
  id: string;
  label: string;
  style: FenceStyle;
  runs: FenceRunInput[];
  fenceHeightMm: number;
  gateCount: number;
}

export const FENCE_PRESETS: Record<MarketStandard, FencePreset[]> = {
  us: [
    {
      id: "us-backyard-privacy",
      label: "120' 3-Sided Privacy Fence (6' tall)",
      style: "privacy",
      runs: [
        { id: "r1", label: "Left Side", lengthMm: 40 * MM_PER_FOOT },
        { id: "r2", label: "Back Line", lengthMm: 40 * MM_PER_FOOT },
        { id: "r3", label: "Right Side", lengthMm: 40 * MM_PER_FOOT },
      ],
      fenceHeightMm: 6 * MM_PER_FOOT,
      gateCount: 1,
    },
    {
      id: "us-front-picket",
      label: "60' Spaced Picket Fence (4' tall)",
      style: "spaced",
      runs: [{ id: "r1", label: "Front Yard", lengthMm: 60 * MM_PER_FOOT }],
      fenceHeightMm: 4 * MM_PER_FOOT,
      gateCount: 1,
    },
  ],
  uk: [
    {
      id: "uk-garden-18m",
      label: "18 m Featherboard Fence (1.8 m)",
      style: "privacy",
      runs: [{ id: "r1", label: "Garden Boundary", lengthMm: 18000 }],
      fenceHeightMm: 1800,
      gateCount: 1,
    },
  ],
  eu: [
    {
      id: "eu-garden-24m",
      label: "24 m Timber Privacy Fence (1.8 m)",
      style: "privacy",
      runs: [{ id: "r1", label: "Property Line", lengthMm: 24000 }],
      fenceHeightMm: 1800,
      gateCount: 1,
    },
  ],
};

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

export function createDefaultFenceInput(
  marketStandard: MarketStandard,
  unitSystem: UnitSystem = REGION_PRESETS[marketStandard].unitSystem,
): FenceCalculatorInput {
  const isUs = marketStandard === "us";
  const preset = FENCE_PRESETS[marketStandard][0]!;
  return {
    marketStandard,
    unitSystem,
    style: preset.style,
    runs: preset.runs.map((r) => ({ ...r })),
    fenceHeightMm: preset.fenceHeightMm,
    postSpacingMm: isUs ? 8 * MM_PER_FOOT : 1800,
    picketWidthMm: isUs ? 5.5 * MM_PER_INCH : 100,
    picketGapMm: isUs ? 0.125 * MM_PER_INCH : 5,
    railsPerBay: 3,
    gateCount: preset.gateCount,
    gateWidthMm: isUs ? 42 * MM_PER_INCH : 1000,
    bagsPerPost: 2,
    scenario: "recommended",
  };
}

export function computeFence(raw: FenceCalculatorInput): FenceCalculatorResult {
  const isUs = raw.marketStandard === "us";
  const runs = raw.runs.slice(0, 12).map((r) => ({
    ...r,
    lengthMm: clamp(r.lengthMm, 1000, 200_000),
  }));
  const fenceHeightMm = clamp(raw.fenceHeightMm, 600, 3_000);
  const postSpacingMm = clamp(raw.postSpacingMm, 1000, 3_600);
  const picketWidthMm = clamp(raw.picketWidthMm, 50, 300);
  const picketGapMm = clamp(raw.picketGapMm, 0, 150);
  const gateCount = Math.round(clamp(raw.gateCount, 0, 6));
  const gateWidthMm = clamp(raw.gateWidthMm, 600, 4_000);

  const totalRunMm = runs.reduce((sum, r) => sum + r.lengthMm, 0);
  const netFencedMm = Math.max(0, totalRunMm - gateCount * gateWidthMm);

  // Sum bays across runs; shared corners reduce duplicate end posts
  let bayCount = 0;
  for (const r of runs) {
    bayCount += Math.max(1, Math.ceil(r.lengthMm / postSpacingMm));
  }
  const postCount = bayCount + 1 + gateCount; // +1 extra hinge/latch gate post per gate
  const railCount = bayCount * raw.railsPerBay;

  const wasteMult = 1 + SCENARIOS[raw.scenario].wastePercent / 100;
  let basePickets = 0;
  if (raw.style === "privacy" || raw.style === "spaced") {
    const effGap = raw.style === "spaced" ? Math.max(picketGapMm, 25) : picketGapMm;
    basePickets = Math.ceil(netFencedMm / (picketWidthMm + effGap));
  } else if (raw.style === "shadowbox") {
    // Alternating both sides with ~1/3 overlap (~1.65x single-sided)
    basePickets = Math.ceil((netFencedMm / picketWidthMm) * 1.65);
  }
  const picketCount = raw.style === "post-and-rail" ? 0 : Math.ceil(basePickets * wasteMult);
  const concreteBags = postCount * raw.bagsPerPost;

  const materials: MaterialLineItem[] = [
    {
      id: "fence-posts",
      category: "framing",
      name: isUs ? "4×4 Pressure-Treated Fence Posts (8' / 10')" : "100×100 mm Treated Fence Posts (2.4 m)",
      subtitle: `Includes ${runs.length} run${runs.length > 1 ? "s" : ""} + ${gateCount} gate post${gateCount === 1 ? "" : "s"}`,
      exactQtyLabel: `${postCount} posts`,
      purchaseCount: postCount,
      purchaseUnitLabel: postCount === 1 ? "post" : "posts",
      packSizeLabel: formatMm(fenceHeightMm + 600, raw.unitSystem, { metricUnit: "m" }),
      defaultUnitPrice: 18,
      affiliateQuery: "4x4 treated fence post",
    },
    {
      id: "fence-concrete",
      category: "framing",
      name: isUs ? "60 lb Fast-Setting Concrete Bags" : "20 kg Postcrete Rapid Concrete",
      subtitle: `${raw.bagsPerPost} bags per post hole`,
      exactQtyLabel: `${concreteBags} bags`,
      purchaseCount: concreteBags,
      purchaseUnitLabel: concreteBags === 1 ? "bag" : "bags",
      packSizeLabel: isUs ? "60 lb bag" : "20 kg bag",
      defaultUnitPrice: isUs ? 6.5 : 7.0,
      affiliateQuery: "fast setting concrete fence post mix",
    },
    {
      id: "fence-rails",
      category: "framing",
      name: isUs ? "2×4 Pressure-Treated Rails (8')" : "47×100 mm Fence Rails (3.6 m)",
      subtitle: `${bayCount} bays × ${raw.railsPerBay} rails high`,
      exactQtyLabel: `${railCount} rails`,
      purchaseCount: Math.ceil(railCount * 1.05),
      purchaseUnitLabel: "rails",
      packSizeLabel: formatMm(postSpacingMm, raw.unitSystem, { metricUnit: "m" }),
      defaultUnitPrice: 7.5,
      affiliateQuery: "2x4 treated fence rail",
    },
  ];

  if (picketCount > 0) {
    materials.push({
      id: "fence-pickets",
      category: "sheets",
      name: isUs
        ? `Cedar / Treated Fence Pickets (${formatMm(fenceHeightMm, raw.unitSystem)})`
        : `Timber Fence Boards (${formatMm(fenceHeightMm, raw.unitSystem)})`,
      subtitle: `${raw.style} style (${SCENARIOS[raw.scenario].label})`,
      exactQtyLabel: `${basePickets} pickets`,
      purchaseCount: picketCount,
      purchaseUnitLabel: picketCount === 1 ? "picket" : "pickets",
      packSizeLabel: `${formatMm(picketWidthMm, raw.unitSystem, { style: "inches-only", metricUnit: "mm" })} wide`,
      defaultUnitPrice: 3.6,
      affiliateQuery: "wood fence pickets",
    });
  }

  if (gateCount > 0) {
    materials.push({
      id: "fence-gates",
      category: "fasteners",
      name: "Heavy-Duty Gate Hinge & Latch Hardware Kits",
      subtitle: `1 kit per ${formatMm(gateWidthMm, raw.unitSystem)} gate`,
      exactQtyLabel: `${gateCount} kit${gateCount > 1 ? "s" : ""}`,
      purchaseCount: gateCount,
      purchaseUnitLabel: gateCount === 1 ? "kit" : "kits",
      packSizeLabel: "2 hinges + latch",
      defaultUnitPrice: 34,
      affiliateQuery: "heavy duty fence gate hardware kit",
    });
  }

  const fastenersNeeded = picketCount * raw.railsPerBay * 2 + railCount * 4;
  const fastPack = pickOptimalSinglePack(fastenersNeeded, [{ size: 500, label: "500-ct Exterior Ring-Shank / Screw Box" }]);
  materials.push({
    id: "fence-fasteners",
    category: "fasteners",
    name: "Exterior Coated Fence Nails / Screws",
    subtitle: `${raw.railsPerBay * 2} fasteners per picket + rail attachments`,
    exactQtyLabel: `${fastenersNeeded.toLocaleString("en-US")} pcs`,
    purchaseCount: Math.max(1, fastPack.count),
    purchaseUnitLabel: fastPack.count === 1 ? "box" : "boxes",
    packSizeLabel: fastPack.option.label,
    defaultUnitPrice: 28,
    affiliateQuery: "exterior fence screws",
  });

  const mathProof: MathProofStep[] = [
    {
      step: "1. Perimeter & bays",
      formula: `${formatLinear(totalRunMm / 1000, raw.unitSystem)} ÷ ${formatMm(postSpacingMm, raw.unitSystem, { metricUnit: "m" })} spacing`,
      result: `${bayCount} bays · ${postCount} posts`,
    },
    {
      step: "2. Post hole concrete",
      formula: `${postCount} posts × ${raw.bagsPerPost} bags/post`,
      result: `${concreteBags} bags`,
    },
    {
      step: "3. Fence pickets",
      formula: `${formatLinear(netFencedMm / 1000, raw.unitSystem)} (${raw.style}) + ${SCENARIOS[raw.scenario].wastePercent}% buffer`,
      result: `${picketCount} pickets`,
    },
  ];

  return {
    input: { ...raw, runs, fenceHeightMm, postSpacingMm, picketWidthMm, picketGapMm, gateCount, gateWidthMm },
    totalRunMm,
    netFencedMm,
    postCount,
    bayCount,
    railCount,
    picketCount,
    concreteBags,
    materials,
    mathProof,
  };
}
