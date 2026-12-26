import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { handleMonetizationFunnelIngest } from "./monetizationFunnelIngest.ts";
import {
	handleCoPracticeResearchIngestDelete,
	handleCoPracticeResearchIngestPost,
} from "./coPracticeResearchIngest.ts";
import { register } from "node:module";

// ypePersonalizationIngest / ypePersonalizationDelete / t54ResearchIngest use
// extensionless relative imports (bundler resolution), which Node's test runner
// cannot resolve on Node >= 22.6; map them to ".ts" for this test only.
register(
	"data:text/javascript," +
		encodeURIComponent("export async function resolve(specifier, context, nextResolve) {\n  try {\n    return await nextResolve(specifier, context);\n  } catch (err) {\n    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\\.[a-z]+$/.test(specifier)) {\n      return nextResolve(specifier + '.ts', context);\n    }\n    throw err;\n  }\n}"),
	import.meta.url,
);
const { handleYpePersonalizationIngest } = await import("./ypePersonalizationIngest.ts");
const { handleYpePersonalizationDelete } = await import("./ypePersonalizationDelete.ts");
const { handleT54ResearchIngest } = await import("./t54ResearchIngest.ts");
import type { Env } from "../types.ts";

const here = dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(
	readFileSync(
		join(here, "../../../docs/research/research-payload.v1.golden.json"),
		"utf8",
	),
) as Record<string, unknown>;

type KvOpts = {
	seed?: Record<string, string>;
	throwGet?: boolean;
	throwPut?: boolean;
	throwDelete?: boolean;
	throwList?: boolean;
};

function mockKv(opts: KvOpts = {}) {
	const memory = new Map<string, string>(Object.entries(opts.seed ?? {}));
	const kv = {
		get: async (key: string) => {
			if (opts.throwGet) throw new Error(`KV GET failed for key ${key} secret-internal`);
			return memory.get(key) ?? null;
		},
		put: async (key: string, value: string) => {
			if (opts.throwPut) throw new Error(`KV PUT failed for key ${key} secret-internal`);
			memory.set(key, value);
		},
		delete: async (key: string) => {
			if (opts.throwDelete) throw new Error(`KV DELETE failed for key ${key} secret-internal`);
			memory.delete(key);
		},
		list: async (o: { prefix?: string }) => {
			if (opts.throwList) throw new Error("KV LIST failed secret-internal");
			const prefix = o?.prefix ?? "";
			return {
				keys: [...memory.keys()]
					.filter((k) => k.startsWith(prefix))
					.sort()
					.map((name) => ({ name })),
				list_complete: true,
				cursor: "",
			};
		},
	};
	return { kv, memory };
}

