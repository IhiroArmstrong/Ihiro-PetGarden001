/**
 * Remote-layer freeze parity contract (2026-12-20).
 *
 * The cloud Worker keeps its own copy of every overlay freeze table. When the
 * client copy is fixed but the cloud copy is not, the deployed overlay silently
 * reverts the fix for online users. This test compares the two copies key by key.
 *
 * Rules:
 *  - safety / crisis lines must never fork;
 *  - only keys listed in INTENTIONAL_FORKS may differ (each with a reason);
 *  - any other drift fails.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { CONFIDE_CORPUS } from "../../../src/core/confide/confideCorpus.js";
import { CONFIDE_ROUTE } from "../../../src/core/confide/confideRoutes.js";
import {
	DAILY_WISDOM_EN,
	DAILY_WISDOM_JA,
} from "../../../src/content/daily-wisdom/index.js";
import {
	CALM_ACTION_ARRIVE_EN,
	CALM_ACTION_ARRIVE_JA,
	CALM_ACTION_RECOVER_EN,
	CALM_ACTION_RECOVER_JA,
	CALM_ACTION_REFLECT_EN,
	CALM_ACTION_REFLECT_JA,
} from "../../../src/content/calm-action-wisdom/index.js";
import {
	HONESTY_LONG_MIN_MINUTES,
	LIGHT_COMPLETE_POOL,
	RISE_INTERRUPT_POOL,
	WELCOME_POOL,
} from "../../../src/core/sceneAnimationDispatcher.js";
import {
	GROWTH_METRICS_FROZEN_DAILY_SCORE_CAP_MINUTES,
	GROWTH_METRICS_FROZEN_LOTUS_EARLY_BLOOM_LAST,
	GROWTH_METRICS_FROZEN_LOTUS_EARLY_STEP_MINUTES,
	GROWTH_METRICS_FROZEN_LOTUS_FIRST_BLOOM_MINUTES,
	GROWTH_METRICS_FROZEN_LOTUS_LATER_STEP_MINUTES,
	GROWTH_METRICS_FROZEN_LOTUS_RING_CAPACITY,
} from "../../../src/core/growthMetricsConfigOverlay.js";

import {
	tasteConfideCopyCorpus,
	tasteConfideCopyTemplates,
} from "./tasteConfideCopyFreeze.ts";
import { tasteDailyWisdomPool } from "./tasteDailyWisdomFreeze.ts";
import { tasteQuietLinePool } from "./tasteQuietLineFreeze.ts";
import {
	tasteCalmActionArrivePool,
	tasteCalmActionRecoverPool,
	tasteCalmActionReflectPool,
} from "./tasteCalmActionCopyFreeze.ts";
import {
	TASTE_HONESTY_LONG_MIN_MINUTES,
	TASTE_LIGHT_COMPLETE_POOL,
	TASTE_RISE_INTERRUPT_POOL,
	TASTE_WELCOME_POOL,
} from "./tasteLayerFreeze.ts";
import { growthMetricsConfigFreeze } from "./growthMetricsConfigKv.ts";
import {
	UI_COPY_SLICE_ALLOWLIST,
	UI_COPY_SLICE_IDS,
	buildUiCopySlicesPayload,
	isUiCopySliceAllowedKey,
	isUiCopySliceSafetyKey,
	uiCopySlicesFreezeEntries,
} from "./tasteUiCopySlicesFreeze.ts";
import { handleUiCopySlices } from "../routes/uiCopySlices.ts";
import type { Env } from "../types";

type LocaleJson = Record<string, unknown>;

function localeJson(locale: "en" | "zh" | "ja"): LocaleJson {
	return JSON.parse(
		readFileSync(new URL("../../../src/locales/" + locale + ".json", import.meta.url), "utf8"),
	) as LocaleJson;
}

/**
 * Deliberate cloud-vs-client forks (production anti-plagiarism forks).
 * Key format: "<table>:<locale>:<id-or-key>".
 */
export const INTENTIONAL_FORKS: Readonly<Record<string, string>> = Object.freeze({
	"quiet-line:en:DAILY_ZEN_QUOTE_1":
		"ANTI_PLAGIARISM_LAYER.md section A: Quiet Line EN production fork (#543 deploy).",
	"confide-template:en:CONFIDE_COMPANION_PRESENCE":
		"ANTI_PLAGIARISM_LAYER.md section A: Confide presence EN production fork (#550).",
	"confide-template:en:CONFIDE_BOUNDARY_RESPECT":
		"ANTI_PLAGIARISM_LAYER.md section A: Confide boundary EN production fork (#551).",
});

