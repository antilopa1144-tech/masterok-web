<script lang="ts">
  import { onMount } from "svelte";
  import { FileDown, FileSpreadsheet, FolderPlus, Trash2 } from "@lucide/svelte";
  import { regionStore } from "../../lib/region.svelte";
  import {
    ensureActiveProject,
    getDb,
    type StoredBomItem,
    type StoredProject,
  } from "../../lib/db";
  import { downloadProjectBomPdf } from "../../lib/pdf-export";

  let projects = $state<StoredProject[]>([]);
  let activeProjectId = $state<string>("");
  let items = $state<StoredBomItem[]>([]);
  let newProjectName = $state("");

  const activeProject = $derived(
    projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null,
  );
  const currencySymbol = $derived(regionStore.config.currencySymbol);
  const totalCost = $derived(
    items.reduce((sum, item) => sum + item.purchaseCount * item.unitPrice, 0),
  );
  const checkedCount = $derived(items.filter((i) => i.checked).length);

  async function refreshAll() {
    const db = getDb();
    if (!db) return;

    let allProjects = await db.projects.orderBy("updatedAt").reverse().toArray();
    if (allProjects.length === 0) {
      const def = await ensureActiveProject(regionStore.marketStandard);
      allProjects = [def];
    }
    projects = allProjects;

    if (!activeProjectId || !allProjects.some((p) => p.id === activeProjectId)) {
      activeProjectId = allProjects[0]!.id;
    }

    items = await db.bomItems.where("projectId").equals(activeProjectId).sortBy("createdAt");
    regionStore.setBomCount(items.length);
  }

  async function createProject() {
    const name = newProjectName.trim();
    if (!name) return;
    const db = getDb();
    if (!db) return;

    const proj: StoredProject = {
      id: `proj-${Date.now()}`,
      name,
      marketStandard: regionStore.marketStandard,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await db.projects.put(proj);
    newProjectName = "";
    activeProjectId = proj.id;
    await refreshAll();
  }

  async function toggleItemChecked(item: StoredBomItem) {
    const db = getDb();
    if (!db) return;
    await db.bomItems.update(item.id, { checked: !item.checked });
    await refreshAll();
  }

  async function updateItemField(item: StoredBomItem, patch: Partial<StoredBomItem>) {
    const db = getDb();
    if (!db) return;
    await db.bomItems.update(item.id, patch);
    await refreshAll();
  }

  async function removeItem(id: string) {
    const db = getDb();
    if (!db) return;
    await db.bomItems.delete(id);
    await refreshAll();
  }

  async function clearProjectItems() {
    const db = getDb();
    if (!db || !activeProjectId) return;
    await db.bomItems.where("projectId").equals(activeProjectId).delete();
    await refreshAll();
  }

  function exportCsv() {
    const header = ["Checked", "Category", "Item", "Qty", "Unit", "Pack Size", "Unit Price", "Total"];
    const rows = items.map((i) => [
      i.checked ? "Yes" : "No",
      i.category,
      `"${i.name.replace(/"/g, '""')}"`,
      i.purchaseCount,
      i.purchaseUnitLabel,
      `"${i.packSizeLabel.replace(/"/g, '""')}"`,
      i.unitPrice.toFixed(2),
      (i.purchaseCount * i.unitPrice).toFixed(2),
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rookberry-project-bom.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function exportPdf() {
    await downloadProjectBomPdf({
      projectName: activeProject?.name ?? "Project BOM",
      items,
      paperFormat: regionStore.config.paperFormat,
      currencySymbol,
    });
  }

  onMount(async () => {
    if (!regionStore.initialized) {
      regionStore.initFromEnvironment();
    }
    await refreshAll();
  });
</script>

<div class="space-y-6">
  <!-- Project Switcher & New Project -->
  <div class="surface-card flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
    <div class="flex flex-wrap items-center gap-3">
      <label class="text-xs font-medium text-[var(--text-secondary)]">
        Active Project
        <select
          bind:value={activeProjectId}
          onchange={refreshAll}
          class="field-input ml-2 px-3 py-1.5 text-sm font-semibold text-[var(--text-primary)]"
        >
          {#each projects as p (p.id)}
            <option value={p.id}>{p.name}</option>
          {/each}
        </select>
      </label>

      <div class="flex items-center gap-2">
        <input
          type="text"
          bind:value={newProjectName}
          placeholder="New project name..."
          class="field-input px-2.5 py-1.5 text-sm"
        />
        <button
          type="button"
          onclick={createProject}
          class="inline-flex items-center gap-1 rounded-lg border border-[var(--border-structural)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-blueprint)]"
        >
          <FolderPlus class="h-3.5 w-3.5 text-[var(--accent-blueprint)]" />
          Create
        </button>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onclick={exportCsv}
        disabled={items.length === 0}
        class="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] disabled:opacity-40"
      >
        <FileSpreadsheet class="h-3.5 w-3.5 text-[var(--accent-blueprint)]" />
        Export CSV
      </button>
      <button
        type="button"
        onclick={exportPdf}
        disabled={items.length === 0}
        class="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-blueprint)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-blueprint-hover)] disabled:opacity-40"
      >
        <FileDown class="h-3.5 w-3.5" />
        Export PDF ({regionStore.config.paperFormat === "letter" ? "Letter" : "A4"})
      </button>
    </div>
  </div>

  <!-- BOM Table -->
  <div class="surface-card overflow-hidden">
    {#if items.length === 0}
      <div class="p-10 text-center">
        <h3 class="text-base font-semibold text-[var(--text-primary)]">Your project BOM is empty</h3>
        <p class="mt-1 text-sm text-[var(--text-secondary)]">
          Run a calculation in the Cut List Optimizer or Drywall Studio and click "Add to Project BOM".
        </p>
        <div class="mt-5 flex flex-wrap justify-center gap-3">
          <a
            href="/tools/cut-list-optimizer"
            class="rounded-lg bg-[var(--accent-blueprint)] px-4 py-2 text-xs font-semibold text-white"
          >
            Open Cut List Optimizer
          </a>
          <a
            href="/calculators/drywall-calculator"
            class="rounded-lg border border-[var(--border-structural)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)]"
          >
            Open Drywall Studio
          </a>
        </div>
      </div>
    {:else}
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-structural)] bg-[var(--bg-subtle)]/60 px-4 py-3 text-xs">
        <span class="font-medium text-[var(--text-secondary)]">
          {checkedCount} of {items.length} items purchased
        </span>
        <div class="flex items-center gap-4">
          <span class="font-mono-num text-sm font-bold text-[var(--text-primary)]">
            Total: {currencySymbol}{totalCost.toFixed(2)}
          </span>
          <button
            type="button"
            onclick={clearProjectItems}
            class="text-xs text-[var(--status-waste)] hover:underline"
          >
            Clear list
          </button>
        </div>
      </div>

      <div class="divide-y divide-[var(--border-structural)]">
        {#each items as item (item.id)}
          <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <label class="flex min-w-0 flex-1 items-start gap-3">
              <input
                type="checkbox"
                checked={item.checked}
                onchange={() => toggleItemChecked(item)}
                class="mt-1 h-4 w-4 accent-[var(--accent-blueprint)]"
              />
              <div class="min-w-0">
                <div class="text-sm font-semibold text-[var(--text-primary)] {item.checked ? 'line-through opacity-55' : ''}">
                  {item.name}
                </div>
                <div class="text-xs text-[var(--text-secondary)]">
                  {item.packSizeLabel} · Exact: <span class="font-mono-num">{item.exactLabel}</span>
                </div>
              </div>
            </label>

            <div class="flex items-center gap-2">
              <input
                type="number"
                min={1}
                value={item.purchaseCount}
                onchange={(e) =>
                  updateItemField(item, {
                    purchaseCount: Math.max(1, Number((e.currentTarget as HTMLInputElement).value) || 1),
                  })}
                aria-label="Purchase quantity"
                class="field-input font-mono-num w-16 px-2 py-1 text-center text-xs"
              />
              <span class="w-14 text-xs text-[var(--text-secondary)]">{item.purchaseUnitLabel}</span>
              <div class="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                <span>{currencySymbol}</span>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={item.unitPrice}
                  onchange={(e) =>
                    updateItemField(item, {
                      unitPrice: Math.max(0, Number((e.currentTarget as HTMLInputElement).value) || 0),
                    })}
                  aria-label="Unit price"
                  class="field-input font-mono-num w-16 px-2 py-1 text-right text-xs"
                />
              </div>
              <span class="font-mono-num w-16 text-right text-xs font-semibold text-[var(--text-primary)]">
                {currencySymbol}{(item.purchaseCount * item.unitPrice).toFixed(2)}
              </span>
              <button
                type="button"
                onclick={() => removeItem(item.id)}
                aria-label="Remove item"
                class="rounded p-1 text-[var(--text-secondary)] hover:text-[var(--status-waste)]"
              >
                <Trash2 class="h-4 w-4" />
              </button>
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>