function post(path: string, body: unknown): Request {
	return new Request(`https://example.test${path}`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
	return (await res.json()) as Record<string, unknown>;
}

/** Response text must never carry internal KV error text or a KV key. */
function assertNoInternalLeak(text: string, extra: string[] = []) {
	for (const needle of ["secret-internal", "KV GET", "KV PUT", "KV DELETE", "KV LIST", "RangeError", "Invalid time", ...extra]) {
		assert.equal(text.includes(needle), false, `leaked ${needle}: ${text}`);
	}
}

const SIGNALS = {
	practice_day_count_window: 3,
	focus_return_rate: 0.5,
	reflection_frequency: 0.2,
};

function ypeBody(extra: Record<string, unknown> = {}) {
	return {
		schemaVersion: 1,
		ypeProfileId: "profile-0001",
		uploadedAt: "2026-12-26T00:00:00.000Z",
		signals: SIGNALS,
		windowCompletionCount: 12,
		...extra,
	};
}

describe("YPE personalization ingest resilience", () => {
	it("stores a valid upload and issues a pack (unchanged happy path)", async () => {
		const { kv, memory } = mockKv();
		const res = await handleYpePersonalizationIngest(
			post("/api/ype-personalization-ingest", ypeBody()),
			{ YPE_PERSONALIZATION_KV: kv } as unknown as Env,
		);
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.ok, true);
		assert.equal(body.uploadedAt, "2026-12-26T00:00:00.000Z");
		const pack = body.pack as Record<string, unknown>;
		assert.equal(pack.issuedAt, "2026-12-26T00:00:00.000Z");
		assert.equal(pack.expiresAt, "2027-01-02T00:00:00.000Z");
		assert.equal(memory.size, 1);
	});

	it("falls back to the server clock for unparsable uploadedAt instead of 500", async () => {
		for (const bad of ["not-a-date", " ", "Infinity", "2026-13-45", "0000-00-00T00:00:00Z"]) {
			const { kv, memory } = mockKv();
			const before = Date.now();
			const res = await handleYpePersonalizationIngest(
				post("/api/ype-personalization-ingest", ypeBody({ uploadedAt: bad })),
				{ YPE_PERSONALIZATION_KV: kv } as unknown as Env,
			);
			assert.equal(res.status, 200, `uploadedAt=${JSON.stringify(bad)}`);
			const body = await readJson(res);
			assert.equal(body.ok, true);
			const pack = body.pack as Record<string, unknown>;
			const issued = new Date(String(pack.issuedAt)).getTime();
			assert.ok(issued >= before - 1000 && issued <= Date.now() + 1000);
			const stored = JSON.parse([...memory.values()][0] ?? "{}");
			assert.equal(Number.isNaN(new Date(stored.updatedAt).getTime()), false);
		}
	});

	it("falls back when uploadedAt is so far ahead that pack expiresAt overflows", async () => {
		for (const far of ["+275760-09-13T00:00:00.000Z", "275760-09-13"]) {
			const { kv } = mockKv();
			const res = await handleYpePersonalizationIngest(
				post("/api/ype-personalization-ingest", ypeBody({ uploadedAt: far })),
				{ YPE_PERSONALIZATION_KV: kv } as unknown as Env,
			);
			assert.equal(res.status, 200, far);
			const pack = (await readJson(res)).pack as Record<string, unknown>;
			assert.equal(Number.isNaN(new Date(String(pack.expiresAt)).getTime()), false);
		}
	});

	it("keeps a far-future but representable uploadedAt as sent", async () => {
		const { kv } = mockKv();
		const res = await handleYpePersonalizationIngest(
			post("/api/ype-personalization-ingest", ypeBody({ uploadedAt: "9999-12-31T23:59:59Z" })),
			{ YPE_PERSONALIZATION_KV: kv } as unknown as Env,
		);
		assert.equal(res.status, 200);
		const pack = (await readJson(res)).pack as Record<string, unknown>;
		assert.equal(pack.issuedAt, "9999-12-31T23:59:59.000Z");
	});

	it("returns controlled 400 for malformed, empty, and non-object bodies", async () => {
		for (const raw of ["{", "", "null", "[]", "42", '"str"']) {
			const { kv, memory } = mockKv();
			const res = await handleYpePersonalizationIngest(
				post("/api/ype-personalization-ingest", raw),
				{ YPE_PERSONALIZATION_KV: kv } as unknown as Env,
			);
			assert.equal(res.status, 400, raw);
			assert.equal(memory.size, 0);
		}
	});

	it("rejects bad schema, short profile id, bad signals, bad window", async () => {
		const cases: Array<[Record<string, unknown>, string]> = [
			[ypeBody({ schemaVersion: 2 }), "bad_schema"],
			[ypeBody({ ypeProfileId: "short" }), "bad_profile_id"],
			[ypeBody({ ypeProfileId: 12345678 }), "bad_profile_id"],
			[ypeBody({ signals: [] }), "bad_signals"],
			[ypeBody({ windowCompletionCount: "abc" }), "bad_window"],
			[ypeBody({ windowCompletionCount: -1 }), "bad_window"],
		];
		for (const [body, code] of cases) {
			const { kv, memory } = mockKv();
			const res = await handleYpePersonalizationIngest(
				post("/api/ype-personalization-ingest", body),
				{ YPE_PERSONALIZATION_KV: kv } as unknown as Env,
			);
			assert.equal(res.status, 400, code);
			assert.equal((await readJson(res)).error, code);
			assert.equal(memory.size, 0);
		}
	});

	it("returns 503 misconfigured when the KV binding is missing", async () => {
		const res = await handleYpePersonalizationIngest(
			post("/api/ype-personalization-ingest", ypeBody()),
			{} as Env,
		);
		assert.equal(res.status, 503);
		assert.equal((await readJson(res)).error, "misconfigured");
	});

	it("returns a controlled KV error without internal text when KV get/put throws", async () => {
		for (const opts of [{ throwGet: true }, { throwPut: true }]) {
			const { kv } = mockKv(opts);
			const res = await handleYpePersonalizationIngest(
				post("/api/ype-personalization-ingest", ypeBody()),
				{ YPE_PERSONALIZATION_KV: kv } as unknown as Env,
			);
			assert.equal(res.status, 500);
			const text = await res.text();
			assert.equal(JSON.parse(text).error, "kv_write_failed");
			assertNoInternalLeak(text, ["ype:v1:", "profile-0001"]);
		}
	});

	it("replaces a corrupted stored profile instead of failing", async () => {
		const { kv, memory } = mockKv({ seed: { "ype:v1:profile-0001": "{not json" } });
		const res = await handleYpePersonalizationIngest(
			post("/api/ype-personalization-ingest", ypeBody()),
			{ YPE_PERSONALIZATION_KV: kv } as unknown as Env,
		);
		assert.equal(res.status, 200);
		assert.equal(JSON.parse(memory.get("ype:v1:profile-0001") ?? "{}").ypeProfileId, "profile-0001");
	});

	it("ignores __proto__ / constructor keys and does not pollute Object.prototype", async () => {
		const { kv, memory } = mockKv();
		const raw = JSON.stringify(ypeBody()).replace(
			'"signals":{',
			'"__proto__":{"ypePolluted":1},"constructor":{"prototype":{"ypePolluted":1}},"signals":{"__proto__":{"ypePolluted":1},',
		);
		const res = await handleYpePersonalizationIngest(
			post("/api/ype-personalization-ingest", raw),
			{ YPE_PERSONALIZATION_KV: kv } as unknown as Env,
		);
		assert.equal(res.status, 200);
		assert.equal(({} as Record<string, unknown>).ypePolluted, undefined);
		const stored = [...memory.values()][0] ?? "";
		assert.equal(stored.includes("__proto__"), false);
		assert.equal(stored.includes("ypePolluted"), false);
	});
});

