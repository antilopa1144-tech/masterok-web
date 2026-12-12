<script lang="ts">
  import { onMount } from "svelte";
  import { ChevronDown, FolderKanban, Moon, Sun } from "@lucide/svelte";
  import { REGION_PRESETS, type MarketStandard, type UnitSystem } from "@kerfkit/core";
  import { regionStore } from "../../lib/region.svelte";
  import { getActiveBomCount } from "../../lib/db";
  import ProjectBomDrawer from "./ProjectBomDrawer.svelte";

  let { compact = false, showProjectLink = true }: { compact?: boolean; showProjectLink?: boolean } =
    $props();

  let menuOpen = $state(false);
  let bomDrawerOpen = $state(false);
  let containerEl = $state<HTMLDivElement | null>(null);

  const MARKETS: Array<{ id: MarketStandard; label: string; desc: string }> = [
    { id: "us", label: "US", desc: "Fractional ft/in · IRC" },
    { id: "uk", label: "UK", desc: "Metric · Part K" },
    { id: "eu", label: "EU", desc: "Metric · DIN / IEC" },
  ];

  const UNITS: Array<{ id: UnitSystem; label: string; short: string }> = [
    { id: "imperial_frac", label: 'Imperial (1/16")', short: "ft/in" },
    { id: "imperial_dec", label: "Decimal Feet", short: "dec ft" },
    { id: "metric", label: "Metric (mm/m)", short: "mm" },
  ];

  const activeUnitShort = $derived(
    UNITS.find((u) => u.id === regionStore.unitSystem)?.short ?? "ft/in",
  );

  onMount(() => {
    if (!regionStore.initialized) {
      regionStore.initFromEnvironment();
    }
    void getActiveBomCount().then((c) => regionStore.setBomCount(c));

    const handleDocClick = (e: MouseEvent) => {
      if (menuOpen && containerEl && !containerEl.contains(e.target as Node)) {
        menuOpen = false;
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menuOpen) menuOpen = false;
    };
    const handleOpenBomDrawer = () => {
      menuOpen = false;
      bomDrawerOpen = true;
    };
    const handlePageLoad = () => {
      void getActiveBomCount().then((c) => regionStore.setBomCount(c));
    };
    window.addEventListener("click", handleDocClick);
    window.addEventListener("keydown", handleKey);
    window.addEventListener("rookberry:open-bom-drawer", handleOpenBomDrawer);
    document.addEventListener("astro:page-load", handlePageLoad);
    return () => {
      window.removeEventListener("click", handleDocClick);
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("rookberry:open-bom-drawer", handleOpenBomDrawer);
      document.removeEventListener("astro:page-load", handlePageLoad);
    };
  });
</script>

<div bind:this={containerEl} class="relative flex items-center gap-1.5">
  <!-- Single Compact Region & Unit Popover Pill -->
  <button
    type="button"
    onclick={(e) => {
      e.stopPropagation();
      menuOpen = !menuOpen;
    }}
    aria-expanded={menuOpen}
    aria-label="Regional market standard and measurement units"
    class="font-mono-num inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-structural)] bg-[var(--bg-subtle)]/80 px-3 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)]"
  >
    <span>{regionStore.marketStandard.toUpperCase()}</span>
    {#if !compact}
      <span class="text-[var(--text-secondary)]">· {activeUnitShort}</span>
    {/if}
    <ChevronDown class="h-3 w-3 text-[var(--text-secondary)] transition-transform {menuOpen ? 'rotate-180' : ''}" />
  </button>

  {#if menuOpen}
    <div
      class="glass-panel absolute right-0 top-full z-50 mt-2 w-64 space-y-3 p-3.5 shadow-xl"
      role="dialog"
      aria-label="Region and measurement settings"
    >
      <div>
        <div class="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Market Standard
        </div>
        <div class="grid grid-cols-3 gap-1">
          {#each MARKETS as market (market.id)}
            <button
              type="button"
              onclick={() => regionStore.applyRegionPreset(market.id)}
              title={REGION_PRESETS[market.id].label}
              class="rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors {regionStore.marketStandard === market.id
                ? 'border-[var(--accent-blueprint)] bg-[var(--accent-blueprint-soft)] text-[var(--accent-blueprint)]'
                : 'border-[var(--border-structural)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}"
            >
              {market.label}
            </button>
          {/each}
        </div>
      </div>

      <div>
        <div class="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          Measurement Units
        </div>
        <div class="space-y-1">
          {#each UNITS as unit (unit.id)}
            <button
              type="button"
              onclick={() => {
                regionStore.setUnitSystem(unit.id);
                menuOpen = false;
              }}
              class="flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition-colors {regionStore.unitSystem === unit.id
                ? 'border-[var(--accent-blueprint)] bg-[var(--accent-blueprint-soft)] font-semibold text-[var(--accent-blueprint)]'
                : 'border-[var(--border-structural)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'}"
            >
              <span>{unit.label}</span>
              <span class="font-mono-num text-[11px] text-[var(--text-secondary)]">{unit.short}</span>
            </button>
          {/each}
        </div>
      </div>
    </div>
  {/if}

  <!-- Monochrome Ink / Ivory BOM Drawer Trigger -->
  {#if showProjectLink}
    <button
      type="button"
      onclick={() => (bomDrawerOpen = true)}
      aria-label="Open Project BOM drawer"
      class="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--accent-blueprint)] px-3 text-xs font-semibold text-[var(--accent-blueprint-fg)] shadow-xs transition-colors hover:bg-[var(--accent-blueprint-hover)]"
    >
      <FolderKanban class="h-3.5 w-3.5" />
      <span class="hidden sm:inline">BOM</span>
      {#if regionStore.bomCount > 0}
        <span class="font-mono-num rounded-full bg-[var(--accent-blueprint-fg)]/15 px-1.5 py-0.5 text-[10px] leading-none">
          {regionStore.bomCount}
        </span>
      {/if}
    </button>
  {/if}

  <!-- Theme Toggle -->
  <button
    type="button"
    onclick={() => regionStore.toggleTheme()}
    aria-label={regionStore.theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    class="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-structural)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
  >
    {#if regionStore.theme === "dark"}
      <Sun class="h-3.5 w-3.5" />
    {:else}
      <Moon class="h-3.5 w-3.5" />
    {/if}
  </button>
</div>

<ProjectBomDrawer bind:open={bomDrawerOpen} />
