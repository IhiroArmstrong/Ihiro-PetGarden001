/**
 * Regression guard: custom-ritual share Worker route resilience.
 * KV failures -> controlled 503 (never an unhandled throw / bare 500 with
 * internal text); corrupted stored records -> controlled 404; malformed
 * bodies and invalid steps -> controlled 4xx; prototype keys stripped.
 */

import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import type { KVNamespace } from "@cloudflare/workers-types";
import { customRitualShareKvKey } from "../lib/customRitualShareKv.ts";
import { __resetRateLimitForTests } from "../middleware/rateLimit.ts";
import type { Env } from "../types.ts";
import { handleCustomRitualShare } from "./customRitualShare.ts";

type KvOpts = { getThrows?: boolean; putThrows?: boolean; deleteThrows?: boolean };

const INTERNAL = "KV internal failure 10.0.0.1 admin@example.com secret-stack";

function mockKv(opts: KvOpts = {}) {
	const memory = new Map<string, string>();
	const kv = {
		memory,
		opts,
		put: async (key: string, value: string) => {
			if (kv.opts.putThrows) throw new Error(INTERNAL);
			memory.set(key, value);
		},
		get: async (key: string) => {
			if (kv.opts.getThrows) throw new Error(INTERNAL);
			return memory.get(key) ?? null;
		},
		delete: async (key: string) => {
			if (kv.opts.deleteThrows) throw new Error(INTERNAL);
			memory.delete(key);
		},
	};
	return kv;
}

function envFor(kv: unknown): Env {
	return { CUSTOM_RITUAL_SHARE_KV: kv } as Env;
}

function validShare(ritualOverrides: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		kind: "custom-ritual-share",
		shareVersion: 1,
		ritual: {
			schemaVersion: 1,
			title: "Evening close",
			locale: "en",
			ambientSoundId: "rain",
			steps: [
				{ kind: "bell", role: "open" },
				{ kind: "silence", durationSec: 60 },
			],
			...ritualOverrides,
		},
	};
}

