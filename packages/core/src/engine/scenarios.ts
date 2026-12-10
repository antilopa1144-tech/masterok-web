export type ScenarioId = "tight" | "recommended" | "safe";

export interface ScenarioMeta {
  id: ScenarioId;
  label: string;
  shortLabel: string;
  wastePercent: number;
  description: string;
}

export const SCENARIOS: Record<ScenarioId, ScenarioMeta> = {
  tight: {
    id: "tight",
    label: "Tight Fit (+5%)",
    shortLabel: "Tight (+5%)",
    wastePercent: 5,
    description: "Minimal cut allowance for clean rectangular walls and experienced installers.",
  },
  recommended: {
    id: "recommended",
    label: "Recommended (+10%)",
    shortLabel: "Recommended (+10%)",
    wastePercent: 10,
    description: "Standard jobsite buffer covering corner trims, cutouts, and minor breakage.",
  },
  safe: {
    id: "safe",
    label: "Safe Buffer (+15%)",
    shortLabel: "Safe (+15%)",
    wastePercent: 15,
    description: "Extra margin for complex layouts, diagonal cuts, or DIY first-time installs.",
  },
};

export const SCENARIO_LIST: ScenarioMeta[] = [
  SCENARIOS.tight,
  SCENARIOS.recommended,
  SCENARIOS.safe,
];
