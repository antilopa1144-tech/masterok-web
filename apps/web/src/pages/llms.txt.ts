import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { SITE_CONFIG, TOOL_CATALOG } from "@kerfkit/core";

export const prerender = true;

export const GET: APIRoute = async () => {
  const guides = await getCollection("guides");
  const toolLines = TOOL_CATALOG.map(
    (t) => `- [${t.title}](${SITE_CONFIG.url}${t.href}): ${t.shortDesc}`,
  ).join("\n");
  const guideLines = guides
    .map((g) => `- [${g.data.title}](${SITE_CONFIG.url}/guides/${g.id}): ${g.data.description}`)
    .join("\n");

  const body = `# ${SITE_CONFIG.name}

> ${SITE_CONFIG.tagline}. Supports US Fractional Imperial (1/16"), UK Hybrid, and EU Metric standards.

## Active Visual Studios (${TOOL_CATALOG.length} Tools)
${toolLines}
- [Project Bill of Materials](${SITE_CONFIG.url}/projects): Client-side IndexedDB project estimator with CSV and PDF export.

## Technical Guides
${guideLines}

## European Language Hubs
- [Deutsch](${SITE_CONFIG.url}/de)
- [Español](${SITE_CONFIG.url}/es)
- [Polski](${SITE_CONFIG.url}/pl)
`;
  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
};
