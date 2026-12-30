/**
 * Marketing B2 · first-party marketing-site analytics (aggregate counts only).
 * Stores daily aggregates in GROWTH_METRICS_KV under the dedicated prefix
 * `site-analytics:v1:day:<YYYY-MM-DD>` (UTC). Never touches other keys.
 * No cookies, no IP, no raw UA, no email, no identifiers are stored.
 * @see docs/MARKETING_SITE_ANALYTICS.md
 */

import type { Env } from "../types";

export const SITE_ANALYTICS_EVENT_PATH = "/api/site-analytics/event";
export const SITE_ANALYTICS_SUMMARY_PATH = "/api/site-analytics/summary";
export const SITE_ANALYTICS_KV_PREFIX = "site-analytics:v1:day:";
export const SITE_ANALYTICS_TTL_SECONDS = 180 * 24 * 60 * 60;
export const SITE_ANALYTICS_MAX_BODY_BYTES = 2048;
export const SITE_ANALYTICS_MAX_KEYS_PER_DIMENSION = 200;
export const SITE_ANALYTICS_DEFAULT_DAYS = 7;
export const SITE_ANALYTICS_MAX_DAYS = 90;

export const SITE_ANALYTICS_EVENTS = [
	"pageview",
	"download_click",
	"gate_shown",
	"gate_email_submitted",
	"gate_waitlist_joined",
] as const;
export type SiteAnalyticsEvent = (typeof SITE_ANALYTICS_EVENTS)[number];

/** Marketing-site production origins allowed to post events (CORS). */
export const SITE_ANALYTICS_ALLOWED_ORIGINS = [
	"https://twinsology.com",
	"https://www.twinsology.com",
	"https://samatia.net",
	"https://www.samatia.net",
	"https://samatia.app",
	"https://www.samatia.app",
];

const BOT_UA_PATTERN =
	/bot|crawl|spider|slurp|headless|phantom|curl|wget|python-requests|python-urllib|go-http-client|uptime|monitor|scrapy|httpclient|okhttp|libwww|java\/|axios|node-fetch|facebookexternalhit|preview|lighthouse|pagespeed/i;

export function isSiteAnalyticsPath(pathname: string): boolean {
	return (
		pathname === SITE_ANALYTICS_EVENT_PATH ||
		pathname === SITE_ANALYTICS_SUMMARY_PATH
	);
}

export function isBotUserAgent(ua: string | null): boolean {
	if (!ua || !ua.trim()) return true;
	return BOT_UA_PATTERN.test(ua);
}

export type SiteAnalyticsDay = {
	schemaVersion: 1;
	day: string;
	events: Record<string, number>;
	devices: Record<string, number>;
	langs: Record<string, number>;
	referrers: Record<string, number>;
	utmSource: Record<string, number>;
	utmMedium: Record<string, number>;
	utmCampaign: Record<string, number>;
	countries: Record<string, number>;
	paths: Record<string, number>;
};

export type CleanSiteAnalyticsEvent = {
	event: SiteAnalyticsEvent;
	pathname: string;
	lang: "en" | "ja";
	device: "mobile" | "tablet" | "desktop";
	referrerHost: string;
	utmSource: string;
	utmMedium: string;
	utmCampaign: string;
};

export function siteAnalyticsDayKey(day: string): string {
	return `${SITE_ANALYTICS_KV_PREFIX}${day}`;
}

export function utcDay(date: Date): string {
	return date.toISOString().slice(0, 10);
}

function cleanPathname(value: unknown): string {
	if (typeof value !== "string") return "/";
	let path = value.split("?")[0].split("#")[0].trim();
	if (!path.startsWith("/")) path = "/";
	path = path.replace(/[^A-Za-z0-9._~\-/]/g, "").slice(0, 120);
	return path || "/";
}

function cleanHost(value: unknown): string {
	if (typeof value !== "string") return "(direct)";
	let host = value.trim().toLowerCase();
	if (!host) return "(direct)";
	if (host.includes("://")) {
		try {
			host = new URL(host).hostname;
		} catch {
			return "(other)";
		}
	}
	host = host.split("/")[0].split("?")[0].split("#")[0];
	if (!/^[a-z0-9.-]{1,100}$/.test(host) || host.includes("..")) return "(other)";
	return host;
}

function cleanUtm(value: unknown): string {
	if (typeof value !== "string") return "";
	const v = value.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 64);
	return v;
}