describe("YPE personalization delete resilience", () => {
	const del = (body: unknown) => post("/api/ype-personalization-delete", body);

	it("deletes an existing profile and is idempotent on repeat", async () => {
		const { kv, memory } = mockKv({ seed: { "ype:v1:profile-0001": "garbage-corrupt" } });
		const env = { YPE_PERSONALIZATION_KV: kv } as unknown as Env;
		const first = await handleYpePersonalizationDelete(del({ schemaVersion: 1, ypeProfileId: "profile-0001" }), env);
		assert.equal(first.status, 200);
		assert.deepEqual(await readJson(first), { ok: true, deleted: true });
		assert.equal(memory.size, 0);
		const second = await handleYpePersonalizationDelete(del({ schemaVersion: 1, ypeProfileId: "profile-0001" }), env);
		assert.equal(second.status, 200);
		assert.deepEqual(await readJson(second), { ok: true, deleted: false });
	});

	it("rejects invalid ids without echoing them", async () => {
		for (const id of ["", "short", 123456789, null, { x: 1 }]) {
			const { kv } = mockKv();
			const res = await handleYpePersonalizationDelete(
				del({ schemaVersion: 1, ypeProfileId: id }),
				{ YPE_PERSONALIZATION_KV: kv } as unknown as Env,
			);
			assert.equal(res.status, 400);
			const text = await res.text();
			assert.equal(JSON.parse(text).error, "bad_profile_id");
			assert.equal(text.includes("123456789"), false);
		}
	});

	it("returns controlled 400 for malformed and non-object bodies", async () => {
		for (const raw of ["{", "", "null", "[]"]) {
			const { kv } = mockKv();
			const res = await handleYpePersonalizationDelete(del(raw), { YPE_PERSONALIZATION_KV: kv } as unknown as Env);
			assert.equal(res.status, 400, raw);
		}
	});

	it("returns 503 when unbound and controlled errors when KV get/delete throws", async () => {
		const unbound = await handleYpePersonalizationDelete(
			del({ schemaVersion: 1, ypeProfileId: "profile-0001" }),
			{} as Env,
		);
		assert.equal(unbound.status, 503);
		for (const opts of [{ throwGet: true }, { throwDelete: true }]) {
			const { kv } = mockKv({ seed: { "ype:v1:profile-0001": "x" }, ...opts });
			const res = await handleYpePersonalizationDelete(
				del({ schemaVersion: 1, ypeProfileId: "profile-0001" }),
				{ YPE_PERSONALIZATION_KV: kv } as unknown as Env,
			);
			assert.equal(res.status, 500);
			const text = await res.text();
			assert.equal(JSON.parse(text).error, "kv_delete_failed");
			assertNoInternalLeak(text, ["ype:v1:", "profile-0001"]);
		}
	});
});

