interface WorkerSecrets {
  AI_API_KEY?: string;
  CF_AIG_TOKEN?: string;
  TURNSTILE_SECRET_KEY?: string;
}

type AppEnv = Env & WorkerSecrets;

interface RegionMapping {
  marketStandard: "us" | "uk" | "eu";
  unitSystem: "imperial_frac" | "metric";
  locale: "en-US" | "en-GB" | "de" | "es" | "pl";
}

const US_COUNTRIES = new Set(["US", "CA", "LR", "MM"]);
const UK_COUNTRIES = new Set(["GB", "IE"]);
const DE_COUNTRIES = new Set(["DE", "AT", "CH"]);
const EU_OTHER_COUNTRIES = new Set([
  "FR",
  "IT",
  "NL",
  "BE",
  "SE",
  "NO",
  "DK",
  "FI",
  "PT",
  "CZ",
  "SK",
  "HU",
  "RO",
  "BG",
  "GR",
  "HR",
  "SI",
  "LT",
  "LV",
  "EE",
  "LU",
]);

export function mapCountryToRegion(countryCode?: string): RegionMapping {
  const code = (countryCode ?? "").trim().toUpperCase();
  if (US_COUNTRIES.has(code)) {
    return { marketStandard: "us", unitSystem: "imperial_frac", locale: "en-US" };
  }
  if (UK_COUNTRIES.has(code)) {
    return { marketStandard: "uk", unitSystem: "metric", locale: "en-GB" };
  }
  if (DE_COUNTRIES.has(code)) {
    return { marketStandard: "eu", unitSystem: "metric", locale: "de" };
  }
  if (code === "ES") {
    return { marketStandard: "eu", unitSystem: "metric", locale: "es" };
  }
  if (code === "PL") {
    return { marketStandard: "eu", unitSystem: "metric", locale: "pl" };
  }
  if (EU_OTHER_COUNTRIES.has(code)) {
    return { marketStandard: "eu", unitSystem: "metric", locale: "en-GB" };
  }
  return { marketStandard: "us", unitSystem: "imperial_frac", locale: "en-US" };
}

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      ...extraHeaders,
    },
  });
}

const MAX_AI_BODY_BYTES = 32 * 1024;

/**
 * Stream request body up to maxBytes to prevent unbounded memory buffering.
 * Returns null if the payload exceeds maxBytes.
 */