/** Whitelist + sanitize. Unknown fields (email, ip, ids…) are dropped. */
export function cleanSiteAnalyticsPayload(
	raw: unknown,
): CleanSiteAnalyticsEvent | null {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
	const body = raw as Record<string, unknown>;
	const event = body.event;
	if (
		typeof event !== "string" ||
		!(SITE_ANALYTICS_EVENTS as readonly string[]).includes(event)
	) {
		return null;
	}
	const device =
		body.device === "mobile" || body.device === "tablet" ? body.device : "desktop";
	return {
		event: event as SiteAnalyticsEvent,
		pathname: cleanPathname(body.pathname),
		lang: typeof body.lang === "string" && body.lang.toLowerCase().startsWith("ja") ? "ja" : "en",
		device,
		referrerHost: cleanHost(body.referrerHost),
		utmSource: cleanUtm(body.utm_source),
		utmMedium: cleanUtm(body.utm_medium),
		utmCampaign: cleanUtm(body.utm_campaign),
	};
}

export function cleanCountry(value: unknown): string {
	if (typeof value === "string" && /^[A-Za-z]{2}$/.test(value)) {
		return value.toUpperCase();
	}
	return "XX";
}

function emptyDay(day: string): SiteAnalyticsDay {
	return {
		schemaVersion: 1,
		day,
		events: {},
		devices: {},
		langs: {},
		referrers: {},
		utmSource: {},
		utmMedium: {},
		utmCampaign: {},
		countries: {},
		paths: {},
	};
}

function bump(
	map: Record<string, number>,
	key: string,
	by = 1,
	cap = Number.POSITIVE_INFINITY,
): void {
	if (!key) return;
	if (!(key in map) && Object.keys(map).length >= cap) key = "(other)";
	map[key] = (Number(map[key]) || 0) + by;
}

export function parseSiteAnalyticsDay(
	raw: string | null,
	day: string,
): SiteAnalyticsDay {
	const out = emptyDay(day);
	if (!raw) return out;
	try {
		const parsed = JSON.parse(raw) as Partial<SiteAnalyticsDay>;
		for (const field of [
			"events",
			"devices",
			"langs",
			"referrers",
			"utmSource",
			"utmMedium",
			"utmCampaign",
			"countries",
			"paths",
		] as const) {
			const value = parsed?.[field];
			if (value && typeof value === "object" && !Array.isArray(value)) {
				for (const [k, n] of Object.entries(value)) {
					if (typeof n === "number" && Number.isFinite(n)) out[field][k] = n;
				}
			}
		}
	} catch {
		// Corrupt record → start fresh for this day.
	}
	return out;
}

export function applySiteAnalyticsEvent(
	record: SiteAnalyticsDay,
	clean: CleanSiteAnalyticsEvent,
	country: string,
): void {
	bump(record.events, clean.event);
	// Dimension breakdowns count page views only, so conversions do not skew them.
	if (clean.event !== "pageview") return;
	const cap = SITE_ANALYTICS_MAX_KEYS_PER_DIMENSION;
	bump(record.devices, clean.device);
	bump(record.langs, clean.lang);
	bump(record.referrers, clean.referrerHost, 1, cap);
	bump(record.utmSource, clean.utmSource, 1, cap);
	bump(record.utmMedium, clean.utmMedium, 1, cap);
	bump(record.utmCampaign, clean.utmCampaign, 1, cap);
	bump(record.countries, country, 1, cap);
	bump(record.paths, clean.pathname, 1, cap);
}

function corsOriginFor(request: Request): string | null {
	const origin = request.headers.get("origin");
	return origin && SITE_ANALYTICS_ALLOWED_ORIGINS.includes(origin) ? origin : null;
}

function withSiteCors(response: Response, request: Request): Response {
	const origin = corsOriginFor(request);
	const headers = new Headers(response.headers);
	if (origin) {
		headers.set("access-control-allow-origin", origin);
		headers.append("vary", "Origin");
	}
	return new Response(response.body, { status: response.status, headers });
}

function jsonResponse(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"content-type": "application/json; charset=utf-8",
			"cache-control": "no-store",
		},
	});
}

async function handleEvent(request: Request, env: Env, now: Date): Promise<Response> {
	if (request.method !== "POST") {
		return withSiteCors(jsonResponse({ error: "method_not_allowed" }, 405), request);
	}
	if (isBotUserAgent(request.headers.get("user-agent"))) {
		return withSiteCors(jsonResponse({ ok: true, ignored: "bot" }), request);
	}
	const text = await request.text();
	if (text.length > SITE_ANALYTICS_MAX_BODY_BYTES) {
		return withSiteCors(jsonResponse({ error: "payload_too_large" }, 413), request);
	}
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		return withSiteCors(jsonResponse({ error: "invalid_json" }, 400), request);
	}
	const clean = cleanSiteAnalyticsPayload(raw);
	if (!clean) {
		return withSiteCors(jsonResponse({ error: "invalid_event" }, 400), request);
	}
	const kv = env.GROWTH_METRICS_KV;
	if (!kv) {
		return withSiteCors(jsonResponse({ error: "kv_unavailable" }, 503), request);
	}
	const country = cleanCountry(
		(request as Request & { cf?: { country?: unknown } }).cf?.country,
	);
	const day = utcDay(now);
	const key = siteAnalyticsDayKey(day);
	const record = parseSiteAnalyticsDay(await kv.get(key), day);
	applySiteAnalyticsEvent(record, clean, country);
	await kv.put(key, JSON.stringify(record), {
		expirationTtl: SITE_ANALYTICS_TTL_SECONDS,
	});
	return withSiteCors(jsonResponse({ ok: true }, 202), request);
}