describe("monetization funnel ingest resilience", () => {
	const funnel = (extra: Record<string, unknown> = {}) => ({
		schemaVersion: 1,
		clientId: "anon-client-0001",
		uploadedAt: "2026-12-26T03:00:00.000Z",
		counts: {},
		events: [],
		...extra,
	});
	const req = (body: unknown) => post("/api/monetization-funnel-ingest", body);

	it("returns controlled 400 for malformed, empty, and non-object bodies", async () => {
		for (const raw of ["{", "", "null", "[]", "7"]) {
			const { kv, memory } = mockKv();
			const res = await handleMonetizationFunnelIngest(req(raw), { TIP_KV: kv } as unknown as Env);
			assert.equal(res.status, 400, raw);
			assert.equal(memory.size, 0);
		}
	});

	it("falls back to today for an unparsable uploadedAt", async () => {
		const { kv } = mockKv();
		const res = await handleMonetizationFunnelIngest(req(funnel({ uploadedAt: "zzz" })), { TIP_KV: kv } as unknown as Env);
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.day, new Date().toISOString().slice(0, 10));
	});

	it("returns a controlled error without internal text when KV put throws or is unbound", async () => {
		for (const env of [{ TIP_KV: mockKv({ throwPut: true }).kv }, {}]) {
			const res = await handleMonetizationFunnelIngest(req(funnel()), env as unknown as Env);
			assert.equal(res.status, 500);
			const text = await res.text();
			assert.equal(JSON.parse(text).error, "kv_write_failed");
			assertNoInternalLeak(text, ["anon-client-0001"]);
		}
	});

	it("drops __proto__ / constructor count keys and unknown events", async () => {
		const { kv, memory } = mockKv();
		const raw = JSON.stringify(
			funnel({ events: [{ name: "__proto__" }, { name: "constructor" }, "x", null] }),
		).replace('"counts":{}', '"counts":{"__proto__":5,"constructor":3,"prototype":2}');
		const res = await handleMonetizationFunnelIngest(req(raw), { TIP_KV: kv } as unknown as Env);
		assert.equal(res.status, 200);
		const stored = JSON.parse([...memory.values()][0] ?? "{}");
		assert.deepEqual(stored.counts, {});
		assert.deepEqual(stored.events, []);
		assert.equal(({} as Record<string, unknown>).polluted, undefined);
	});

	it("bounds stored events to the last 20 and caps counts", async () => {
		const { kv, memory } = mockKv();
		const events = Array.from({ length: 50 }, () => ({ name: "app_first_launch", at: "x".repeat(500) }));
		const res = await handleMonetizationFunnelIngest(req(funnel({ events })), { TIP_KV: kv } as unknown as Env);
		assert.equal(res.status, 200);
		const stored = JSON.parse([...memory.values()][0] ?? "{}");
		assert.equal(stored.events.length, 20);
		assert.equal(stored.events[0].at.length, 40);
	});
});

