/**
 * P1 regression: checkout.session.completed one-time payment paths
 * (tip / sanctuary / companion-addon) must resolve their KV writers.
 * Guards against stripeWebhook.ts losing the tipKv / sanctuaryKv /
 * companionAddonKv imports (dropped in 6bb2295fa), which made these
 * paths throw ReferenceError at runtime.
 */
import assert from "node:assert/strict";
import { register } from "node:module";
import { describe, it } from "node:test";
import type { Env } from "../types.ts";

// The Worker sources use extensionless relative imports (bundler resolution),
// which Node's test runner cannot resolve; map them to ".ts" for this test only.
register(
	"data:text/javascript," +
		encodeURIComponent(`export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\\.[a-z]+$/.test(specifier)) {
      return nextResolve(specifier + ".ts", context);
    }
    throw err;
  }
}`),
	import.meta.url,
);
const { handleStripeWebhook } = await import("./stripeWebhook.ts");

const SECRET = "whsec_test_p1_imports";

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
	const enc = new TextEncoder();
	const key = await crypto.subtle.importKey(
		"raw",
		enc.encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
	return [...new Uint8Array(sig)]
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

function memoryKv() {
	const memory = new Map<string, string>();
	return {
		memory,
		kv: {
			put: async (key: string, value: string) => {
				memory.set(key, value);
			},
			get: async (key: string) => memory.get(key) ?? null,
			delete: async (key: string) => {
				memory.delete(key);
			},
		} as KVNamespace,
	};
}

async function postCompleted(opts: {
	env: Partial<Env>;
	eventId: string;
	session: Record<string, unknown>;
}): Promise<Response> {
	const payload = JSON.stringify({
		id: opts.eventId,
		type: "checkout.session.completed",
		data: { object: opts.session },
	});
	const t = Math.floor(Date.now() / 1000);
	const v1 = await hmacSha256Hex(SECRET, `${t}.${payload}`);
	const request = new Request("https://cloud.test/api/stripe-webhook", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			"stripe-signature": `t=${t},v1=${v1}`,
		},
		body: payload,
	});
	return handleStripeWebhook(request, {
		STRIPE_WEBHOOK_SECRET: SECRET,
		...opts.env,
	} as Env);
}

describe("stripe webhook one-time payment imports (P1 regression)", () => {
	it("tip: writes TIP_KV via normalizeTipEmail + writeTip", async () => {
		const tip = memoryKv();
		const res = await postCompleted({
			env: { TIP_KV: tip.kv },
			eventId: "evt_tip_1",
			session: {
				id: "cs_tip_1",
				mode: "payment",
				payment_status: "paid",
				customer_details: { email: "  Tipper@Example.COM " },
				metadata: { product: "tip" },
			},
		});
		assert.equal(res.status, 200);
		const body = (await res.json()) as { stored?: boolean; product?: string };
		assert.equal(body.stored, true);
		assert.equal(body.product, "tip");
		const raw = tip.memory.get("tip:tipper@example.com");
		assert.ok(raw, "tip record written under normalized email");
		const rec = JSON.parse(raw) as {
			tipped?: boolean;
			tipCount?: number;
			receiptId?: string;
		};
		assert.equal(rec.tipped, true);
		assert.equal(rec.tipCount, 1);
		assert.equal(rec.receiptId, "cs_tip_1");
	});

	it("sanctuary: writes SANCTUARY_KV via normalizeSanctuaryEmail + writeSanctuary", async () => {
		const sanctuary = memoryKv();
		const res = await postCompleted({
			env: { SANCTUARY_KV: sanctuary.kv },
			eventId: "evt_sanctuary_1",
			session: {
				id: "cs_sanctuary_1",
				mode: "payment",
				payment_status: "paid",
				customer_email: "Seeker@Example.com",
				metadata: { product: "sanctuary" },
			},
		});
		assert.equal(res.status, 200);
		const body = (await res.json()) as { stored?: boolean; product?: string };
		assert.equal(body.stored, true);
		assert.equal(body.product, "sanctuary");
		const raw = sanctuary.memory.get("sanctuary:seeker@example.com");
		assert.ok(raw, "sanctuary record written under normalized email");
		const rec = JSON.parse(raw) as {
			unlocked?: boolean;
			receiptId?: string;
			itemId?: string;
		};
		assert.equal(rec.unlocked, true);
		assert.equal(rec.receiptId, "cs_sanctuary_1");
		assert.equal(rec.itemId, "yin-sanctuary-lifetime");
	});

	it("companion-addon: writes SANCTUARY_KV via writeCompanionAddon", async () => {
		const sanctuary = memoryKv();
		const res = await postCompleted({
			env: { SANCTUARY_KV: sanctuary.kv },
			eventId: "evt_companion_1",
			session: {
				id: "cs_companion_1",
				mode: "payment",
				payment_status: "paid",
				customer_details: { email: "Companion@Example.com" },
				metadata: { product: "companion-addon" },
			},
		});
		assert.equal(res.status, 200);
		const body = (await res.json()) as { stored?: boolean; product?: string };
		assert.equal(body.stored, true);
		assert.equal(body.product, "companion-addon");
		const raw = sanctuary.memory.get("companion-addon:companion@example.com");
		assert.ok(raw, "companion add-on record written under normalized email");
		const rec = JSON.parse(raw) as {
			unlocked?: boolean;
			receiptId?: string;
			itemId?: string;
		};
		assert.equal(rec.unlocked, true);
		assert.equal(rec.receiptId, "cs_companion_1");
		assert.equal(rec.itemId, "companion.addon.lifetime");
		assert.equal(sanctuary.memory.has("sanctuary:companion@example.com"), false);
	});
});
