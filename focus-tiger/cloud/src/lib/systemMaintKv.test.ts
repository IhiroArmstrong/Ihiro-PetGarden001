import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	parseSystemMaintRecord,
	systemMaintRecordKey,
	writeSystemMaint,
	readLatestSystemMaint,
} from "./systemMaintKv.ts";

class MemoryKv {
	store = new Map<string, string>();
	async get(key: string): Promise<string | null> {
		return this.store.has(key) ? this.store.get(key)! : null;
	}
	async put(key: string, value: string): Promise<void> {
		this.store.set(key, value);
	}
}

const sample = {
	schemaVersion: 1,
	id: "quiet-hour-2026-12",
	publishedAt: "2026-12-09T00:00:00.000Z",
	important: true,
	locales: {
		en: {
			subject: "Quiet hour",
			text: "A short note about an upcoming quiet hour.",
		},
	},
};

describe("systemMaintKv", () => {
	it("parses and round-trips records", () => {
		const parsed = parseSystemMaintRecord(JSON.stringify(sample));
		assert.ok(parsed);
		assert.equal(parsed.id, sample.id);
		assert.equal(parsed.important, true);
		assert.equal(parsed.locales.en.text, sample.locales.en.text);
	});

	it("writeSystemMaint updates latest pointer", async () => {
		const kv = new MemoryKv();
		const parsed = parseSystemMaintRecord(JSON.stringify(sample));
		assert.ok(parsed);
		await writeSystemMaint({ kv: kv as unknown as KVNamespace, record: parsed });
		const latest = await readLatestSystemMaint(kv as unknown as KVNamespace);
		assert.ok(latest);
		assert.equal(latest.id, sample.id);
		assert.equal(systemMaintRecordKey(sample.id).startsWith("system-maint:v1:"), true);
	});
});