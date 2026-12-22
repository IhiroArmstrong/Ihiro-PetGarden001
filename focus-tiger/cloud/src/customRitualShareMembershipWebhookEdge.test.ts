import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import type { KVNamespace } from "@cloudflare/workers-types";
import {
	customRitualShareKvKey,
	hashEditToken,
} from "./lib/customRitualShareKv.ts";
import { __resetRateLimitForTests } from "./middleware/rateLimit.ts";
import {
	membershipKvKey,
	membershipSubKvKey,
	parseMembershipRecord,
	upsertActiveMembership,
} from "./lib/membershipKv.ts";
import {
	handleCustomRitualShare,
	isCustomRitualSharePath,
	parseCustomRitualShareItemId,
} from "./routes/customRitualShare.ts";
import {
	handleMembershipCheckoutCompleted,
	handleMembershipInvoicePaid,
	handleMembershipInvoicePaymentFailed,
	handleMembershipSubscriptionDeleted,
	handleMembershipSubscriptionUpdated,
} from "./routes/membershipStripeWebhook.ts";
import type { Env } from "./types.ts";

type MemKv = KVNamespace & { memory: Map<string, string> };
function mockKv(): MemKv {
	const memory = new Map<string, string>();
	return {
		memory,
		put: async (k: string, v: string) => {
			memory.set(k, v);
		},
		get: async (k: string) => memory.get(k) ?? null,
		delete: async (k: string) => {
			memory.delete(k);
		},
	} as unknown as MemKv;
}

const BASE = "https://api.example.com/api/custom-ritual-shares";
function share(ritual: Record<string, unknown> = {}, top: Record<string, unknown> = {}) {
	return {
		kind: "custom-ritual-share",
		shareVersion: 1,
		ritual: {
			schemaVersion: 1,
			title: "Evening sit",
			locale: "en",
			ambientSoundId: "rain",
			steps: [{ kind: "bell", role: "open" }, { kind: "silence", durationSec: 60 }],
			...ritual,
		},
		...top,
	};
}
function req(path: string, method: string, body?: unknown, headers: Record<string, string> = {}) {
	return new Request(path.startsWith("http") ? path : BASE + path, {
		method,
		headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113." + Math.floor(Math.random() * 250), ...headers },
		body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
	});
}
async function readJson(res: Response) {
	return (await res.json()) as Record<string, any>;
}

describe("customRitualShare path helpers", () => {
	it("matches collection and single-segment item paths only", () => {
		assert.equal(isCustomRitualSharePath("/api/custom-ritual-shares"), true);
		assert.equal(isCustomRitualSharePath("/api/custom-ritual-shares/abc"), true);
		assert.equal(isCustomRitualSharePath("/api/custom-ritual-shares/"), false);
		assert.equal(isCustomRitualSharePath("/api/custom-ritual-shares/a/b"), false);
		assert.equal(isCustomRitualSharePath("/api/custom-ritual-shares-x"), false);
		assert.equal(parseCustomRitualShareItemId("/api/custom-ritual-shares"), null);
		assert.equal(parseCustomRitualShareItemId("/api/custom-ritual-shares/Xy9"), "Xy9");
	});
});

