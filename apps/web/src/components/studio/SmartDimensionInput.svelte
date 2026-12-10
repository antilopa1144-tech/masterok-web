<script lang="ts">
  import {
    formatMm,
    parseDimensionToMm,
    type BareDimensionUnit,
    type UnitSystem,
  } from "@kerfkit/core";

  let {
    label = "",
    valueMm = $bindable<number>(),
    unitSystem,
    defaultBareUnit,
    minMm = 1,
    maxMm = 50_000,
    style = "auto",
    metricUnit = "auto",
    placeholder = "",
    compact = false,
    id = undefined,
    onchange,
  }: {
    label?: string;
    valueMm: number;
    unitSystem: UnitSystem;
    defaultBareUnit?: BareDimensionUnit;
    minMm?: number;
    maxMm?: number;
    style?: "feet-inches" | "inches-only" | "auto";
    metricUnit?: "mm" | "m" | "auto";
    placeholder?: string;
    compact?: boolean;
    id?: string;
    onchange?: (mm: number) => void;
  } = $props();

  let draft = $state("");
  let focused = $state(false);
  let errorText = $state<string | null>(null);
  let inputEl = $state<HTMLInputElement | null>(null);

  const formattedDisplay = $derived(
    formatMm(valueMm, unitSystem, { style, metricUnit }),
  );

  const secondaryMetricOrImperial = $derived.by(() => {
    if (unitSystem === "metric") {
      return formatMm(valueMm, "imperial_frac", { style });
    }
    return formatMm(valueMm, "metric", { metricUnit });
  });

  // Sync displayed string when external preset or unit system changes while not typing
  $effect(() => {
    const formatted = formattedDisplay;
    if (!focused) {
      draft = formatted;
      errorText = null;
    }
  });

  function commitValue(rawText: string) {
    const parsed = parseDimensionToMm(rawText, {
      unitSystem,
      defaultBareUnit,
      minMm,
      maxMm,
    });
    if (!parsed) {
      errorText =
        unitSystem === "metric"
          ? `Enter a valid size (e.g. 2400mm or 2.4m)`
          : `Enter a valid size (e.g. 12' 4 3/8", 48.5", or 2400mm)`;
      return false;
    }
    errorText = null;
    valueMm = parsed.mm;
    onchange?.(parsed.mm);
    return true;
  }

  function handleInput(e: Event) {
    const next = (e.currentTarget as HTMLInputElement).value;
    draft = next;
    const parsed = parseDimensionToMm(next, {
      unitSystem,
      defaultBareUnit,
      minMm,
      maxMm,
    });
    if (parsed) {
      errorText = null;
      valueMm = parsed.mm;
      onchange?.(parsed.mm);
    }
  }

  function handleBlur() {
    focused = false;
    const ok = commitValue(draft);
    if (ok) {
      draft = formatMm(valueMm, unitSystem, { style, metricUnit });
    }
  }

  function appendChip(snippet: string) {
    const needsSpace =
      draft.length > 0 &&
      !draft.endsWith(" ") &&
      !draft.endsWith("'") &&
      snippet !== "'" &&
      snippet !== '"';
    const next = `${draft}${needsSpace ? " " : ""}${snippet}`;
    draft = next;
    const parsed = parseDimensionToMm(next, {
      unitSystem,
      defaultBareUnit,
      minMm,
      maxMm,
    });
    if (parsed) {
      errorText = null;
      valueMm = parsed.mm;
      onchange?.(parsed.mm);
    }
    inputEl?.focus();
  }

  const FRACTION_CHIPS = [`'`, `"`, `1/8`, `1/4`, `3/8`, `1/2`, `5/8`, `3/4`];
</script>

<div class="flex flex-col gap-1">
  {#if label}
    <div class="flex items-baseline justify-between gap-2">
      <label
        for={id}
        class="text-xs font-medium text-[var(--text-secondary)]"
      >
        {label}
      </label>
      {#if !compact}
        <span class="font-mono-num text-[11px] text-[var(--text-secondary)] opacity-80">
          {secondaryMetricOrImperial}
        </span>
      {/if}
    </div>
  {/if}

  <input
    {id}
    bind:this={inputEl}
    type="text"
    inputmode="text"
    autocomplete="off"
    spellcheck={false}
    value={draft}
    placeholder={placeholder || (unitSystem === "metric" ? "e.g. 2400mm or 2.4m" : `e.g. 8' 4 1/2" or 96"`)}
    onfocus={() => (focused = true)}
    oninput={handleInput}
    onblur={handleBlur}
    class="field-input font-mono-num w-full {compact ? 'px-2.5 py-1.5 text-sm' : 'px-3 py-2 text-sm'} {errorText
      ? 'border-[var(--status-waste)]!'
      : ''}"
    aria-invalid={errorText ? "true" : "false"}
  />

  {#if focused && unitSystem === "imperial_frac" && !compact}
    <div class="flex flex-wrap gap-1 pt-0.5">
      {#each FRACTION_CHIPS as chip (chip)}
        <button
          type="button"
          onmousedown={(e) => {
            e.preventDefault();
            appendChip(chip);
          }}
          class="font-mono-num rounded border border-[var(--border-structural)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-primary)] hover:border-[var(--accent-blueprint)]"
        >
          {chip}
        </button>
      {/each}
    </div>
  {/if}

  {#if errorText}
    <p class="text-xs text-[var(--status-waste)]">{errorText}</p>
  {/if}
</div>