/** Constant-time string compare (length leak only). */
export function timingSafeEqualStrings(a: string, b: string): boolean {
	const ea = new TextEncoder().encode(a);
	const eb = new TextEncoder().encode(b);
	let diff = ea.length ^ eb.length;
	const len = Math.max(ea.length, eb.length);
	for (let i = 0; i < len; i++) {
		diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
	}
	return diff === 0;
}

export function readSiteAnalyticsToken(request: Request, url: URL): string {
	const auth = (request.headers.get("authorization") || "").trim();
	const match = /^Bearer\s+(\S+)$/i.exec(auth);
	if (match) return match[1];
	return (url.searchParams.get("token") || "").trim();
}

export function parseSummaryDays(value: string | null): number {
	if (value === null || value === "") return SITE_ANALYTICS_DEFAULT_DAYS;
	const n = Number(value);
	if (!Number.isInteger(n) || n < 1) return SITE_ANALYTICS_DEFAULT_DAYS;
	return Math.min(n, SITE_ANALYTICS_MAX_DAYS);
}

export type SiteAnalyticsSummary = {
	days: number;
	from: string;
	to: string;
	totals: Record<string, number>;
	pageviews: number;
	devices: Record<string, number>;
	langs: Record<string, number>;
	referrers: Record<string, number>;
	utmSource: Record<string, number>;
	utmMedium: Record<string, number>;
	utmCampaign: Record<string, number>;
	countries: Record<string, number>;
	paths: Record<string, number>;
	daily: Array<{ day: string; pageviews: number; events: Record<string, number> }>;
};

function mergeInto(target: Record<string, number>, source: Record<string, number>) {
	for (const [k, n] of Object.entries(source)) bump(target, k, n);
}

export async function buildSiteAnalyticsSummary(
	kv: KVNamespace,
	days: number,
	now: Date,
): Promise<SiteAnalyticsSummary> {
	const summary: SiteAnalyticsSummary = {
		days,
		from: "",
		to: utcDay(now),
		totals: Object.fromEntries(SITE_ANALYTICS_EVENTS.map((e) => [e, 0])),
		pageviews: 0,
		devices: {},
		langs: {},
		referrers: {},
		utmSource: {},
		utmMedium: {},
		utmCampaign: {},
		countries: {},
		paths: {},
		daily: [],
	};
	for (let i = days - 1; i >= 0; i--) {
		const day = utcDay(new Date(now.getTime() - i * 86400000));
		if (!summary.from) summary.from = day;
		const record = parseSiteAnalyticsDay(
			await kv.get(siteAnalyticsDayKey(day)),
			day,
		);
		mergeInto(summary.totals, record.events);
		mergeInto(summary.devices, record.devices);
		mergeInto(summary.langs, record.langs);
		mergeInto(summary.referrers, record.referrers);
		mergeInto(summary.utmSource, record.utmSource);
		mergeInto(summary.utmMedium, record.utmMedium);
		mergeInto(summary.utmCampaign, record.utmCampaign);
		mergeInto(summary.countries, record.countries);
		mergeInto(summary.paths, record.paths);
		summary.daily.push({
			day,
			pageviews: record.events.pageview || 0,
			events: record.events,
		});
	}
	summary.pageviews = summary.totals.pageview || 0;
	return summary;
}

