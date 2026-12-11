import Dexie, { type Table } from "dexie";
import type { MarketStandard } from "@kerfkit/core";

export interface StoredQuoteSettings {
  companyName: string;
  clientName: string;
  quoteNumber: string;
  validDays: number;
  markupPercent: number;
  laborHours: number;
  laborRate: number;
  laborFlatFee: number;
  taxPercent: number;
  taxLabor: boolean;
  notes: string;
}

export interface StoredProject {
  id: string;
  name: string;
  marketStandard: MarketStandard;
  quoteSettings?: StoredQuoteSettings;
  createdAt: number;
  updatedAt: number;
}

export type BomSourceTool =
  | "linear-cut"
  | "sheet-cut"
  | "drywall"
  | "concrete"
  | "deck"
  | "tile"
  | "stairs"
  | "roofing"
  | "landscape"
  | "room-3d"
  | "framing"
  | "paint"
  | "fence"
  | "lighting"
  | "wire-gauge"
  | "insulation"
  | "paver-patio"
  | "hvac"
  | "siding"
  | "baseboard-trim"
  | "ai-takeoff"
  | "custom";

export interface StoredBomItem {
  id: string;
  projectId: string;
  sourceTool: BomSourceTool;
  name: string;
  category: string;
  purchaseCount: number;
  purchaseUnitLabel: string;
  packSizeLabel: string;
  exactLabel: string;
  unitPrice: number;
  checked: boolean;
  createdAt: number;
}

export interface StoredCutProgress {
  id: string;
  checkedIds: string[];
  updatedAt: number;
}

class RookberryDatabase extends Dexie {
  projects!: Table<StoredProject, string>;
  bomItems!: Table<StoredBomItem, string>;
  cutProgress!: Table<StoredCutProgress, string>;

  constructor() {
    super("rookberry_v1");
    this.version(1).stores({
      projects: "id, name, marketStandard, createdAt, updatedAt",
      bomItems: "id, projectId, sourceTool, category, checked, createdAt",
      cutProgress: "id, updatedAt",
    });
  }
}

let dbInstance: RookberryDatabase | null = null;
let dbUnavailable = false;

export function getDb(): RookberryDatabase | null {
  if (typeof window === "undefined" || dbUnavailable) return null;
  try {
    if (!dbInstance) {
      dbInstance = new RookberryDatabase();
    }
    return dbInstance;
  } catch {
    dbUnavailable = true;
    return null;
  }
}

export async function ensureActiveProject(marketStandard: MarketStandard): Promise<StoredProject> {
  const fallback: StoredProject = {
    id: "default-project",
    name: "Main Remodel Project",
    marketStandard,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const db = getDb();
  if (!db) return fallback;

  try {
    const existing = await db.projects.orderBy("updatedAt").reverse().first();
    if (existing) return existing;
    await db.projects.put(fallback);
    return fallback;
  } catch {
    return fallback;
  }
}

export async function addItemsToActiveProject(
  marketStandard: MarketStandard,
  sourceTool: BomSourceTool,
  items: Array<Omit<StoredBomItem, "id" | "projectId" | "sourceTool" | "checked" | "createdAt">>,
): Promise<{ project: StoredProject; totalCount: number }> {
  const project = await ensureActiveProject(marketStandard);
  const db = getDb();
  if (!db) return { project, totalCount: items.length };

  const now = Date.now();
  const rows: StoredBomItem[] = items.map((item, idx) => ({
    ...item,
    id: `${sourceTool}-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    projectId: project.id,
    sourceTool,
    checked: false,
    createdAt: now + idx,
  }));

  await db.bomItems.bulkPut(rows);
  await db.projects.update(project.id, { updatedAt: now });
  const totalCount = await db.bomItems.where("projectId").equals(project.id).count();
  return { project, totalCount };
}

export async function getActiveBomCount(): Promise<number> {
  const db = getDb();
  if (!db) return 0;
  try {
    const project = await db.projects.orderBy("updatedAt").reverse().first();
    if (!project) return 0;
    return await db.bomItems.where("projectId").equals(project.id).count();
  } catch {
    return 0;
  }
}
