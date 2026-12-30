import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, it } from "node:test";
import type { KVNamespace } from "@cloudflare/workers-types";
import {
	CUSTOM_RITUAL_SHARE_TTL_SECONDS,
	customRitualShareKvKey,
	hashEditToken,
} from "../lib/customRitualShareKv.ts";
import { __resetRateLimitForTests } from "../middleware/rateLimit.ts";
import type { Env } from "../types.ts";
import {
	CUSTOM_RITUAL_SHARE_MAX_BODY_BYTES,
	handleCustomRitualShare,
	OFFICIAL_AMBIENT_SOUND_IDS,
} from "./customRitualShare.ts";

const here = dirname(fileURLToPath(import.meta.url));

type PutMeta = { expirationTtl?: number };

function mockKv(): KVNamespace & { meta: Map<string, PutMeta> } {
	const memory = new Map<string, string>();
	const meta = new Map<string, PutMeta>();
	return {
		meta,
		put: async (key: string, value: string, options?: { expirationTtl?: number }) => {
			memory.set(key, value);
			meta.set(key, { expirationTtl: options?.expirationTtl });
		},
		get: async (key: string) => memory.get(key) ?? null,
		delete: async (key: string) => {
			memory.delete(key);
			meta.delete(key);
		},
		list: async (opts: { prefix?: string }) => {
			const prefix = opts.prefix ?? "";
			const names = [...memory.keys()].filter((k) => k.startsWith(prefix)).sort();
			return {
				keys: names.map((name) => ({ name })),
				list_complete: true,
				cursor: "",
			};
		},
	} as KVNamespace & { meta: Map<string, PutMeta> };
}

function envFor(kv: KVNamespace): Env {
	return { CUSTOM_RITUAL_SHARE_KV: kv } as Env;
}

function validShare(
	overrides: Record<string, unknown> = {},
): Record<string, unknown> {
	const ritualOverrides =
		overrides.ritual && typeof overrides.ritual === "object"
			? (overrides.ritual as Record<string, unknown>)
			: {};
	const { ritual: _ignored, ...rest } = overrides;
	return {
		kind: "custom-ritual-share",
		shareVersion: 1,
		ritual: {
			schemaVersion: 1,
			title: "Evening close",
			locale: "en",
			ambientSoundId: "box-breathing-cadence",
			steps: [
				{ kind: "bell", role: "open" },
				{
					kind: "breath",
					inhaleSec: 4,
					holdSec: 0,
					exhaleSec: 6,
					waitSec: 0,
					rounds: 6,
				},
			],
			...ritualOverrides,
		},
		...rest,
	};
}

function postReq(
	body: unknown,
	ip = "203.0.113.10",
	extraHeaders: Record<string, string> = {},
): Request {
	const text = typeof body === "string" ? body : JSON.stringify(body);
	return new Request("https://example.test/api/custom-ritual-shares", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			"cf-connecting-ip": ip,
			...extraHeaders,
		},
		body: text,
	});
}

function itemReq(
	method: string,
	id: string,
	opts: { body?: unknown; ip?: string } = {},
): Request {
	return new Request(`https://example.test/api/custom-ritual-shares/${id}`, {
		method,
		headers: {
			"content-type": "application/json",
			"cf-connecting-ip": opts.ip ?? "203.0.113.11",
		},
		body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
	});
}

beforeEach(() => {
	__resetRateLimitForTests();
});

