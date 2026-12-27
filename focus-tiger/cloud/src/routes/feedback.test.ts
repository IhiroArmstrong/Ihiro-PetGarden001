import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { register } from "node:module";
import type { Env } from "../types.ts";
import {
	feedbackKvKey,
	handleFeedback,
	type FeedbackRecord,
} from "./feedback.ts";

// index.ts uses extensionless relative imports; append ".ts" for Node ESM.
register(
	"data:text/javascript," +
		encodeURIComponent(
			"export async function resolve(specifier, context, nextResolve) {\n  try {\n    return await nextResolve(specifier, context);\n  } catch (err) {\n    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\\.[a-z]+$/.test(specifier)) {\n      return nextResolve(specifier + '.ts', context);\n    }\n    throw err;\n  }\n}",
		),
	import.meta.url,
);
const worker = (await import("../index.ts")).default;

type PutCall = { key: string; value: string; options?: { expirationTtl?: number } };

function mockKv(opts: { failPutPrefix?: string } = {}) {
	const memory = new Map<string, string>();
	const puts: PutCall[] = [];
	const kv = {
		get: async (key: string) => memory.get(key) ?? null,
		put: async (key: string, value: string, options?: { expirationTtl?: number }) => {
			if (opts.failPutPrefix && key.startsWith(opts.failPutPrefix)) {
				throw new Error("kv down: internal detail");
			}
			puts.push({ key, value, options });
			memory.set(key, value);
		},
	} as unknown as KVNamespace;
	return { kv, memory, puts };
}

function env(partial: Record<string, unknown>): Env {
	return partial as unknown as Env;
}

const ctx = {
	waitUntil() {},
	passThroughOnException() {},
} as unknown as ExecutionContext;

function post(body: unknown, ip = "203.0.113.7", raw?: string): Request {
	return new Request("https://example.test/api/feedback", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			"cf-connecting-ip": ip,
			origin: "http://127.0.0.1:5173",
		},
		body: raw ?? JSON.stringify(body),
	});
}

const VALID = {
	category: "bug",
	message: "  The timer stopped early.  ",
	replyEmail: "person@example.com",
	appVersion: "1.2.3",
	locale: "zh",
	platform: "darwin",
};

type FetchCall = { url: string; init: RequestInit };
const realFetch = globalThis.fetch;
let fetchCalls: FetchCall[] = [];

function stubFetch(handler: (url: string, init: RequestInit) => Promise<Response> | Response) {
	fetchCalls = [];
	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
		fetchCalls.push({ url, init: init ?? {} });
		return handler(url, init ?? {});
	}) as typeof fetch;
}

afterEach(() => {
	globalThis.fetch = realFetch;
});

function storedRecords(memory: Map<string, string>): Array<[string, FeedbackRecord]> {
	return [...memory.entries()]
		.filter(([k]) => k.startsWith("feedback:"))
		.map(([k, v]) => [k, JSON.parse(v) as FeedbackRecord]);
}

