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
