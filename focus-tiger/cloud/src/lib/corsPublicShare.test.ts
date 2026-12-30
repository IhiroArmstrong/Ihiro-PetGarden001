/**
 * Marketing-site CORS for the public read-only custom ritual share item.
 * GET /api/custom-ritual-shares/:id (+ its GET preflight) only.
 */
import assert from "node:assert/strict";
import { register } from "node:module";
import { describe, it, beforeEach } from "node:test";

// index.ts uses extensionless relative imports; append ".ts" for Node ESM.
register(
	"data:text/javascript," +
		encodeURIComponent(`
      import { existsSync } from "node:fs";
      import { fileURLToPath } from "node:url";
      export async function resolve(specifier, context, nextResolve) {
        try { return await nextResolve(specifier, context); }
        catch (err) {
          if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/[.][a-z]+$/i.test(specifier) && context.parentURL) {
            const cand = new URL(specifier + ".ts", context.parentURL);
            if (existsSync(fileURLToPath(cand))) return nextResolve(specifier + ".ts", context);
          }
          throw err;
        }
      }
    `),
);
import type { KVNamespace } from "@cloudflare/workers-types";

const worker = (await import("../index.ts")).default;
import {
	isPublicCustomRitualShareItemPath,
	marketingPublicSharePreflightResponse,
	resolveAllowedOrigin,
	resolveMarketingPublicShareOrigin,
	withMarketingPublicShareCors,
} from "./cors.ts";
import { SITE_ANALYTICS_ALLOWED_ORIGINS } from "./siteAnalytics.ts";
import { __resetRateLimitForTests } from "../middleware/rateLimit.ts";
import type { Env } from "../types.ts";

const MARKETING = [
	"https://twinsology.com",
	"https://www.twinsology.com",
	"https://samatia.net",
	"https://www.samatia.net",
	"https://samatia.app",
	"https://www.samatia.app",
];
const FOREIGN = [
	"https://evil.example",
	"https://samatia.net.evil.com",
	"http://samatia.net",
	"https://samatia.net:8443",
	"https://Samatia.net",
];
const APP = "http://127.0.0.1:5173";
const ITEM = "/api/custom-ritual-shares/abcdefghij";
const API = "https://api.example.com";

function mockKv(): KVNamespace {
	const memory = new Map<string, string>();
	return {
		put: async (k: string, v: string) => {
			memory.set(k, v);
		},
		get: async (k: string) => memory.get(k) ?? null,
		delete: async (k: string) => {
			memory.delete(k);
		},
	} as unknown as KVNamespace;
}

function env(allowed: string | undefined = APP): Env {
	const e: Record<string, unknown> = { CUSTOM_RITUAL_SHARE_KV: mockKv() };
	if (allowed !== undefined) e.ALLOWED_ORIGIN = allowed;
	return e as unknown as Env;
}

const ctx = {
	waitUntil() {},
	passThroughOnException() {},
} as unknown as ExecutionContext;

let ipSeq = 0;
function call(
	path: string,
	method: string,
	origin?: string,
	extra: Record<string, string> = {},
	e: Env = env(),
): Promise<Response> {
	ipSeq += 1;
	const headers: Record<string, string> = {
		"cf-connecting-ip": "10.91." + Math.floor(ipSeq / 250) + "." + (ipSeq % 250),
		...extra,
	};
	if (origin !== undefined) headers.origin = origin;
	const init: RequestInit = { method, headers };
	if (method === "POST" || method === "DELETE") {
		headers["content-type"] = "application/json";
		init.body = "{}";
	}
	return worker.fetch(new Request(API + path, init), e, ctx);
}

function acao(res: Response): string | null {
	return res.headers.get("access-control-allow-origin");
}

function varyHasOrigin(res: Response): boolean {
	return (res.headers.get("vary") || "")
		.split(",")
		.map((p) => p.trim().toLowerCase())
		.includes("origin");
}

function methods(res: Response): string[] {
	return (res.headers.get("access-control-allow-methods") || "")
		.split(",")
		.map((m) => m.trim().toUpperCase())
		.filter(Boolean);
}

beforeEach(() => {
	__resetRateLimitForTests();
});