async function call(request: Request, env: Env) {
	let response: Response;
	try {
		response = await handleCustomRitualShare(request, env);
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
	return { status: response.status, body, text };
}

function post(body: unknown): Request {
	return new Request("https://api.example/api/custom-ritual-shares", {
		method: "POST",
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
}

async function createShare(kv: ReturnType<typeof mockKv>) {
	const res = await call(post(validShare()), envFor(kv));
	assert.equal(res.status, 200, res.text);
	return res.body as { id: string; editToken: string };
}

function assertNoInternalLeak(text: string) {
	assert.ok(!text.includes("10.0.0.1"), text);
	assert.ok(!text.includes("admin@example.com"), text);
	assert.ok(!text.includes("secret-stack"), text);
	assert.ok(!text.includes("KV internal"), text);
}

beforeEach(() => {
	__resetRateLimitForTests();
});

describe("custom ritual share cloud resilience", () => {
	it("POST: KV put failure returns controlled 503 share_unavailable without internal text", async () => {
		const kv = mockKv({ putThrows: true });
		const res = await call(post(validShare()), envFor(kv));
		assert.equal(res.status, 503);
		assert.equal(res.body.error, "share_unavailable");
		assertNoInternalLeak(res.text);
		assert.equal(kv.memory.size, 0);
	});

	it("GET: KV get failure returns controlled 503 share_unavailable without internal text", async () => {
		const kv = mockKv();
		const { id } = await createShare(kv);
		kv.opts.getThrows = true;
		const res = await call(new Request(`https://api.example/api/custom-ritual-shares/${id}`), envFor(kv));
		assert.equal(res.status, 503);
		assert.equal(res.body.error, "share_unavailable");
		assertNoInternalLeak(res.text);
	});

	it("GET: TTL touch failure still serves the share", async () => {
		const kv = mockKv();
		const { id } = await createShare(kv);
		kv.opts.putThrows = true;
		const res = await call(new Request(`https://api.example/api/custom-ritual-shares/${id}`), envFor(kv));
		assert.equal(res.status, 200);
		assert.equal(res.body.ritual.title, "Evening close");
		assert.equal(res.body.editToken, undefined);
	});

	it("DELETE: KV get/delete failures return controlled 503 and keep the record", async () => {
		const kv = mockKv();
		const { id, editToken } = await createShare(kv);
		const del = () =>
			new Request(`https://api.example/api/custom-ritual-shares/${id}`, {
				method: "DELETE",
				body: JSON.stringify({ editToken }),
			});
		kv.opts.getThrows = true;
		let res = await call(del(), envFor(kv));
		assert.equal(res.status, 503);
		assert.equal(res.body.error, "share_unavailable");
		assertNoInternalLeak(res.text);
		kv.opts.getThrows = false;
		kv.opts.deleteThrows = true;
		res = await call(del(), envFor(kv));
		assert.equal(res.status, 503);
		assert.equal(res.body.error, "share_unavailable");
		assertNoInternalLeak(res.text);
		assert.equal(kv.memory.size, 1);
	});

	it("GET: unparsable stored records return controlled 404; malformed stored ritual never throws or leaks record secrets", async () => {
		const id = "abcdefghij12";
		const base = { v: 1, editTokenHash: "a".repeat(64), createdAt: "2026-12-26T00:00:00.000Z" };
		for (const raw of ["{not json", "null", "[]", JSON.stringify({ ...base, editTokenHash: 5 })]) {
			const kv = mockKv();
			kv.memory.set(customRitualShareKvKey(id), raw);
			const res = await call(new Request(`https://api.example/api/custom-ritual-shares/${id}`), envFor(kv));
			assert.equal(res.status, 404, res.text);
			assert.equal(res.body.error, "not_found");
		}
		const malformed: Record<string, unknown>[] = [
			[],
			{ schemaVersion: 1, title: 5, locale: "zz", steps: "nope" },
			{ schemaVersion: 1 },
		];
		for (const ritual of malformed) {
			const kv = mockKv();
			kv.memory.set(
				customRitualShareKvKey(id),
				JSON.stringify({ ...base, payload: { kind: "custom-ritual-share", shareVersion: 1, ritual } }),
			);
			const res = await call(new Request(`https://api.example/api/custom-ritual-shares/${id}`), envFor(kv));
			assert.ok(res.status === 200 || res.status === 404, res.text);
			assert.ok(!res.text.includes("a".repeat(64)), res.text);
			assert.ok(!res.text.includes("editTokenHash"), res.text);
		}
	});

	it("GET: stored extra fields and editTokenHash are never served", async () => {
		const id = "abcdefghij12";
		const kv = mockKv();
		kv.memory.set(
			customRitualShareKvKey(id),
			JSON.stringify({
				v: 1,
				editTokenHash: "b".repeat(64),
				createdAt: "2026-12-26T00:00:00.000Z",
				payload: {
					kind: "custom-ritual-share",
					shareVersion: 1,
					ritual: {
						schemaVersion: 1,
						title: "Stored",
						locale: "ja",
						ambientSoundId: "rain",
						steps: [{ kind: "bell", role: "open" }],
						ownerEmail: "owner@example.com",
					},
				},
			}),
		);
		const res = await call(new Request(`https://api.example/api/custom-ritual-shares/${id}`), envFor(kv));
		assert.equal(res.status, 200, res.text);
		assert.deepEqual(Object.keys(res.body).sort(), ["kind", "ritual", "shareVersion"]);
		assert.deepEqual(Object.keys(res.body.ritual).sort(), ["ambientSoundId", "locale", "schemaVersion", "steps", "title"]);
		assert.ok(!res.text.includes("owner@example.com"));
		assert.ok(!res.text.includes("b".repeat(64)));
	});

	it("POST: malformed, empty, non-object and oversized bodies return controlled 4xx", async () => {
		const cases: Array<[string, string, number]> = [
			["empty", "", 400],
			["whitespace", "   ", 400],
			["truncated", '{"kind":', 400],
			["array", "[]", 400],
			["null", "null", 400],
			["string", '"abc"', 400],
			["oversized", JSON.stringify(validShare({ title: "x".repeat(9000) })), 413],
		];
		for (const [name, body, status] of cases) {
			const kv = mockKv();
			const res = await call(post(body), envFor(kv));
			assert.equal(res.status, status, `${name}: ${res.text}`);
			assert.equal(typeof res.body.error, "string", name);
			assert.equal(kv.memory.size, 0, name);
		}
	});

	it("POST: invalid step arrays return controlled 400 invalid_steps", async () => {
		const cases: Record<string, unknown> = {
			zero: [],
			nonArray: { kind: "bell" },
			tooMany: Array.from({ length: 13 }, () => ({ kind: "bell", role: "open" })),
			nullStep: [null],
			unknownKind: [{ kind: "explode" }],
			emptyPrompt: [{ kind: "prompt", text: "  " }],
		};
		for (const [name, steps] of Object.entries(cases)) {
			const kv = mockKv();
			const res = await call(post(validShare({ steps })), envFor(kv));
			assert.equal(res.status, 400, `${name}: ${res.text}`);
			assert.ok(["invalid_steps", "invalid_step"].includes(res.body.error), `${name}: ${res.text}`);
			assert.equal(kv.memory.size, 0, name);
		}
	});

	it("POST: negative / NaN durations fall back to safe finite defaults; prototype keys are stripped", async () => {
		const kv = mockKv();
		const body = JSON.parse(
			'{"kind":"custom-ritual-share","shareVersion":1,"__proto__":{"polluted":"yes"},"ritual":{"schemaVersion":1,"title":"T","locale":"en","steps":[{"kind":"silence","durationSec":-5},{"kind":"silence","durationSec":"NaN"},{"kind":"bell","role":"open","__proto__":{"polluted":"yes"},"constructor":{"prototype":{}}}]}}',
		);
		const res = await call(post(body), envFor(kv));
		assert.equal(res.status, 200, res.text);
		assert.deepEqual(res.body.ritual.steps, [
			{ kind: "silence", durationSec: 60 },
			{ kind: "silence", durationSec: 60 },
			{ kind: "bell", role: "open" },
		]);
		assert.equal(({} as any).polluted, undefined);
		for (const raw of kv.memory.values()) {
			assert.ok(!raw.includes("polluted"));
		}
	});

	it("GET: malformed or unknown ids return 404 without touching KV errors", async () => {
		const kv = mockKv();
		for (const id of ["short", "bad$id$", "a".repeat(40), "%2e%2e"]) {
			const res = await call(new Request(`https://api.example/api/custom-ritual-shares/${id}`), envFor(kv));
			assert.equal(res.status, 404, id);
		}
		const missing = await call(new Request("https://api.example/api/custom-ritual-shares/abcdefghij12"), envFor(kv));
		assert.equal(missing.status, 404);
		assert.equal(missing.body.error, "not_found");
	});
});
