import { REGION_PRESETS, type MarketStandard, type UnitSystem } from "../types/region";
import { SCENARIOS, type ScenarioId } from "../engine/scenarios";
import { pickOptimalSinglePack } from "../engine/packaging";
import type { MaterialLineItem, MathProofStep } from "../calculators/drywall";
import { formatArea, formatLinear, formatMm, MM_PER_FOOT, MM_PER_INCH } from "../units/dimension";

export type DeckOrientation = "along-length" | "along-width";
export type DeckStagger = "half" | "aligned";

export interface DeckBoardPreset {
  id: string;
  label: string;
  materialKind: "wood" | "composite";
  boardWidthMm: number;
  defaultLengthMm: number;
  lengthOptionsMm: number[];
  defaultGapMm: number;
  recommendedJoistSpacingMm: number;
  unitPricePerBoard: number;
}

export interface DeckMarketStandard {
  market: MarketStandard;
  boards: DeckBoardPreset[];
  defaultBoardId: string;
  joistSpacings: Array<{ valueMm: number; label: string }>;
  defaultJoistSpacingMm: number;
  joistBoardLabel: string;
  joistStockLengthMm: number;
  fastenerBoxes: Array<{ count: number; label: string; unitPrice: number }>;
  defaultPrices: {
    joist: number;
    hanger: number;
    pierBlock: number;
  };
}

export const DECK_STANDARDS: Record<MarketStandard, DeckMarketStandard> = {
  us: {
    market: "us",
    boards: [
      {
        id: "us-pt-54x6-16",
        label: '5/4×6 Treated Pine (5-1/2" actual)',
        materialKind: "wood",
        boardWidthMm: 5.5 * MM_PER_INCH,
        defaultLengthMm: 16 * MM_PER_FOOT,
        lengthOptionsMm: [8 * MM_PER_FOOT, 12 * MM_PER_FOOT, 16 * MM_PER_FOOT],
        defaultGapMm: 0.125 * MM_PER_INCH, // 1/8"
        recommendedJoistSpacingMm: 16 * MM_PER_INCH,
        unitPricePerBoard: 24,
      },
      {
        id: "us-comp-16",
        label: 'Composite 1×6 Grooved (5-1/2" actual)',
        materialKind: "composite",
        boardWidthMm: 5.5 * MM_PER_INCH,
        defaultLengthMm: 16 * MM_PER_FOOT,
        lengthOptionsMm: [12 * MM_PER_FOOT, 16 * MM_PER_FOOT, 20 * MM_PER_FOOT],
        defaultGapMm: 0.1875 * MM_PER_INCH, // 3/16"
        recommendedJoistSpacingMm: 12 * MM_PER_INCH,
        unitPricePerBoard: 54,
      },
    ],
    defaultBoardId: "us-pt-54x6-16",
    joistSpacings: [
      { valueMm: 16 * MM_PER_INCH, label: '16" OC (Wood Standard)' },
      { valueMm: 12 * MM_PER_INCH, label: '12" OC (Composite / Diagonal)' },
    ],
    defaultJoistSpacingMm: 16 * MM_PER_INCH,
    joistBoardLabel: "2×8 Pressure-Treated Joist (12')",
    joistStockLengthMm: 12 * MM_PER_FOOT,
    fastenerBoxes: [
      { count: 350, label: "350-ct #10×2-1/2\" Deck Screw Tub", unitPrice: 36 },
      { count: 700, label: "700-ct Contractor Tub", unitPrice: 64 },
    ],
    defaultPrices: {
      joist: 18,
      hanger: 2.5,
      pierBlock: 12,
    },
  },
  uk: {
    market: "uk",
    boards: [
      {
        id: "uk-softwood-145",
        label: "28×145 mm Treated Softwood",
        materialKind: "wood",
        boardWidthMm: 145,
        defaultLengthMm: 3600,
        lengthOptionsMm: [2400, 3600, 4800],
        defaultGapMm: 5,
        recommendedJoistSpacingMm: 400,
        unitPricePerBoard: 16,
      },
      {
        id: "uk-comp-140",
        label: "25×140 mm Composite Board",
        materialKind: "composite",
        boardWidthMm: 140,
        defaultLengthMm: 3600,
        lengthOptionsMm: [3000, 3600, 4000],
        defaultGapMm: 5,
        recommendedJoistSpacingMm: 300,
        unitPricePerBoard: 38,
      },
    ],
    defaultBoardId: "uk-softwood-145",
    joistSpacings: [
      { valueMm: 400, label: "400 mm centres (Wood)" },
      { valueMm: 300, label: "300 mm centres (Composite)" },
    ],
    defaultJoistSpacingMm: 400,
    joistBoardLabel: "47×150 mm C24 Treated Joist (3.6 m)",
    joistStockLengthMm: 3600,
    fastenerBoxes: [
      { count: 200, label: "Box of 200 Decking Screws", unitPrice: 16 },
      { count: 500, label: "Trade Tub of 500", unitPrice: 34 },
    ],
    defaultPrices: {
      joist: 19,
      hanger: 2.2,
      pierBlock: 11,
    },
  },
  eu: {
    market: "eu",
    boards: [
      {
        id: "eu-larch-140",
        label: "26×140 mm Larch / Pine",
        materialKind: "wood",
        boardWidthMm: 140,
        defaultLengthMm: 4000,
        lengthOptionsMm: [3000, 4000, 5000],
        defaultGapMm: 5,
        recommendedJoistSpacingMm: 400,
        unitPricePerBoard: 18,
      },
      {
        id: "eu-wpc-140",
        label: "25×140 mm WPC Composite",
        materialKind: "composite",
        boardWidthMm: 140,
        defaultLengthMm: 4000,
        lengthOptionsMm: [3000, 4000],
        defaultGapMm: 5,
        recommendedJoistSpacingMm: 350,
        unitPricePerBoard: 36,
      },
    ],
    defaultBoardId: "eu-larch-140",
    joistSpacings: [
      { valueMm: 400, label: "400 mm spacing (Timber)" },
      { valueMm: 350, label: "350 mm spacing (WPC)" },
    ],
    defaultJoistSpacingMm: 400,
    joistBoardLabel: "60×120 mm KVH Substructure Beam (4.0 m)",
    joistStockLengthMm: 4000,
    fastenerBoxes: [
      { count: 200, label: "Box of 200 Stainless Screws", unitPrice: 18 },
      { count: 500, label: "Box of 500 Stainless Screws", unitPrice: 39 },
    ],
    defaultPrices: {
      joist: 21,
      hanger: 2.4,
      pierBlock: 12,
    },
  },
};