type Row = { key: string; local: string; cloud: string; safety?: boolean };

const rows: Row[] = [];

function push(key: string, local: unknown, cloud: unknown, safety = false) {
	rows.push({ key, local: String(local ?? ""), cloud: String(cloud ?? ""), safety });
}

// Confide corpus + templates
const safetyIds = new Set(
	(CONFIDE_CORPUS as Array<{ id: string; route: string }>)
		.filter((l) => l.route === CONFIDE_ROUTE.SAFETY_REDIRECT)
		.map((l) => l.id),
);
for (const locale of ["en", "zh", "ja"] as const) {
	const json = localeJson(locale);
	for (const e of tasteConfideCopyCorpus(locale)) {
		const line = (CONFIDE_CORPUS as Array<Record<string, string>>).find((l) => l.id === e.id);
		push(
			"confide-corpus:" + locale + ":" + e.id,
			line ? line[locale] : "<missing locally>",
			e.text,
			safetyIds.has(e.id) || e.id.startsWith("safety-"),
		);
	}
	for (const e of tasteConfideCopyTemplates(locale)) {
		push("confide-template:" + locale + ":" + e.key, json[e.key], e.text);
	}
}
// Every local safety line must exist in the cloud corpus (otherwise it is untracked).
for (const id of safetyIds) {
	assert.ok(
		tasteConfideCopyCorpus("en").some((e) => e.id === id),
		"safety line " + id + " missing from cloud confide freeze",
	);
}

// Daily wisdom
for (const [locale, local] of [
	["en", DAILY_WISDOM_EN],
	["ja", DAILY_WISDOM_JA],
] as const) {
	const cloud = tasteDailyWisdomPool(locale);
	const ids = new Set([...local.map((e) => e.id), ...cloud.map((e) => e.id)]);
	for (const id of ids) {
		const l = local.find((e) => e.id === id);
		const c = cloud.find((e) => e.id === id);
		push("daily-wisdom:" + locale + ":" + id, l ? l.text : "<missing locally>", c ? c.text : "<missing in cloud>");
		push(
			"daily-wisdom-attribution:" + locale + ":" + id,
			l ? l.attribution || "" : "<missing locally>",
			c ? c.attribution || "" : "<missing in cloud>",
		);
	}
}

// Quiet Line
for (const locale of ["en", "ja"] as const) {
	const json = localeJson(locale);
	for (const e of tasteQuietLinePool(locale)) {
		push("quiet-line:" + locale + ":" + e.key, json[e.key], e.text);
	}
}

// Calm Action
for (const [name, getter, localEn, localJa] of [
	["recover", tasteCalmActionRecoverPool, CALM_ACTION_RECOVER_EN, CALM_ACTION_RECOVER_JA],
	["arrive", tasteCalmActionArrivePool, CALM_ACTION_ARRIVE_EN, CALM_ACTION_ARRIVE_JA],
	["reflect", tasteCalmActionReflectPool, CALM_ACTION_REFLECT_EN, CALM_ACTION_REFLECT_JA],
] as const) {
	for (const [locale, local] of [
		["en", localEn],
		["ja", localJa],
	] as const) {
		const cloud = getter(locale);
		const ids = new Set([...local.map((e) => e.id), ...cloud.map((e) => e.id)]);
		for (const id of ids) {
			const l = local.find((e) => e.id === id);
			const c = cloud.find((e) => e.id === id);
			push(
				"calm-action-" + name + ":" + locale + ":" + id,
				l ? l.text : "<missing locally>",
				c ? c.text : "<missing in cloud>",
			);
		}
	}
}

// Taste weights (git freeze; KV forks are runtime and out of scope here)
for (const [name, local, cloud] of [
	["rise", RISE_INTERRUPT_POOL, TASTE_RISE_INTERRUPT_POOL],
	["welcome", WELCOME_POOL, TASTE_WELCOME_POOL],
	["light", LIGHT_COMPLETE_POOL, TASTE_LIGHT_COMPLETE_POOL],
] as const) {
	const keys = new Set([...local.map((e) => e.key), ...cloud.map((e) => e.key)]);
	for (const key of keys) {
		const l = local.find((e) => e.key === key);
		const c = cloud.find((e) => e.key === key);
		push("taste-weight-" + name + ":" + key, l ? l.weight : "<missing locally>", c ? c.weight : "<missing in cloud>");
	}
}
push("taste-weight:honestyLongMinMinutes", HONESTY_LONG_MIN_MINUTES, TASTE_HONESTY_LONG_MIN_MINUTES);

