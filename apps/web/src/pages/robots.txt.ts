import type { APIRoute } from "astro";
import { SITE_CONFIG } from "@kerfkit/core";

export const prerender = true;

export const GET: APIRoute = () => {
  const body = `User-agent: *
Allow: /
Disallow: /embed/
Disallow: /api/

Sitemap: ${SITE_CONFIG.url}/sitemap.xml
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
