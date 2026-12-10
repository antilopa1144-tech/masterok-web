import type { APIRoute } from "astro";
import { SITE_CONFIG } from "@kerfkit/core";

export const prerender = true;

export const GET: APIRoute = () => {
  const body = `# ${SITE_CONFIG.name}

> ${SITE_CONFIG.tagline}. Supports US Fractional Imperial (1/16"), UK Hybrid, and EU Metric standards.

## Active Studios (Wave 1 & Wave 2)
- [3D Room & Bathroom Planner](${SITE_CONFIG.url}/planners/room-3d): Interactive Three.js 3D dollhouse room builder with wall cutouts, finishes, and instant material takeoff.
- [Linear Cut List Optimizer](${SITE_CONFIG.url}/tools/cut-list-optimizer): 1D bin-packing cut optimizer with saw kerf accounting, reusable offcut detection, jobsite checklist, and Letter/A4 PDF export.
- [Drywall & Plasterboard Studio](${SITE_CONFIG.url}/calculators/drywall-calculator): 2D sheet elevation & cut map, horizontal vs. vertical comparison, Tight/Recommended/Safe waste scenarios, framing & joint compound companion BOM.
- [Concrete Slab, Footing & Bag Calculator](${SITE_CONFIG.url}/calculators/concrete-calculator): Ready-mix yd³/m³ and 40/60/80 lb or 25 kg bag calculator for slabs, footings, Sonotubes, and concrete steps, plus gravel & rebar.
- [Deck Board & Framing Studio](${SITE_CONFIG.url}/calculators/deck-calculator): Interactive 2D decking plan with joist overlay, offcut reuse bin packing, hangers, piers, and fasteners.
- [Tile & Flooring Layout Studio](${SITE_CONFIG.url}/calculators/tile-calculator): Straight, 1/2 brick, 1/3 plank, and 45-degree diagonal tile layout with sliver warnings, boxes, thinset, grout, and spacers.
- [Stair Stringer Blueprint Studio](${SITE_CONFIG.url}/calculators/stair-stringer-calculator): Notched stair stringer blueprint with US IRC / UK Part K / EU DIN 18065 code checks, throat depth, and bottom-riser tread deduction.
- [Roofing Pitch & Squares Calculator](${SITE_CONFIG.url}/calculators/roofing-calculator): Roof pitch multiplier, roofing squares, shingle bundles, standing seam metal, tiles, underlayment, ice shield, and ridge cap.
- [Mulch, Gravel & Topsoil Calculator](${SITE_CONFIG.url}/calculators/mulch-gravel-calculator): Multi-zone bed and tree-ring volume calculator with tons weight, bag counts, and weed fabric rolls.
- [Project Bill of Materials](${SITE_CONFIG.url}/projects): Client-side IndexedDB project estimator with CSV and PDF export.
`;
  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
};
