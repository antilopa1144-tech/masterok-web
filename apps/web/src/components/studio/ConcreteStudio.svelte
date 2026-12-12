<script lang="ts">
  import { onMount } from "svelte";
  import {
    AlertTriangle,
    Check,
    ChevronDown,
    Code2,
    ExternalLink,
    FileDown,
    FolderPlus,
    Share2,
  } from "@lucide/svelte";
  import {
    computeConcrete,
    CONCRETE_PRESETS,
    CONCRETE_STANDARDS,
    createDefaultConcreteInput,
    decodeShareState,
    encodeShareState,
    formatArea,
    formatMm,
    formatVolume,
    formatWeight,
    SCENARIO_LIST,
    type ConcreteCalculatorInput,
    type ConcreteShape,
    type ConcreteSupplyMode,
    type MarketStandard,
    type ScenarioId,
  } from "@kerfkit/core";
  import { regionStore } from "../../lib/region.svelte";
  import { addItemsToActiveProject } from "../../lib/db";
  import { downloadConcretePdf } from "../../lib/pdf-export";
  import { getRetailerLinks } from "../../lib/retailers";
  import SmartDimensionInput from "./SmartDimensionInput.svelte";
  import EmbedModal from "./EmbedModal.svelte";

  let { embed = false }: { embed?: boolean } = $props();

  let input = $state<ConcreteCalculatorInput>(createDefaultConcreteInput("us"));
  let customPrices = $state<Record<string, number>>({});
  let showMathProof = $state(false);
  let embedModalOpen = $state(false);
  let shareCopied = $state(false);
  let addedMessage = $state<string | null>(null);
  let lastMarketSynced = $state<MarketStandard | null>(null);
  let hydratedFromShare = $state(false);

  const market = $derived(regionStore.marketStandard);
  const unitSystem = $derived(regionStore.unitSystem);
  const std = $derived(CONCRETE_STANDARDS[market]);
  const presets = $derived(CONCRETE_PRESETS[market]);
  const currencySymbol = $derived(regionStore.config.currencySymbol);

  const effectiveInput = $derived<ConcreteCalculatorInput>({
    ...input,
    marketStandard: market,
    unitSystem,
  });

  const result = $derived(computeConcrete(effectiveInput));

  const estimatedTotalCost = $derived(
    result.materials.reduce((sum, item) => {
      const price = customPrices[item.id] ?? item.defaultUnitPrice;
      return sum + item.purchaseCount * price;
    }, 0),
  );

  function applyPreset(presetId: string) {
    const p = presets.find((item) => item.id === presetId);
    if (!p) return;
    input = {
      ...input,
      shape: p.shape,
      supplyMode: p.supplyMode,
      lengthMm: p.lengthMm,
      widthMm: p.widthMm,
      thicknessMm: p.thicknessMm,
      diameterMm: p.diameterMm,
      depthMm: p.depthMm,
      stepCount: p.stepCount,
      stepRunMm: p.stepRunMm,
      stepRiseMm: p.stepRiseMm,
      landingDepthMm: p.landingDepthMm,
      quantity: p.quantity,
    };
  }

  async function copyShareUrl() {
    const token = encodeShareState({ v: 1, input: effectiveInput });
    const url = new URL(window.location.href);
    url.searchParams.set("s", token);
    await navigator.clipboard.writeText(url.toString());
    window.history.replaceState({}, "", url.toString());
    shareCopied = true;
    setTimeout(() => (shareCopied = false), 2200);
  }

  async function handleExportPdf() {
    await downloadConcretePdf({
      result,
      paperFormat: regionStore.config.paperFormat,
      currencySymbol,
    });
  }

  async function handleAddToProject() {
    const { totalCount } = await addItemsToActiveProject(
      market,
      "concrete",
      result.materials.map((item) => ({
        name: item.name,
        category: item.category,
        purchaseCount: item.purchaseCount,
        purchaseUnitLabel: item.purchaseUnitLabel,
        packSizeLabel: item.packSizeLabel,
        exactLabel: item.exactQtyLabel,
        unitPrice: customPrices[item.id] ?? item.defaultUnitPrice,
      })),
    );
    regionStore.setBomCount(totalCount);
    addedMessage = `Added ${result.materials.length} items`;
    setTimeout(() => (addedMessage = null), 2400);
  }

  onMount(() => {
    const params = new URLSearchParams(window.location.search);
    const regionParam = params.get("region") as MarketStandard | null;
    if (!regionStore.initialized || regionParam) {
      regionStore.initFromEnvironment(regionParam);
    }

    const shareParam = params.get("s");
    if (shareParam) {
      const decoded = decodeShareState<{ v: 1; input: ConcreteCalculatorInput }>(shareParam);
      if (decoded?.v === 1 && decoded.input) {
        hydratedFromShare = true;
        regionStore.applyRegionPreset(decoded.input.marketStandard, false);
        regionStore.setUnitSystem(decoded.input.unitSystem, false);
        input = decoded.input;
        lastMarketSynced = decoded.input.marketStandard;
      }
    }

    if (!hydratedFromShare) {
      lastMarketSynced = regionStore.marketStandard;
      input = createDefaultConcreteInput(regionStore.marketStandard, regionStore.unitSystem);
    }
  });

  $effect(() => {
    const currentMarket = regionStore.marketStandard;
    if (lastMarketSynced !== null && currentMarket !== lastMarketSynced) {
      lastMarketSynced = currentMarket;
      input = createDefaultConcreteInput(currentMarket, regionStore.unitSystem);
      customPrices = {};
    }
  });

  const stepPoints = $derived.by(() => {
    const n = result.input.stepCount;
    const run = result.input.stepRunMm;
    const rise = result.input.stepRiseMm;
    const landing = result.input.landingDepthMm;
    const totalW = n * run + landing;
    const totalH = n * rise;
    const pts: string[] = [`0,${totalH}`];
    for (let i = 0; i < n; i += 1) {
      const x = i * run;
      const yTop = totalH - (i + 1) * rise;
      pts.push(`${x},${totalH - i * rise}`);
      pts.push(`${x},${yTop}`);
      pts.push(`${x + run},${yTop}`);
    }
    if (landing > 0) {
      pts.push(`${totalW},0`);
    }
    pts.push(`${totalW},${totalH}`);
    return { totalW, totalH, poly: pts.join(" ") };
  });