export interface DeckCalculatorInput {
  marketStandard: MarketStandard;
  unitSystem: UnitSystem;
  deckLengthMm: number;
  deckWidthMm: number;
  boardPresetId: string;
  boardLengthMm: number;
  boardWidthMm: number;
  gapMm: number;
  orientation: DeckOrientation;
  stagger: DeckStagger;
  sawKerfMm: number;
  joistSpacingMm: number;
  scenario: ScenarioId;
  includeFraming: boolean;
  includeFasteners: boolean;
}

export interface DeckPlacement {
  id: string;
  row: number;
  xMm: number;
  yMm: number;
  lengthMm: number;
  widthMm: number;
  cut: boolean;
  sourceBoard: number;
}

export interface DeckStockBoard {
  index: number;
  pieces: Array<{ pieceId: string; xMm: number; lengthMm: number }>;
  offcutMm: number;
}

export interface DeckScenarioSummary {
  id: ScenarioId;
  label: string;
  wastePercent: number;
  reserveBoards: number;
  purchaseBoards: number;
}

export interface DeckCalculatorResult {
  input: DeckCalculatorInput;
  boardPreset: DeckBoardPreset;
  runLengthMm: number;
  crossWidthMm: number;
  rows: number;
  placements: DeckPlacement[];
  stock: DeckStockBoard[];
  deckAreaM2: number;
  exactLinearM: number;
  baseBoards: number;
  offcutLinearM: number;
  wastePercent: number;
  lastRowWidthMm: number;
  joistPositionsMm: number[];
  joistCount: number;
  scenarios: Record<ScenarioId, DeckScenarioSummary>;
  activeScenario: DeckScenarioSummary;
  materials: MaterialLineItem[];
  mathProof: MathProofStep[];
  warnings: string[];
}

