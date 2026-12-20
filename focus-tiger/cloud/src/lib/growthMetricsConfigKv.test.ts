import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	GROWTH_METRICS_FROZEN_DAILY_SCORE_CAP_MINUTES,
	GROWTH_METRICS_FROZEN_LOTUS_EARLY_BLOOM_LAST,
	GROWTH_METRICS_FROZEN_LOTUS_EARLY_STEP_MINUTES,
	GROWTH_METRICS_FROZEN_LOTUS_FIRST_BLOOM_MINUTES,
	GROWTH_METRICS_FROZEN_LOTUS_LATER_STEP_MINUTES,
	GROWTH_METRICS_FROZEN_LOTUS_RING_CAPACITY,
	GROWTH_METRICS_FROZEN_ACTIVE_RECOVER_COOLDOWN_MS,
	GROWTH_METRICS_FROZEN_MINDFUL_ACKNOWLEDGE_THRESHOLD_SECONDS,
	GROWTH_METRICS_FROZEN_MINDFUL_STRETCH_THRESHOLD_SECONDS,
	GROWTH_METRICS_FROZEN_SHARED_DAILY_REMINDER_LIMIT,
	GROWTH_METRICS_FROZEN_STRETCH_RESET_AFTER_INACTIVE_MS,
	GROWTH_METRICS_SCHEMA_VERSION,
	REMINDER_CADENCE_FIELDS,
	REMINDER_CADENCE_FIELD_RANGES,
	growthMetricsConfigFreeze,
	parseGrowthMetricsConfigRecord,
	readGrowthMetricsConfig,
	type ReminderCadenceField,
} from "./growthMetricsConfigKv.ts";
import { handleGrowthMetricsConfig } from "../routes/growthMetricsConfig.ts";

describe("growthMetricsConfigKv", () => {
	it("parses schema 1 with valid dailyScoreCapMinutes and lotus stair defaults", () => {
		assert.deepEqual(
			parseGrowthMetricsConfigRecord(
				JSON.stringify({ schemaVersion: 1, dailyScoreCapMinutes: 240 }),
			),
			{
				schemaVersion: 1,
				dailyScoreCapMinutes: 240,
				lotusFirstBloomMinutes: GROWTH_METRICS_FROZEN_LOTUS_FIRST_BLOOM_MINUTES,
				lotusEarlyStepMinutes: GROWTH_METRICS_FROZEN_LOTUS_EARLY_STEP_MINUTES,
				lotusEarlyBloomLast: GROWTH_METRICS_FROZEN_LOTUS_EARLY_BLOOM_LAST,
				lotusLaterStepMinutes: GROWTH_METRICS_FROZEN_LOTUS_LATER_STEP_MINUTES,
				lotusRingCapacity: GROWTH_METRICS_FROZEN_LOTUS_RING_CAPACITY,
			},
		);
	});

	it("parses explicit lotus stair coefficients", () => {
		assert.deepEqual(
			parseGrowthMetricsConfigRecord(
				JSON.stringify({
					schemaVersion: 1,
					dailyScoreCapMinutes: 180,
					lotusFirstBloomMinutes: 20,
					lotusEarlyStepMinutes: 20,
					lotusEarlyBloomLast: 4,
					lotusLaterStepMinutes: 40,
					lotusRingCapacity: 10,
				}),
			),
			{
				schemaVersion: 1,
				dailyScoreCapMinutes: 180,
				lotusFirstBloomMinutes: 20,
				lotusEarlyStepMinutes: 20,
				lotusEarlyBloomLast: 4,
				lotusLaterStepMinutes: 40,
				lotusRingCapacity: 10,
			},
		);
	});

	it("rejects unknown schema, out-of-range caps, and partial lotus stair", () => {
		assert.equal(
			parseGrowthMetricsConfigRecord(
				JSON.stringify({ schemaVersion: 2, dailyScoreCapMinutes: 240 }),
			),
			null,
		);
		assert.equal(
			parseGrowthMetricsConfigRecord(
				JSON.stringify({ schemaVersion: 1, dailyScoreCapMinutes: 59 }),
			),
			null,
		);
		assert.equal(
			parseGrowthMetricsConfigRecord(
				JSON.stringify({
					schemaVersion: 1,
					dailyScoreCapMinutes: 180,
					lotusFirstBloomMinutes: 25,
				}),
			),
			null,
		);
		assert.equal(
			parseGrowthMetricsConfigRecord(
				JSON.stringify({
					schemaVersion: 1,
					dailyScoreCapMinutes: 180,
					lotusFirstBloomMinutes: 25,
					lotusEarlyStepMinutes: 25,
					lotusEarlyBloomLast: 13,
					lotusLaterStepMinutes: 45,
					lotusRingCapacity: 12,
				}),
			),
			null,
		);
	});

	it("readGrowthMetricsConfig falls back to freeze when KV empty or invalid", async () => {
		const kv = {
			async get() {
				return null;
			},
		} as unknown as KVNamespace;
		assert.deepEqual(await readGrowthMetricsConfig(kv), growthMetricsConfigFreeze());

		const badKv = {
			async get() {
				return JSON.stringify({ schemaVersion: 9, dailyScoreCapMinutes: 240 });
			},
		} as unknown as KVNamespace;
		assert.deepEqual(await readGrowthMetricsConfig(badKv), growthMetricsConfigFreeze());
	});

	it("locks git freeze defaults", () => {
		assert.equal(GROWTH_METRICS_SCHEMA_VERSION, 1);
		assert.equal(GROWTH_METRICS_FROZEN_DAILY_SCORE_CAP_MINUTES, 180);
		assert.deepEqual(growthMetricsConfigFreeze(), {
			schemaVersion: 1,
			dailyScoreCapMinutes: 180,
			lotusFirstBloomMinutes: 25,
			lotusEarlyStepMinutes: 25,
			lotusEarlyBloomLast: 5,
			lotusLaterStepMinutes: 45,
			lotusRingCapacity: 15,
		});
	});
});

