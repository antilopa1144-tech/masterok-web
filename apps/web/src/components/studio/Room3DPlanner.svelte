<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import {
    Box,
    Check,
    ChevronDown,
    ExternalLink,
    FileDown,
    FolderPlus,
    Plus,
    Share2,
    Trash2,
  } from "@lucide/svelte";
  import {
    computeRoom3d,
    createDefaultRoom3dInput,
    decodeShareState,
    encodeShareState,
    formatArea,
    formatLinear,
    formatMm,
    ROOM3D_PRESETS,
    SCENARIO_LIST,
    type MarketStandard,
    type Room3DInput,
    type RoomFloorFinish,
    type RoomOpening3D,
    type RoomWallFinish,
    type ScenarioId,
    type WallCardinal,
  } from "@kerfkit/core";
  import { regionStore } from "../../lib/region.svelte";
  import { addItemsToActiveProject } from "../../lib/db";
  import { downloadRoom3dPdf } from "../../lib/pdf-export";
  import { getRetailerLinks } from "../../lib/retailers";
  import SmartDimensionInput from "./SmartDimensionInput.svelte";

  let input = $state<Room3DInput>(createDefaultRoom3dInput("us"));
  let customPrices = $state<Record<string, number>>({});
  let viewTab = $state<"3d" | "2d">("3d");
  let cameraPreset = $state<"iso" | "top" | "eye">("iso");
  let showSouthWall = $state(false);
  let showMathProof = $state(false);
  let shareCopied = $state(false);
  let addedMessage = $state<string | null>(null);
  let lastMarketSynced = $state<MarketStandard | null>(null);
  let hydratedFromShare = $state(false);

  let canvasContainer = $state<HTMLDivElement | null>(null);
  let threeReady = $state(false);
  let threeError = $state<string | null>(null);

  const market = $derived(regionStore.marketStandard);
  const unitSystem = $derived(regionStore.unitSystem);
  const presets = $derived(ROOM3D_PRESETS[market]);
  const currencySymbol = $derived(regionStore.config.currencySymbol);

  const effectiveInput = $derived<Room3DInput>({
    ...input,
    marketStandard: market,
    unitSystem,
  });

  const result = $derived(computeRoom3d(effectiveInput));

  const estimatedTotalCost = $derived(
    result.materials.reduce((sum, item) => {
      const price = customPrices[item.id] ?? item.defaultUnitPrice;
      return sum + item.purchaseCount * price;
    }, 0),
  );

  // Lazy-loaded Three.js runtime handles
  let THREE_MOD: typeof import("three") | null = null;
  let renderer: import("three").WebGLRenderer | null = null;
  let scene: import("three").Scene | null = null;
  let camera: import("three").PerspectiveCamera | null = null;
  let controls: import("three/examples/jsm/controls/OrbitControls.js").OrbitControls | null = null;
  let roomGroup: import("three").Group | null = null;
  let animFrameId = 0;
  let resizeObserver: ResizeObserver | null = null;

  function makeFloorTexture(THREE: typeof import("three"), finish: RoomFloorFinish) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    if (finish === "tile") {
      ctx.fillStyle = "#e8edf2";
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, 124, 124);
      ctx.strokeRect(130, 2, 124, 124);
      ctx.strokeRect(2, 130, 124, 124);
      ctx.strokeRect(130, 130, 124, 124);
    } else {
      ctx.fillStyle = finish === "lvp" ? "#c9a679" : "#9c6b3f";
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = finish === "lvp" ? "#9d7b52" : "#6e4623";
      ctx.lineWidth = 2;
      for (let y = 0; y < 256; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeWallTexture(THREE: typeof import("three"), finish: RoomWallFinish) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    if (finish === "bathroom-tile") {
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 3;
      for (let y = 0; y < 256; y += 42) {
        for (let x = 0; x < 256; x += 85) {
          ctx.strokeRect(x + ((y / 42) % 2 === 1 ? 42 : 0), y, 85, 42);
        }
      }
    } else if (finish === "wood-slats") {
      ctx.fillStyle = "#2b241d";
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = "#b58453";
      for (let x = 4; x < 256; x += 20) {
        ctx.fillRect(x, 0, 11, 256);
      }
    } else {
      ctx.fillStyle = "#f6f5f0";
      ctx.fillRect(0, 0, 256, 256);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function buildWallWithOpenings(
    THREE: typeof import("three"),
    lengthM: number,
    heightM: number,
    openings: RoomOpening3D[],
    material: import("three").Material,
  ) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(lengthM, 0);
    shape.lineTo(lengthM, heightM);
    shape.lineTo(0, heightM);
    shape.closePath();

    for (const op of openings) {
      const ox = Math.max(0.05, Math.min(lengthM - 0.1, op.offsetMm / 1000));
      const ow = Math.min(lengthM - ox - 0.05, op.widthMm / 1000);
      const oy = Math.max(0, op.sillHeightMm / 1000);
      const oh = Math.min(heightM - oy - 0.05, op.heightMm / 1000);
      if (ow <= 0.1 || oh <= 0.1) continue;

      const hole = new THREE.Path();
      hole.moveTo(ox, oy);
      hole.lineTo(ox + ow, oy);
      hole.lineTo(ox + ow, oy + oh);
      hole.lineTo(ox, oy + oh);
      hole.closePath();
      shape.holes.push(hole);
    }

    const geom = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
    return new THREE.Mesh(geom, material);
  }

  function disposeGroup(g: import("three").Group) {
    g.traverse((obj) => {
      if ("geometry" in obj && obj.geometry) {
        (obj.geometry as import("three").BufferGeometry).dispose();
      }
      if ("material" in obj && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if ("map" in m && m.map) (m.map as import("three").Texture).dispose();
          m.dispose();
        }
      }
    });
  }

  function rebuildRoomMesh() {
    if (!THREE_MOD || !scene || !roomGroup) return;
    const THREE = THREE_MOD;

    scene.remove(roomGroup);
    disposeGroup(roomGroup);

    const group = new THREE.Group();
    const L = result.input.roomLengthMm / 1000;
    const W = result.input.roomWidthMm / 1000;
    const H = result.input.ceilingHeightMm / 1000;
    const isL = result.input.roomShape === "l-shape";
    const cL = (result.input.cutoutLengthMm ?? 0) / 1000;
    const cW = (result.input.cutoutWidthMm ?? 0) / 1000;

    // Floor (Rectangle or extruded L-Shape with SE corner cutout)
    const floorTex = makeFloorTexture(THREE, result.input.floorFinish);
    floorTex.repeat.set(Math.max(1, L / 0.8), Math.max(1, W / 0.8));
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65 });
    if (isL && cL > 0.2 && cW > 0.2) {
      const floorShape = new THREE.Shape();
      floorShape.moveTo(-L / 2, W / 2);
      floorShape.lineTo(L / 2, W / 2);
      floorShape.lineTo(L / 2, -(W / 2 - cW));
      floorShape.lineTo(L / 2 - cL, -(W / 2 - cW));
      floorShape.lineTo(L / 2 - cL, -W / 2);
      floorShape.lineTo(-L / 2, -W / 2);
      floorShape.closePath();
      const floorGeom = new THREE.ExtrudeGeometry(floorShape, { depth: 0.08, bevelEnabled: false });
      floorGeom.rotateX(-Math.PI / 2);
      const floorMesh = new THREE.Mesh(floorGeom, floorMat);
      floorMesh.position.set(0, -0.08, 0);
      group.add(floorMesh);
    } else {
      const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(L, 0.08, W), floorMat);
      floorMesh.position.set(0, -0.04, 0);
      group.add(floorMesh);
    }

    const wallTex = makeWallTexture(THREE, result.input.wallFinish);
    wallTex.repeat.set(Math.max(1, L / 1.5), Math.max(1, H / 1.5));
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85 });

    // North (-Z)
    const northOps = result.input.openings.filter((o) => o.wall === "north");
    const north = buildWallWithOpenings(THREE, L, H, northOps, wallMat);
    north.position.set(-L / 2, 0, -W / 2 - 0.1);
    group.add(north);

    // West (-X)
    const westOps = result.input.openings.filter((o) => o.wall === "west");
    const west = buildWallWithOpenings(THREE, W, H, westOps, wallMat);
    west.rotation.y = Math.PI / 2;
    west.position.set(-L / 2 - 0.1, 0, W / 2);
    group.add(west);

    // East (+X, shortened by cutout width when L-shaped)
    const eastLen = isL ? Math.max(0.3, W - cW) : W;
    const eastOps = result.input.openings.filter((o) => o.wall === "east");
    const east = buildWallWithOpenings(THREE, eastLen, H, eastOps, wallMat);
    east.rotation.y = -Math.PI / 2;
    east.position.set(L / 2 + 0.1, 0, -W / 2);
    group.add(east);

    // L-shape inner cutout return walls
    if (isL && cL > 0.2 && cW > 0.2) {
      const innerSouth = buildWallWithOpenings(THREE, cL, H, [], wallMat);
      innerSouth.rotation.y = Math.PI;
      innerSouth.position.set(L / 2, 0, W / 2 - cW + 0.1);
      group.add(innerSouth);

      const innerEast = buildWallWithOpenings(THREE, cW, H, [], wallMat);
      innerEast.rotation.y = -Math.PI / 2;
      innerEast.position.set(L / 2 - cL + 0.1, 0, W / 2 - cW);
      group.add(innerEast);
    }

    // South (+Z) cutaway or full (shortened when L-shaped)
    if (showSouthWall) {
      const southLen = isL ? Math.max(0.3, L - cL) : L;
      const southOps = result.input.openings.filter((o) => o.wall === "south");
      const south = buildWallWithOpenings(THREE, southLen, H, southOps, wallMat);
      south.rotation.y = Math.PI;
      south.position.set(isL ? L / 2 - cL : L / 2, 0, W / 2 + 0.1);
      group.add(south);
    }

    roomGroup = group;
    scene.add(group);
  }

  function applyCameraPreset(preset: "iso" | "top" | "eye") {
    cameraPreset = preset;
    if (!camera || !controls) return;
    const L = result.input.roomLengthMm / 1000;
    const W = result.input.roomWidthMm / 1000;
    const span = Math.max(L, W);

    if (preset === "top") {
      camera.position.set(0, span * 1.9, 0.01);
      controls.target.set(0, 0, 0);
    } else if (preset === "eye") {
      camera.position.set(0, 1.55, W * 0.48);
      controls.target.set(0, 1.25, -W * 0.35);
    } else {
      camera.position.set(span * 1.15, span * 0.95, span * 1.25);
      controls.target.set(0, 1.0, 0);
    }
    controls.update();
  }

  function applyPreset(id: string) {
    const p = presets.find((item) => item.id === id);
    if (!p) return;
    input = {
      ...input,
      roomShape: p.roomShape ?? "rect",
      roomLengthMm: p.roomLengthMm,
      roomWidthMm: p.roomWidthMm,
      cutoutLengthMm: p.cutoutLengthMm ?? 0,
      cutoutWidthMm: p.cutoutWidthMm ?? 0,
      ceilingHeightMm: p.ceilingHeightMm,
      floorFinish: p.floorFinish,
      wallFinish: p.wallFinish,
      openings: p.openings.map((o) => ({ ...o })),
    };
  }

  function addOpening(kind: "door" | "window") {
    const isUs = market === "us";
    const op: RoomOpening3D =
      kind === "door"
        ? {
            id: `door-${Date.now()}`,
            kind: "door",
            wall: "north",
            offsetMm: 400,
            widthMm: isUs ? 914.4 : 830,
            heightMm: isUs ? 2032 : 2000,
            sillHeightMm: 0,
          }
        : {
            id: `win-${Date.now()}`,
            kind: "window",
            wall: "east",
            offsetMm: 600,
            widthMm: isUs ? 914.4 : 1200,
            heightMm: isUs ? 1219.2 : 1200,
            sillHeightMm: isUs ? 914.4 : 900,
          };
    input = { ...input, openings: [...input.openings, op] };
  }

  function removeOpening(id: string) {
    input = { ...input, openings: input.openings.filter((o) => o.id !== id) };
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
    await downloadRoom3dPdf({
      result,
      paperFormat: regionStore.config.paperFormat,
      currencySymbol,
    });
  }

  async function handleAddToProject() {
    const { totalCount } = await addItemsToActiveProject(
      market,
      "room-3d",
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

  onMount(async () => {
    const params = new URLSearchParams(window.location.search);
    const regionParam = params.get("region") as MarketStandard | null;
    if (!regionStore.initialized || regionParam) {
      regionStore.initFromEnvironment(regionParam);
    }

    const shareParam = params.get("s");
    if (shareParam) {
      const decoded = decodeShareState<{ v: 1; input: Room3DInput }>(shareParam);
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
      input = createDefaultRoom3dInput(regionStore.marketStandard, regionStore.unitSystem);
    }

    // Lazy-load Three.js strictly inside client mount
    try {
      const [THREE, { OrbitControls }] = await Promise.all([
        import("three"),
        import("three/examples/jsm/controls/OrbitControls.js"),
      ]);
      THREE_MOD = THREE;
      if (!canvasContainer) return;

      const w = Math.max(300, canvasContainer.clientWidth);
      const h = 360;

      scene = new THREE.Scene();
      scene.background = null;

      camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
      canvasContainer.innerHTML = "";
      canvasContainer.appendChild(renderer.domElement);

      const ambient = new THREE.AmbientLight(0xffffff, 1.35);
      const dir = new THREE.DirectionalLight(0xfffbeb, 1.45);
      dir.position.set(6, 9, 7);
      scene.add(ambient, dir);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;

      roomGroup = new THREE.Group();
      scene.add(roomGroup);
      rebuildRoomMesh();
      applyCameraPreset("iso");
      threeReady = true;

      resizeObserver = new ResizeObserver(() => {
        if (!canvasContainer || !renderer || !camera) return;
        const nw = Math.max(260, canvasContainer.clientWidth);
        camera.aspect = nw / h;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, h);
      });
      resizeObserver.observe(canvasContainer);

      const animate = () => {
        animFrameId = requestAnimationFrame(animate);
        controls?.update();
        if (renderer && scene && camera) {
          renderer.render(scene, camera);
        }
      };
      animate();
    } catch {
      threeError = "WebGL 3D preview unavailable in this browser; switched to 2D Plan.";
      viewTab = "2d";
    }
  });

  onDestroy(() => {
    if (animFrameId) cancelAnimationFrame(animFrameId);
    resizeObserver?.disconnect();
    controls?.dispose();
    if (roomGroup) disposeGroup(roomGroup);
    renderer?.dispose();
  });

  $effect(() => {
    const currentMarket = regionStore.marketStandard;
    if (lastMarketSynced !== null && currentMarket !== lastMarketSynced) {
      lastMarketSynced = currentMarket;
      input = createDefaultRoom3dInput(currentMarket, regionStore.unitSystem);
      customPrices = {};
    }
  });

  $effect(() => {
    // Track reactive room state & south-wall cutaway toggle
    void result;
    void showSouthWall;
    if (threeReady) {
      rebuildRoomMesh();
    }
  });
</script>

<div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
  <!-- LEFT WORKBENCH -->
  <section class="surface-card space-y-5 p-4 sm:p-5 lg:col-span-5" aria-label="3D room setup">
    <div class="border-b border-[var(--border-structural)] pb-3">
      <h2 class="text-base font-semibold text-[var(--text-primary)]">Room Dimensions &amp; Finishes</h2>
      <p class="text-xs text-[var(--text-secondary)]">
        Rotate the 3D dollhouse, customize openings, and calculate flooring, wall paint/tile, and trim.
      </p>
    </div>

    <div class="space-y-1.5">
      <span class="block text-xs font-medium text-[var(--text-secondary)]">Room Starters</span>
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

    <div class="grid grid-cols-2 gap-2">
      <button
        type="button"
        onclick={() => (input.roomShape = "rect")}
        class="rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors {(input.roomShape ?? 'rect') === 'rect'
          ? 'border-[var(--accent-blueprint)] bg-[var(--accent-blueprint-soft)] text-[var(--accent-blueprint)]'
          : 'border-[var(--border-structural)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'}"
      >
        Rectangle Room
      </button>
      <button
        type="button"
        onclick={() => {
          input.roomShape = "l-shape";
          if (!input.cutoutLengthMm) input.cutoutLengthMm = Math.round(input.roomLengthMm * 0.35);
          if (!input.cutoutWidthMm) input.cutoutWidthMm = Math.round(input.roomWidthMm * 0.35);
        }}
        class="rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors {input.roomShape === 'l-shape'
          ? 'border-[var(--accent-blueprint)] bg-[var(--accent-blueprint-soft)] text-[var(--accent-blueprint)]'
          : 'border-[var(--border-structural)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'}"
      >
        L-Shaped Room
      </button>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <SmartDimensionInput
        label="Length"
        bind:valueMm={input.roomLengthMm}
        {unitSystem}
        defaultBareUnit={unitSystem === "metric" ? "m" : "ft"}
        minMm={1200}
        maxMm={15000}
        compact
      />
      <SmartDimensionInput
        label="Width"
        bind:valueMm={input.roomWidthMm}
        {unitSystem}
        defaultBareUnit={unitSystem === "metric" ? "m" : "ft"}
        minMm={1200}
        maxMm={15000}
        compact
      />
      <SmartDimensionInput
        label="Ceiling"
        bind:valueMm={input.ceilingHeightMm}
        {unitSystem}
        defaultBareUnit={unitSystem === "metric" ? "m" : "ft"}
        minMm={1800}
        maxMm={5000}
        compact
      />
    </div>

    {#if input.roomShape === "l-shape"}
      <div class="grid grid-cols-2 gap-3 rounded-lg border border-[var(--border-structural)] bg-[var(--bg-subtle)]/50 p-3">
        <SmartDimensionInput
          label="Notch Cutout Length"
          valueMm={input.cutoutLengthMm ?? Math.round(input.roomLengthMm * 0.35)}
          onchange={(mm) => (input.cutoutLengthMm = mm)}
          {unitSystem}
          defaultBareUnit={unitSystem === "metric" ? "m" : "ft"}
          minMm={300}
          maxMm={Math.max(400, input.roomLengthMm - 600)}
          compact
        />
        <SmartDimensionInput
          label="Notch Cutout Width"
          valueMm={input.cutoutWidthMm ?? Math.round(input.roomWidthMm * 0.35)}
          onchange={(mm) => (input.cutoutWidthMm = mm)}
          {unitSystem}
          defaultBareUnit={unitSystem === "metric" ? "m" : "ft"}
          minMm={300}
          maxMm={Math.max(400, input.roomWidthMm - 600)}
          compact
        />
      </div>
    {/if}

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label class="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
        Floor Finish
        <select bind:value={input.floorFinish} class="field-input px-2.5 py-2 text-sm text-[var(--text-primary)]">
          <option value="tile">Porcelain / Ceramic Tile</option>
          <option value="lvp">Luxury Vinyl Plank (LVP)</option>
          <option value="hardwood">Engineered Hardwood</option>
        </select>
      </label>

      <label class="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
        Wall Finish
        <select bind:value={input.wallFinish} class="field-input px-2.5 py-2 text-sm text-[var(--text-primary)]">
          <option value="paint">Painted Drywall</option>
          <option value="bathroom-tile">Bathroom Wall Tile</option>
          <option value="wood-slats">Acoustic Wood Slats (Feature)</option>
        </select>
      </label>
    </div>

    <!-- Openings -->
    <div class="space-y-2 rounded-lg border border-[var(--border-structural)] bg-[var(--bg-subtle)]/50 p-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs font-medium text-[var(--text-secondary)]">
          Doors &amp; Windows ({input.openings.length})
        </span>
        <div class="flex gap-1.5">
          <button
            type="button"
            onclick={() => addOpening("door")}
            class="inline-flex items-center gap-1 rounded border border-[var(--border-structural)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)]"
          >
            <Plus class="h-3 w-3" /> Door
          </button>
          <button
            type="button"
            onclick={() => addOpening("window")}
            class="inline-flex items-center gap-1 rounded border border-[var(--border-structural)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)]"
          >
            <Plus class="h-3 w-3" /> Window
          </button>
        </div>
      </div>

      <div class="space-y-2">
        {#each input.openings as op (op.id)}
          <div class="grid grid-cols-12 items-center gap-1.5 rounded border border-[var(--border-structural)] bg-[var(--bg-surface)] p-2">
            <select bind:value={op.wall} aria-label="Wall side" class="field-input col-span-4 px-1.5 py-1 text-xs capitalize">
              <option value="north">North</option>
              <option value="east">East</option>
              <option value="west">West</option>
              <option value="south">South</option>
            </select>
            <div class="col-span-3">
              <SmartDimensionInput
                bind:valueMm={op.widthMm}
                {unitSystem}
                defaultBareUnit={unitSystem === "metric" ? "mm" : "in"}
                style="inches-only"
                metricUnit="mm"
                compact
              />
            </div>
            <div class="col-span-3">
              <SmartDimensionInput
                bind:valueMm={op.heightMm}
                {unitSystem}
                defaultBareUnit={unitSystem === "metric" ? "mm" : "in"}
                style="inches-only"
                metricUnit="mm"
                compact
              />
            </div>
            <button
              type="button"
              onclick={() => removeOpening(op.id)}
              aria-label="Remove opening"
              class="col-span-2 flex h-7 items-center justify-center rounded text-[var(--text-secondary)] hover:text-[var(--status-waste)]"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </button>
          </div>
        {/each}
      </div>
    </div>
  </section>

  <!-- RIGHT 3D VIEWPORT & TAKEOFF -->
  <section class="space-y-4 lg:sticky lg:top-20 lg:col-span-7" aria-label="3D viewport and room takeoff">
    <!-- 3D / 2D Canvas Card -->
    <div class="surface-card blueprint-grid space-y-3 p-4 sm:p-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <Box class="h-4 w-4 text-[var(--accent-blueprint)]" />
          <h3 class="text-sm font-semibold text-[var(--text-primary)]">
            Interactive 3D Room &amp; Floor Plan
          </h3>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          {#if viewTab === "3d"}
            <div class="inline-flex rounded-md border border-[var(--border-structural)] bg-[var(--bg-surface)] p-0.5 text-[11px]">
              {#each [
                { id: "iso", label: "3D Iso" },
                { id: "top", label: "Top" },
                { id: "eye", label: "Eye" },
              ] as cam (cam.id)}
                <button
                  type="button"
                  onclick={() => applyCameraPreset(cam.id as "iso" | "top" | "eye")}
                  class="rounded px-2 py-0.5 {cameraPreset === cam.id
                    ? 'bg-[var(--accent-blueprint)] text-white'
                    : 'text-[var(--text-secondary)]'}"
                >
                  {cam.label}
                </button>
              {/each}
            </div>

            <label class="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
              <input type="checkbox" bind:checked={showSouthWall} class="h-3 w-3 accent-[var(--accent-blueprint)]" />
              4th Wall
            </label>
          {/if}

          <div class="inline-flex rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] p-0.5 text-xs font-medium">
            <button
              type="button"
              onclick={() => (viewTab = "3d")}
              class="rounded-md px-2.5 py-1 {viewTab === '3d'
                ? 'bg-[var(--accent-blueprint)] text-white'
                : 'text-[var(--text-secondary)]'}"
            >
              3D View
            </button>
            <button
              type="button"
              onclick={() => (viewTab = "2d")}
              class="rounded-md px-2.5 py-1 {viewTab === '2d'
                ? 'bg-[var(--accent-blueprint)] text-white'
                : 'text-[var(--text-secondary)]'}"
            >
              2D Plan
            </button>
          </div>
        </div>
      </div>

      {#if threeError}
        <p class="text-xs text-[var(--accent-brass)]">{threeError}</p>
      {/if}

      <div class="relative overflow-hidden rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)]">
        <div
          bind:this={canvasContainer}
          class="h-[360px] w-full {viewTab === '3d' ? 'block' : 'hidden'}"
        >
          <div class="flex h-full items-center justify-center text-xs text-[var(--text-secondary)]">
            Loading 3D engine...
          </div>
        </div>

        {#if viewTab === "2d"}
          {@const L2 = result.input.roomLengthMm}
          {@const W2 = result.input.roomWidthMm}
          {@const cL2 = result.input.cutoutLengthMm ?? 0}
          {@const cW2 = result.input.cutoutWidthMm ?? 0}
          {@const isL2 = result.input.roomShape === "l-shape" && cL2 > 0 && cW2 > 0}
          <div class="p-4">
            <svg
              viewBox={`-160 -160 ${L2 + 320} ${W2 + 320}`}
              class="h-[328px] w-full"
              role="img"
              aria-label="2D dimensioned room floor plan"
            >
              {#if isL2}
                <polygon
                  points={`0,0 ${L2},0 ${L2},${W2 - cW2} ${L2 - cL2},${W2 - cW2} ${L2 - cL2},${W2} 0,${W2}`}
                  stroke-width={Math.max(24, L2 * 0.012)}
                  class="fill-[#f8fafc] stroke-[#164e9b] dark:fill-[#151e29] dark:stroke-[#5da0f8]"
                />
                <rect
                  x={L2 - cL2}
                  y={W2 - cW2}
                  width={cL2}
                  height={cW2}
                  fill="none"
                  stroke="var(--status-waste)"
                  stroke-width={Math.max(14, L2 * 0.006)}
                  stroke-dasharray="70 50"
                />
                <text
                  x={L2 - cL2 / 2}
                  y={W2 - cW2 / 2}
                  text-anchor="middle"
                  dominant-baseline="middle"
                  font-size={Math.max(85, L2 * 0.032)}
                  class="fill-[var(--status-waste)] font-mono-num"
                >
                  Notch {formatMm(cL2, unitSystem)} × {formatMm(cW2, unitSystem)}
                </text>
              {:else}
                <rect
                  x="0"
                  y="0"
                  width={L2}
                  height={W2}
                  stroke-width={Math.max(24, L2 * 0.012)}
                  class="fill-[#f8fafc] stroke-[#164e9b] dark:fill-[#151e29] dark:stroke-[#5da0f8]"
                />
              {/if}
              <text
                x={isL2 ? (L2 - cL2) * 0.55 : L2 / 2}
                y={isL2 ? (W2 - cW2) * 0.55 : W2 / 2}
                text-anchor="middle"
                dominant-baseline="middle"
                font-size={Math.max(120, Math.min(L2, W2) * 0.075)}
                class="fill-[var(--text-primary)] font-mono-num font-bold"
              >
                {formatArea(result.floorAreaM2, unitSystem)}
              </text>
              <text
                x={L2 / 2}
                y={-55}
                text-anchor="middle"
                font-size={Math.max(95, L2 * 0.038)}
                class="fill-[var(--text-secondary)] font-mono-num"
              >
                {formatMm(L2, unitSystem)}
              </text>
              <text
                x={-65}
                y={W2 / 2}
                text-anchor="middle"
                transform={`rotate(-90 -65 ${W2 / 2})`}
                font-size={Math.max(95, L2 * 0.038)}
                class="fill-[var(--text-secondary)] font-mono-num"
              >
                {formatMm(W2, unitSystem)}
              </text>
            </svg>
          </div>
        {/if}
      </div>
    </div>

    <!-- Takeoff Summary & Actions -->
    <div class="surface-card space-y-4 p-4 sm:p-5">
      <div class="grid grid-cols-3 gap-2">
        {#each SCENARIO_LIST as sc (sc.id)}
          <button
            type="button"
            onclick={() => (input.scenario = sc.id as ScenarioId)}
            class="rounded-lg border p-2 text-left text-xs {input.scenario === sc.id
              ? 'border-[var(--accent-blueprint)] bg-[var(--accent-blueprint-soft)] font-semibold text-[var(--accent-blueprint)]'
              : 'border-[var(--border-structural)] bg-[var(--bg-subtle)]/40 text-[var(--text-secondary)]'}"
          >
            {sc.shortLabel}
          </button>
        {/each}
      </div>

      <div class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-structural)] bg-[var(--accent-brass-soft)] p-4">
        <div>
          <div class="text-xs font-medium text-[var(--text-secondary)]">Room Finish Takeoff</div>
          <div class="font-mono-num mt-0.5 text-2xl font-bold text-[var(--accent-brass)]">
            {formatArea(result.floorAreaM2, unitSystem)} floor · {formatArea(result.netWallAreaM2, unitSystem)} net walls
          </div>
          <div class="font-mono-num mt-1 text-xs text-[var(--text-secondary)]">
            Baseboard run: {formatLinear(result.baseboardRunM, unitSystem)} · Est. {currencySymbol}{estimatedTotalCost.toFixed(0)}
          </div>
        </div>

        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            onclick={handleAddToProject}
            class="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-blueprint)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-blueprint-hover)]"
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
            class="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
          >
            <FileDown class="h-3.5 w-3.5 text-[var(--accent-blueprint)]" />
            PDF
          </button>
          <button
            type="button"
            onclick={copyShareUrl}
            class="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-structural)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
          >
            {#if shareCopied}
              <Check class="h-3.5 w-3.5 text-[var(--status-reusable)]" />
              Copied
            {:else}
              <Share2 class="h-3.5 w-3.5 text-[var(--accent-blueprint)]" />
              Share
            {/if}
          </button>
        </div>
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
                  <a href={link.url} target="_blank" rel="noopener sponsored" class="inline-flex items-center gap-0.5 text-[var(--accent-blueprint)] hover:underline">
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