describe("customRitualShare route edges", () => {
	let kv: MemKv;
	let env: Env;
	beforeEach(() => {
		__resetRateLimitForTests();
		kv = mockKv();
		env = { CUSTOM_RITUAL_SHARE_KV: kv } as unknown as Env;
	});

	async function create(body: unknown = share()) {
		const res = await handleCustomRitualShare(req("", "POST", body), env);
		assert.equal(res.status, 200, await res.clone().text());
		return readJson(res);
	}

	it("503 when KV unbound (POST / GET / DELETE)", async () => {
		const none = {} as Env;
		assert.equal((await handleCustomRitualShare(req("", "POST", share()), none)).status, 503);
		assert.equal((await handleCustomRitualShare(req("/abcdefghij", "GET"), none)).status, 503);
		assert.equal((await handleCustomRitualShare(req("/abcdefghij", "DELETE", { editToken: "x" }), none)).status, 503);
	});

	it("405 for wrong methods", async () => {
		for (const m of ["GET", "PUT", "DELETE", "PATCH"]) {
			assert.equal((await handleCustomRitualShare(req("", m), env)).status, 405, m);
		}
		for (const m of ["POST", "PUT", "PATCH"]) {
			assert.equal((await handleCustomRitualShare(req("/abcdefghij", m, {}), env)).status, 405, m);
		}
	});

	it("POST 400 on empty / malformed / non-object JSON bodies", async () => {
		for (const body of ["", "   ", "{bad", "null", "[]", '"str"', "42"]) {
			const res = await handleCustomRitualShare(req("", "POST", body), env);
			assert.equal(res.status, 400, JSON.stringify(body));
		}
		assert.equal(kv.memory.size, 0);
	});

	it("POST 413 when body exceeds 8 KB even if content-length lies", async () => {
		const big = share({ title: "t" }, { junk: "x".repeat(9000) });
		const res = await handleCustomRitualShare(req("", "POST", big, { "content-length": "10" }), env);
		assert.equal(res.status, 413);
		const res2 = await handleCustomRitualShare(req("", "POST", share(), { "content-length": "99999" }), env);
		assert.equal(res2.status, 413);
	});

	it("POST rejects invalid field shapes with 400 codes", async () => {
		const cases: Array<[unknown, string]> = [
			[share({}, { kind: "other" }), "invalid_kind"],
			[share({}, { shareVersion: 2 }), "invalid_share_version"],
			[share({}, { ritual: "x" }), "invalid_ritual"],
			[share({ schemaVersion: 2 }), "invalid_schema_version"],
			[share({ title: "   " }), "invalid_title"],
			[share({ title: "<b></b>" }), "invalid_title"],
			[share({ locale: "zh" }), "invalid_locale"],
			[share({ steps: "x" }), "invalid_steps"],
			[share({ steps: [] }), "invalid_steps"],
			[share({ steps: Array.from({ length: 13 }, () => ({ kind: "bell" })) }), "invalid_steps"],
			[share({ steps: [{ kind: "dance" }] }), "invalid_step"],
			[share({ steps: [null] }), "invalid_step"],
			[share({ steps: [[{ kind: "bell" }]] }), "invalid_step"],
			[share({ steps: [{ kind: "prompt", text: "<i> </i>" }] }), "invalid_step"],
			[share({ steps: [{ kind: "bell" }], moments: [] }), "recipe_shape_rejected"],
			[share({ steps: [{ kind: "bell", nested: { deep: { moments: 1 } } }] }), "recipe_shape_rejected"],
		];
		for (const [body, code] of cases) {
			const res = await handleCustomRitualShare(req("", "POST", body), env);
			assert.equal(res.status, 400, code);
			assert.equal((await readJson(res)).error, code);
		}
		assert.equal(kv.memory.size, 0);
	});

	it("POST rejects nested audio byte keys case-insensitively", async () => {
		const res = await handleCustomRitualShare(req("", "POST", share({ steps: [{ kind: "bell", AudioData: "AAAA" }] })), env);
		assert.equal(res.status, 400);
		assert.equal((await readJson(res)).error, "audio_bytes_rejected");
	});

	it("POST sanitizes title/prompt markup, clamps lengths, normalizes numbers and ambient", async () => {
		const out = await create(
			share({
				title: "<b>Calm</b>\u0001 " + "x".repeat(60),
				ambientSoundId: "user-custom",
				steps: [
					{ kind: "prompt", text: "<script>alert(1)<\/script>hi " + "y".repeat(200), evil: true },
					{ kind: "breath", inhaleSec: -3, holdSec: "abc", exhaleSec: 6.9, rounds: 0, extra: 1 },
					{ kind: "silence", durationSec: 0, intervalBellSec: -5 },
					{ kind: "bell", role: "boom" },
				],
			}),
		);
		assert.match(out.id, /^[0-9A-Za-z]{12}$/);
		assert.equal(out.editToken.length, 24);
		assert.ok(out.ritual.title.startsWith("Calm x"));
		assert.ok(!out.ritual.title.includes("<"));
		assert.equal(out.ritual.title.length, 40);
		assert.equal(out.ritual.ambientSoundId, null);
		const [prompt, breath, silence, bell] = out.ritual.steps;
		assert.ok(!prompt.text.includes("<"));
		assert.equal(prompt.text.length, 120);
		assert.equal(prompt.evil, undefined);
		assert.deepEqual(breath, { kind: "breath", inhaleSec: 4, holdSec: 0, exhaleSec: 6, waitSec: 0, rounds: 1 });
		assert.deepEqual(silence, { kind: "silence", durationSec: 60 });
		assert.deepEqual(bell, { kind: "bell", role: "open" });
		const stored = JSON.parse(kv.memory.get(customRitualShareKvKey(out.id))!);
		assert.notEqual(stored.editTokenHash, out.editToken);
		assert.equal(stored.editTokenHash, await hashEditToken(out.editToken));
	});

	it("GET: malformed ids → 404; corrupt KV record → 404; stored extra fields are not leaked", async () => {
		for (const id of ["short", "bad-id-with-dash", "a".repeat(33), "%2e%2e", "..%2F"]) {
			const res = await handleCustomRitualShare(req("/" + id, "GET"), env);
			assert.equal(res.status, 404, id);
		}
		const out = await create();
		kv.memory.set(customRitualShareKvKey(out.id), "{corrupt");
		assert.equal((await handleCustomRitualShare(req("/" + out.id, "GET"), env)).status, 404);
		kv.memory.set(
			customRitualShareKvKey(out.id),
			JSON.stringify({ v: 1, editTokenHash: "a".repeat(64), createdAt: "2026-01-01", payload: { kind: "custom-ritual-share", shareVersion: 1, ritual: { title: "T" }, secret: "s" }, ownerEmail: "leak@example.com" }),
		);
		const res = await handleCustomRitualShare(req("/" + out.id, "GET"), env);
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.ownerEmail, undefined);
		assert.equal(body.secret, undefined);
		assert.equal(body.editTokenHash, undefined);
		assert.equal(body.editToken, undefined);
	});

	it("DELETE: empty body / non-string token / array → 401; bad JSON → 400; oversized → 413", async () => {
		const out = await create();
		for (const body of [undefined, "", JSON.stringify({}), JSON.stringify({ editToken: 5 }), JSON.stringify([{ editToken: out.editToken }]), JSON.stringify({ editToken: "   " })]) {
			const res = await handleCustomRitualShare(req("/" + out.id, "DELETE", body), env);
			assert.equal(res.status, 401, String(body));
		}
		assert.equal((await handleCustomRitualShare(req("/" + out.id, "DELETE", "{bad"), env)).status, 400);
		assert.equal((await handleCustomRitualShare(req("/" + out.id, "DELETE", JSON.stringify({ editToken: "x".repeat(9000) })), env)).status, 413);
		assert.equal((await handleCustomRitualShare(req("/short", "DELETE", { editToken: out.editToken }), env)).status, 404);
		assert.ok(kv.memory.has(customRitualShareKvKey(out.id)));
	});

	it("DELETE: another share's editToken → 403 and record kept; own token (trimmed) deletes", async () => {
		const a = await create();
		const b = await create(share({ title: "Other" }));
		const res = await handleCustomRitualShare(req("/" + a.id, "DELETE", { editToken: b.editToken }), env);
		assert.equal(res.status, 403);
		assert.ok(kv.memory.has(customRitualShareKvKey(a.id)));
		const ok = await handleCustomRitualShare(req("/" + a.id, "DELETE", { editToken: "  " + a.editToken + " " }), env);
		assert.equal(ok.status, 200);
		assert.deepEqual(await readJson(ok), { ok: true, deleted: true });
		assert.equal(kv.memory.has(customRitualShareKvKey(a.id)), false);
		assert.equal((await handleCustomRitualShare(req("/" + a.id, "DELETE", { editToken: a.editToken }), env)).status, 404);
	});

	it("DELETE rate limit  → 429 after the per-minute budget", async () => {
		const ip = { "cf-connecting-ip": "198.51.100.77" };
		let last = 0;
		for (let i = 0; i < 40; i += 1) {
			last = (await handleCustomRitualShare(req("/abcdefghij", "DELETE", { editToken: "x" }, ip), env)).status;
			if (last === 429) break;
		}
		assert.equal(last, 429);
	});
});