export interface DeckStarterPreset {
  id: string;
  label: string;
  deckLengthMm: number;
  deckWidthMm: number;
}

export const DECK_STARTERS: Record<MarketStandard, DeckStarterPreset[]> = {
  us: [
    { id: "us-12x16", label: "12×16 Backyard Deck", deckLengthMm: 16 * MM_PER_FOOT, deckWidthMm: 12 * MM_PER_FOOT },
    { id: "us-10x12", label: "10×12 Patio Deck", deckLengthMm: 12 * MM_PER_FOOT, deckWidthMm: 10 * MM_PER_FOOT },
    { id: "us-14x20", label: "14×20 Large Entertaining", deckLengthMm: 20 * MM_PER_FOOT, deckWidthMm: 14 * MM_PER_FOOT },
  ],
  uk: [
    { id: "uk-4x3", label: "4.0×3.0 m Garden Deck", deckLengthMm: 4000, deckWidthMm: 3000 },
    { id: "uk-48x36", label: "4.8×3.6 m Patio Deck", deckLengthMm: 4800, deckWidthMm: 3600 },
  ],
  eu: [
    { id: "eu-5x35", label: "5.0×3.5 m Terrace", deckLengthMm: 5000, deckWidthMm: 3500 },
    { id: "eu-4x3", label: "4.0×3.0 m Compact Terrace", deckLengthMm: 4000, deckWidthMm: 3000 },
  ],
};

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round((v + Number.EPSILON) * f) / f;
}

interface RawPiece {
  id: string;
  row: number;
  xMm: number;
  yMm: number;
  lengthMm: number;
  widthMm: number;
  cut: boolean;
}

function packDeckPieces(
  pieces: RawPiece[],
  stockLength: number,
  kerf: number,
): { stock: DeckStockBoard[]; source: Map<string, number> } {
  const bins: Array<{ cursor: number; pieces: DeckStockBoard["pieces"] }> = [];
  const source = new Map<string, number>();
  const sorted = [...pieces].sort((a, b) => b.lengthMm - a.lengthMm || a.row - b.row);

  for (const piece of sorted) {
    let bestIndex = -1;
    let bestRemain = Number.POSITIVE_INFINITY;
    bins.forEach((bin, index) => {
      const needed = piece.lengthMm + (bin.pieces.length > 0 ? kerf : 0);
      const remain = stockLength - bin.cursor - needed;
      if (remain >= -0.05 && remain < bestRemain) {
        bestIndex = index;
        bestRemain = remain;
      }
    });
    if (bestIndex < 0) {
      bins.push({ cursor: 0, pieces: [] });
      bestIndex = bins.length - 1;
    }
    const bin = bins[bestIndex]!;
    const start = bin.cursor + (bin.pieces.length > 0 ? kerf : 0);
    bin.pieces.push({ pieceId: piece.id, xMm: round(start, 1), lengthMm: piece.lengthMm });
    bin.cursor = start + piece.lengthMm;
    source.set(piece.id, bestIndex + 1);
  }

  return {
    stock: bins.map((bin, index) => {
      const rawOffcut = Math.max(0, stockLength - bin.cursor);
      return {
        index: index + 1,
        pieces: bin.pieces,
        offcutMm: round(Math.max(0, rawOffcut - (rawOffcut > kerf ? kerf : 0)), 1),
      };
    }),
    source,
  };
}