describe("customRitualShare routes", () => {
	it("POST stores allowlisted JSON, returns base62 id + editToken, hashes token in KV", async () => {
		const kv = mockKv();
		const res = await handleCustomRitualShare(postReq(validShare()), envFor(kv));
		assert.equal(res.status, 200);
		const body = (await res.json()) as {
			id: string;
			editToken: string;
			kind: string;
			shareVersion: number;
			ritual: { ambientSoundId: string | null; title: string };
		};
		assert.match(body.id, /^[0-9A-Za-z]{10,}$/);
		assert.ok(body.id.length >= 10);
		assert.match(body.editToken, /^[0-9A-Za-z]{10,}$/);
		assert.equal(body.kind, "custom-ritual-share");
		assert.equal(body.shareVersion, 1);
		assert.equal(body.ritual.title, "Evening close");
		assert.equal(body.ritual.ambientSoundId, "box-breathing-cadence");

		const storedRaw = await kv.get(customRitualShareKvKey(body.id));
		assert.ok(storedRaw);
		const stored = JSON.parse(storedRaw) as {
			editTokenHash: string;
			editToken?: string;
			payload: { ritual: { id?: string; origin?: string } };
		};
		assert.equal(stored.editToken, undefined);
		assert.notEqual(stored.editTokenHash, body.editToken);
		assert.equal(stored.editTokenHash, await hashEditToken(body.editToken));
		assert.equal(stored.payload.ritual.id, undefined);
		assert.equal(stored.payload.ritual.origin, undefined);
		assert.equal(
			kv.meta.get(customRitualShareKvKey(body.id))?.expirationTtl,
			CUSTOM_RITUAL_SHARE_TTL_SECONDS,
		);
	});

	it("GET returns clean JSON, refreshes 90-day TTL, and DELETE removes the row", async () => {
		const kv = mockKv();
		const created = await handleCustomRitualShare(
			postReq(validShare(), "203.0.113.20"),
			envFor(kv),
		);
		const createdBody = (await created.json()) as {
			id: string;
			editToken: string;
		};

		const getRes = await handleCustomRitualShare(
			itemReq("GET", createdBody.id, { ip: "203.0.113.21" }),
			envFor(kv),
		);
		assert.equal(getRes.status, 200);
		const got = (await getRes.json()) as {
			kind: string;
			editTokenHash?: string;
			ritual: { title: string };
		};
		assert.equal(got.kind, "custom-ritual-share");
		assert.equal(got.ritual.title, "Evening close");
		assert.equal(got.editTokenHash, undefined);
		assert.equal(
			kv.meta.get(customRitualShareKvKey(createdBody.id))?.expirationTtl,
			CUSTOM_RITUAL_SHARE_TTL_SECONDS,
		);

		const delRes = await handleCustomRitualShare(
			itemReq("DELETE", createdBody.id, {
				body: { editToken: createdBody.editToken },
				ip: "203.0.113.22",
			}),
			envFor(kv),
		);
		assert.equal(delRes.status, 200);
		assert.equal(await kv.get(customRitualShareKvKey(createdBody.id)), null);

		const missing = await handleCustomRitualShare(
			itemReq("GET", createdBody.id, { ip: "203.0.113.23" }),
			envFor(kv),
		);
		assert.equal(missing.status, 404);
	});

	it("rejects bodies over 8 KB", async () => {
		const kv = mockKv();
		const big = "x".repeat(CUSTOM_RITUAL_SHARE_MAX_BODY_BYTES + 1);
		const res = await handleCustomRitualShare(postReq(big), envFor(kv));
		assert.equal(res.status, 413);
	});

	it("rejects audio bytes and data:audio/ payloads", async () => {
		const kv = mockKv();
		const withBytes = validShare({
			ritual: { audioBytes: "AAAA" },
		});
		const bytesRes = await handleCustomRitualShare(postReq(withBytes), envFor(kv));
		assert.equal(bytesRes.status, 400);
		const err = (await bytesRes.json()) as { error: string };
		assert.equal(err.error, "audio_bytes_rejected");

		const withData = validShare({
			ritual: { clip: "data:audio/mpeg;base64,AAAA" },
		});
		const dataRes = await handleCustomRitualShare(
			postReq(withData, "203.0.113.30"),
			envFor(kv),
		);
		assert.equal(dataRes.status, 400);
	});

	it("strips user-* and unknown ambientSoundId to null", async () => {
		const kv = mockKv();
		const userRes = await handleCustomRitualShare(
			postReq(validShare({ ritual: { ambientSoundId: "user-abc" } })),
			envFor(kv),
		);
		assert.equal(userRes.status, 200);
		const userBody = (await userRes.json()) as {
			ritual: { ambientSoundId: string | null };
		};
		assert.equal(userBody.ritual.ambientSoundId, null);

		const unknownRes = await handleCustomRitualShare(
			postReq(
				validShare({ ritual: { ambientSoundId: "not-a-track" } }),
				"203.0.113.31",
			),
			envFor(kv),
		);
		assert.equal(unknownRes.status, 200);
		const unknownBody = (await unknownRes.json()) as {
			ritual: { ambientSoundId: string | null };
		};
		assert.equal(unknownBody.ritual.ambientSoundId, null);
	});

	it("rejects ritual recipe moments.* payloads", async () => {
		const kv = mockKv();
		const res = await handleCustomRitualShare(
			postReq({
				kind: "custom-ritual-share",
				shareVersion: 1,
				moments: { arrive: { durationSec: 30 } },
				ritual: {
					schemaVersion: 1,
					title: "Recipe",
					locale: "en",
					ambientSoundId: null,
					steps: [{ kind: "bell", role: "open" }],
				},
			}),
			envFor(kv),
		);
		assert.equal(res.status, 400);
		const err = (await res.json()) as { error: string };
		assert.equal(err.error, "recipe_shape_rejected");
	});

	it("strips unknown fields including id/origin/timestamps", async () => {
		const kv = mockKv();
		const res = await handleCustomRitualShare(
			postReq(
				validShare({
					extra: "nope",
					ritual: {
						id: "crt_keep_me",
						origin: "user",
						createdAt: "2020-01-01T00:00:00.000Z",
						updatedAt: "2020-01-01T00:00:00.000Z",
						mystery: 1,
						steps: [
							{
								kind: "bell",
								role: "open",
								secret: "drop",
							},
						],
					},
				}),
			),
			envFor(kv),
		);
		assert.equal(res.status, 200);
		const body = (await res.json()) as {
			id: string;
			extra?: unknown;
			ritual: Record<string, unknown>;
		};
		assert.equal(body.extra, undefined);
		assert.equal(body.ritual.id, undefined);
		assert.equal(body.ritual.origin, undefined);
		assert.equal(body.ritual.createdAt, undefined);
		assert.equal(body.ritual.updatedAt, undefined);
		assert.equal(body.ritual.mystery, undefined);
		const stored = JSON.parse(
			(await kv.get(customRitualShareKvKey(body.id))) as string,
		) as { payload: { extra?: unknown; ritual: { mystery?: unknown; steps: object[] } } };
		assert.equal(stored.payload.extra, undefined);
		assert.equal(stored.payload.ritual.mystery, undefined);
		assert.equal(
			JSON.stringify(stored.payload.ritual.steps[0]).includes("secret"),
			false,
		);
	});

	it("rejects a wrong editToken with 403", async () => {
		const kv = mockKv();
		const created = await handleCustomRitualShare(postReq(validShare()), envFor(kv));
		const createdBody = (await created.json()) as { id: string };
		const res = await handleCustomRitualShare(
			itemReq("DELETE", createdBody.id, {
				body: { editToken: "not-the-token-xxxxxxxxxx" },
			}),
			envFor(kv),
		);
		assert.equal(res.status, 403);
		assert.ok(await kv.get(customRitualShareKvKey(createdBody.id)));
	});

	it("returns 404 for a missing share id", async () => {
		const kv = mockKv();
		const res = await handleCustomRitualShare(
			itemReq("GET", "abcdefghij"),
			envFor(kv),
		);
		assert.equal(res.status, 404);
	});

	it("returns 429 after POST 10/min/IP and GET 60/min/IP", async () => {
		const kv = mockKv();
		const env = envFor(kv);
		let last = 200;
		for (let i = 0; i < 11; i += 1) {
			const res = await handleCustomRitualShare(
				postReq(validShare(), "198.51.100.8"),
				env,
			);
			last = res.status;
		}
		assert.equal(last, 429);

		let getLast = 200;
		for (let i = 0; i < 61; i += 1) {
			const res = await handleCustomRitualShare(
				itemReq("GET", "abcdefghij", { ip: "198.51.100.9" }),
				env,
			);
			getLast = res.status;
		}
		assert.equal(getLast, 429);
	});

	it("Worker official ambient ids match App AMBIENT_TRACKS", () => {
		const src = readFileSync(
			join(here, "../../../src/audio/AmbientSoundscapeController.js"),
			"utf8",
		);
		const constMap = Object.fromEntries(
			[...src.matchAll(/export const (AMBIENT_TRACK_[A-Z0-9_]+) = '([^']+)'/g)].map(
				(match) => [match[1], match[2]],
			),
		);
		const start = src.indexOf("export const AMBIENT_TRACKS = [");
		const end = src.indexOf("\n];", start);
		assert.ok(start >= 0 && end > start);
		const block = src.slice(start, end);
		const appIds = [...block.matchAll(/id: (AMBIENT_TRACK_[A-Z0-9_]+)/g)].map(
			(match) => constMap[match[1]],
		);
		assert.deepEqual(
			[...OFFICIAL_AMBIENT_SOUND_IDS].sort(),
			[...appIds].sort(),
		);
		assert.equal(appIds.includes("off"), false);
	});
});
