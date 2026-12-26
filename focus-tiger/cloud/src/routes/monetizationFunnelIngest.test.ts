import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { handleMonetizationFunnelIngest } from "./monetizationFunnelIngest.ts";
import type { Env } from "../types.ts";

const STEP_EVENTS = [
	"app_first_launch",
	"first_practice_complete",
	"local_ai_trial_used",
	"local_ai_trial_exhausted",
];

function mockEnv() {
	const memory = new Map<string, string>();
	const env = {
		TIP_KV: {
			put: async (key: string, value: string) => {
				memory.set(key, value);
			},
			get: async (key: string) => memory.get(key) ?? null,
		},
	} as unknown as Env;
	return { env, memory };
}

function post(body: unknown): Request {
	return new Request("https://example.test/api/monetization-funnel-ingest", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
}

describe("monetizationFunnelIngest steps 3–4", () => {
	it("accepts and stores the four step 3–4 events and bare count keys", async () => {
		const { env, memory } = mockEnv();
		const res = await handleMonetizationFunnelIngest(
			post({
				schemaVersion: 1,
				clientId: "anon-client-0001",
				consentedAt: "2026-12-26T02:00:00.000Z",
				uploadedAt: "2026-12-26T03:00:00.000Z",
				counts: {
					app_first_launch: 1,
					first_practice_complete: 1,
					local_ai_trial_used: 3,
					local_ai_trial_exhausted: 1,
					"support_cta:tea": 2,
				},
				events: STEP_EVENTS.map((name) => ({
					at: "2026-12-26T02:30:00.000Z",
					name,
					track: "tea",
					source: "fab",
					layout: "tea-first",
				})),
			}),
			env,
		);
		assert.equal(res.status, 200);
		const stored = JSON.parse(memory.get("funnel:v1:2026-12-26:anon-client-0001") ?? "{}");
		assert.deepEqual(stored.counts, {
			app_first_launch: 1,
			first_practice_complete: 1,
			local_ai_trial_used: 3,
			local_ai_trial_exhausted: 1,
			"support_cta:tea": 2,
		});
		assert.deepEqual(
			stored.events.map((e: { name: string }) => e.name),
			STEP_EVENTS,
		);
		for (const e of stored.events) {
			assert.equal(e.track, null);
			assert.equal(e.source, null);
			assert.equal(e.layout, null);
		}
	});

	it("rejects unknown events and dimensioned or unknown count keys", async () => {
		const { env, memory } = mockEnv();
		const res = await handleMonetizationFunnelIngest(
			post({
				schemaVersion: 1,
				clientId: "anon-client-0002",
				uploadedAt: "2026-12-26T03:00:00.000Z",
				counts: {
					"app_first_launch:tea": 1,
					"local_ai_trial_used:tea-first": 1,
					local_ai_trial_prompt: 1,
					"evil:tea": 1,
				},
				events: [
					{ at: "x", name: "local_ai_trial_prompt" },
					{ at: "x", name: "app_first_open" },
				],
			}),
			env,
		);
		assert.equal(res.status, 200);
		const stored = JSON.parse(memory.get("funnel:v1:2026-12-26:anon-client-0002") ?? "{}");
		assert.deepEqual(stored.counts, {});
		assert.deepEqual(stored.events, []);
	});

	it("still rejects a bad clientId", async () => {
		const { env } = mockEnv();
		const res = await handleMonetizationFunnelIngest(
			post({ schemaVersion: 1, clientId: "x", counts: {}, events: [] }),
			env,
		);
		assert.equal(res.status, 400);
	});
});