</script>

<div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
  <!-- LEFT WORKBENCH -->
  <section class="surface-card space-y-5 p-4 sm:p-5 lg:col-span-5" aria-label="Concrete calculator inputs">
    <div class="border-b border-[var(--border-structural)] pb-3">
      <h2 class="text-base font-semibold text-[var(--text-primary)]">Structure &amp; Mix Specs</h2>
      <p class="text-xs text-[var(--text-secondary)]">
        Calculate ready-mix truck volume or premix concrete bags, gravel sub-base, and rebar.
      </p>
    </div>

    <!-- Quick Presets -->
    <div class="space-y-1.5">
      <span class="block text-xs font-medium text-[var(--text-secondary)]">Quick Presets</span>
      <div class="flex flex-wrap gap-1.5">
        {#each presets as p (p.id)}
          <button
            type="button"
            onclick={() => applyPreset(p.id)}
            class="rounded-md border border-[var(--border-structural)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-blueprint)]"
          >
            {p.label}
          </button>
        {/each}
      </div>
    </div>

    <!-- Shape Selector -->
    <div class="space-y-1.5">
      <span class="block text-xs font-medium text-[var(--text-secondary)]">Concrete Element</span>
      <div class="grid grid-cols-2 gap-1.5">
        {#each [
          { id: "slab", label: "Slab / Patio" },
          { id: "footing", label: "Strip Footing" },
          { id: "column", label: "Column / Sonotube" },
          { id: "steps", label: "Concrete Steps" },
        ] as opt (opt.id)}
          <button
            type="button"
            onclick={() => (input.shape = opt.id as ConcreteShape)}
            class="rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors {input.shape === opt.id
              ? 'border-[var(--accent-blueprint)] bg-[var(--accent-blueprint-soft)] text-[var(--accent-blueprint)] font-semibold'
              : 'border-[var(--border-structural)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}"
          >
            {opt.label}
          </button>
        {/each}
      </div>
    </div>

    <!-- Supply Mode -->
    <div class="space-y-1.5">
      <span class="block text-xs font-medium text-[var(--text-secondary)]">Delivery / Supply Method</span>
      <div class="grid grid-cols-2 gap-1.5">
        {#each [
          { id: "ready-mix", label: market === "us" ? "Ready-Mix (yd³)" : "Ready-Mix (m³)" },
          { id: "bags", label: "Premix Bags" },
        ] as opt (opt.id)}
          <button
            type="button"
            onclick={() => (input.supplyMode = opt.id as ConcreteSupplyMode)}
            class="rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors {input.supplyMode === opt.id
              ? 'border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] text-[var(--accent-brass)] font-semibold'
              : 'border-[var(--border-structural)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}"
          >
            {opt.label}
          </button>
        {/each}
      </div>
    </div>

    <!-- Geometry Inputs -->
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {#if input.shape === "slab" || input.shape === "footing"}
        <SmartDimensionInput
          label="Length"
          bind:valueMm={input.lengthMm}
          {unitSystem}
          defaultBareUnit={unitSystem === "metric" ? "m" : "ft"}
          minMm={200}
          maxMm={50000}
        />
        <SmartDimensionInput
          label="Width"
          bind:valueMm={input.widthMm}
          {unitSystem}
          defaultBareUnit={unitSystem === "metric" ? "m" : "ft"}
          minMm={200}
          maxMm={50000}
        />
        <SmartDimensionInput
          label="Thickness / Depth"
          bind:valueMm={input.thicknessMm}
          {unitSystem}
          defaultBareUnit={unitSystem === "metric" ? "mm" : "in"}
          style="inches-only"
          metricUnit="mm"
          minMm={40}
          maxMm={2000}
        />
      {:else if input.shape === "column"}
        <SmartDimensionInput
          label="Tube Diameter"
          bind:valueMm={input.diameterMm}
          {unitSystem}
          defaultBareUnit={unitSystem === "metric" ? "mm" : "in"}
          style="inches-only"
          metricUnit="mm"
          minMm={100}
          maxMm={2000}
        />
        <SmartDimensionInput
          label="Depth / Height"
          bind:valueMm={input.depthMm}
          {unitSystem}
          defaultBareUnit={unitSystem === "metric" ? "mm" : "in"}
          style="inches-only"
          metricUnit="mm"
          minMm={100}
          maxMm={5000}
        />
      {:else}
        <SmartDimensionInput
          label="Stair Width"
          bind:valueMm={input.widthMm}
          {unitSystem}
          defaultBareUnit={unitSystem === "metric" ? "m" : "ft"}
          minMm={400}
          maxMm={10000}
        />
        <label class="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          Number of Steps
          <input
            type="number"
            min={1}
            max={20}
            bind:value={input.stepCount}
            class="field-input font-mono-num px-3 py-2 text-sm text-[var(--text-primary)]"
          />
        </label>
        <SmartDimensionInput
          label="Tread Run (Depth)"
          bind:valueMm={input.stepRunMm}
          {unitSystem}
          defaultBareUnit={unitSystem === "metric" ? "mm" : "in"}
          style="inches-only"
          metricUnit="mm"
          minMm={150}
          maxMm={600}
        />
        <SmartDimensionInput
          label="Riser Height"
          bind:valueMm={input.stepRiseMm}
          {unitSystem}
          defaultBareUnit={unitSystem === "metric" ? "mm" : "in"}
          style="inches-only"
          metricUnit="mm"
          minMm={100}
          maxMm={300}
        />
        <SmartDimensionInput
          label="Top Landing Depth"
          bind:valueMm={input.landingDepthMm}
          {unitSystem}
          defaultBareUnit={unitSystem === "metric" ? "mm" : "in"}
          style="inches-only"
          metricUnit="mm"
          minMm={0}
          maxMm={3000}
        />
      {/if}

      <label class="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
        Quantity (Pour Count)
        <input
          type="number"
          min={1}
          max={100}
          bind:value={input.quantity}
          class="field-input font-mono-num px-3 py-2 text-sm text-[var(--text-primary)]"
        />
      </label>
    </div>

    <!-- Grade or Bag Option -->
    <div class="grid grid-cols-1 gap-3">
      {#if input.supplyMode === "ready-mix"}
        <label class="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          Strength Grade
          <select bind:value={input.grade} class="field-input px-2.5 py-2 text-sm text-[var(--text-primary)]">
            {#each std.grades as g (g)}
              <option value={g}>{g}</option>
            {/each}
          </select>
        </label>
      {:else}
        <label class="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
          Bag Size
          <select bind:value={input.bagId} class="field-input px-2.5 py-2 text-sm text-[var(--text-primary)]">
            {#each std.bags as b (b.id)}
              <option value={b.id}>{b.label}</option>
            {/each}
          </select>
        </label>
      {/if}
    </div>

    <!-- Companion Options -->
    {#if input.shape !== "column"}
      <div class="flex flex-wrap gap-4 pt-1 text-xs font-medium text-[var(--text-primary)]">
        <label class="inline-flex items-center gap-2">
          <input type="checkbox" bind:checked={input.includeSubBase} class="h-4 w-4 accent-[var(--accent-blueprint)]" />
          Gravel Sub-Base
        </label>
        {#if input.shape === "slab" || input.shape === "footing"}
          <label class="inline-flex items-center gap-2">
            <input type="checkbox" bind:checked={input.includeRebar} class="h-4 w-4 accent-[var(--accent-blueprint)]" />
            Rebar Grid
          </label>
          <label class="inline-flex items-center gap-2">
            <input type="checkbox" bind:checked={input.includeFormwork} class="h-4 w-4 accent-[var(--accent-blueprint)]" />
            Edge Form Boards
          </label>
        {/if}
      </div>
    {/if}
  </section>

  <!-- RIGHT STUDIO -->
  <section class="space-y-4 lg:sticky lg:top-20 lg:col-span-7" aria-label="Concrete takeoff results">
    {#if result.warnings.length > 0}
      <div class="flex items-start gap-2 rounded-xl border border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] p-3 text-xs text-[var(--text-primary)]">
        <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-brass)]" />
        <div class="space-y-0.5">
          {#each result.warnings as w}
            <p>{w}</p>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Scenarios & Hero Card -->
    <div class="surface-card space-y-4 p-4 sm:p-5">
      <div class="grid grid-cols-3 gap-2" role="group" aria-label="Concrete waste scenario">
        {#each SCENARIO_LIST as sc (sc.id)}
          {@const sData = result.scenarios[sc.id]}
          <button
            type="button"
            onclick={() => (input.scenario = sc.id as ScenarioId)}
            class="rounded-lg border p-2.5 text-left transition-colors {input.scenario === sc.id
              ? 'border-[var(--accent-blueprint)] bg-[var(--accent-blueprint-soft)]'
              : 'border-[var(--border-structural)] bg-[var(--bg-subtle)]/50 hover:border-[var(--border-strong)]'}"
          >
            <div class="text-[11px] font-medium text-[var(--text-secondary)]">{sc.shortLabel}</div>
            <div class="font-mono-num mt-0.5 text-base font-bold text-[var(--text-primary)]">
              {sData.orderDisplay}
            </div>
          </button>
        {/each}
      </div>

      <div class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-structural)] bg-[var(--accent-brass-soft)] p-4">
        <div>
          <div class="text-xs font-medium text-[var(--text-secondary)]">
            Order Total ({result.activeScenario.label})
          </div>
          <div class="font-mono-num mt-0.5 text-3xl font-bold text-[var(--accent-brass)]">
            {result.activeScenario.orderDisplay}
          </div>
          <div class="font-mono-num mt-1 text-xs text-[var(--text-secondary)]">
            Exact net: {formatVolume(result.exactVolumeM3, unitSystem)} ·
            {#if input.supplyMode === "bags"}
              Dry weight: {formatWeight(result.activeScenario.totalDryWeightKg, market)} ·
            {:else}
              Or {result.activeScenario.bagsCount} × {result.bagOption.label.split(" ")[0]} bags ·
            {/if}
            Est. {currencySymbol}{estimatedTotalCost.toFixed(0)}
          </div>
        </div>

        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            onclick={handleAddToProject}
            class="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-blueprint)] px-4 py-2 text-xs font-semibold text-[var(--accent-blueprint-fg)] shadow-xs transition-colors hover:bg-[var(--accent-blueprint-hover)]"
          >
            {#if addedMessage}
              <Check class="h-3.5 w-3.5" />
              {addedMessage}
            {:else}
              <FolderPlus class="h-3.5 w-3.5" />
              Add All to Project
            {/if}
          </button>
          <button
            type="button"
            onclick={handleExportPdf}
            class="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          >
            <FileDown class="h-3.5 w-3.5 text-[var(--accent-blueprint)]" />
            PDF
          </button>
          <button
            type="button"
            onclick={copyShareUrl}
            class="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          >
            {#if shareCopied}
              <Check class="h-3.5 w-3.5 text-[var(--status-reusable)]" />
              Copied
            {:else}
              <Share2 class="h-3.5 w-3.5 text-[var(--accent-blueprint)]" />
              Share
            {/if}
          </button>
          {#if !embed}
            <button
              type="button"
              onclick={() => (embedModalOpen = true)}
              class="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
            >
              <Code2 class="h-3.5 w-3.5 text-[var(--accent-blueprint)]" />
              Embed
            </button>
          {/if}
        </div>
      </div>
    </div>

    <!-- 2D Blueprint Section Diagram -->
    <div class="surface-card blueprint-grid space-y-2.5 p-4 sm:p-5">
      <div class="flex items-center justify-between text-xs">
        <h3 class="text-sm font-semibold text-[var(--text-primary)]">
          2D Cross-Section Blueprint
        </h3>
        <span class="font-mono-num text-[var(--text-secondary)]">
          Footprint: {formatArea(result.footprintAreaM2, unitSystem)}
        </span>
      </div>

      <div class="rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] p-4">
        {#if input.shape === "slab" || input.shape === "footing"}
          <svg viewBox="0 0 600 180" class="h-44 w-full" role="img" aria-label="Concrete slab cross section">
            <!-- Gravel Sub-base -->
            {#if input.includeSubBase}
              <rect x="60" y="108" width="480" height="36" class="fill-[var(--accent-brass-soft)] stroke-[var(--accent-brass)]" stroke-width="1.5" />
              <text x="300" y="130" text-anchor="middle" class="fill-[var(--text-primary)] font-mono-num text-[11px]">
                Compacted Gravel Sub-Base ({formatMm(std.subBaseThicknessMm, unitSystem, { style: "inches-only", metricUnit: "mm" })})
              </text>
            {/if}
            <!-- Formwork edges -->
            {#if input.includeFormwork}
              <rect x="44" y="46" width="16" height="64" class="fill-[var(--accent-brass-soft)] stroke-[var(--accent-brass)]" stroke-width="1.5" />
              <rect x="540" y="46" width="16" height="64" class="fill-[var(--accent-brass-soft)] stroke-[var(--accent-brass)]" stroke-width="1.5" />
            {/if}
            <!-- Concrete pour -->
            <rect x="60" y="48" width="480" height="60" class="fill-[var(--accent-blueprint-soft)] stroke-[var(--accent-blueprint)]" stroke-width="2" />
            {#if input.includeRebar}
              <line x1="72" y1="78" x2="528" y2="78" stroke="#dc2626" stroke-width="2.5" stroke-dasharray="10 6" />
            {/if}
            <text x="300" y="72" text-anchor="middle" class="fill-[var(--text-primary)] font-mono-num text-[12px] font-semibold">
              Concrete {formatMm(result.input.thicknessMm, unitSystem, { style: "inches-only", metricUnit: "mm" })} thick
            </text>
            <text x="300" y="28" text-anchor="middle" class="fill-[var(--accent-blueprint)] font-mono-num text-[12px] font-semibold">
              {formatMm(result.input.lengthMm, unitSystem)} × {formatMm(result.input.widthMm, unitSystem)}
            </text>
          </svg>
        {:else if input.shape === "column"}
          <svg viewBox="0 0 600 180" class="h-44 w-full" role="img" aria-label="Concrete pier section">
            <line x1="80" y1="45" x2="520" y2="45" stroke="currentColor" stroke-dasharray="5 5" class="text-[var(--border-strong)]" />
            <text x="115" y="38" class="fill-[var(--text-secondary)] font-mono-num text-[11px]">Grade Level</text>
            <rect x="245" y="45" width="110" height="115" rx="4" class="fill-[var(--accent-blueprint-soft)] stroke-[var(--accent-blueprint)]" stroke-width="2" />
            <text x="300" y="102" text-anchor="middle" class="fill-[var(--text-primary)] font-mono-num text-[12px] font-semibold">
              Ø {formatMm(result.input.diameterMm, unitSystem, { style: "inches-only", metricUnit: "mm" })}
            </text>
            <text x="300" y="122" text-anchor="middle" class="fill-[var(--text-secondary)] font-mono-num text-[11px]">
              Depth: {formatMm(result.input.depthMm, unitSystem, { style: "inches-only", metricUnit: "mm" })} (×{result.input.quantity})
            </text>
          </svg>
        {:else}
          <svg
            viewBox={`-20 -20 ${stepPoints.totalW + 40} ${stepPoints.totalH + 40}`}
            class="h-44 w-full"
            role="img"
            aria-label="Stepped concrete stairs cross section"
          >
            <polygon
              points={stepPoints.poly}
              stroke-width={Math.max(stepPoints.totalW, stepPoints.totalH) * 0.012}
              class="fill-[var(--accent-blueprint-soft)] stroke-[var(--accent-blueprint)]"
            />
          </svg>
        {/if}
      </div>
    </div>

    <!-- Shopping List -->
    <div class="surface-card space-y-3 p-4 sm:p-5">
      <div class="flex items-center justify-between">
        <h3 class="text-sm font-semibold text-[var(--text-primary)]">Store &amp; Supplier Shopping List</h3>
        <span class="font-mono-num text-sm font-bold text-[var(--text-primary)]">
          Est. {currencySymbol}{estimatedTotalCost.toFixed(0)}
        </span>
      </div>

      <div class="divide-y divide-[var(--border-structural)]">
        {#each result.materials as item (item.id)}
          {@const unitPrice = customPrices[item.id] ?? item.defaultUnitPrice}
          {@const links = getRetailerLinks(market, item.affiliateQuery)}
          <div class="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-baseline gap-2">
                <span class="font-mono-num rounded bg-[var(--accent-blueprint-soft)] px-2 py-0.5 text-xs font-bold text-[var(--accent-blueprint)]">
                  {item.purchaseCount} {item.purchaseUnitLabel}
                </span>
                <span class="text-sm font-semibold text-[var(--text-primary)]">{item.name}</span>
              </div>
              <p class="mt-0.5 text-xs text-[var(--text-secondary)]">
                {item.subtitle} · Exact: <span class="font-mono-num">{item.exactQtyLabel}</span>
              </p>
              <div class="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                {#each links as link (link.name)}
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener sponsored"
                    class="inline-flex items-center gap-0.5 text-[var(--accent-blueprint)] hover:underline"
                  >
                    {link.name}
                    <ExternalLink class="h-2.5 w-2.5" />
                  </a>
                {/each}
              </div>
            </div>

            <div class="flex items-center gap-2 self-end sm:self-center">
              <label class="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                <span>{currencySymbol}</span>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  aria-label={`Unit price for ${item.name}`}
                  value={unitPrice}
                  oninput={(e) => {
                    const val = Number((e.currentTarget as HTMLInputElement).value);
                    customPrices = { ...customPrices, [item.id]: Number.isFinite(val) ? val : 0 };
                  }}
                  class="field-input font-mono-num w-16 px-2 py-1 text-right text-xs"
                />
              </label>
              <span class="font-mono-num w-16 text-right text-xs font-semibold text-[var(--text-primary)]">
                {currencySymbol}{(item.purchaseCount * unitPrice).toFixed(0)}
              </span>
            </div>
          </div>
        {/each}
      </div>

      <div class="border-t border-[var(--border-structural)] pt-3">
        <button
          type="button"
          onclick={() => (showMathProof = !showMathProof)}
          class="flex w-full items-center justify-between text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <span>How we calculated this (Math Proof)</span>
          <ChevronDown class="h-4 w-4 transition-transform {showMathProof ? 'rotate-180' : ''}" />
        </button>
        {#if showMathProof}
          <div class="mt-2.5 space-y-2 rounded-lg bg-[var(--bg-subtle)] p-3 text-xs">
            {#each result.mathProof as step (step.step)}
              <div class="flex flex-wrap items-baseline justify-between gap-2">
                <span class="font-medium text-[var(--text-primary)]">{step.step}</span>
                <span class="font-mono-num text-[var(--text-secondary)]">
                  {step.formula} = <strong class="text-[var(--text-primary)]">{step.result}</strong>
                </span>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </section>
</div>

<EmbedModal
  bind:open={embedModalOpen}
  embedPath="/embed/concrete-calculator"
  title="Concrete Volume & Bags Calculator"
  marketStandard={market}
  theme={regionStore.theme}
/>
