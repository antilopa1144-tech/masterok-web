<script lang="ts">
  import { onMount } from "svelte";
  import { FolderKanban, Moon, Sun } from "@lucide/svelte";
  import { REGION_PRESETS, type MarketStandard, type UnitSystem } from "@kerfkit/core";
  import { regionStore } from "../../lib/region.svelte";
  import { getActiveBomCount } from "../../lib/db";

  let { compact = false, showProjectLink = true }: { compact?: boolean; showProjectLink?: boolean } =
    $props();

  const MARKETS: Array<{ id: MarketStandard; label: string }> = [
    { id: "us", label: "US" },
    { id: "uk", label: "UK" },
    { id: "eu", label: "EU" },
  ];

  const UNITS: Array<{ id: UnitSystem; label: string }> = [
    { id: "imperial_frac", label: "ft / in" },
    { id: "imperial_dec", label: "dec ft" },
    { id: "metric", label: "mm / m" },
  ];

  onMount(async () => {
    if (!regionStore.initialized) {
      regionStore.initFromEnvironment();
    }
    regionStore.setBomCount(await getActiveBomCount());
  });
</script>

<div class="flex flex-wrap items-center gap-2">
  <!-- Regional Market Standard -->
  <div
    class="inline-flex items-center rounded-lg border border-[var(--border-structural)] bg-[var(--bg-subtle)] p-0.5 text-xs font-medium"
    role="group"
    aria-label="Regional standard"
  >
    {#each MARKETS as market (market.id)}
      <button
        type="button"
        onclick={() => regionStore.applyRegionPreset(market.id)}
        aria-pressed={regionStore.marketStandard === market.id}
        title={REGION_PRESETS[market.id].label}
        class="rounded-md px-2.5 py-1 transition-colors {regionStore.marketStandard === market.id
          ? 'bg-[var(--bg-surface)] text-[var(--accent-blueprint)] shadow-xs font-semibold'
          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}"
      >
        {market.label}
      </button>
    {/each}
  </div>

  <!-- Unit System -->
  {#if !compact}
    <div
      class="inline-flex items-center rounded-lg border border-[var(--border-structural)] bg-[var(--bg-subtle)] p-0.5 text-xs font-medium"
      role="group"
      aria-label="Measurement units"
    >
      {#each UNITS as unit (unit.id)}
        <button
          type="button"
          onclick={() => regionStore.setUnitSystem(unit.id)}
          aria-pressed={regionStore.unitSystem === unit.id}
          class="rounded-md px-2 py-1 font-mono-num transition-colors {regionStore.unitSystem === unit.id
            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs font-semibold'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}"
        >
          {unit.label}
        </button>
      {/each}
    </div>
  {/if}

  <!-- Project BOM Badge -->
  {#if showProjectLink}
    <a
      href="/projects"
      class="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
    >
      <FolderKanban class="h-3.5 w-3.5 text-[var(--accent-blueprint)]" />
      <span class="hidden sm:inline">Project BOM</span>
      {#if regionStore.bomCount > 0}
        <span
          class="font-mono-num rounded-full bg-[var(--accent-blueprint)] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white"
        >
          {regionStore.bomCount}
        </span>
      {/if}
    </a>
  {/if}

  <!-- Theme Toggle -->
  <button
    type="button"
    onclick={() => regionStore.toggleTheme()}
    aria-label={regionStore.theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
  >
    {#if regionStore.theme === "dark"}
      <Sun class="h-4 w-4" />
    {:else}
      <Moon class="h-4 w-4" />
    {/if}
  </button>
</div>
