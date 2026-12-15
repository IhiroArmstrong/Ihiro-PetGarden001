import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { upsertNewsletterSubscriber } from "../lib/newsletterKv.ts";
import { handlePublishNewsletterDigest } from "./publishNewsletterDigest.ts";
import { handleGetNewsletterDigestLatest } from "./getNewsletterDigestLatest.ts";
import type { Env } from "../types.ts";

class MemoryKv {
	store = new Map<string, string>();
	async get(key: string): Promise<string | null> {
		return this.store.has(key) ? this.store.get(key)! : null;
	}
	async put(key: string, value: string): Promise<void> {
		this.store.set(key, value);
	}
	async delete(key: string): Promise<void> {
		this.store.delete(key);
	}
	async list(opts: { prefix: string; cursor?: string }) {
		const names = [...this.store.keys()]
			.filter((k) => k.startsWith(opts.prefix))
			.sort()
			.map((name) => ({ name }));
		return { keys: names, list_complete: true, cursor: "" };
	}
}

function envWithKv(kv: MemoryKv): Env {
	return {
		TIP_KV: kv as unknown as KVNamespace,
		SANCTUARY_KV: kv as unknown as KVNamespace,
		MEMBERSHIP_KV: kv as unknown as KVNamespace,
		OTP_KV: kv as unknown as KVNamespace,
		PRACTICE_BACKUP_KV: kv as unknown as KVNamespace,
		NEWSLETTER_KV: kv as unknown as KVNamespace,
		RESEND_API_KEY: "re_test",
		NEWSLETTER_FROM: "Yin <hello@twinsology.com>",
		NEWSLETTER_DIGEST_PUBLISH_SECRET: "ops-secret",
	};
}

const ctx = { waitUntil() {} } as unknown as ExecutionContext;

const sampleBody = {
	id: "2026-12-release",
	locales: {
		en: {
			subject: "A small update landed",
			text: "Hello.\n\nNotes when you are curious.",
		},
	},
};

describe("newsletter digest routes", () => {
	it("publish requires Bearer secret", async () => {
		const kv = new MemoryKv();
		const res = await handlePublishNewsletterDigest(
			new Request(
				"https://focus-tiger-cloud.ihiro.workers.dev/api/newsletter/digest/publish",
				{
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify(sampleBody),
				},
			),
			envWithKv(kv),
			ctx,
		);
		assert.equal(res.status, 401);
	});

	it("publish stores digest and GET latest returns it", async () => {
		const kv = new MemoryKv();
		await upsertNewsletterSubscriber({
			kv: kv as unknown as KVNamespace,
			email: "reader@example.com",
			locale: "en",
		});
		let sends = 0;
		const pub = await handlePublishNewsletterDigest(
			new Request(
				"https://focus-tiger-cloud.ihiro.workers.dev/api/newsletter/digest/publish",
				{
					method: "POST",
					headers: {
						"content-type": "application/json",
						authorization: "Bearer ops-secret",
					},
					body: JSON.stringify(sampleBody),
				},
			),
			envWithKv(kv),
			ctx,
			{
				sendBatch: async () => {
					sends += 1;
					return { attempted: 1, sent: 1, failed: 0 };
				},
			},
		);
		assert.equal(pub.status, 200);
		assert.equal(sends, 1);
		const latest = await handleGetNewsletterDigestLatest(
			new Request(
				"https://focus-tiger-cloud.ihiro.workers.dev/api/newsletter/digest/latest?locale=en",
			),
			envWithKv(kv),
		);
		const body = (await latest.json()) as {
			digest?: { id?: string; preview?: string };
		};
		assert.equal(body.digest?.id, "2026-12-release");
		assert.match(body.digest?.preview || "", /Notes when you are curious/);
	});

	it("second publish same month returns 429", async () => {
		const kv = new MemoryKv();
		const headers = {
			"content-type": "application/json",
			authorization: "Bearer ops-secret",
		};
		const url =
			"https://focus-tiger-cloud.ihiro.workers.dev/api/newsletter/digest/publish";
		const first = await handlePublishNewsletterDigest(
			new Request(url, {
				method: "POST",
				headers,
				body: JSON.stringify(sampleBody),
			}),
			envWithKv(kv),
			ctx,
			{
				sendBatch: async () => ({ attempted: 0, sent: 0, failed: 0 }),
			},
		);
		assert.equal(first.status, 200);
		const second = await handlePublishNewsletterDigest(
			new Request(url, {
				method: "POST",
				headers,
				body: JSON.stringify({ ...sampleBody, id: "second-try" }),
			}),
			envWithKv(kv),
			ctx,
			{
				sendBatch: async () => ({ attempted: 0, sent: 0, failed: 0 }),
			},
		);
		assert.equal(second.status, 429);
	});
});