export function createDefaultDeckInput(
  marketStandard: MarketStandard,
  unitSystem: UnitSystem = REGION_PRESETS[marketStandard].unitSystem,
): DeckCalculatorInput {
  const std = DECK_STANDARDS[marketStandard];
  const board = std.boards.find((b) => b.id === std.defaultBoardId) ?? std.boards[0]!;
  const starter = DECK_STARTERS[marketStandard][0]!;
  return {
    marketStandard,
    unitSystem,
    deckLengthMm: starter.deckLengthMm,
    deckWidthMm: starter.deckWidthMm,
    boardPresetId: board.id,
    boardLengthMm: board.defaultLengthMm,
    boardWidthMm: board.boardWidthMm,
    gapMm: board.defaultGapMm,
    orientation: "along-length",
    stagger: "half",
    sawKerfMm: 3.175,
    joistSpacingMm: std.defaultJoistSpacingMm,
    scenario: "recommended",
    includeFraming: true,
    includeFasteners: true,
  };
}

export function computeDeck(raw: DeckCalculatorInput): DeckCalculatorResult {
  const std = DECK_STANDARDS[raw.marketStandard];
  const boardPreset = std.boards.find((b) => b.id === raw.boardPresetId) ?? std.boards[0]!;

  const deckLengthMm = clamp(raw.deckLengthMm, 500, 30_000);
  const deckWidthMm = clamp(raw.deckWidthMm, 500, 30_000);
  const boardLengthMm = clamp(raw.boardLengthMm, 500, 12_000);
  const boardWidthMm = clamp(raw.boardWidthMm, 40, 400);
  const gapMm = clamp(raw.gapMm, 0, 30);
  const sawKerfMm = clamp(raw.sawKerfMm, 0, 12);
  const joistSpacingMm = clamp(raw.joistSpacingMm || std.defaultJoistSpacingMm, 200, 900);

  const runLengthMm = raw.orientation === "along-length" ? deckLengthMm : deckWidthMm;
  const crossWidthMm = raw.orientation === "along-length" ? deckWidthMm : deckLengthMm;

  const rows = Math.max(1, Math.ceil((crossWidthMm + gapMm) / (boardWidthMm + gapMm)));
  const lastRowWidthMm = Math.min(
    boardWidthMm,
    Math.max(1, crossWidthMm - (rows - 1) * (boardWidthMm + gapMm)),
  );

  const rawPieces: RawPiece[] = [];
  for (let row = 0; row < rows; row += 1) {
    let x = 0;
    const firstTarget = raw.stagger === "half" && row % 2 === 1 ? boardLengthMm / 2 : boardLengthMm;
    let pieceIndex = 0;
    while (x < runLengthMm - 0.05) {
      const target = pieceIndex === 0 ? firstTarget : boardLengthMm;
      const lengthMm = Math.min(target, runLengthMm - x);
      rawPieces.push({
        id: `deck-${row + 1}-${pieceIndex + 1}`,
        row: row + 1,
        xMm: round(x, 1),
        yMm: round(row * (boardWidthMm + gapMm), 1),
        lengthMm: round(lengthMm, 1),
        widthMm: row === rows - 1 ? lastRowWidthMm : boardWidthMm,
        cut: lengthMm < boardLengthMm - 0.5,
      });
      x += lengthMm;
      pieceIndex += 1;
    }
  }

  const packed = packDeckPieces(rawPieces, boardLengthMm, sawKerfMm);
  const placements: DeckPlacement[] = rawPieces.map((piece) => ({
    ...piece,
    sourceBoard: packed.source.get(piece.id) ?? 1,
  }));

  const baseBoards = packed.stock.length;
  const exactLinearMm = rawPieces.reduce((sum, p) => sum + p.lengthMm, 0);
  const purchasedLinearMm = baseBoards * boardLengthMm;
  const deckAreaM2 = (deckLengthMm * deckWidthMm) / 1_000_000;
  const offcutLinearM = packed.stock.reduce((sum, b) => sum + b.offcutMm, 0) / 1000;

  const scenarios = (["tight", "recommended", "safe"] as const).reduce(
    (acc, id) => {
      const meta = SCENARIOS[id];
      const reserveBoards = baseBoards > 0 ? Math.ceil((baseBoards * meta.wastePercent) / 100) : 0;
      acc[id] = {
        id,
        label: meta.label,
        wastePercent: meta.wastePercent,
        reserveBoards,
        purchaseBoards: baseBoards + reserveBoards,
      };
      return acc;
    },
    {} as Record<ScenarioId, DeckScenarioSummary>,
  );

  if (scenarios.recommended.purchaseBoards < scenarios.tight.purchaseBoards) {
    scenarios.recommended.purchaseBoards = scenarios.tight.purchaseBoards;
  }
  if (scenarios.safe.purchaseBoards < scenarios.recommended.purchaseBoards) {
    scenarios.safe.purchaseBoards = scenarios.recommended.purchaseBoards;
  }

  const activeScenario = scenarios[raw.scenario];

  // Joists run perpendicular to decking boards (spanning crossWidthMm along runLengthMm)
  const joistPositionsMm: number[] = [];
  for (let pos = 0; pos < runLengthMm - 1; pos += joistSpacingMm) {
    joistPositionsMm.push(round(pos, 1));
  }
  joistPositionsMm.push(round(runLengthMm, 1));
  const joistCount = joistPositionsMm.length;

  const materials: MaterialLineItem[] = [
    {
      id: "deck-boards",
      category: "sheets",
      name: `${boardPreset.label} (${formatMm(boardLengthMm, raw.unitSystem, { metricUnit: "m" })})`,
      subtitle: `${rows} rows · ${baseBoards} boards in cut plan + ${activeScenario.reserveBoards} spare (${activeScenario.label})`,
      exactQtyLabel: formatLinear(exactLinearMm / 1000, raw.unitSystem),
      purchaseCount: activeScenario.purchaseBoards,
      purchaseUnitLabel: activeScenario.purchaseBoards === 1 ? "board" : "boards",
      packSizeLabel: formatMm(boardLengthMm, raw.unitSystem, { metricUnit: "m" }),
      defaultUnitPrice: boardPreset.unitPricePerBoard,
      affiliateQuery: `${boardPreset.materialKind} decking board`,
    },
  ];

  if (raw.includeFraming) {
    // Interior joists + 2 rim/ledger boards around runLengthMm
    const totalJoistMm = joistCount * crossWidthMm + 2 * runLengthMm;
    const joistBoards = Math.max(1, Math.ceil((totalJoistMm * 1.05) / std.joistStockLengthMm));
    const hangers = joistCount * 2;
    const pierCount = Math.max(4, Math.ceil(runLengthMm / 2400 + 1) * Math.max(2, Math.ceil(crossWidthMm / 2400 + 1)));

    materials.push(
      {
        id: "deck-joists",
        category: "framing",
        name: std.joistBoardLabel,
        subtitle: `${joistCount} interior joists + 2 rim joists (+5%)`,
        exactQtyLabel: formatLinear(totalJoistMm / 1000, raw.unitSystem),
        purchaseCount: joistBoards,
        purchaseUnitLabel: joistBoards === 1 ? "board" : "boards",
        packSizeLabel: formatMm(std.joistStockLengthMm, raw.unitSystem, { metricUnit: "m" }),
        defaultUnitPrice: std.defaultPrices.joist,
        affiliateQuery: "treated framing joist lumber",
      },
      {
        id: "deck-hangers",
        category: "fasteners",
        name: "Joist Hangers (2×8 / C24)",
        subtitle: "2 hangers per joist span",
        exactQtyLabel: `${hangers} pcs`,
        purchaseCount: hangers,
        purchaseUnitLabel: "pcs",
        packSizeLabel: "1 each",
        defaultUnitPrice: std.defaultPrices.hanger,
        affiliateQuery: "joist hanger bracket",
      },
      {
        id: "deck-piers",
        category: "framing",
        name: "Concrete Deck Pier / Post Anchors",
        subtitle: "Estimated grid support at ~8' (2.4 m) spans",
        exactQtyLabel: `${pierCount} piers`,
        purchaseCount: pierCount,
        purchaseUnitLabel: "piers",
        packSizeLabel: "1 each",
        defaultUnitPrice: std.defaultPrices.pierBlock,
        affiliateQuery: "concrete deck block pier",
      },
    );
  }

  if (raw.includeFasteners) {
    // 2 fasteners at every joist crossing per row
    const fastenersNeeded = Math.ceil(rows * joistCount * 2 * 1.05);
    const fastPlan = pickOptimalSinglePack(
      fastenersNeeded,
      std.fastenerBoxes.map((f) => ({ size: f.count, label: f.label, unitPrice: f.unitPrice })),
    );
    materials.push({
      id: "deck-screws",
      category: "fasteners",
      name:
        boardPreset.materialKind === "composite"
          ? "Hidden Deck Fasteners / Composite Screws"
          : "Exterior Deck Screws (Coated / Stainless)",
      subtitle: `${rows} rows × ${joistCount} joists × 2 per crossing (+5%)`,
      exactQtyLabel: `${fastenersNeeded.toLocaleString("en-US")} pcs`,
      purchaseCount: fastPlan.count,
      purchaseUnitLabel: fastPlan.count === 1 ? "box" : "boxes",
      packSizeLabel: fastPlan.option.label,
      defaultUnitPrice: fastPlan.option.unitPrice ?? std.fastenerBoxes[0]!.unitPrice,
      affiliateQuery:
        boardPreset.materialKind === "composite" ? "hidden deck fasteners" : "exterior deck screws",
    });
  }

  const mathProof: MathProofStep[] = [
    {
      step: "1. Deck footprint & board rows",
      formula: `${formatMm(crossWidthMm, raw.unitSystem)} ÷ (${formatMm(boardWidthMm, raw.unitSystem, { style: "inches-only", metricUnit: "mm" })} + ${formatMm(gapMm, raw.unitSystem, { style: "inches-only", metricUnit: "mm" })} gap)`,
      result: `${rows} rows (${formatArea(deckAreaM2, raw.unitSystem)})`,
    },
    {
      step: "2. Cut-list bin packing with offcut reuse",
      formula: `${rawPieces.length} board segments packed into ${formatMm(boardLengthMm, raw.unitSystem, { metricUnit: "m" })} stock`,
      result: `${baseBoards} base boards (${round(((purchasedLinearMm - exactLinearMm) / purchasedLinearMm) * 100, 1)}% waste)`,
    },
    {
      step: "3. Add jobsite reserve scenario",
      formula: `${baseBoards} boards + ${activeScenario.reserveBoards} spare (${activeScenario.label})`,
      result: `${activeScenario.purchaseBoards} boards`,
    },
  ];

  const warnings: string[] = [];
  if (lastRowWidthMm < boardWidthMm * 0.4) {
    warnings.push(
      `Final board row rips down to ${formatMm(lastRowWidthMm, raw.unitSystem, { style: "inches-only", metricUnit: "mm" })} (<40% width). Consider trimming the first and last rows symmetrically.`,
    );
  }
  if (raw.stagger === "aligned" && runLengthMm > boardLengthMm) {
    warnings.push(
      "Butt joints align across every row. Make sure a double joist or blocking supports the seam.",
    );
  }
  if (boardPreset.materialKind === "composite" && joistSpacingMm > 360) {
    warnings.push(
      `Composite decking usually requires tighter ${raw.marketStandard === "us" ? '12" OC' : "300 mm"} joist spacing to prevent sagging.`,
    );
  }

  return {
    input: {
      ...raw,
      deckLengthMm,
      deckWidthMm,
      boardLengthMm,
      boardWidthMm,
      gapMm,
      sawKerfMm,
      joistSpacingMm,
    },
    boardPreset,
    runLengthMm,
    crossWidthMm,
    rows,
    placements,
    stock: packed.stock,
    deckAreaM2: round(deckAreaM2, 2),
    exactLinearM: round(exactLinearMm / 1000, 2),
    baseBoards,
    offcutLinearM: round(offcutLinearM, 2),
    wastePercent:
      purchasedLinearMm > 0
        ? round(((purchasedLinearMm - exactLinearMm) / purchasedLinearMm) * 100, 1)
        : 0,
    lastRowWidthMm: round(lastRowWidthMm, 1),
    joistPositionsMm,
    joistCount,
    scenarios,
    activeScenario,
    materials,
    mathProof,
    warnings,
  };
}