describe("POST /api/feedback persistence", () => {
	it("stores to FEEDBACK_KV under feedback:<ISO_TS>:<id>", async () => {
		const feedback = mockKv();
		const growth = mockKv();
		const res = await handleFeedback(
			post(VALID),
			env({ FEEDBACK_KV: feedback.kv, GROWTH_METRICS_KV: growth.kv }),
		);
		assert.equal(res.status, 200);
		const body = (await res.json()) as { ok: boolean; id: string; notified: boolean };
		assert.equal(body.ok, true);
		assert.equal(body.notified, false);
		assert.match(body.id, /^[0-9a-f-]{36}$/);

		const stored = storedRecords(feedback.memory);
		assert.equal(stored.length, 1);
		assert.equal(storedRecords(growth.memory).length, 0);
		const [key, record] = stored[0];
		assert.equal(key, feedbackKvKey(record.submittedAt, record.id));
		assert.match(key, /^feedback:\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z:[0-9a-f-]{36}$/);
		assert.equal(record.id, body.id);
		assert.deepEqual(
			{ ...record, id: undefined, submittedAt: undefined },
			{
				id: undefined,
				submittedAt: undefined,
				category: "bug",
				message: "The timer stopped early.",
				replyEmail: "person@example.com",
				appVersion: "1.2.3",
				locale: "zh",
				platform: "darwin",
			},
		);
	});

	it("falls back to GROWTH_METRICS_KV when FEEDBACK_KV is unbound", async () => {
		const growth = mockKv();
		const res = await handleFeedback(post({ category: "idea", message: "Add rain" }), env({ GROWTH_METRICS_KV: growth.kv }));
		assert.equal(res.status, 200);
		const stored = storedRecords(growth.memory);
		assert.equal(stored.length, 1);
		assert.equal(stored[0][1].replyEmail, null);
		assert.equal(stored[0][1].locale, null);
		const rl = growth.puts.find((p) => p.key.startsWith("feedback-rl:"));
		assert.ok(rl);
		assert.equal(rl?.options?.expirationTtl, 600);
		assert.match(rl!.key, /^feedback-rl:203\.0\.113\.7:\d+$/);
	});

	it("returns gentle 503 when no KV is bound or the write fails", async () => {
		const none = await handleFeedback(post(VALID), env({}));
		assert.equal(none.status, 503);
		assert.deepEqual(Object.keys((await none.json()) as object).sort(), ["code", "message", "ok"]);

		const failing = mockKv({ failPutPrefix: "feedback:" });
		const res = await handleFeedback(post(VALID), env({ FEEDBACK_KV: failing.kv }));
		assert.equal(res.status, 503);
		const body = (await res.json()) as { ok: boolean; code: string; message: string };
		assert.equal(body.ok, false);
		assert.equal(body.code, "STORAGE_UNAVAILABLE");
		assert.doesNotMatch(body.message, /kv down|internal detail/);
	});
});

describe("POST /api/feedback validation", () => {
	const cases: Array<[string, unknown, string?]> = [
		["invalid JSON", undefined, "{not json"],
		["non-object body", ["bug"]],
		["invalid category", { category: "spam", message: "hi" }],
		["missing category", { message: "hi" }],
		["empty message", { category: "bug", message: "   " }],
		["non-string message", { category: "bug", message: 42 }],
		["message over 2000", { category: "bug", message: "a".repeat(2001) }],
		["invalid replyEmail", { category: "bug", message: "hi", replyEmail: "not-an-email" }],
		[
			"replyEmail over 254",
			{ category: "bug", message: "hi", replyEmail: `${"a".repeat(250)}@x.io` },
		],
		["invalid locale", { category: "bug", message: "hi", locale: "fr" }],
	];

	for (const [name, body, raw] of cases) {
		it(`rejects ${name} with 400 INVALID_INPUT`, async () => {
			const kv = mockKv();
			const res = await handleFeedback(post(body, "203.0.113.8", raw), env({ FEEDBACK_KV: kv.kv }));
			assert.equal(res.status, 400);
			const json = (await res.json()) as { ok: boolean; code: string; message: string };
			assert.equal(json.ok, false);
			assert.equal(json.code, "INVALID_INPUT");
			assert.equal(typeof json.message, "string");
			assert.doesNotMatch(json.message, /SyntaxError|Unexpected token|JSON\.parse/);
			assert.equal(storedRecords(kv.memory).length, 0);
		});
	}

	it("accepts boundary lengths and blank optional fields", async () => {
		const kv = mockKv();
		const res = await handleFeedback(
			post({
				category: "other",
				message: "b".repeat(2000),
				replyEmail: "  ",
				locale: "",
				appVersion: "c".repeat(64),
			}),
			env({ FEEDBACK_KV: kv.kv }),
		);
		assert.equal(res.status, 200);
	});
});