// Growth metrics git freeze (the live KV value is not visible to this test)
{
	const g = growthMetricsConfigFreeze() as unknown as Record<string, number>;
	const local: Record<string, number> = {
		dailyScoreCapMinutes: GROWTH_METRICS_FROZEN_DAILY_SCORE_CAP_MINUTES,
		lotusFirstBloomMinutes: GROWTH_METRICS_FROZEN_LOTUS_FIRST_BLOOM_MINUTES,
		lotusEarlyStepMinutes: GROWTH_METRICS_FROZEN_LOTUS_EARLY_STEP_MINUTES,
		lotusEarlyBloomLast: GROWTH_METRICS_FROZEN_LOTUS_EARLY_BLOOM_LAST,
		lotusLaterStepMinutes: GROWTH_METRICS_FROZEN_LOTUS_LATER_STEP_MINUTES,
		lotusRingCapacity: GROWTH_METRICS_FROZEN_LOTUS_RING_CAPACITY,
	};
	for (const [k, v] of Object.entries(local)) push("growth-metrics:" + k, v, g[k]);
}

describe("remote-layer freeze parity (cloud freeze vs client freeze)", () => {
	it("compares a meaningful number of keys", () => {
		assert.ok(rows.length > 200, "expected >200 compared keys, got " + rows.length);
	});

	it("safety / crisis lines never fork between cloud and client", () => {
		const safetyRows = rows.filter((r) => r.safety);
		assert.ok(safetyRows.length >= 3, "expected safety-01 in en/zh/ja");
		const bad = safetyRows.filter((r) => r.local !== r.cloud);
		assert.deepEqual(
			bad.map((r) => r.key + " | local: " + r.local + " | cloud: " + r.cloud),
			[],
		);
		for (const key of Object.keys(INTENTIONAL_FORKS)) {
			assert.ok(!safetyRows.some((r) => r.key === key), "safety key whitelisted: " + key);
		}
	});

	it("only registered intentional forks may differ; any other drift fails", () => {
		const drift = rows
			.filter((r) => r.local !== r.cloud && !(r.key in INTENTIONAL_FORKS))
			.map((r) => r.key + " | local: " + r.local + " | cloud: " + r.cloud);
		assert.deepEqual(drift, []);
	});

	it("every registered intentional fork is real, has a reason, and matches a compared key", () => {
		for (const [key, reason] of Object.entries(INTENTIONAL_FORKS)) {
			const row = rows.find((r) => r.key === key);
			assert.ok(row, "whitelisted key not compared: " + key);
			assert.ok(reason.trim().length > 0, "missing reason: " + key);
			assert.notEqual(row?.local, row?.cloud, "stale whitelist entry (no longer differs): " + key);
		}
	});
});