describe("marketing public share CORS helpers", () => {
	it("marketing list matches the site analytics allowlist exactly", () => {
		assert.deepEqual([...SITE_ANALYTICS_ALLOWED_ORIGINS].sort(), [...MARKETING].sort());
	});

	it("item path matcher accepts one non-empty segment only", () => {
		assert.equal(isPublicCustomRitualShareItemPath(ITEM), true);
		assert.equal(isPublicCustomRitualShareItemPath("/api/custom-ritual-shares"), false);
		assert.equal(isPublicCustomRitualShareItemPath("/api/custom-ritual-shares/"), false);
		assert.equal(isPublicCustomRitualShareItemPath("/api/custom-ritual-shares/a/b"), false);
		assert.equal(isPublicCustomRitualShareItemPath("/api/custom-ritual-shares-x/abc"), false);
	});

	it("resolves marketing origin for GET and GET/absent preflight only", () => {
		const get = new Request(API + ITEM, { headers: { origin: MARKETING[2] } });
		assert.equal(resolveMarketingPublicShareOrigin(get, ITEM, null), MARKETING[2]);
		assert.equal(resolveMarketingPublicShareOrigin(get, ITEM, APP), null);
		const pre = new Request(API + ITEM, {
			method: "OPTIONS",
			headers: { origin: MARKETING[2], "access-control-request-method": "GET" },
		});
		assert.equal(resolveMarketingPublicShareOrigin(pre, ITEM, null), MARKETING[2]);
		const preBare = new Request(API + ITEM, { method: "OPTIONS", headers: { origin: MARKETING[2] } });
		assert.equal(resolveMarketingPublicShareOrigin(preBare, ITEM, null), MARKETING[2]);
		for (const m of ["DELETE", "POST", "PUT"]) {
			const bad = new Request(API + ITEM, {
				method: "OPTIONS",
				headers: { origin: MARKETING[2], "access-control-request-method": m },
			});
			assert.equal(resolveMarketingPublicShareOrigin(bad, ITEM, null), null, m);
		}
		const del = new Request(API + ITEM, { method: "DELETE", headers: { origin: MARKETING[2] } });
		assert.equal(resolveMarketingPublicShareOrigin(del, ITEM, null), null);
		const noOrigin = new Request(API + ITEM);
		assert.equal(resolveMarketingPublicShareOrigin(noOrigin, ITEM, null), null);
	});

	it("preflight advertises GET, OPTIONS only and keeps Vary: Origin", () => {
		const res = marketingPublicSharePreflightResponse(MARKETING[0]);
		assert.equal(res.status, 204);
		assert.equal(acao(res), MARKETING[0]);
		assert.deepEqual(methods(res), ["GET", "OPTIONS"]);
		assert.equal(varyHasOrigin(res), true);
	});

	it("response wrapper preserves an existing Vary value", () => {
		const base = new Response("{}", { headers: { vary: "Accept-Encoding" } });
		const res = withMarketingPublicShareCors(base, MARKETING[1]);
		assert.equal(acao(res), MARKETING[1]);
		assert.equal(res.headers.get("vary"), "Accept-Encoding, Origin");
		const already = withMarketingPublicShareCors(
			new Response("{}", { headers: { vary: "Origin" } }),
			MARKETING[1],
		);
		assert.equal(already.headers.get("vary"), "Origin");
	});
});

describe("worker: marketing-site origins on public share GET", () => {
	for (const origin of MARKETING) {
		it(`GET ${ITEM} from ${origin} is allowed`, async () => {
			const res = await call(ITEM, "GET", origin);
			assert.equal(res.status, 404);
			assert.equal(acao(res), origin);
			assert.equal(varyHasOrigin(res), true);
		});

		it(`OPTIONS ${ITEM} (GET preflight) from ${origin} is allowed read-only`, async () => {
			for (const extra of [{ "access-control-request-method": "GET" }, {}] as Record<string, string>[]) {
				const res = await call(ITEM, "OPTIONS", origin, extra);
				assert.equal(res.status, 204);
				assert.equal(acao(res), origin);
				assert.equal(varyHasOrigin(res), true);
				assert.deepEqual(methods(res), ["GET", "OPTIONS"]);
			}
		});

		it(`OPTIONS ${ITEM} asking POST/DELETE from ${origin} is not granted`, async () => {
			for (const m of ["POST", "DELETE", "PUT"]) {
				const res = await call(ITEM, "OPTIONS", origin, { "access-control-request-method": m });
				assert.equal(acao(res), null, m);
			}
		});
	}

	it("GET of a missing share still carries CORS so the landing page can read the 404", async () => {
		const res = await call(ITEM, "GET", MARKETING[3]);
		assert.equal(res.status, 404);
		const body = (await res.json()) as { error?: string };
		assert.equal(typeof body.error, "string");
		assert.equal(acao(res), MARKETING[3]);
	});
});

