import type { APIRoute } from "astro";
import { SITE_CONFIG } from "@kerfkit/core";

export const prerender = true;

export const GET: APIRoute = () => {
  const body = `# ${SITE_CONFIG.name}

> ${SITE_CONFIG.tagline}. Supports US Fractional Imperial (1/16"), UK Hybrid, and EU Metric standards.

## Active Tools
- [Linear Cut List Optimizer](${SITE_CONFIG.url}/tools/cut-list-optimizer): 1D bin-packing cut optimizer with saw kerf accounting, reusable offcut detection, jobsite checklist, and Letter/A4 PDF export.
- [Drywall & Plasterboard Studio](${SITE_CONFIG.url}/calculators/drywall-calculator): 2D sheet elevation & cut map, horizontal vs. vertical comparison, Tight/Recommended/Safe waste scenarios, framing & joint compound companion BOM.
- [Project Bill of Materials](${SITE_CONFIG.url}/projects): Client-side IndexedDB project estimator with CSV and PDF export.
`;
  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
};