async function readBoundedText(request: Request, maxBytes: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let result = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return null;
      }
      result += decoder.decode(value, { stream: true });
    }
    result += decoder.decode();
    return result;
  } finally {
    reader.releaseLock();
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    const cf = (request as Request & { cf?: IncomingRequestCfProperties }).cf;

    if (url.pathname === "/api/health") {
      return jsonResponse({
        ok: true,
        service: "rookberry-web",
        runtime: "cloudflare-workers",
        country: cf?.country ?? null,
        colo: cf?.colo ?? null,
        aiGatewayId: env.AI_GATEWAY_ID ?? null,
        turnstileSiteKeyConfigured: Boolean(env.TURNSTILE_SITE_KEY),
        aiConfigured: Boolean(env.AI_GATEWAY_URL && env.AI_API_KEY),
        turnstileConfigured: Boolean(env.TURNSTILE_SECRET_KEY),
        timestamp: new Date().toISOString(),
      });
    }

    if (url.pathname === "/api/region") {
      const cfCountry = typeof cf?.country === "string" ? cf.country : undefined;
      const isLocalHost = url.hostname === "127.0.0.1" || url.hostname === "localhost";
      const queryCountry =
        cfCountry === undefined || isLocalHost
          ? url.searchParams.get("country") ?? undefined
          : undefined;
      const resolvedCountry = queryCountry ?? cfCountry ?? null;
      const mapping = mapCountryToRegion(resolvedCountry ?? undefined);
      return jsonResponse({
        country: resolvedCountry,
        detected: Boolean(cfCountry || queryCountry),
        ...mapping,
      });
    }

    if (url.pathname === "/api/ai-takeoff") {
      if (request.method === "OPTIONS") {
        return new Response(null, {
          status: 204,
          headers: { Allow: "POST, OPTIONS" },
        });
      }

      if (request.method !== "POST") {
        return jsonResponse({ ok: false, error: "Method not allowed" }, 405, {
          Allow: "POST, OPTIONS",
        });
      }

      const declaredLength = Number(request.headers.get("content-length") ?? "0");
      if (Number.isFinite(declaredLength) && declaredLength > MAX_AI_BODY_BYTES) {
        console.log(JSON.stringify({ event: "ai_takeoff_payload_rejected", declaredLength }));
        return jsonResponse({ ok: false, error: "Payload exceeds 32 KB limit." }, 413);
      }

      const rawBody = await readBoundedText(request, MAX_AI_BODY_BYTES);
      if (rawBody === null) {
        console.log(JSON.stringify({ event: "ai_takeoff_stream_limit_exceeded" }));
        return jsonResponse({ ok: false, error: "Payload exceeds 32 KB limit." }, 413);
      }

      let payload: { prompt?: unknown; region?: unknown; turnstileToken?: unknown };
      try {
        payload = JSON.parse(rawBody) as {
          prompt?: unknown;
          region?: unknown;
          turnstileToken?: unknown;
        };
      } catch {
        console.log(JSON.stringify({ event: "ai_takeoff_invalid_json" }));
        return jsonResponse({ ok: false, error: "Invalid JSON body." }, 400);
      }

      const prompt = typeof payload.prompt === "string" ? payload.prompt.trim() : "";
      if (!prompt) {
        console.log(JSON.stringify({ event: "ai_takeoff_empty_prompt" }));
        return jsonResponse({ ok: false, error: "Missing non-empty prompt." }, 400);
      }

      if (!env.AI_GATEWAY_URL || !env.AI_API_KEY) {
        return jsonResponse(
          {
            ok: false,
            configured: false,
            error: "AI Takeoff LLM refinement is currently in preview on this deployment.",
          },
          503,
        );
      }

      if (env.TURNSTILE_SECRET_KEY) {
        const token = typeof payload.turnstileToken === "string" ? payload.turnstileToken.trim() : "";
        if (!token) {
          console.log(JSON.stringify({ event: "ai_takeoff_missing_turnstile" }));
          return jsonResponse({ ok: false, error: "Missing Turnstile verification token." }, 403);
        }

        const form = new URLSearchParams();
        form.set("secret", env.TURNSTILE_SECRET_KEY);
        form.set("response", token);
        const remoteIp = request.headers.get("CF-Connecting-IP");
        if (remoteIp) form.set("remoteip", remoteIp);

        const verifyRes = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
          method: "POST",
          body: form,
        });
        const verifyData = (await verifyRes.json()) as { success?: boolean };
        if (!verifyRes.ok || !verifyData.success) {
          console.log(
            JSON.stringify({ event: "ai_takeoff_turnstile_failed", status: verifyRes.status }),
          );
          return jsonResponse({ ok: false, error: "Turnstile verification failed." }, 403);
        }
      }

      const regionHint = typeof payload.region === "string" ? payload.region : "us";
      const aiHeaders: Record<string, string> = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.AI_API_KEY}`,
      };
      if (env.CF_AIG_TOKEN) {
        aiHeaders["cf-aig-authorization"] = `Bearer ${env.CF_AIG_TOKEN}`;
      }

      const aiRes = await fetch(env.AI_GATEWAY_URL, {
        method: "POST",
        headers: aiHeaders,
        body: JSON.stringify({
          model: env.AI_MODEL || "gpt-4o-mini",
          temperature: 0.2,
          messages: [
            {
              role: "system",
              content:
                `You are a construction takeoff assistant. Convert project notes into SI base units (mm, m2, m3, kg, L) and recommend matching Rookberry calculators for market=${regionHint}. Keep responses concise JSON or structured bullet points.`,
            },
            { role: "user", content: prompt },
          ],
        }),
      });

      if (!aiRes.ok) {
        console.error(
          JSON.stringify({ event: "ai_takeoff_gateway_error", status: aiRes.status }),
        );
        return jsonResponse(
          { ok: false, error: `Upstream AI Gateway returned HTTP ${aiRes.status}.` },
          502,
        );
      }

      const aiData = (await aiRes.json()) as Record<string, unknown>;
      return jsonResponse({ ok: true, data: aiData });
    }

    if (url.pathname.startsWith("/api/")) {
      return jsonResponse({ ok: false, error: "API route not found" }, 404);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<AppEnv>;