describe("co-practice research ingest resilience", () => {
	it("returns controlled 400/413 for malformed, empty, non-object bodies", async () => {
		for (const raw of ["{", "", "null", "[]", "1"]) {
			const { kv, memory } = mockKv();
			const res = await handleCoPracticeResearchIngestPost(
				post("/api/co-practice-research-ingest", raw),
				{ CO_PRACTICE_RESEARCH_KV: kv } as unknown as Env,
			);
			assert.equal(res.status, 400, raw);
			assert.equal(memory.size, 0);
		}
	});

	it("drops __proto__ keys without polluting and reports them as dropped", async () => {
		const { kv, memory } = mockKv();
		const raw = JSON.stringify(golden).replace(/^\{/, '{"__proto__":{"cprPolluted":1},');
		const res = await handleCoPracticeResearchIngestPost(
			post("/api/co-practice-research-ingest", raw),
			{ CO_PRACTICE_RESEARCH_KV: kv } as unknown as Env,
		);
		assert.equal(res.status, 200);
		assert.deepEqual((await readJson(res)).dropped, ["__proto__"]);
		assert.equal(({} as Record<string, unknown>).cprPolluted, undefined);
		assert.equal(([...memory.values()][0] ?? "").includes("cprPolluted"), false);
	});

	it("returns 503 when unbound and controlled errors when KV throws", async () => {
		const unbound = await handleCoPracticeResearchIngestPost(
			post("/api/co-practice-research-ingest", golden),
			{} as Env,
		);
		assert.equal(unbound.status, 503);
		const { kv } = mockKv({ throwPut: true });
		const res = await handleCoPracticeResearchIngestPost(
			post("/api/co-practice-research-ingest", golden),
			{ CO_PRACTICE_RESEARCH_KV: kv } as unknown as Env,
		);
		assert.equal(res.status, 500);
		const text = await res.text();
		assert.equal(JSON.parse(text).error, "kv_write_failed");
		assertNoInternalLeak(text, ["cpr:v1:"]);
	});

	it("DELETE rejects missing or malformed bearer without touching KV", async () => {
		for (const auth of ["", "Bearer nope", "Basic abc", "Bearer " + "a".repeat(5000)]) {
			const { kv } = mockKv({ throwList: true });
			const res = await handleCoPracticeResearchIngestDelete(
				new Request("https://example.test/api/co-practice-research-ingest", {
					method: "DELETE",
					headers: auth ? { authorization: auth } : {},
				}),
				{ CO_PRACTICE_RESEARCH_KV: kv } as unknown as Env,
			);
			assert.equal(res.status, 400, auth.slice(0, 20));
			assert.equal((await readJson(res)).error, "bad_study_id");
		}
	});

	it("DELETE is idempotent and returns controlled errors when list/delete throws", async () => {
		const studyId = String(golden.studyId);
		const key = `cpr:v1:${studyId}:${String(golden.week)}`;
		const mk = (auth = studyId) =>
			new Request("https://example.test/api/co-practice-research-ingest", {
				method: "DELETE",
				headers: { authorization: `Bearer ${auth}` },
			});
		const { kv } = mockKv({ seed: { [key]: "{}" } });
		const env = { CO_PRACTICE_RESEARCH_KV: kv } as unknown as Env;
		const first = await handleCoPracticeResearchIngestDelete(mk(), env);
		assert.deepEqual(await readJson(first), { ok: true, deleted: 1 });
		const again = await handleCoPracticeResearchIngestDelete(mk(), env);
		assert.equal(again.status, 200);
		assert.deepEqual(await readJson(again), { ok: true, deleted: 0 });

		for (const [opts, code] of [
			[{ throwList: true }, "kv_list_failed"],
			[{ throwDelete: true }, "kv_delete_failed"],
		] as Array<[KvOpts, string]>) {
			const bad = mockKv({ seed: { [key]: "{}" }, ...opts });
			const res = await handleCoPracticeResearchIngestDelete(
				mk(),
				{ CO_PRACTICE_RESEARCH_KV: bad.kv } as unknown as Env,
			);
			assert.equal(res.status, 500);
			const text = await res.text();
			assert.equal(JSON.parse(text).error, code);
			assertNoInternalLeak(text, ["cpr:v1:", studyId]);
		}
	});
});

describe("T54 research ingest resilience", () => {
	const req = (body: unknown) => post("/api/t54-research-ingest", body);

	it("stores a whitelisted row", async () => {
		const { kv, memory } = mockKv();
		const res = await handleT54ResearchIngest(req({ localResearchCode: "abc-123" }), { T54_RESEARCH_KV: kv } as unknown as Env);
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { ok: true, dropped: [] });
		assert.ok(memory.has("t54:v1:abc-123"));
	});

	it("returns controlled 400 for malformed, empty, and non-object bodies", async () => {
		for (const raw of ["{", "", "null", "[]", "1"]) {
			const { kv, memory } = mockKv();
			const res = await handleT54ResearchIngest(req(raw), { T54_RESEARCH_KV: kv } as unknown as Env);
			assert.equal(res.status, 400, raw);
			assert.equal(memory.size, 0);
		}
	});

	it("rejects missing or blank research code", async () => {
		for (const code of [undefined, "", "   ", 42]) {
			const { kv, memory } = mockKv();
			const res = await handleT54ResearchIngest(req({ localResearchCode: code }), { T54_RESEARCH_KV: kv } as unknown as Env);
			assert.equal(res.status, 400);
			assert.equal((await readJson(res)).error, "bad_code");
			assert.equal(memory.size, 0);
		}
	});

	it("rejects __proto__ as an extra field and does not pollute", async () => {
		const { kv, memory } = mockKv();
		const res = await handleT54ResearchIngest(
			req('{"localResearchCode":"abc","__proto__":{"t54Polluted":1}}'),
			{ T54_RESEARCH_KV: kv } as unknown as Env,
		);
		assert.equal(res.status, 400);
		assert.equal((await readJson(res)).error, "extra_fields");
		assert.equal(memory.size, 0);
		assert.equal(({} as Record<string, unknown>).t54Polluted, undefined);
	});

	it("returns 503 when unbound and a controlled error when KV put throws", async () => {
		const unbound = await handleT54ResearchIngest(req({ localResearchCode: "abc" }), {} as Env);
		assert.equal(unbound.status, 503);
		const { kv } = mockKv({ throwPut: true });
		const res = await handleT54ResearchIngest(req({ localResearchCode: "abc" }), { T54_RESEARCH_KV: kv } as unknown as Env);
		assert.equal(res.status, 500);
		const text = await res.text();
		assert.equal(JSON.parse(text).error, "kv_write_failed");
		assertNoInternalLeak(text, ["t54:v1:", "abc"]);
	});
});
