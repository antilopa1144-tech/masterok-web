import type { APIRoute } from "astro";
import { SITE_CONFIG } from "@kerfkit/core";

export const prerender = true;

const ROUTES = [
  "/",
  "/planners/room-3d",
  "/tools/cut-list-optimizer",
  "/calculators/drywall-calculator",
  "/calculators/concrete-calculator",
  "/calculators/deck-calculator",
  "/calculators/tile-calculator",
  "/calculators/stair-stringer-calculator",
  "/calculators/roofing-calculator",
  "/calculators/mulch-gravel-calculator",
  "/projects",
];

export const GET: APIRoute = () => {
  const urls = ROUTES.map(
    (path) => `  <url>
    <loc>${SITE_CONFIG.url}${path}</loc>
    <lastmod>${SITE_CONFIG.lastReviewed}</lastmod>
  </url>`,
  ).join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
