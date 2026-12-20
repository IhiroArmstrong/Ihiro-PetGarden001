import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	SITE_ANALYTICS_KV_PREFIX,
	buildSiteAnalyticsSummary,
	cleanSiteAnalyticsPayload,
	handleSiteAnalytics,
	isBotUserAgent,
	parseSummaryDays,
	renderSiteAnalyticsHtml,
	siteAnalyticsDayKey,
	timingSafeEqualStrings,
} from "./siteAnalytics.ts";

const BROWSER_UA =
	"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const NOW = new Date("2026-12-20T10:00:00Z");

function memoryKv(initial: Record<string, string> = {}) {
	const store = new Map(Object.entries(initial));
	const puts: Array<{ key: string; opts?: { expirationTtl?: number } }> = [];
	return {
		store,
		puts,
		async get(key: string) {
			return store.has(key) ? store.get(key)! : null;
		},
		async put(key: string, value: string, opts?: { expirationTtl?: number }) {
			store.set(key, value);
			puts.push({ key, opts });
		},
	};
}

function eventRequest(
	body: unknown,
	{
		ua = BROWSER_UA,
		type = "text/plain",
		origin = "https://twinsology.com",
		country = "JP",
	}: { ua?: string; type?: string; origin?: string; country?: string } = {},
) {
	const req = new Request("https://focus-tiger-cloud.ihiro.workers.dev/api/site-analytics/event", {
		method: "POST",
		headers: { "user-agent": ua, "content-type": type, origin },
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
	Object.defineProperty(req, "cf", { value: { country } });
	return req;
}

const env = (kv: unknown, token?: string) =>
	({ GROWTH_METRICS_KV: kv, SITE_ANALYTICS_READ_TOKEN: token }) as never;

describe("siteAnalytics payload cleaning", () => {
	it("accepts only whitelisted events", () => {
		for (const e of ["pageview", "download_click", "gate_shown", "gate_email_submitted", "gate_waitlist_joined"]) {
			assert.equal(cleanSiteAnalyticsPayload({ event: e })?.event, e);
		}
		assert.equal(cleanSiteAnalyticsPayload({ event: "signup" }), null);
		assert.equal(cleanSiteAnalyticsPayload({}), null);
		assert.equal(cleanSiteAnalyticsPayload("pageview"), null);
	});

	it("sanitizes dimensions and drops unknown / PII fields", () => {
		const clean = cleanSiteAnalyticsPayload({
			event: "pageview",
			pathname: "/ja.html?utm_source=x#top",
			lang: "ja-JP",
			device: "mobile",
			referrerHost: "https://www.reddit.com/r/zen?x=1",
			utm_source: "Reddit<script>",
			email: "person@example.com",
			ip: "1.2.3.4",
		})!;
		assert.equal(clean.pathname, "/ja.html");
		assert.equal(clean.lang, "ja");
		assert.equal(clean.device, "mobile");
		assert.equal(clean.referrerHost, "www.reddit.com");
		assert.equal(clean.utmSource, "redditscript");
		assert.deepEqual(Object.keys(clean).sort(), [
			"device", "event", "lang", "pathname", "referrerHost", "utmCampaign", "utmMedium", "utmSource",
		]);
		assert.ok(!JSON.stringify(clean).includes("@"));
	});

	it("flags bots and empty UA", () => {
		assert.equal(isBotUserAgent("Googlebot/2.1"), true);
		assert.equal(isBotUserAgent("curl/8.0"), true);
		assert.equal(isBotUserAgent("python-requests/2.31"), true);
		assert.equal(isBotUserAgent("HeadlessChrome/120"), true);
		assert.equal(isBotUserAgent(null), true);
		assert.equal(isBotUserAgent(BROWSER_UA), false);
	});
});

describe("POST /api/site-analytics/event", () => {
	it("aggregates into the dedicated daily key with TTL and keeps other keys", async () => {
		const kv = memoryKv({ "growth-metrics:v1:params": "{\"keep\":true}" });
		const r1 = await handleSiteAnalytics(eventRequest({ event: "pageview", device: "mobile", lang: "ja", referrerHost: "reddit.com" }), env(kv), NOW);
		assert.equal(r1.status, 202);
		assert.equal(r1.headers.get("access-control-allow-origin"), "https://twinsology.com");
		await handleSiteAnalytics(eventRequest({ event: "pageview", device: "desktop" }, { type: "application/json", country: "US" }), env(kv), NOW);
		await handleSiteAnalytics(eventRequest({ event: "download_click", device: "mobile" }), env(kv), NOW);
		const key = siteAnalyticsDayKey("2026-12-20");
		assert.ok(key.startsWith(SITE_ANALYTICS_KV_PREFIX));
		assert.deepEqual(kv.puts.map((p) => p.key), [key, key, key]);
		assert.equal(kv.puts[0].opts?.expirationTtl, 180 * 86400);
		const rec = JSON.parse(kv.store.get(key)!);
		assert.deepEqual(rec.events, { pageview: 2, download_click: 1 });
		assert.deepEqual(rec.devices, { mobile: 1, desktop: 1 });
		assert.deepEqual(rec.countries, { JP: 1, US: 1 });
		assert.equal(rec.referrers["reddit.com"], 1);
		assert.equal(kv.store.get("growth-metrics:v1:params"), "{\"keep\":true}");
	});

	it("ignores bots without writing KV", async () => {
		const kv = memoryKv();
		const r = await handleSiteAnalytics(eventRequest({ event: "pageview" }, { ua: "curl/8.5" }), env(kv), NOW);
		assert.equal(r.status, 200);
		assert.deepEqual(await r.json(), { ok: true, ignored: "bot" });
		assert.equal(kv.puts.length, 0);
	});

	it("rejects invalid events / json and never stores PII", async () => {
		const kv = memoryKv();
		assert.equal((await handleSiteAnalytics(eventRequest({ event: "evil", email: "a@b.c" }), env(kv), NOW)).status, 400);
		assert.equal((await handleSiteAnalytics(eventRequest("{bad"), env(kv), NOW)).status, 400);
		assert.equal(kv.puts.length, 0);
		await handleSiteAnalytics(eventRequest({ event: "pageview", email: "a@b.c", pathname: "/?email=a@b.c" }), env(kv), NOW);
		const stored = [...kv.store.values()].join("");
		assert.ok(!stored.includes("@"));
		assert.ok(!stored.includes(BROWSER_UA));
	});

	it("does not echo CORS for unknown origins and answers preflight", async () => {
		const kv = memoryKv();
		const r = await handleSiteAnalytics(eventRequest({ event: "pageview" }, { origin: "https://evil.example" }), env(kv), NOW);
		assert.equal(r.headers.get("access-control-allow-origin"), null);
		const pre = await handleSiteAnalytics(new Request("https://x/api/site-analytics/event", { method: "OPTIONS", headers: { origin: "https://samatia.net" } }), env(kv), NOW);
		assert.equal(pre.status, 204);
		assert.equal(pre.headers.get("access-control-allow-origin"), "https://samatia.net");
	});
});

describe("GET /api/site-analytics/summary", () => {
	const url = (q = "") => `https://x/api/site-analytics/summary${q}`;

	it("503 when token not configured, 401 when missing or wrong", async () => {
		const kv = memoryKv();
		assert.equal((await handleSiteAnalytics(new Request(url()), env(kv), NOW)).status, 503);
		assert.equal((await handleSiteAnalytics(new Request(url("?token=abc")), env(kv), NOW)).status, 503);
		assert.equal((await handleSiteAnalytics(new Request(url()), env(kv, "secret-token"), NOW)).status, 401);
		const wrong = await handleSiteAnalytics(new Request(url("?token=nope")), env(kv, "secret-token"), NOW);
		assert.equal(wrong.status, 401);
		assert.equal(wrong.headers.get("cache-control"), "no-store");
	});

	it("returns HTML by default and JSON with format=json for valid token", async () => {
		const kv = memoryKv();
		await handleSiteAnalytics(eventRequest({ event: "pageview", device: "mobile", utm_source: "producthunt" }), env(kv), NOW);
		await handleSiteAnalytics(eventRequest({ event: "gate_shown" }), env(kv), NOW);
		const html = await handleSiteAnalytics(new Request(url("?days=7"), { headers: { authorization: "Bearer secret-token" } }), env(kv, "secret-token"), NOW);
		assert.equal(html.status, 200);
		assert.match(html.headers.get("content-type") || "", /text\/html/);
		assert.equal(html.headers.get("x-robots-tag"), "noindex, nofollow");
		const text = await html.text();
		assert.match(text, /Devices/);
		assert.match(text, /producthunt/);
		assert.match(text, /gate_shown/);
		const json = await handleSiteAnalytics(new Request(url("?days=30&format=json&token=secret-token")), env(kv, "secret-token"), NOW);
		assert.equal(json.status, 200);
		const data = (await json.json()) as { days: number; pageviews: number; totals: Record<string, number>; daily: unknown[] };
		assert.equal(data.days, 30);
		assert.equal(data.pageviews, 1);
		assert.equal(data.totals.gate_shown, 1);
		assert.equal(data.daily.length, 30);
	});

	it("escapes HTML in stored keys (XSS)", async () => {
		const day = "2026-12-20";
		const kv = memoryKv({
			[siteAnalyticsDayKey(day)]: JSON.stringify({ events: { pageview: 1 }, referrers: { "<img src=x onerror=alert(1)>": 1 } }),
		});
		const s = await buildSiteAnalyticsSummary(kv as never, 7, NOW);
		const html = renderSiteAnalyticsHtml(s);
		assert.ok(!html.includes("<img src=x"));
		assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt;"));
	});

	it("clamps days and compares tokens in constant time helper", () => {
		assert.equal(parseSummaryDays(null), 7);
		assert.equal(parseSummaryDays("30"), 30);
		assert.equal(parseSummaryDays("500"), 90);
		assert.equal(parseSummaryDays("abc"), 7);
		assert.equal(timingSafeEqualStrings("abc", "abc"), true);
		assert.equal(timingSafeEqualStrings("abc", "abd"), false);
		assert.equal(timingSafeEqualStrings("abc", "abcd"), false);
	});
});
