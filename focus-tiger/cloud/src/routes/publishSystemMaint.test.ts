import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { handlePublishSystemMaint } from "./publishSystemMaint.ts";
import { handleGetSystemMaintLatest } from "./getSystemMaintLatest.ts";
import type { Env } from "../types.ts";

class MemoryKv {
	store = new Map<string, string>();
	async get(key: string): Promise<string | null> {
		return this.store.has(key) ? this.store.get(key)! : null;
	}
	async put(key: string, value: string): Promise<void> {
		this.store.set(key, value);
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
		SYSTEM_MAINT_PUBLISH_SECRET: "maint-ops-secret",
	};
}

const sampleBody = {
	id: "policy-note-2026",
	important: false,
	locales: {
		en: {
			subject: "Data note",
			text: "How we handle your data on this device.",
		},
	},
};

describe("system maint routes", () => {
	it("publish requires Bearer secret", async () => {
		const kv = new MemoryKv();
		const res = await handlePublishSystemMaint(
			new Request("https://cloud.test/api/system-maint/publish", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(sampleBody),
			}),
			envWithKv(kv),
		);
		assert.equal(res.status, 401);
	});

	it("publish stores note and GET latest returns it", async () => {
		const kv = new MemoryKv();
		const pub = await handlePublishSystemMaint(
			new Request("https://cloud.test/api/system-maint/publish", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					authorization: "Bearer maint-ops-secret",
				},
				body: JSON.stringify(sampleBody),
			}),
			envWithKv(kv),
		);
		assert.equal(pub.status, 200);
		const get = await handleGetSystemMaintLatest(
			new Request("https://cloud.test/api/system-maint/latest?locale=en"),
			envWithKv(kv),
		);
		assert.equal(get.status, 200);
		const body = (await get.json()) as {
			note?: { id?: string; text?: string; important?: boolean };
		};
		assert.equal(body.note?.id, sampleBody.id);
		assert.equal(body.note?.text, sampleBody.locales.en.text);
		assert.equal(body.note?.important, false);
	});
});