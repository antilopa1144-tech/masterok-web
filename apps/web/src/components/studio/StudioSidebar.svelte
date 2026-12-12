<script lang="ts">
  import { onMount } from "svelte";
  import {
    BookOpen,
    Clock,
    FolderKanban,
    Home,
    PanelLeftClose,
    PanelLeftOpen,
    Search,
    X,
  } from "@lucide/svelte";
  import { TOOL_CATALOG, type ToolCatalogEntry } from "@kerfkit/core";
  import { getToolIcon } from "../../lib/tool-icons";

  let { currentPath = "" }: { currentPath?: string } = $props();

  const RECENT_KEY = "rookberry_recent_studios_v1";
  const COLLAPSED_KEY = "rookberry_rail_collapsed_v1";

  let collapsed = $state(false);
  let mobileOpen = $state(false);
  let filterQuery = $state("");
  let activePath = $state(currentPath);
  let recentIds = $state<string[]>([]);

  const GROUPS: Array<{ id: ToolCatalogEntry["category"]; label: string }> = [
    { id: "planners", label: "Spatial & Cutters" },
    { id: "interior", label: "Interior Finishes" },
    { id: "structural", label: "Structural & MEP" },
    { id: "exterior", label: "Exterior & Yard" },
  ];

  const recentTools = $derived.by(() => {
    if (filterQuery.trim()) return [];
    return recentIds
      .map((id) => TOOL_CATALOG.find((t) => t.id === id))
      .filter((t): t is ToolCatalogEntry => Boolean(t));
  });

  const filteredByGroup = $derived.by(() => {
    const q = filterQuery.trim().toLowerCase();
    return GROUPS.map((g) => ({
      ...g,
      items: TOOL_CATALOG.filter((t) => {
        if (t.category !== g.id) return false;
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.shortDesc.toLowerCase().includes(q) ||
          t.keywords.some((k) => k.includes(q))
        );
      }),
    })).filter((g) => g.items.length > 0);
  });

  function normalizePath(p: string): string {
    return p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p;
  }

  function isActive(href: string): boolean {
    if (!activePath) return false;
    return normalizePath(activePath) === normalizePath(href);
  }

  function toggleCollapse() {
    collapsed = !collapsed;
    try {
      localStorage.setItem(COLLAPSED_KEY, collapsed ? "1" : "0");
    } catch {}
  }

  function syncRouteAndRecents() {
    if (typeof window === "undefined") return;
    const path = normalizePath(window.location.pathname);
    activePath = path;

    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]") as unknown;
      let list = Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string") : [];
      const matched = TOOL_CATALOG.find((t) => normalizePath(t.href) === path);
      if (matched) {
        list = [matched.id, ...list.filter((id) => id !== matched.id)].slice(0, 4);
        localStorage.setItem(RECENT_KEY, JSON.stringify(list));
      }
      recentIds = list;
    } catch {
      recentIds = [];
    }
  }

  onMount(() => {
    try {
      collapsed = localStorage.getItem(COLLAPSED_KEY) === "1";
    } catch {}
    syncRouteAndRecents();

    const onToggleDrawer = () => {
      mobileOpen = !mobileOpen;
    };
    const onToggleRail = () => {
      toggleCollapse();
    };
    const onPageLoad = () => {
      mobileOpen = false;
      syncRouteAndRecents();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && mobileOpen) {
        mobileOpen = false;
        return;
      }
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (!isEditable && !e.metaKey && !e.ctrlKey && !e.altKey && e.key === "[") {
        e.preventDefault();
        toggleCollapse();
      }
    };

    window.addEventListener("rookberry:toggle-drawer", onToggleDrawer);
    window.addEventListener("rookberry:toggle-rail", onToggleRail);
    document.addEventListener("astro:page-load", onPageLoad);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("rookberry:toggle-drawer", onToggleDrawer);
      window.removeEventListener("rookberry:toggle-rail", onToggleRail);
      document.removeEventListener("astro:page-load", onPageLoad);
      window.removeEventListener("keydown", onKeyDown);
    };
  });
