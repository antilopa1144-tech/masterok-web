interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface CloudflareRequestProperties {
  country?: string;
  colo?: string;
}

type CfRequest = Request & {
  cf?: CloudflareRequestProperties;
};

interface WorkerEnv {
  ASSETS: AssetsBinding;
  AI_GATEWAY_URL?: string;
  AI_API_KEY?: string;
  AI_MODEL?: string;
  TURNSTILE_SECRET_KEY?: string;
}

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

function jsonResponse(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

const MAX_AI_BODY_BYTES = 32 * 1024;

export default {
  async fetch(request: CfRequest, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return jsonResponse({
        ok: true,
        service: "kerfkit-web",
        runtime: "cloudflare-workers",
        country: request.cf?.country ?? null,
        colo: request.cf?.colo ?? null,
        aiConfigured: Boolean(env.AI_GATEWAY_URL && env.AI_API_KEY),
        turnstileConfigured: Boolean(env.TURNSTILE_SECRET_KEY),
        timestamp: new Date().toISOString(),
      });
    }

    if (url.pathname === "/api/region") {
      const cfCountry = request.cf?.country;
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
        return jsonResponse({ ok: false, error: "Payload exceeds 32 KB limit." }, 413);
      }

      const rawBody = await request.text();
      if (rawBody.length > MAX_AI_BODY_BYTES) {
        return jsonResponse({ ok: false, error: "Payload exceeds 32 KB limit." }, 413);
      }

      let payload: { prompt?: unknown; region?: unknown; turnstileToken?: unknown };
      try {
        payload = JSON.parse(rawBody) as { prompt?: unknown; region?: unknown; turnstileToken?: unknown };
      } catch {
        return jsonResponse({ ok: false, error: "Invalid JSON body." }, 400);
      }

      const prompt = typeof payload.prompt === "string" ? payload.prompt.trim() : "";
      if (!prompt) {
        return jsonResponse({ ok: false, error: "Missing non-empty prompt." }, 400);
      }

      if (!env.AI_GATEWAY_URL || !env.AI_API_KEY) {
        return jsonResponse(
          {
            ok: false,
            configured: false,
            error: "AI Takeoff Gateway is not configured yet.",
            requiredBindings: ["AI_GATEWAY_URL", "AI_API_KEY", "TURNSTILE_SECRET_KEY"],
          },
          503,
        );
      }

      if (env.TURNSTILE_SECRET_KEY) {
        const token = typeof payload.turnstileToken === "string" ? payload.turnstileToken.trim() : "";
        if (!token) {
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
          return jsonResponse({ ok: false, error: "Turnstile verification failed." }, 403);
        }
      }

      const regionHint = typeof payload.region === "string" ? payload.region : "us";
      const aiRes = await fetch(env.AI_GATEWAY_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.AI_API_KEY}`,
        },
        body: JSON.stringify({
          model: env.AI_MODEL || "gpt-4o-mini",
          temperature: 0.2,
          messages: [
            {
              role: "system",
              content:
                `You are a construction takeoff assistant. Convert project notes into SI base units (mm, m2, m3, kg, L) and recommend matching KerfKit calculators for market=${regionHint}. Keep responses concise JSON or structured bullet points.`,
            },
            { role: "user", content: prompt },
          ],
        }),
      });

      if (!aiRes.ok) {
        return jsonResponse({ ok: false, error: `Upstream AI Gateway returned HTTP ${aiRes.status}.` }, 502);
      }

      const aiData = (await aiRes.json()) as Record<string, unknown>;
      return jsonResponse({ ok: true, data: aiData });
    }

    if (url.pathname.startsWith("/api/")) {
      return jsonResponse({ ok: false, error: "API route not found" }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};