describe("growthMetricsConfigKv reminder cadence (optional schema v1 fields)", () => {
	const liveKv = {
		schemaVersion: 1,
		dailyScoreCapMinutes: 240,
		lotusFirstBloomMinutes: 20,
		lotusEarlyStepMinutes: 20,
		lotusEarlyBloomLast: 4,
		lotusLaterStepMinutes: 40,
		lotusRingCapacity: 15,
	};
	const liveParsed = { ...liveKv };

	it("live KV shape without reminder fields parses exactly as before (no migration)", () => {
		assert.deepEqual(
			parseGrowthMetricsConfigRecord(JSON.stringify(liveKv)),
			liveParsed,
		);
	});

	it("parses valid optional reminder cadence fields", () => {
		assert.deepEqual(
			parseGrowthMetricsConfigRecord(
				JSON.stringify({
					...liveKv,
					sharedDailyReminderLimit: 5,
					mindfulAcknowledgeThresholdSeconds: 900,
					mindfulStretchThresholdSeconds: 5400,
					stretchResetAfterInactiveMs: 900000,
					activeRecoverCooldownMs: 0,
				}),
			),
			{
				...liveParsed,
				sharedDailyReminderLimit: 5,
				mindfulAcknowledgeThresholdSeconds: 900,
				mindfulStretchThresholdSeconds: 5400,
				stretchResetAfterInactiveMs: 900000,
				activeRecoverCooldownMs: 0,
			},
		);
	});

	it("drops invalid reminder fields individually without breaking cap / lotus", () => {
		assert.deepEqual(
			parseGrowthMetricsConfigRecord(
				JSON.stringify({
					...liveKv,
					sharedDailyReminderLimit: 0,
					mindfulAcknowledgeThresholdSeconds: 59,
					mindfulStretchThresholdSeconds: "5400",
					stretchResetAfterInactiveMs: 90000.5,
					activeRecoverCooldownMs: 60000,
				}),
			),
			{ ...liveParsed, activeRecoverCooldownMs: 60000 },
		);
		assert.deepEqual(
			parseGrowthMetricsConfigRecord(
				JSON.stringify({
					...liveKv,
					sharedDailyReminderLimit: 13,
					mindfulStretchThresholdSeconds: 28801,
					stretchResetAfterInactiveMs: 14400001,
					activeRecoverCooldownMs: 3600001,
				}),
			),
			liveParsed,
		);
	});

	it("accepts inclusive range boundaries", () => {
		for (const [field, range] of Object.entries(REMINDER_CADENCE_FIELD_RANGES)) {
			for (const ok of [range.min, range.max]) {
				const parsed = parseGrowthMetricsConfigRecord(
					JSON.stringify({ ...liveKv, [field]: ok }),
				);
				assert.equal(parsed?.[field as ReminderCadenceField], ok, field);
			}
		}
	});

	it("route echoes reminder fields only when KV holds a valid value", async () => {
		const mkEnv = (value: unknown) =>
			({
				GROWTH_METRICS_KV: {
					async get() {
						return value == null ? null : JSON.stringify(value);
					},
				},
			}) as unknown as Env;
		const req = () => new Request("https://example.test/api/growth-metrics-config");

		const plain = await (await handleGrowthMetricsConfig(req(), mkEnv(liveKv))).json();
		assert.deepEqual(plain, liveParsed);

		const empty = await (await handleGrowthMetricsConfig(req(), mkEnv(null))).json();
		assert.deepEqual(empty, growthMetricsConfigFreeze());

		const tuned = await (
			await handleGrowthMetricsConfig(
				req(),
				mkEnv({ ...liveKv, sharedDailyReminderLimit: 2 }),
			)
		).json();
		assert.deepEqual(tuned, { ...liveParsed, sharedDailyReminderLimit: 2 });
	});

	it("anti-drift: cloud reminder cadence defaults and ranges match client freeze", async () => {
		const quota = await import("../../../src/core/ReminderQuotaManager.js");
		const mindful = await import("../../../src/core/MindfulReminderController.js");
		const overlay = await import("../../../src/core/growthMetricsConfigOverlay.js");

		assert.equal(
			GROWTH_METRICS_FROZEN_SHARED_DAILY_REMINDER_LIMIT,
			quota.SHARED_DAILY_REMINDER_LIMIT,
		);
		assert.equal(
			GROWTH_METRICS_FROZEN_MINDFUL_ACKNOWLEDGE_THRESHOLD_SECONDS,
			mindful.MINDFUL_ACKNOWLEDGE_THRESHOLD_SECONDS,
		);
		assert.equal(
			GROWTH_METRICS_FROZEN_MINDFUL_STRETCH_THRESHOLD_SECONDS,
			mindful.STRETCH_REMINDER_THRESHOLD_SECONDS,
		);
		assert.equal(
			GROWTH_METRICS_FROZEN_STRETCH_RESET_AFTER_INACTIVE_MS,
			mindful.STRETCH_RESET_AFTER_INACTIVE_MS,
		);
		assert.equal(
			GROWTH_METRICS_FROZEN_ACTIVE_RECOVER_COOLDOWN_MS,
			mindful.ACTIVE_RECOVER_COOLDOWN_MS,
		);

		assert.equal(
			overlay.GROWTH_METRICS_FROZEN_SHARED_DAILY_REMINDER_LIMIT,
			quota.SHARED_DAILY_REMINDER_LIMIT,
		);
		assert.deepEqual(
			JSON.parse(JSON.stringify(REMINDER_CADENCE_FIELD_RANGES)),
			JSON.parse(JSON.stringify(overlay.REMINDER_CADENCE_FIELD_RANGES)),
		);
		assert.deepEqual(
			[...REMINDER_CADENCE_FIELDS],
			[...overlay.REMINDER_CADENCE_FIELDS],
		);
	});
});
