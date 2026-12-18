/**
 * CORS origin allowlist (comma-separated + desktop custom protocol).
 * Run: cd focus-tiger/cloud && npm test
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
	corsHeaders,
	parseAllowedOrigins,
	preflightResponse,
	resolveAllowedOrigin,
} from "./cors.ts";
import type { Env } from "../types";

function env(origin: string): Env {
	return { ALLOWED_ORIGIN: origin } as Env;
}

describe("cors allowlist", () => {
	it("parses comma-separated origins", () => {
		assert.deepEqual(
			parseAllowedOrigins("http://127.0.0.1:5173, focus-tiger://app"),
			["http://127.0.0.1:5173", "focus-tiger://app"],
		);
	});

	it("echoes a matching desktop custom origin", () => {
		const request = new Request("https://focus-tiger-cloud.ihiro.workers.dev/api/x", {
			headers: { origin: "focus-tiger://app" },
		});
		assert.equal(
			resolveAllowedOrigin(
				env("http://127.0.0.1:5173,focus-tiger://app"),
				request,
			),
			"focus-tiger://app",
		);
	});

	it("rejects an origin that is not on the list (no silent echo)", () => {
		const request = new Request("https://focus-tiger-cloud.ihiro.workers.dev/api/x", {
			headers: { origin: "https://evil.example" },
		});
		assert.equal(
			resolveAllowedOrigin(env("http://127.0.0.1:5173"), request),
			null,
		);
	});

	it("rejects Vite feature-branch origin :5174 when only :5173 is listed", () => {
		const request = new Request("https://focus-tiger-cloud.ihiro.workers.dev/api/x", {
			headers: { origin: "http://127.0.0.1:5174" },
		});
		assert.equal(
			resolveAllowedOrigin(env("http://127.0.0.1:5173"), request),
			null,
		);
	});
});

describe("cors preflight methods and route coverage", () => {
	it("allows GET, POST, DELETE, and OPTIONS in preflight headers", () => {
		const res = preflightResponse("focus-tiger://app");
		assert.equal(res.status, 204);
		const methods = (res.headers.get("access-control-allow-methods") || "")
			.split(",")
			.map((m) => m.trim());
		assert.ok(methods.includes("GET"), "missing GET in Access-Control-Allow-Methods");
		assert.ok(methods.includes("POST"), "missing POST in Access-Control-Allow-Methods");
		assert.ok(methods.includes("DELETE"), "missing DELETE in Access-Control-Allow-Methods");
		assert.ok(methods.includes("OPTIONS"), "missing OPTIONS in Access-Control-Allow-Methods");
		assert.equal(corsHeaders("focus-tiger://app").get("access-control-allow-origin"), "focus-tiger://app");
	});

	it("covers every browser-called /api/ route in src/index.ts OPTIONS preflight", () => {
		const indexPath = path.resolve(import.meta.dirname, "../index.ts");
		const src = fs.readFileSync(indexPath, "utf8");
		const optionsStart = src.indexOf('request.method === "OPTIONS"');
		const webhookStart = src.indexOf('if (url.pathname === "/api/stripe-webhook")');
		assert.ok(optionsStart >= 0 && webhookStart > optionsStart, "OPTIONS block not found in index.ts");
		const optionsSection = src.slice(optionsStart, webhookStart);

		const routeSection = src.slice(webhookStart);
		const allApiRoutes = new Set(
			[...routeSection.matchAll(/url\.pathname\s*===\s*"(\/api\/[^"]+)"/g)].map((m) => m[1]),
		);

		// Server-to-server / email-link routes that do not use browser CORS preflight.
		const nonCorsRoutes = new Set([
			"/api/stripe-webhook",
			"/api/newsletter/unsubscribe",
			"/api/newsletter/digest/publish",
			"/api/system-maint/publish",
		]);

		const missing: string[] = [];
		for (const route of allApiRoutes) {
			if (nonCorsRoutes.has(route)) continue;
			if (!optionsSection.includes(`"${route}"`)) {
				missing.push(route);
			}
		}
		assert.deepEqual(missing, [], `Routes missing from OPTIONS preflight: ${missing.join(", ")}`);
	});
});