describe("POST /api/feedback IP soft rate limit", () => {
	it("allows 5 per IP in 10 minutes and rejects the 6th with 429", async () => {
		const kv = mockKv();
		const e = env({ FEEDBACK_KV: kv.kv });
		for (let i = 0; i < 5; i += 1) {
			const res = await handleFeedback(post(VALID, "198.51.100.1"), e);
			assert.equal(res.status, 200, `request ${i + 1}`);
		}
		const sixth = await handleFeedback(post(VALID, "198.51.100.1"), e);
		assert.equal(sixth.status, 429);
		const body = (await sixth.json()) as { ok: boolean; code: string; message: string };
		assert.equal(body.ok, false);
		assert.equal(body.code, "RATE_LIMITED");
		assert.equal(storedRecords(kv.memory).length, 5);

		const other = await handleFeedback(post(VALID, "198.51.100.2"), e);
		assert.equal(other.status, 200);
	});
});

describe("POST /api/feedback admin notifications", () => {
	it("posts the webhook payload and reports notified: true", async () => {
		stubFetch(() => new Response("ok", { status: 200 }));
		const kv = mockKv();
		const res = await handleFeedback(
			post(VALID),
			env({ FEEDBACK_KV: kv.kv, ADMIN_NOTIFY_WEBHOOK_URL: "https://hooks.example.test/abc" }),
		);
		assert.equal(res.status, 200);
		const body = (await res.json()) as { id: string; notified: boolean };
		assert.equal(body.notified, true);
		assert.equal(fetchCalls.length, 1);
		assert.equal(fetchCalls[0].url, "https://hooks.example.test/abc");
		assert.equal(fetchCalls[0].init.method, "POST");
		const payload = JSON.parse(String(fetchCalls[0].init.body)) as Record<string, unknown>;
		for (const key of ["text", "title", "category", "message", "replyEmail", "locale", "appVersion", "id", "submittedAt"]) {
			assert.ok(key in payload, `missing ${key}`);
		}
		assert.equal(payload.id, body.id);
		assert.equal(payload.category, "bug");
		assert.equal(payload.message, "The timer stopped early.");
		assert.equal(payload.replyEmail, "person@example.com");
		assert.equal(payload.locale, "zh");
		assert.equal(payload.appVersion, "1.2.3");
		assert.match(String(payload.text), /The timer stopped early\./);
	});

	it("sends a Resend email to ADMIN_FEEDBACK_EMAIL from RESEND_FROM", async () => {
		stubFetch(() => Response.json({ id: "email_1" }, { status: 200 }));
		const kv = mockKv();
		const res = await handleFeedback(
			post(VALID),
			env({
				FEEDBACK_KV: kv.kv,
				ADMIN_FEEDBACK_EMAIL: "admin@example.com",
				RESEND_API_KEY: "re_test",
				RESEND_FROM: "Samatia <hello@example.com>",
			}),
		);
		assert.equal(res.status, 200);
		assert.equal(((await res.json()) as { notified: boolean }).notified, true);
		assert.equal(fetchCalls.length, 1);
		assert.equal(fetchCalls[0].url, "https://api.resend.com/emails");
		const payload = JSON.parse(String(fetchCalls[0].init.body)) as { from: string; to: string[]; subject: string; text: string };
		assert.deepEqual(payload.to, ["admin@example.com"]);
		assert.equal(payload.from, "Samatia <hello@example.com>");
		assert.match(payload.text, /The timer stopped early\./);
	});

	it("still returns 200 notified: false when webhook and Resend both fail, and keeps the record", async () => {
		stubFetch((url) => {
			if (url.includes("hooks")) return new Response("nope", { status: 500 });
			throw new Error("resend network down");
		});
		const kv = mockKv();
		const res = await handleFeedback(
			post(VALID),
			env({
				FEEDBACK_KV: kv.kv,
				ADMIN_NOTIFY_WEBHOOK_URL: "https://hooks.example.test/abc",
				ADMIN_FEEDBACK_EMAIL: "admin@example.com",
				RESEND_API_KEY: "re_test",
				RESEND_FROM: "Samatia <hello@example.com>",
			}),
		);
		assert.equal(res.status, 200);
		const body = (await res.json()) as { ok: boolean; notified: boolean };
		assert.equal(body.ok, true);
		assert.equal(body.notified, false);
		assert.equal(fetchCalls.length, 2);
		assert.equal(storedRecords(kv.memory).length, 1);
	});

	it("reports notified: true when one of two channels succeeds", async () => {
		stubFetch((url) => {
			if (url.includes("hooks")) throw new Error("webhook down");
			return Response.json({ id: "email_2" }, { status: 200 });
		});
		const kv = mockKv();
		const res = await handleFeedback(
			post(VALID),
			env({
				FEEDBACK_KV: kv.kv,
				ADMIN_NOTIFY_WEBHOOK_URL: "https://hooks.example.test/abc",
				ADMIN_FEEDBACK_EMAIL: "admin@example.com",
				RESEND_API_KEY: "re_test",
				RESEND_FROM: "Samatia <hello@example.com>",
			}),
		);
		assert.equal(((await res.json()) as { notified: boolean }).notified, true);
	});

	it("silently skips when no notification channel is configured", async () => {
		stubFetch(() => {
			throw new Error("fetch must not be called");
		});
		const kv = mockKv();
		const res = await handleFeedback(
			post(VALID),
			env({
				FEEDBACK_KV: kv.kv,
				ADMIN_NOTIFY_WEBHOOK_URL: "ftp://not-http.example.test",
				ADMIN_FEEDBACK_EMAIL: "admin@example.com",
			}),
		);
		assert.equal(res.status, 200);
		assert.deepEqual(
			{ notified: ((await res.json()) as { notified: boolean }).notified },
			{ notified: false },
		);
		assert.equal(fetchCalls.length, 0);
	});
});

