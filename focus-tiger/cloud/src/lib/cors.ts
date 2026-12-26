import type { Env } from "../types";
import { SITE_ANALYTICS_ALLOWED_ORIGINS } from "./siteAnalytics.ts";

/** Parse comma-separated ALLOWED_ORIGIN / ALLOWED_ORIGINS. */
export function parseAllowedOrigins(configured: string): string[] {
	return String(configured || "")
		.split(",")
		.map((part) => part.trim())
		.filter(Boolean);
}

/** Resolve allowed Origin for browser calls (not webhook). */
export function resolveAllowedOrigin(env: Env, request: Request): string | null {
	const configured = (env.ALLOWED_ORIGIN || env.ALLOWED_ORIGINS || "").trim();
	const requestOrigin = request.headers.get("origin");
	if (!configured) {
		// Dev convenience: echo request Origin when unset (local wrangler).
		return requestOrigin;
	}
	const allowed = parseAllowedOrigins(configured);
	if (requestOrigin && allowed.includes(requestOrigin)) {
		return requestOrigin;
	}
	if (!requestOrigin && allowed.length > 0) {
		return allowed[0];
	}
	return null;
}

export function corsHeaders(
	origin: string | null,
	extra: HeadersInit = {},
): Headers {
	const h = new Headers(extra);
	if (origin) {
		h.set("access-control-allow-origin", origin);
		h.set("vary", "Origin");
	}
	h.set("access-control-allow-methods", "GET, POST, DELETE, OPTIONS");
	h.set(
		"access-control-allow-headers",
		"content-type, authorization",
	);
	h.set("access-control-max-age", "86400");
	return h;
}

export function withCors(response: Response, origin: string | null): Response {
	if (!origin) return response;
	const headers = new Headers(response.headers);
	headers.set("access-control-allow-origin", origin);
	headers.set("vary", "Origin");
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}

export function preflightResponse(origin: string | null): Response {
	return new Response(null, {
		status: 204,
		headers: corsHeaders(origin),
	});
}

/**
 * Public read-only custom ritual share item: exactly one non-empty segment after
 * `/api/custom-ritual-shares/`. The collection root and any subpath do not match.
 * Kept local so this CORS scope does not depend on the share route module.
 */
const PUBLIC_CUSTOM_RITUAL_SHARE_ITEM_PATH_RE =
	/^\/api\/custom-ritual-shares\/([^/]+)$/;

export function isPublicCustomRitualShareItemPath(pathname: string): boolean {
	const match = PUBLIC_CUSTOM_RITUAL_SHARE_ITEM_PATH_RE.exec(pathname);
	return Boolean(match?.[1]);
}

/**
 * Marketing-site origins (same exact list as site analytics) may read a public
 * share item cross-origin. Returns that origin only when ALL hold:
 * - the configured ALLOWED_ORIGIN resolution did not already allow this request
 *   (`configuredOrigin === null`), so existing behavior is never altered;
 * - the request carries an Origin header that exactly matches the marketing list;
 * - the path is a single-segment share item;
 * - the method is GET, or OPTIONS whose Access-Control-Request-Method is absent
 *   or GET (a preflight asking for POST / DELETE is not granted).
 * Otherwise returns null and the caller keeps the existing CORS decision.
 */
export function resolveMarketingPublicShareOrigin(
	request: Request,
	pathname: string,
	configuredOrigin: string | null,
): string | null {
	if (configuredOrigin !== null) return null;
	const origin = request.headers.get("origin");
	if (!origin || !SITE_ANALYTICS_ALLOWED_ORIGINS.includes(origin)) return null;
	if (!isPublicCustomRitualShareItemPath(pathname)) return null;
	const method = request.method.toUpperCase();
	if (method === "GET") return origin;
	if (method === "OPTIONS") {
		const requested = request.headers.get("access-control-request-method");
		if (requested === null || requested.trim().toUpperCase() === "GET") {
			return origin;
		}
	}
	return null;
}

function appendVaryOrigin(headers: Headers): void {
	const vary = headers.get("vary");
	if (!vary) {
		headers.set("vary", "Origin");
		return;
	}
	const parts = vary.split(",").map((part) => part.trim().toLowerCase());
	if (parts.includes("origin") || parts.includes("*")) return;
	headers.set("vary", `${vary}, Origin`);
}

/** Attach read-only marketing-site CORS to a public share GET response. */
export function withMarketingPublicShareCors(
	response: Response,
	origin: string,
): Response {
	const headers = new Headers(response.headers);
	headers.set("access-control-allow-origin", origin);
	appendVaryOrigin(headers);
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}

/** Preflight for marketing-site read of a public share: GET and OPTIONS only. */
export function marketingPublicSharePreflightResponse(origin: string): Response {
	const headers = corsHeaders(origin);
	headers.set("access-control-allow-methods", "GET, OPTIONS");
	appendVaryOrigin(headers);
	return new Response(null, { status: 204, headers });
}
