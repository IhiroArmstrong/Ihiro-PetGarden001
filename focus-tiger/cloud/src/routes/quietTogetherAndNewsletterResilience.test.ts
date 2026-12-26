/**
 * Regression guard: Quiet Together (lantern presence), newsletter subscribe /
 * unsubscribe and daily-message Worker route resilience.
 * KV / sender failures -> controlled responses (never an unhandled throw or a
 * bare 500 carrying KV keys / internal error text); upstream Resend detail is
 * never echoed; malformed bodies and invalid ids -> controlled 4xx; corrupted
 * presence records never inflate or poison the sitting count.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LANTERN_PRESENCE_KV_KEY, LANTERN_PRESENCE_MAX_SESSIONS } from "../lib/lanternPresenceKv.ts";
import {
	newsletterSubscriberKvKey,
	newsletterUnsubKvKey,
	upsertNewsletterSubscriber,
} from "../lib/newsletterKv.ts";
import type { Env } from "../types.ts";
import { register } from "node:module";

// Worker sources use extensionless relative imports (bundler resolution),
// which Node's test runner cannot resolve; map them to ".ts" for this test only.
register(
	"data:text/javascript," +
		encodeURIComponent("export async function resolve(specifier, context, nextResolve) {\n  try {\n    return await nextResolve(specifier, context);\n  } catch (err) {\n    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\\.[a-z]+$/.test(specifier)) {\n      return nextResolve(specifier + '.ts', context);\n    }\n    throw err;\n  }\n}"),
	import.meta.url,
);
const { handleDailyMessage } = await import("./dailyMessage.ts");
const { handleLanternPresence } = await import("./lanternPresence.ts");
const { handleSubscribeNewsletter } = await import("./subscribeNewsletter.ts");
const { handleUnsubscribeNewsletter } = await import("./unsubscribeNewsletter.ts");

const INTERNAL = "KV internal failure key=newsletter:v1:leak@example.com 10.0.0.1 secret-stack";
const LEAK_MARKERS = ["KV internal failure", "10.0.0.1", "secret-stack", "newsletter:v1:", "lantern:v1:", "re_secret", "ECONNRESET"];

type KvOpts = {
	getThrows?: boolean;
	putThrows?: boolean;
	deleteThrows?: boolean;
	putThrowsOnCall?: number;
};

function mockKv(opts: KvOpts = {}, init: Record<string, string> = {}) {
	const memory = new Map<string, string>(Object.entries(init));
	let puts = 0;
	const calls: string[] = [];
	return {
		memory,
		calls,
		async get(key: string) {
			calls.push(key);
			if (opts.getThrows) throw new Error(INTERNAL);
			return memory.has(key) ? memory.get(key)! : null;
		},
		async put(key: string, value: string) {
			calls.push(key);
			puts += 1;
			if (opts.putThrows || opts.putThrowsOnCall === puts) throw new Error(INTERNAL);
			memory.set(key, value);
		},
		async delete(key: string) {
			calls.push(key);
			if (opts.deleteThrows) throw new Error(INTERNAL);
			memory.delete(key);
		},
	};
}

const ctx = { waitUntil() {} } as unknown as ExecutionContext;

async function call(p: Promise<Response>) {
	let response: Response;
	try {
		response = await p;
	} catch (err) {
		assert.fail(`handler threw instead of returning a controlled response: ${String((err as Error)?.message)}`);
	}
	const text = await response.text();
	let body: any = null;
	try {
		body = JSON.parse(text);
	} catch {
		body = null;
	}
	return { status: response.status, body, text, headers: response.headers };
}

function assertNoLeak(text: string, label = "") {
	for (const m of LEAK_MARKERS) {
		assert.equal(text.includes(m), false, `${label} leaked "${m}": ${text.slice(0, 200)}`);
	}
	assert.equal(/\bat\s+\S+\s+\(/.test(text), false, `${label} looks like a stack trace`);
}

function post(url: string, body: unknown): Request {
	return new Request(url, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
}

// ---------------------------------------------------------------- lantern

const LANTERN_URL = "https://cloud.example/api/lantern-presence";
const SID_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SID_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function lanternEnv(kv: unknown): Env {
	return { TIP_KV: kv } as Env;
}

describe("lantern presence resilience", () => {
	it("malformed / non-object / empty bodies and bad schema or action -> controlled 400", async () => {
		const kv = mockKv();
		const cases: Array<[unknown, string]> = [
			["{bad", "invalid_json"],
			["", "invalid_json"],
			["null", "invalid_body"],
			["[]", "invalid_body"],
			["5", "invalid_body"],
			['"str"', "invalid_body"],
		];
		for (const [b, code] of cases) {
			const r = await call(handleLanternPresence(post(LANTERN_URL, b), lanternEnv(kv)));
			assert.equal(r.status, 400, String(b));
			assert.equal(r.body.error, code, String(b));
		}
		const empty = await call(handleLanternPresence(new Request(LANTERN_URL, { method: "POST" }), lanternEnv(kv)));
		assert.equal(empty.status, 400);
		const schema = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 99, action: "peek" }), lanternEnv(kv)));
		assert.equal(schema.status, 400);
		assert.equal(schema.body.error, "bad_schema");
		const action = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "__proto__" }), lanternEnv(kv)));
		assert.equal(action.status, 400);
		assert.equal(action.body.error, "bad_action");
		assert.equal(kv.calls.length, 0);
	});

	it("invalid / oversized / control-char / non-string sessionId -> 400 bad_session_id without writing", async () => {
		const kv = mockKv();
		const bad: unknown[] = [
			undefined,
			null,
			42,
			{},
			[SID_A],
			"",
			"not-a-uuid",
			"x".repeat(5000),
			"\u0000" + SID_A,
			SID_A + "\u0000",
			"__proto__",
			"aaaaaaaa-aaaa-4aaa-caaa-aaaaaaaaaaaa",
			"aaaaaaaa-aaaa-0aaa-8aaa-aaaaaaaaaaaa",
		];
		for (const sessionId of bad) {
			for (const action of ["heartbeat", "leave"]) {
				const r = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action, sessionId }), lanternEnv(kv)));
				assert.equal(r.status, 400, JSON.stringify(sessionId)?.slice(0, 40));
				assert.equal(r.body.error, "bad_session_id");
			}
		}
		assert.equal(kv.memory.size, 0);
	});

	it("heartbeat then peek counts the sitter; leave removes it; TTL expiry prunes", async () => {
		const kv = mockKv();
		const now = 1_000_000;
		const hb = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "heartbeat", sessionId: SID_A }), lanternEnv(kv), now));
		assert.equal(hb.status, 200);
		assert.deepEqual(hb.body, { ok: true, schemaVersion: 1, sitting: 1 });
		await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "heartbeat", sessionId: SID_B }), lanternEnv(kv), now));
		const peek = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "peek" }), lanternEnv(kv), now));
		assert.equal(peek.body.sitting, 2);
		const leave = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "leave", sessionId: SID_A }), lanternEnv(kv), now));
		assert.equal(leave.body.sitting, 1);
		const later = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "peek" }), lanternEnv(kv), now + 10 * 60_000));
		assert.equal(later.body.sitting, 0);
	});

	it("KV get/put failures -> controlled kv_failed without internal text", async () => {
		const g = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "peek" }), lanternEnv(mockKv({ getThrows: true }))));
		assert.ok(g.status >= 500 && g.status < 600);
		assert.equal(g.body.error, "kv_failed");
		assertNoLeak(g.text, "lantern get");
		const p = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "heartbeat", sessionId: SID_A }), lanternEnv(mockKv({ putThrows: true }))));
		assert.ok(p.status >= 500 && p.status < 600);
		assert.equal(p.body.error, "kv_failed");
		assertNoLeak(p.text, "lantern put");
		const missing = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "peek" }), {} as Env));
		assert.ok(missing.status >= 500 && missing.status < 600);
		assert.equal(missing.body.error, "kv_missing");
	});

	it("corrupted KV records are treated as empty, never 500", async () => {
		for (const raw of ["{bad", "null", "[]", '"x"', "5", JSON.stringify({ sessions: [] }), JSON.stringify({ sessions: "x" }), JSON.stringify({ sessions: null })]) {
			const kv = mockKv({}, { [LANTERN_PRESENCE_KV_KEY]: raw });
			const r = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "peek" }), lanternEnv(kv)));
			assert.equal(r.status, 200, raw);
			assert.equal(r.body.sitting, 0, raw);
		}
	});

	it("corrupted far-future expiries are not counted and do not evict real sitters", async () => {
		const now = Date.now();
		const ghost = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
		const stored = {
			schemaVersion: 1,
			sessions: {
				[SID_A]: now + 60_000,
				[ghost]: 1e308,
				[SID_B]: "abc",
				"dddddddd-dddd-4ddd-8ddd-dddddddddddd": null,
				"eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee": now + 60 * 60_000,
			},
		};
		const kv = mockKv({}, { [LANTERN_PRESENCE_KV_KEY]: JSON.stringify(stored) });
		const peek = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "peek" }), lanternEnv(kv), now));
		assert.equal(peek.status, 200);
		assert.equal(peek.body.sitting, 1);

		// Fill with the cap of ghosts + one real sitter; heartbeat must keep the real one.
		const sessions: Record<string, number> = { [SID_A]: now + 60_000 };
		for (let i = 0; i < LANTERN_PRESENCE_MAX_SESSIONS + 5; i += 1) {
			sessions[`00000000-0000-4000-8000-${i.toString(16).padStart(12, "0")}`] = 1e308;
		}
		const kv2 = mockKv({}, { [LANTERN_PRESENCE_KV_KEY]: JSON.stringify({ schemaVersion: 1, sessions }) });
		const hb = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "heartbeat", sessionId: SID_B }), lanternEnv(kv2), now));
		assert.equal(hb.status, 200);
		assert.equal(hb.body.sitting, 2);
		const saved = JSON.parse(kv2.memory.get(LANTERN_PRESENCE_KV_KEY)!).sessions;
		assert.ok(saved[SID_A], "real sitter evicted by corrupted far-future entries");
		assert.ok(saved[SID_B]);
		assert.equal(Object.values(saved).some((v) => Number(v) > now + 60 * 60_000), false);
	});

	it("peek never reports more than the live-map cap", async () => {
		const now = Date.now();
		const sessions: Record<string, number> = {};
		for (let i = 0; i < LANTERN_PRESENCE_MAX_SESSIONS + 50; i += 1) {
			sessions[`00000000-0000-4000-8000-${i.toString(16).padStart(12, "0")}`] = now + 60_000;
		}
		const kv = mockKv({}, { [LANTERN_PRESENCE_KV_KEY]: JSON.stringify({ schemaVersion: 1, sessions }) });
		const peek = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "peek" }), lanternEnv(kv), now));
		assert.equal(peek.status, 200);
		assert.equal(peek.body.sitting, LANTERN_PRESENCE_MAX_SESSIONS);
	});

	it("non-finite injected clock falls back to the real clock instead of storing null expiries", async () => {
		for (const bad of [NaN, Infinity, -Infinity]) {
			const kv = mockKv();
			const hb = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "heartbeat", sessionId: SID_A }), lanternEnv(kv), bad));
			assert.equal(hb.status, 200, String(bad));
			assert.equal(hb.body.sitting, 1, String(bad));
			const saved = JSON.parse(kv.memory.get(LANTERN_PRESENCE_KV_KEY)!).sessions;
			assert.equal(Number.isFinite(saved[SID_A]), true, String(bad));
		}
	});

	it("prototype keys inside a stored sessions map are ignored", async () => {
		const now = Date.now();
		const raw = `{"schemaVersion":1,"sessions":{"__proto__":{"polluted":true},"constructor":${now + 1000},"${SID_A}":${now + 1000}}}`;
		const kv = mockKv({}, { [LANTERN_PRESENCE_KV_KEY]: raw });
		const peek = await call(handleLanternPresence(post(LANTERN_URL, { schemaVersion: 1, action: "peek" }), lanternEnv(kv), now));
		assert.equal(peek.body.sitting, 1);
		assert.equal(({} as any).polluted, undefined);
	});
});

// ---------------------------------------------------------------- subscribe

const SUB_URL = "https://cloud.example/api/newsletter/subscribe";

function subEnv(kv: unknown, extra: Partial<Env> = {}): Env {
	return {
		NEWSLETTER_KV: kv,
		RESEND_API_KEY: "re_test",
		NEWSLETTER_FROM: "Yin <hello@example.com>",
		...extra,
	} as Env;
}

const okSend = { sendEmail: async () => ({ ok: true as const, id: "msg" }) };

describe("newsletter subscribe resilience", () => {
	it("malformed JSON / empty body -> 400 invalid_json; non-object or missing email -> 400 invalid_email", async () => {
		const kv = mockKv();
		for (const b of ["{bad", "", "[1,"]) {
			const r = await call(handleSubscribeNewsletter(post(SUB_URL, b), subEnv(kv), ctx, okSend));
			assert.equal(r.status, 400, b);
			assert.equal(r.body.error, "invalid_json", b);
		}
		for (const b of ["null", "[]", "5", '"str"', "{}", JSON.stringify({ email: 5 }), JSON.stringify({ email: null }), JSON.stringify({ email: ["a@example.com"] })]) {
			const r = await call(handleSubscribeNewsletter(post(SUB_URL, b), subEnv(kv), ctx, okSend));
			assert.equal(r.status, 400, b);
			assert.equal(r.body.error, "invalid_email", b);
		}
		assert.equal(kv.memory.size, 0);
	});

	it("invalid / oversized emails -> 400 and nothing stored", async () => {
		const kv = mockKv();
		for (const email of ["", "   ", "no-at", "a@b", "a b@example.com", "a".repeat(250) + "@example.com", "@example.com"]) {
			const r = await call(handleSubscribeNewsletter(post(SUB_URL, { email }), subEnv(kv), ctx, okSend));
			assert.equal(r.status, 400, email.slice(0, 30));
			assert.equal(r.body.error, "invalid_email");
		}
		assert.equal(kv.memory.size, 0);
	});

	it("email whitespace and case are normalized to one record; duplicate subscribe is idempotent", async () => {
		const kv = mockKv();
		let sends = 0;
		const deps = { sendEmail: async () => { sends += 1; return { ok: true as const }; } };
		const a = await call(handleSubscribeNewsletter(post(SUB_URL, { email: "  Friend@Example.COM ", locale: "ja" }), subEnv(kv), ctx, deps));
		assert.equal(a.status, 200);
		assert.deepEqual(a.body, { ok: true });
		const token = JSON.parse(kv.memory.get(newsletterSubscriberKvKey("friend@example.com"))!).unsubToken;
		const b = await call(handleSubscribeNewsletter(post(SUB_URL, { email: "FRIEND@example.com" }), subEnv(kv), ctx, deps));
		assert.equal(b.status, 200);
		assert.deepEqual(b.body, { ok: true });
		assert.equal(sends, 1);
		assert.equal(kv.memory.size, 2);
		assert.equal(JSON.parse(kv.memory.get(newsletterSubscriberKvKey("friend@example.com"))!).unsubToken, token);
	});

	it("responses never reveal whether an address was already subscribed", async () => {
		const kv = mockKv();
		const first = await call(handleSubscribeNewsletter(post(SUB_URL, { email: "new@example.com" }), subEnv(kv), ctx, okSend));
		const again = await call(handleSubscribeNewsletter(post(SUB_URL, { email: "new@example.com" }), subEnv(kv), ctx, okSend));
		assert.equal(first.status, again.status);
		assert.equal(first.text, again.text);
	});

	it("missing NEWSLETTER_KV -> 503 misconfigured", async () => {
		const r = await call(handleSubscribeNewsletter(post(SUB_URL, { email: "a@example.com" }), {} as Env, ctx, okSend));
		assert.equal(r.status, 503);
		assert.equal(r.body.error, "misconfigured");
	});

	it("KV get/put failures -> controlled 503 without KV key or internal text", async () => {
		const g = await call(handleSubscribeNewsletter(post(SUB_URL, { email: "a@example.com" }), subEnv(mockKv({ getThrows: true })), ctx, okSend));
		assert.equal(g.status, 503);
		assert.equal(g.body.error, "storage_unavailable");
		assertNoLeak(g.text, "subscribe get");
		const p = await call(handleSubscribeNewsletter(post(SUB_URL, { email: "a@example.com" }), subEnv(mockKv({ putThrows: true })), ctx, okSend));
		assert.equal(p.status, 503);
		assert.equal(p.body.error, "storage_unavailable");
		assertNoLeak(p.text, "subscribe put");
	});

	it("welcomeSentAt write failure after a successful send is best-effort -> 200", async () => {
		// puts: 1 subscriber record, 2 token index, 3 welcomeSentAt mark
		const kv = mockKv({ putThrowsOnCall: 3 });
		const r = await call(handleSubscribeNewsletter(post(SUB_URL, { email: "a@example.com" }), subEnv(kv), ctx, okSend));
		assert.equal(r.status, 200);
		assert.deepEqual(r.body, { ok: true });
		assert.ok(kv.memory.has(newsletterSubscriberKvKey("a@example.com")));
	});

	it("sender rejection -> 502 welcome_unsent with fixed detail, no upstream text", async () => {
		const kv = mockKv();
		const r = await call(handleSubscribeNewsletter(post(SUB_URL, { email: "a@example.com" }), subEnv(kv), ctx, {
			sendEmail: async () => ({ ok: false as const, detail: "Invalid API key re_secret for a@example.com" }),
		}));
		assert.equal(r.status, 502);
		assert.equal(r.body.error, "welcome_unsent");
		assert.equal(r.body.detail, "resend_failed");
		assertNoLeak(r.text, "subscribe reject");
		assert.equal(r.text.includes("a@example.com"), false);
		const stored = JSON.parse(kv.memory.get(newsletterSubscriberKvKey("a@example.com"))!);
		assert.equal(stored.welcomeSentAt, undefined);
	});

	it("sender throwing -> controlled 502 welcome_unsent, subscriber kept for retry", async () => {
		const kv = mockKv();
		const r = await call(handleSubscribeNewsletter(post(SUB_URL, { email: "a@example.com" }), subEnv(kv), ctx, {
			sendEmail: async () => { throw new Error("fetch failed ECONNRESET re_secret"); },
		}));
		assert.equal(r.status, 502);
		assert.equal(r.body.error, "welcome_unsent");
		assertNoLeak(r.text, "subscribe throw");
		assert.ok(kv.memory.has(newsletterSubscriberKvKey("a@example.com")));
	});

	it("corrupted stored subscriber record is replaced cleanly", async () => {
		const kv = mockKv({}, { [newsletterSubscriberKvKey("d@example.com")]: "{corrupt" });
		const r = await call(handleSubscribeNewsletter(post(SUB_URL, { email: "d@example.com" }), subEnv(kv), ctx, okSend));
		assert.equal(r.status, 200);
		assert.deepEqual(r.body, { ok: true });
	});

	it("missing Resend config -> 503 misconfigured; hostile locale falls back without error", async () => {
		const kv = mockKv();
		const r = await call(handleSubscribeNewsletter(post(SUB_URL, { email: "e@example.com", locale: { x: 1 } }), subEnv(kv, { RESEND_API_KEY: "" }), ctx, okSend));
		assert.equal(r.status, 503);
		assert.equal(r.body.error, "misconfigured");
		const kv2 = mockKv();
		const ok = await call(handleSubscribeNewsletter(post(SUB_URL, { email: "f@example.com", locale: "__proto__" }), subEnv(kv2), ctx, okSend));
		assert.equal(ok.status, 200);
		assert.equal(JSON.parse(kv2.memory.get(newsletterSubscriberKvKey("f@example.com"))!).locale, "en");
	});
});

// ---------------------------------------------------------------- unsubscribe

const UNSUB_URL = "https://cloud.example/api/newsletter/unsubscribe";

describe("newsletter unsubscribe resilience", () => {
	async function subscribed() {
		const kv = mockKv();
		const { record } = await upsertNewsletterSubscriber({ kv: kv as any, email: "g@example.com", locale: "ja" });
		return { kv, token: record.unsubToken };
	}

	it("valid token removes subscriber and index; repeat is idempotent 200", async () => {
		const s = await subscribed();
		const r = await call(handleUnsubscribeNewsletter(new Request(`${UNSUB_URL}?token=${s.token}`), { NEWSLETTER_KV: s.kv } as unknown as Env));
		assert.equal(r.status, 200);
		assert.equal(s.kv.memory.has(newsletterSubscriberKvKey("g@example.com")), false);
		assert.equal(s.kv.memory.has(newsletterUnsubKvKey(s.token)), false);
		const again = await call(handleUnsubscribeNewsletter(new Request(`${UNSUB_URL}?token=${s.token}`, { method: "POST" }), { NEWSLETTER_KV: s.kv } as unknown as Env));
		assert.equal(again.status, 200);
		assert.deepEqual(again.body, { ok: true });
	});

	it("oversized token is treated as unknown without touching KV", async () => {
		const s = await subscribed();
		s.kv.calls.length = 0;
		for (const method of ["GET", "POST"]) {
			const r = await call(handleUnsubscribeNewsletter(new Request(`${UNSUB_URL}?token=${"a".repeat(5000)}`, { method }), { NEWSLETTER_KV: s.kv } as unknown as Env));
			assert.equal(r.status, 200, method);
			if (method === "POST") assert.deepEqual(r.body, { ok: true });
			else assert.match(r.text, /no longer valid/);
		}
		assert.equal(s.kv.calls.length, 0);
		assert.equal(s.kv.memory.has(newsletterSubscriberKvKey("g@example.com")), true);
	});

	it("KV get/delete failures -> controlled 503 page without internal text", async () => {
		const s = await subscribed();
		s.kv.calls.length = 0;
		for (const method of ["GET", "POST"]) {
			const kv = mockKv({ getThrows: true });
			const r = await call(handleUnsubscribeNewsletter(new Request(`${UNSUB_URL}?token=${s.token}`, { method }), { NEWSLETTER_KV: kv } as unknown as Env));
			assert.equal(r.status, 503, method);
			assertNoLeak(r.text, "unsub get " + method);
		}
		const del = mockKv({ deleteThrows: true }, Object.fromEntries(s.kv.memory));
		const r = await call(handleUnsubscribeNewsletter(new Request(`${UNSUB_URL}?token=${s.token}`), { NEWSLETTER_KV: del } as unknown as Env));
		assert.equal(r.status, 503);
		assertNoLeak(r.text, "unsub delete");
	});

	it("corrupted token index or subscriber record never 500", async () => {
		const s = await subscribed();
		const kv = mockKv({}, { [newsletterUnsubKvKey(s.token)]: "{corrupt" });
		const r = await call(handleUnsubscribeNewsletter(new Request(`${UNSUB_URL}?token=${s.token}`), { NEWSLETTER_KV: kv } as unknown as Env));
		assert.equal(r.status, 200);
		const kv2 = mockKv({}, {
			[newsletterUnsubKvKey(s.token)]: JSON.stringify({ email: "g@example.com" }),
			[newsletterSubscriberKvKey("g@example.com")]: "{corrupt",
		});
		const r2 = await call(handleUnsubscribeNewsletter(new Request(`${UNSUB_URL}?token=${s.token}`), { NEWSLETTER_KV: kv2 } as unknown as Env));
		assert.equal(r2.status, 200);
		assert.equal(kv2.memory.has(newsletterUnsubKvKey(s.token)), false);
	});

	it("hostile token / locale are not reflected", async () => {
		const kv = mockKv();
		const r = await call(handleUnsubscribeNewsletter(new Request(`${UNSUB_URL}?token=${encodeURIComponent("<script>alert(1)</script>xxxx")}&locale=${encodeURIComponent('"><img src=x>')}`), { NEWSLETTER_KV: kv } as unknown as Env));
		assert.equal(r.status, 200);
		assert.equal(r.text.includes("<script>"), false);
		assert.equal(r.text.includes("<img"), false);
	});
});

// ---------------------------------------------------------------- daily message

const DAILY_URL = "https://cloud.example/api/daily-message";

describe("daily message resilience", () => {
	it("malformed / empty / non-object bodies and missing fields -> controlled 400", async () => {
		for (const [b, code] of [["{bad", "invalid_json"], ["", "invalid_json"], ["null", "invalid_body"], ["[]", "invalid_body"], ["{}", "missing_fields"], [JSON.stringify({ locale: "ja", localDate: 5 }), "missing_fields"], [JSON.stringify({ locale: ["ja"], localDate: "x" }), "missing_fields"]] as Array<[string, string]>) {
			const r = await call(handleDailyMessage(post(DAILY_URL, b)));
			assert.equal(r.status, 400, b);
			assert.equal(r.body.error, code, b);
		}
	});

	it("anomalous locale / date fall back gently to the frozen pool", async () => {
		const ja = await call(handleDailyMessage(post(DAILY_URL, { locale: "ja", localDate: "2026-12-26" })));
		assert.equal(ja.status, 200);
		assert.equal(ja.body.locale, "ja");
		assert.equal(ja.body.pool.length, 14);
		for (const locale of ["xx", "JA", "__proto__", "constructor", "z".repeat(10000)]) {
			for (const localDate of ["not-a-date", "999999-99-99", "-1", "Infinity", "NaN", "+275760-09-13"]) {
				const r = await call(handleDailyMessage(post(DAILY_URL, { locale, localDate })));
				assert.equal(r.status, 200, locale.slice(0, 12) + " " + localDate);
				assert.equal(r.body.locale, "en");
				assert.equal(r.body.schemaVersion, 1);
				assert.equal(r.body.pool.length, 14);
				assert.equal(typeof r.body.message, "string");
				assert.ok(r.body.message.length > 0);
			}
		}
	});
});