describe("membership Stripe webhook handler edges", () => {
	const PERIOD = 1_800_000_000;
	function stripeStub(map: Record<string, unknown | number>) {
		const original = globalThis.fetch;
		const calls: string[] = [];
		globalThis.fetch = (async (input: RequestInfo | URL) => {
			const url = String(input);
			calls.push(url);
			const m = /\/v1\/(subscriptions|customers)\/([^/?]+)/.exec(url);
			const key = m ? decodeURIComponent(m[2]) : url;
			const v = map[key];
			if (v === undefined) return new Response(JSON.stringify({ error: { message: "No such" } }), { status: 404 });
			if (typeof v === "number") return new Response("{}", { status: v });
			return new Response(JSON.stringify(v), { status: 200 });
		}) as typeof fetch;
		return { calls, restore: () => { globalThis.fetch = original; } };
	}
	const sub = (over: Record<string, unknown> = {}) => ({
		id: "sub_m",
		status: "active",
		current_period_end: PERIOD,
		metadata: { product: "membership", planId: "yin-membership-yearly" },
		customer: "cus_1",
		...over,
	});
	let kv: MemKv;
	let env: Env;
	beforeEach(() => {
		kv = mockKv();
		env = { MEMBERSHIP_KV: kv, STRIPE_SECRET_KEY: "sk_test_x" } as unknown as Env;
	});
	const rec = (email: string) => parseMembershipRecord(kv.memory.get(membershipKvKey(email)) ?? null);

	it("503 when MEMBERSHIP_KV missing on every handler", async () => {
		const none = { STRIPE_SECRET_KEY: "sk" } as Env;
		assert.equal((await handleMembershipCheckoutCompleted({ env: none, session: { id: "cs" } as never })).status, 503);
		assert.equal((await handleMembershipInvoicePaid({ env: none, invoice: {} as never })).status, 503);
		assert.equal((await handleMembershipInvoicePaymentFailed({ env: none, invoice: {} as never })).status, 503);
		assert.equal((await handleMembershipSubscriptionUpdated({ env: none, subscription: sub() as never })).status, 503);
		assert.equal((await handleMembershipSubscriptionDeleted({ env: none, subscription: sub() as never })).status, 503);
	});

	it("503 when Stripe secret missing (except deleted, which can use the sub index)", async () => {
		const noKey = { MEMBERSHIP_KV: kv } as unknown as Env;
		assert.equal((await handleMembershipCheckoutCompleted({ env: noKey, session: { id: "cs" } as never })).status, 503);
		assert.equal((await handleMembershipInvoicePaid({ env: noKey, invoice: {} as never })).status, 503);
		assert.equal((await handleMembershipSubscriptionUpdated({ env: noKey, subscription: sub() as never })).status, 503);
	});

	it("checkout.completed ignores non-membership products, missing email, missing subscription", async () => {
		const s = stripeStub({});
		try {
			let r = await handleMembershipCheckoutCompleted({ env, session: { id: "cs1", metadata: { product: "tip" }, customer_details: { email: "a@example.com" }, subscription: "sub_m" } as never });
			assert.equal((await readJson(r)).reason, "not_subscription_product");
			r = await handleMembershipCheckoutCompleted({ env, session: { id: "cs2", metadata: { product: "membership" }, subscription: "sub_m" } as never });
			assert.equal((await readJson(r)).reason, "missing_email");
			r = await handleMembershipCheckoutCompleted({ env, session: { id: "cs3", metadata: { product: "membership" }, customer_details: { email: "a@example.com" } } as never });
			assert.equal((await readJson(r)).reason, "missing_subscription");
			assert.equal(kv.memory.size, 0);
			assert.equal(s.calls.length, 0);
		} finally {
			s.restore();
		}
	});

	it("checkout.completed: Stripe retrieve failure → 502; inactive sub → ignored; success stores normalized email + index", async () => {
		let s = stripeStub({ sub_m: 500 });
		try {
			const r = await handleMembershipCheckoutCompleted({ env, session: { id: "cs", metadata: { product: "membership" }, customer_details: { email: "a@example.com" }, subscription: "sub_m" } as never });
			assert.equal(r.status, 502);
		} finally {
			s.restore();
		}
		s = stripeStub({ sub_m: sub({ status: "incomplete" }) });
		try {
			const r = await handleMembershipCheckoutCompleted({ env, session: { id: "cs", metadata: { product: "membership" }, customer_details: { email: "a@example.com" }, subscription: "sub_m" } as never });
			assert.equal((await readJson(r)).reason, "subscription_not_active");
			assert.equal(kv.memory.size, 0);
		} finally {
			s.restore();
		}
		s = stripeStub({ sub_m: sub() });
		try {
			const r = await handleMembershipCheckoutCompleted({ env, session: { id: "cs_ok", metadata: { product: "membership" }, customer_details: { email: "  Ada@Example.COM " }, subscription: { id: "sub_m" } } as never });
			assert.equal(r.status, 200);
			assert.equal((await readJson(r)).action, "checkout_completed");
			const saved = rec("ada@example.com");
			assert.ok(saved);
			assert.equal(saved!.receiptId, "cs_ok");
			assert.equal(kv.memory.get(membershipSubKvKey("sub_m")), "ada@example.com");
		} finally {
			s.restore();
		}
	});

	it("invoice.paid: non-subscription invoice ignored; unrelated product ignored; missing period → 502", async () => {
		let s = stripeStub({});
		try {
			const r = await handleMembershipInvoicePaid({ env, invoice: { id: "in_0" } as never });
			assert.equal((await readJson(r)).reason, "invoice_not_subscription");
			assert.equal(s.calls.length, 0);
		} finally {
			s.restore();
		}
		s = stripeStub({ sub_tip: sub({ id: "sub_tip", metadata: { product: "sanctuary" } }) });
		try {
			const r = await handleMembershipInvoicePaid({ env, invoice: { id: "in_1", subscription: "sub_tip", customer_email: "t@example.com" } as never });
			assert.equal((await readJson(r)).reason, "not_membership_subscription");
			assert.equal(kv.memory.size, 0);
		} finally {
			s.restore();
		}
		s = stripeStub({ sub_m: sub({ current_period_end: undefined }) });
		try {
			const r = await handleMembershipInvoicePaid({ env, invoice: { id: "in_2", subscription: { id: "sub_m" }, customer_email: "t@example.com" } as never });
			assert.equal(r.status, 502);
			assert.equal(kv.memory.size, 0);
		} finally {
			s.restore();
		}
	});

	it("invoice.paid falls back to sub index, then to Stripe customer email", async () => {
		kv.memory.set(membershipSubKvKey("sub_m"), "indexed@example.com");
		let s = stripeStub({ sub_m: sub() });
		try {
			const r = await handleMembershipInvoicePaid({ env, invoice: { id: "in", subscription: "sub_m" } as never });
			assert.equal((await readJson(r)).stored, true);
			assert.ok(rec("indexed@example.com"));
		} finally {
			s.restore();
		}
		kv.memory.clear();
		s = stripeStub({ sub_m: sub(), cus_1: { id: "cus_1", email: "Cust@Example.com" } });
		try {
			const r = await handleMembershipInvoicePaid({ env, invoice: { id: "in", subscription: "sub_m", customer_email: null } as never });
			assert.equal((await readJson(r)).stored, true);
			assert.ok(rec("cust@example.com"));
		} finally {
			s.restore();
		}
	});

	it("invoice.payment_failed: unknown sub with failed retrieve → ignored; known record without existing membership → ignored", async () => {
		let s = stripeStub({ sub_x: 500 });
		try {
			const r = await handleMembershipInvoicePaymentFailed({ env, invoice: { id: "in", subscription: "sub_x", customer_email: "z@example.com" } as never });
			assert.equal((await readJson(r)).reason, "not_membership_subscription");
		} finally {
			s.restore();
		}
		s = stripeStub({ sub_m: sub() });
		try {
			const r = await handleMembershipInvoicePaymentFailed({ env, invoice: { id: "in", subscription: "sub_m", customer_email: "z@example.com" } as never });
			assert.equal((await readJson(r)).reason, "no_membership_record");
			assert.equal(kv.memory.size, 0);
		} finally {
			s.restore();
		}
	});

	it("subscription.updated: canceled revokes; past_due keeps access; active refresh keeps failure stamp and receipt", async () => {
		await upsertActiveMembership(kv, "ada@example.com", { active: true, periodEndsAt: new Date(PERIOD * 1000).toISOString(), planId: "yin-membership-yearly", receiptId: "cs_orig", subscriptionId: "sub_m" });
		const s = stripeStub({});
		try {
			let r = await handleMembershipSubscriptionUpdated({ env, subscription: sub({ status: "past_due" }) as never });
			assert.equal((await readJson(r)).action, "subscription_past_due_kept");
			assert.ok(rec("ada@example.com"));
			r = await handleMembershipSubscriptionUpdated({ env, subscription: sub({ cancel_at_period_end: true }) as never });
			assert.equal((await readJson(r)).action, "subscription_active_cancel_at_period_end");
			assert.equal(rec("ada@example.com")!.receiptId, "cs_orig");
			r = await handleMembershipSubscriptionUpdated({ env, subscription: sub({ status: "incomplete_expired" }) as never });
			assert.equal((await readJson(r)).reason, "subscription_status_unhandled");
			r = await handleMembershipSubscriptionUpdated({ env, subscription: sub({ status: "canceled" }) as never });
			assert.equal((await readJson(r)).action, "subscription_canceled_revoked");
			assert.equal(rec("ada@example.com"), null);
			assert.equal(kv.memory.has(membershipSubKvKey("sub_m")), false);
		} finally {
			s.restore();
		}
	});

	it("subscription.deleted: unrelated product ignored; indexed sub without resolvable email revoked via index", async () => {
		let s = stripeStub({});
		try {
			const r = await handleMembershipSubscriptionDeleted({ env, subscription: sub({ id: "sub_tip", metadata: { product: "tip" } }) as never });
			assert.equal((await readJson(r)).reason, "not_membership_subscription");
		} finally {
			s.restore();
		}
		await upsertActiveMembership(kv, "ada@example.com", { active: true, periodEndsAt: new Date(PERIOD * 1000).toISOString(), planId: "yin-membership-yearly", receiptId: "cs", subscriptionId: "sub_m" });
		s = stripeStub({ sub_m: 500, cus_1: 500 });
		try {
			const r = await handleMembershipSubscriptionDeleted({ env: { MEMBERSHIP_KV: kv } as unknown as Env, subscription: { id: "sub_m", status: "canceled", metadata: {}, customer: "cus_1" } as never });
			assert.equal((await readJson(r)).action, "subscription_deleted_revoked");
			assert.equal(rec("ada@example.com"), null);
			assert.equal(kv.memory.has(membershipSubKvKey("sub_m")), false);
		} finally {
			s.restore();
		}
	});
});
