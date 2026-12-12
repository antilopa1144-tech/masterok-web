<script lang="ts">
  import { ArrowUpRight } from "@lucide/svelte";
  import { TOOL_CATALOG, type ToolCatalogEntry } from "@kerfkit/core";
  import { getToolIcon } from "../../lib/tool-icons";

  type FilterCategory = "all" | ToolCatalogEntry["category"];
  let activeCategory = $state<FilterCategory>("all");

  const CATEGORIES: Array<{ id: FilterCategory; label: string }> = [
    { id: "all", label: `All (${TOOL_CATALOG.length})` },
    { id: "planners", label: "Planners & Cut Lists" },
    { id: "structural", label: "Structural & MEP" },
    { id: "interior", label: "Interior Finishes" },
    { id: "exterior", label: "Exterior & Yard" },
  ];

  const filteredTools = $derived(
    activeCategory === "all"
      ? TOOL_CATALOG
      : TOOL_CATALOG.filter((t) => t.category === activeCategory),
  );
</script>

<section class="mx-auto max-w-7xl px-4 py-10 sm:px-6">
  <div class="flex flex-col justify-between gap-4 border-b border-[var(--border-structural)] pb-4 md:flex-row md:items-end">
    <div>
      <h2 class="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
        Interactive Takeoff Studios ({TOOL_CATALOG.length} Live Tools)
      </h2>
      <p class="mt-1 text-xs text-[var(--text-secondary)]">
        Filter by trade discipline — every tool adapts to US fractional inches, UK hybrid, and EU DIN metrics.
      </p>
    </div>

    <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter takeoff studios by trade">
      {#each CATEGORIES as cat (cat.id)}
        <button
          type="button"
          role="tab"
          aria-selected={activeCategory === cat.id}
          onclick={() => (activeCategory = cat.id)}
          class="rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all {activeCategory === cat.id
            ? 'bg-[var(--accent-blueprint)] text-[var(--accent-blueprint-fg)] shadow-xs'
            : 'border border-[var(--border-structural)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'}"
        >
          {cat.label}
        </button>
      {/each}
    </div>
  </div>

  <div class="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
    {#each filteredTools as tool (tool.id)}
      {@const Icon = getToolIcon(tool.id)}
      <a
        href={tool.href}
        class="surface-card group flex flex-col justify-between p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent-brass)]"
      >
        <div>
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-structural)] bg-[var(--bg-subtle)]/75 text-[var(--accent-brass)] transition-colors group-hover:border-[var(--accent-brass)]">
                <Icon class="h-3.5 w-3.5" />
              </span>
              <span class="font-mono-num inline-block rounded-full bg-[var(--accent-blueprint-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-blueprint)]">
                {tool.badge}
              </span>
            </div>
            <ArrowUpRight class="h-4 w-4 text-[var(--text-secondary)] opacity-0 transition-opacity group-hover:text-[var(--accent-brass)] group-hover:opacity-100" />
          </div>
          <h3 class="mt-3 text-base font-bold tracking-tight text-[var(--text-primary)] group-hover:text-[var(--accent-brass)]">
            {tool.title}
          </h3>
          <p class="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            {tool.shortDesc}
          </p>
        </div>
        <span class="mt-4 text-xs font-semibold text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]">
          Launch studio →
        </span>
      </a>
    {/each}
  </div>
</section>