</script>

<!-- Desktop Sticky Collapsible Studio Rail -->
<aside
  aria-label="Studio Navigator"
  class="hidden shrink-0 flex-col border-r border-[var(--border-structural)] bg-[var(--bg-rail)] transition-[width] duration-200 lg:sticky lg:top-14 lg:flex lg:h-[calc(100vh-3.5rem)] {collapsed
    ? 'w-14'
    : 'w-60 xl:w-64'}"
>
  <div class="flex items-center justify-between gap-2 border-b border-[var(--border-structural)] px-2.5 py-2.5">
    {#if !collapsed}
      <div class="relative flex-1">
        <Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
        <input
          type="text"
          bind:value={filterQuery}
          placeholder="Filter {TOOL_CATALOG.length} studios..."
          aria-label="Filter studios"
          class="w-full rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-2 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)] focus:border-[var(--accent-brass)]"
        />
      </div>
    {/if}

    <button
      type="button"
      onclick={toggleCollapse}
      title={collapsed ? "Expand Studio Rail ([)" : "Collapse Studio Rail ([)"}
      aria-label={collapsed ? "Expand Studio Rail" : "Collapse Studio Rail"}
      class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] {collapsed
        ? 'mx-auto'
        : ''}"
    >
      {#if collapsed}
        <PanelLeftOpen class="h-3.5 w-3.5" />
      {:else}
        <PanelLeftClose class="h-3.5 w-3.5" />
      {/if}
    </button>
  </div>

  <nav class="flex-1 space-y-4 overflow-y-auto px-2 py-3">
    <!-- Recently Used Quick Jump -->
    {#if recentTools.length > 0 && !collapsed}
      <div class="border-b border-[var(--border-structural)] pb-3">
        <div class="font-mono-num mb-1 flex items-center gap-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-brass)]">
          <Clock class="h-3 w-3" />
          <span>Recent</span>
        </div>
        <div class="space-y-0.5">
          {#each recentTools as tool (`recent-${tool.id}`)}
            {@const Icon = getToolIcon(tool.id)}
            {@const active = isActive(tool.href)}
            <a
              href={tool.href}
              title={tool.title}
              aria-current={active ? "page" : undefined}
              class="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors {active
                ? 'bg-[var(--bg-surface)] font-semibold text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-strong)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-primary)]'}"
            >
              <Icon class="h-3.5 w-3.5 shrink-0 {active ? 'text-[var(--accent-brass)]' : 'text-[var(--text-secondary)]'}" />
              <span class="truncate">{tool.title}</span>
            </a>
          {/each}
        </div>
      </div>
    {/if}

    {#each filteredByGroup as grp (grp.id)}
      <div>
        {#if !collapsed}
          <div class="font-mono-num mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
            {grp.label}
          </div>
        {/if}

        <div class="space-y-0.5">
          {#each grp.items as tool (tool.id)}
            {@const Icon = getToolIcon(tool.id)}
            {@const active = isActive(tool.href)}
            <a
              href={tool.href}
              title={tool.title}
              aria-current={active ? "page" : undefined}
              class="flex items-center rounded-lg py-1.5 text-xs transition-colors {collapsed
                ? 'justify-center px-1'
                : 'gap-2 px-2.5'} {active
                ? 'bg-[var(--bg-surface)] font-semibold text-[var(--text-primary)] shadow-xs ring-1 ring-[var(--border-strong)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-primary)]'}"
            >
              <Icon
                class="h-3.5 w-3.5 shrink-0 {active
                  ? 'text-[var(--accent-brass)]'
                  : 'text-[var(--text-secondary)]'}"
              />
              {#if !collapsed}
                <span class="truncate">{tool.title}</span>
              {/if}
            </a>
          {/each}
        </div>
      </div>
    {/each}
  </nav>

  <!-- Bottom Utility Links -->
  <div class="space-y-0.5 border-t border-[var(--border-structural)] p-2 text-xs">
    <a
      href="/projects"
      title="Project BOM & Quotes"
      class="flex items-center rounded-lg px-2 py-1.5 transition-colors {collapsed
        ? 'justify-center'
        : 'gap-2'} {isActive('/projects')
        ? 'bg-[var(--bg-surface)] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border-strong)]'
        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-primary)]'}"
    >
      <FolderKanban class="h-3.5 w-3.5 shrink-0 text-[var(--accent-brass)]" />
      {#if !collapsed}<span>Project BOM &amp; Quote</span>{/if}
    </a>
    <a
      href="/guides"
      title="Field Guides"
      class="flex items-center rounded-lg px-2 py-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-primary)] {collapsed
        ? 'justify-center'
        : 'gap-2'}"
    >
      <BookOpen class="h-3.5 w-3.5 shrink-0" />
      {#if !collapsed}<span>Technical Guides</span>{/if}
    </a>
    <a
      href="/"
      title="Back to Home"
      class="flex items-center rounded-lg px-2 py-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-primary)] {collapsed
        ? 'justify-center'
        : 'gap-2'}"
    >
      <Home class="h-3.5 w-3.5 shrink-0" />
      {#if !collapsed}<span>Home Overview</span>{/if}
    </a>
  </div>
</aside>

<!-- Mobile Slide-Over Studio Drawer -->
{#if mobileOpen}
  <div class="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="All takeoff studios">
    <button
      type="button"
      aria-label="Close studio navigation"
      onclick={() => (mobileOpen = false)}
      class="fixed inset-0 bg-black/50 backdrop-blur-xs"
    ></button>

    <div class="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[var(--border-structural)] bg-[var(--bg-rail)] shadow-2xl">
      <div class="flex items-center justify-between border-b border-[var(--border-structural)] px-4 py-3">
        <span class="font-mono-num text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-brass)]">
          21 Takeoff Studios
        </span>
        <button
          type="button"
          onclick={() => (mobileOpen = false)}
          aria-label="Close navigation drawer"
          class="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <div class="border-b border-[var(--border-structural)] p-3">
        <div class="relative">
          <Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
          <input
            type="text"
            bind:value={filterQuery}
            placeholder="Filter studios..."
            class="w-full rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-2 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)] focus:border-[var(--accent-brass)]"
          />
        </div>
      </div>

      <nav class="flex-1 space-y-4 overflow-y-auto p-3">
        {#each filteredByGroup as grp (grp.id)}
          <div>
            <div class="font-mono-num mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
              {grp.label}
            </div>
            <div class="space-y-0.5">
              {#each grp.items as tool (tool.id)}
                {@const Icon = getToolIcon(tool.id)}
                {@const active = isActive(tool.href)}
                <a
                  href={tool.href}
                  onclick={() => (mobileOpen = false)}
                  class="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs {active
                    ? 'bg-[var(--bg-surface)] font-semibold text-[var(--text-primary)] ring-1 ring-[var(--border-strong)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'}"
                >
                  <Icon class="h-3.5 w-3.5 shrink-0 {active ? 'text-[var(--accent-brass)]' : ''}" />
                  <span class="truncate">{tool.title}</span>
                </a>
              {/each}
            </div>
          </div>
        {/each}
      </nav>

      <div class="flex items-center justify-between border-t border-[var(--border-structural)] p-3 text-xs">
        <a href="/projects" onclick={() => (mobileOpen = false)} class="font-semibold text-[var(--text-primary)]">Project BOM</a>
        <a href="/guides" onclick={() => (mobileOpen = false)} class="text-[var(--text-secondary)]">Guides</a>
        <a href="/" onclick={() => (mobileOpen = false)} class="text-[var(--text-secondary)]">Home</a>
      </div>
    </div>
  </div>
{/if}