describe("ui copy slices overlay parity (cloud freeze vs client slices)", () => {
	const SLICE_IDS = [
		"why-samatia-deck",
		"home-idle-greeting",
		"return-after-gap-welcome",
		"confide-fixed-rule-replies",
	] as const;
	const LOCALES = ["en", "zh", "ja"] as const;
	type Slice = Record<(typeof LOCALES)[number], Record<string, string>>;
	const clientSlices = Object.fromEntries(
		SLICE_IDS.map((id) => [
			id,
			JSON.parse(
				readFileSync(
					new URL("../../../src/locales/slices/" + id + ".json", import.meta.url),
					"utf8",
				),
			) as Slice,
		]),
	) as Record<(typeof SLICE_IDS)[number], Slice>;

	it("(a) allowlisted cloud freeze matches the four client slices 1:1 in en / zh / ja", () => {
		assert.deepEqual([...UI_COPY_SLICE_IDS].sort(), [...SLICE_IDS].sort());
		const clientKeys = SLICE_IDS.flatMap((id) => Object.keys(clientSlices[id].en)).sort();
		assert.deepEqual([...UI_COPY_SLICE_ALLOWLIST].sort(), clientKeys);
		for (const locale of LOCALES) {
			const cloud = uiCopySlicesFreezeEntries(locale);
			const drift: string[] = [];
			for (const id of SLICE_IDS) {
				assert.deepEqual(
					Object.keys(clientSlices[id][locale]).sort(),
					Object.keys(clientSlices[id].en).sort(),
					id + ":" + locale + " key set differs from en",
				);
				for (const [key, text] of Object.entries(clientSlices[id][locale])) {
					if (cloud[key] !== text) {
						drift.push(id + ":" + locale + ":" + key + " | client: " + text + " | cloud: " + cloud[key]);
					}
				}
			}
			assert.deepEqual(drift, []);
			assert.equal(Object.keys(cloud).length, clientKeys.length);
		}
	});

	it("(b) no safety / crisis key can enter the allowlist or a served payload", async () => {
		for (const key of UI_COPY_SLICE_ALLOWLIST) {
			assert.equal(isUiCopySliceSafetyKey(key), false, key);
		}
		const safetyKeys = [
			"safety-01",
			"CONFIDE_SAFETY_REDIRECT",
			"CONFIDE_CRISIS_REPLY",
			"SAFETY_HELPLINE",
		];
		for (const key of safetyKeys) assert.equal(isUiCopySliceAllowedKey(key), false, key);
		const kv = {
			get: async () =>
				JSON.stringify({
					schemaVersion: 1,
					entries: {
						en: Object.fromEntries(safetyKeys.map((k) => [k, "hijack"])),
					},
				}),
		} as unknown as KVNamespace;
		const payload = await buildUiCopySlicesPayload(kv, "en");
		for (const key of safetyKeys) assert.equal(key in payload.entries, false, key);
		assert.deepEqual(payload.entries, uiCopySlicesFreezeEntries("en"));
	});

	it("(c) malformed KV entries are ignored safely; valid overrides apply", async () => {
		const freeze = uiCopySlicesFreezeEntries("ja");
		const mk = (value: string | null) =>
			({ get: async () => value }) as unknown as KVNamespace;
		for (const bad of [null, "", "not json", "[]", "42", JSON.stringify({ schemaVersion: 9, entries: { ja: { HOME_IDLE_GREETING_1: "x" } } })]) {
			const payload = await buildUiCopySlicesPayload(mk(bad), "ja");
			assert.deepEqual(payload.entries, freeze, String(bad));
		}
		const throwing = {
			get: async () => {
				throw new Error("kv down");
			},
		} as unknown as KVNamespace;
		assert.deepEqual((await buildUiCopySlicesPayload(throwing, "ja")).entries, freeze);
		assert.deepEqual((await buildUiCopySlicesPayload(undefined, "ja")).entries, freeze);

		const mixed = await buildUiCopySlicesPayload(
			mk(
				JSON.stringify({
					en: { HOME_IDLE_GREETING_1: "ignored for ja" },
					ja: {
						HOME_IDLE_GREETING_1: "  リモート  ",
						HOME_IDLE_GREETING_2: 7,
						HOME_IDLE_GREETING_3: "   ",
						APP_TITLE: "hijack",
						"safety-01": "hijack",
					},
				}),
			),
			"ja",
		);
		assert.deepEqual(mixed.entries, { ...freeze, HOME_IDLE_GREETING_1: "リモート" });
		assert.equal(mixed.locale, "ja");
		assert.equal(mixed.schemaVersion, 1);
	});

	it("route handleUiCopySlices serves freeze on empty KV and 400 on bad body", async () => {
		const env = { TASTE_LAYER_KV: { get: async () => null } } as unknown as Env;
		const ok = await handleUiCopySlices(
			new Request("https://x.test/api/ui-copy-slices", {
				method: "POST",
				body: JSON.stringify({ locale: "zh", localDate: "2026-12-20" }),
			}),
			env,
		);
		assert.equal(ok.status, 200);
		const body = (await ok.json()) as { locale: string; entries: Record<string, string> };
		assert.equal(body.locale, "zh");
		assert.deepEqual(body.entries, uiCopySlicesFreezeEntries("zh"));
		const bad = await handleUiCopySlices(
			new Request("https://x.test/api/ui-copy-slices", { method: "POST", body: "{}" }),
			env,
		);
		assert.equal(bad.status, 400);
	});
});