export function escapeHtml(value: unknown): string {
	return String(value)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

function sortedEntries(map: Record<string, number>, limit = 20) {
	return Object.entries(map)
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
		.slice(0, limit);
}

function table(
	title: string,
	map: Record<string, number>,
	total?: number,
): string {
	const rows = sortedEntries(map)
		.map(([k, n]) => {
			const pct =
				total && total > 0 ? ` <small>(${((n / total) * 100).toFixed(1)}%)</small>` : "";
			return `<tr><td>${escapeHtml(k)}</td><td>${n}${pct}</td></tr>`;
		})
		.join("");
	return `<section><h2>${escapeHtml(title)}</h2><table><tbody>${
		rows || '<tr><td colspan="2">—</td></tr>'
	}</tbody></table></section>`;
}

export function renderSiteAnalyticsHtml(s: SiteAnalyticsSummary): string {
	const pv = s.pageviews;
	const totals = SITE_ANALYTICS_EVENTS.map(
		(e) => `<div class="card"><span>${escapeHtml(e)}</span><strong>${s.totals[e] || 0}</strong></div>`,
	).join("");
	const trend = s.daily
		.map(
			(d) =>
				`<tr><td>${escapeHtml(d.day)}</td><td>${d.pageviews}</td><td>${SITE_ANALYTICS_EVENTS.slice(1)
					.map((e) => d.events[e] || 0)
					.join(" / ")}</td></tr>`,
		)
		.join("");
	return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Samatia site analytics</title>
<style>body{font:14px/1.5 system-ui,sans-serif;margin:24px;color:#2b2b2b;background:#faf8f4}h1{font-size:20px}
.cards{display:flex;flex-wrap:wrap;gap:12px}.card{background:#fff;border:1px solid #e3ddd2;border-radius:8px;padding:10px 14px;min-width:140px}
.card span{display:block;color:#6b6b6b;font-size:12px}.card strong{font-size:22px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}
section{background:#fff;border:1px solid #e3ddd2;border-radius:8px;padding:8px 14px}h2{font-size:15px;margin:6px 0}table{width:100%;border-collapse:collapse}
td{padding:3px 4px;border-top:1px solid #eee}td+td{text-align:right;white-space:nowrap}</style></head>
<body><h1>Samatia marketing site · last ${s.days} day(s) · ${escapeHtml(s.from)} → ${escapeHtml(s.to)} (UTC)</h1>
<div class="cards">${totals}</div>
<div class="grid">
${table("Devices", s.devices, pv)}
${table("Languages", s.langs, pv)}
${table("Referrer hosts", s.referrers, pv)}
${table("utm_source", s.utmSource, pv)}
${table("utm_medium", s.utmMedium, pv)}
${table("utm_campaign", s.utmCampaign, pv)}
${table("Countries", s.countries, pv)}
${table("Top pages", s.paths, pv)}
<section><h2>Daily trend (PV · download / gate_shown / gate_email / gate_waitlist)</h2><table><tbody>${trend}</tbody></table></section>
</div></body></html>`;
}

async function handleSummary(
	request: Request,
	env: Env,
	url: URL,
	now: Date,
): Promise<Response> {
	const base = {
		"cache-control": "no-store",
		"x-robots-tag": "noindex, nofollow",
	};
	if (request.method !== "GET") {
		return jsonResponse({ error: "method_not_allowed" }, 405);
	}
	const expected = (env.SITE_ANALYTICS_READ_TOKEN || "").trim();
	if (!expected) {
		return new Response(JSON.stringify({ error: "not_configured" }), {
			status: 503,
			headers: { ...base, "content-type": "application/json; charset=utf-8" },
		});
	}
	const provided = readSiteAnalyticsToken(request, url);
	if (!provided || !timingSafeEqualStrings(provided, expected)) {
		return new Response(JSON.stringify({ error: "unauthorized" }), {
			status: 401,
			headers: { ...base, "content-type": "application/json; charset=utf-8" },
		});
	}
	if (!env.GROWTH_METRICS_KV) {
		return new Response(JSON.stringify({ error: "kv_unavailable" }), {
			status: 503,
			headers: { ...base, "content-type": "application/json; charset=utf-8" },
		});
	}
	const days = parseSummaryDays(url.searchParams.get("days"));
	const summary = await buildSiteAnalyticsSummary(env.GROWTH_METRICS_KV, days, now);
	if (url.searchParams.get("format") === "json") {
		return new Response(JSON.stringify(summary), {
			status: 200,
			headers: { ...base, "content-type": "application/json; charset=utf-8" },
		});
	}
	return new Response(renderSiteAnalyticsHtml(summary), {
		status: 200,
		headers: { ...base, "content-type": "text/html; charset=utf-8" },
	});
}

export async function handleSiteAnalytics(
	request: Request,
	env: Env,
	now: Date = new Date(),
): Promise<Response> {
	const url = new URL(request.url);
	if (url.pathname === SITE_ANALYTICS_SUMMARY_PATH) {
		return handleSummary(request, env, url, now);
	}
	if (request.method === "OPTIONS") {
		const origin = corsOriginFor(request);
		const headers = new Headers({
			"access-control-allow-methods": "POST, OPTIONS",
			"access-control-allow-headers": "content-type",
			"access-control-max-age": "86400",
		});
		if (origin) {
			headers.set("access-control-allow-origin", origin);
			headers.set("vary", "Origin");
		}
		return new Response(null, { status: 204, headers });
	}
	return handleEvent(request, env, now);
}