describe("worker: no widening beyond the public share read", () => {
	for (const origin of FOREIGN) {
		it(`foreign origin ${origin} is not reflected on share GET/OPTIONS`, async () => {
			const get = await call(ITEM, "GET", origin);
			assert.equal(acao(get), null);
			const pre = await call(ITEM, "OPTIONS", origin, { "access-control-request-method": "GET" });
			assert.equal(acao(pre), null);
		});
	}

	it("collection root, trailing slash and subpaths are not granted", async () => {
		for (const path of [
			"/api/custom-ritual-shares",
			"/api/custom-ritual-shares/",
			ITEM + "/extra",
		]) {
			const get = await call(path, "GET", MARKETING[0]);
			assert.notEqual(acao(get), MARKETING[0], "GET " + path);
			const pre = await call(path, "OPTIONS", MARKETING[0], { "access-control-request-method": "GET" });
			assert.notEqual(acao(pre), MARKETING[0], "OPTIONS " + path);
		}
	});

	it("POST collection and DELETE item from marketing origin are not widened", async () => {
		const post = await call("/api/custom-ritual-shares", "POST", MARKETING[0]);
		assert.equal(acao(post), null);
		const del = await call(ITEM, "DELETE", MARKETING[0]);
		assert.equal(acao(del), null);
		const postPre = await call("/api/custom-ritual-shares", "OPTIONS", MARKETING[0], {
			"access-control-request-method": "POST",
		});
		assert.equal(acao(postPre), null);
	});

	it("sensitive routes from marketing origin are not widened", async () => {
		const cases: Array<[string, string]> = [
			["/api/practice-backup/get", "POST"],
			["/api/practice-backup/put", "POST"],
			["/api/practice-backup/delete", "POST"],
			["/api/verify-sanctuary", "POST"],
			["/api/create-sanctuary-checkout-session", "POST"],
			["/api/restore/request-otp", "POST"],
			["/api/practice-backup/request-otp", "POST"],
			["/api/focus-circle", "POST"],
		];
		for (const [path, method] of cases) {
			const res = await call(path, method, MARKETING[2]);
			assert.notEqual(acao(res), MARKETING[2], method + " " + path);
			const pre = await call(path, "OPTIONS", MARKETING[2], { "access-control-request-method": method });
			assert.notEqual(acao(pre), MARKETING[2], "OPTIONS " + path);
		}
	});

	it("unknown route from marketing origin is not widened", async () => {
		const res = await call("/api/does-not-exist", "GET", MARKETING[0]);
		assert.equal(res.status, 404);
		assert.equal(acao(res), null);
	});
});

describe("worker: configured ALLOWED_ORIGIN keeps existing behavior", () => {
	it("app origin still gets CORS on share GET, DELETE and preflight with full methods", async () => {
		const get = await call(ITEM, "GET", APP);
		assert.equal(acao(get), APP);
		assert.equal(varyHasOrigin(get), true);
		const del = await call(ITEM, "DELETE", APP);
		assert.equal(acao(del), APP);
		const post = await call("/api/custom-ritual-shares", "POST", APP);
		assert.equal(acao(post), APP);
		const pre = await call(ITEM, "OPTIONS", APP, { "access-control-request-method": "DELETE" });
		assert.equal(pre.status, 204);
		assert.equal(acao(pre), APP);
		assert.deepEqual(methods(pre), ["GET", "POST", "DELETE", "OPTIONS"]);
	});

	it("app origin still gets CORS on other routes; foreign origin still does not", async () => {
		const ok = await call("/api/daily-message", "GET", APP);
		assert.equal(acao(ok), APP);
		const bad = await call("/api/daily-message", "GET", "https://evil.example");
		assert.equal(acao(bad), null);
		const marketing = await call("/api/daily-message", "GET", MARKETING[0]);
		assert.equal(acao(marketing), null);
	});

	it("marketing origin already in ALLOWED_ORIGIN keeps the configured behavior", async () => {
		const e = env(APP + "," + MARKETING[2]);
		const pre = await call(ITEM, "OPTIONS", MARKETING[2], { "access-control-request-method": "DELETE" }, e);
		assert.equal(acao(pre), MARKETING[2]);
		assert.deepEqual(methods(pre), ["GET", "POST", "DELETE", "OPTIONS"]);
		const del = await call(ITEM, "DELETE", MARKETING[2], {}, e);
		assert.equal(acao(del), MARKETING[2]);
	});

	it("unset ALLOWED_ORIGIN keeps the dev echo behavior", async () => {
		const e = env("");
		const req = new Request(API + ITEM, { headers: { origin: "https://evil.example" } });
		assert.equal(resolveAllowedOrigin(e, req), "https://evil.example");
		const res = await call("/api/daily-message", "GET", "https://evil.example", {}, e);
		assert.equal(acao(res), "https://evil.example");
	});
});
