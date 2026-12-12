<script lang="ts">
  import { onMount } from "svelte";
  import { Search, X } from "@lucide/svelte";
  import { TOOL_CATALOG } from "@kerfkit/core";

  let open = $state(false);
  let query = $state("");
  let searchInput = $state<HTMLInputElement | null>(null);

  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOOL_CATALOG;
    return TOOL_CATALOG.filter((item) => {
      return (
        item.title.toLowerCase().includes(q) ||
        item.shortDesc.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.includes(q))
      );
    });
  });

  function openModal() {
    open = true;
    query = "";
    setTimeout(() => searchInput?.focus(), 20);
  }

  onMount(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) open = false;
        else openModal();
      } else if (e.key === "Escape" && open) {
        open = false;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });
</script>

<button
  type="button"
  onclick={openModal}
  aria-label="Search calculators and tools"
  class="inline-flex h-8 items-center gap-2 rounded-full border border-[var(--border-structural)] bg-[var(--bg-subtle)]/80 px-3 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
>
  <Search class="h-3.5 w-3.5 shrink-0" />
  <span class="hidden text-[11px] font-medium xl:inline">Search</span>
  <kbd class="font-mono-num hidden rounded border border-[var(--border-structural)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] sm:inline">
    ⌘K
  </kbd>
</button>

{#if open}
  <div
    class="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-4 pt-16 sm:pt-24"
    role="dialog"
    aria-modal="true"
    aria-label="Search calculators"
  >
    <div class="surface-card w-full max-w-xl overflow-hidden shadow-2xl">
      <div class="flex items-center gap-2 border-b border-[var(--border-structural)] px-4 py-3">
        <Search class="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
        <input
          bind:this={searchInput}
          type="text"
          bind:value={query}
          placeholder="Search drywall, sheetrock, plasterboard, 2x4, concrete, downlights..."
          class="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)]"
        />
        <button
          type="button"
          onclick={() => (open = false)}
          aria-label="Close search"
          class="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <div class="max-h-96 divide-y divide-[var(--border-structural)] overflow-y-auto">
        {#if filtered.length === 0}
          <p class="p-6 text-center text-xs text-[var(--text-secondary)]">
            No matching tools for "{query}". Try terms like drywall, stairs, mulch, roof, or 3D.
          </p>
        {:else}
          {#each filtered as tool (tool.id)}
            <a
              href={tool.href}
              onclick={() => (open = false)}
              class="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--bg-subtle)]"
            >
              <div class="min-w-0">
                <div class="text-sm font-semibold text-[var(--text-primary)]">{tool.title}</div>
                <p class="truncate text-xs text-[var(--text-secondary)]">{tool.shortDesc}</p>
              </div>
              <span class="font-mono-num shrink-0 rounded bg-[var(--accent-blueprint-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-blueprint)]">
                {tool.badge}
              </span>
            </a>
          {/each}
        {/if}
      </div>
    </div>
  </div>
{/if}