describe("/api/feedback worker routing and CORS", () => {
	it("serves POST through the worker with CORS headers", async () => {
		const kv = mockKv();
		const res = await worker.fetch(
			post(VALID),
			env({ FEEDBACK_KV: kv.kv, ALLOWED_ORIGIN: "http://127.0.0.1:5173" }),
			ctx,
		);
		assert.equal(res.status, 200);
		assert.equal(res.headers.get("access-control-allow-origin"), "http://127.0.0.1:5173");
		assert.equal(storedRecords(kv.memory).length, 1);
	});

	it("answers OPTIONS preflight with CORS headers", async () => {
		const res = await worker.fetch(
			new Request("https://example.test/api/feedback", {
				method: "OPTIONS",
				headers: { origin: "http://127.0.0.1:5173", "access-control-request-method": "POST" },
			}),
			env({ ALLOWED_ORIGIN: "http://127.0.0.1:5173" }),
			ctx,
		);
		assert.equal(res.status, 204);
		assert.equal(res.headers.get("access-control-allow-origin"), "http://127.0.0.1:5173");
		assert.match(res.headers.get("access-control-allow-methods") ?? "", /POST/);
	});

	it("allows the Electron desktop origin when it is configured", async () => {
		const res = await worker.fetch(
			new Request("https://example.test/api/feedback", {
				method: "OPTIONS",
				headers: { origin: "focus-tiger://app", "access-control-request-method": "POST" },
			}),
			env({ ALLOWED_ORIGIN: "http://127.0.0.1:5173,focus-tiger://app" }),
			ctx,
		);
		assert.equal(res.status, 204);
		assert.equal(res.headers.get("access-control-allow-origin"), "focus-tiger://app");
	});

	it("rejects non-POST methods with 405", async () => {
		const res = await worker.fetch(
			new Request("https://example.test/api/feedback", { method: "GET" }),
			env({}),
			ctx,
		);
		assert.equal(res.status, 405);
	});
});
