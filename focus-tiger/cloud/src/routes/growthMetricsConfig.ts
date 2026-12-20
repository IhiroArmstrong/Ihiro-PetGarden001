import { json } from "../lib/http.ts";
import {
	readGrowthMetricsConfig,
	GROWTH_METRICS_SCHEMA_VERSION,
	REMINDER_CADENCE_FIELDS,
} from "../lib/growthMetricsConfigKv.ts";
import type { GrowthMetricsConfigResponse } from "../types";

/**
 * Growth metrics remote params overlay. schemaVersion 1 = freeze table by default.
 * Unknown client versions keep using local tables.
 */
export async function handleGrowthMetricsConfig(
	request: Request,
	env: Env,
): Promise<Response> {
	if (request.headers.get("content-type")?.includes("application/json")) {
		try {
			await request.json();
		} catch {
			return json({ error: "invalid_json" }, { status: 400 });
		}
	}

	const config = await readGrowthMetricsConfig(env.GROWTH_METRICS_KV);
	const payload: GrowthMetricsConfigResponse = {
		schemaVersion: GROWTH_METRICS_SCHEMA_VERSION,
		dailyScoreCapMinutes: config.dailyScoreCapMinutes,
		lotusFirstBloomMinutes: config.lotusFirstBloomMinutes,
		lotusEarlyStepMinutes: config.lotusEarlyStepMinutes,
		lotusEarlyBloomLast: config.lotusEarlyBloomLast,
		lotusLaterStepMinutes: config.lotusLaterStepMinutes,
		lotusRingCapacity: config.lotusRingCapacity,
	};
	// Optional reminder cadence fields: only echoed when KV holds a valid value,
	// so the response stays byte-compatible with older clients when unset.
	for (const field of REMINDER_CADENCE_FIELDS) {
		const value = config[field];
		if (typeof value === "number") payload[field] = value;
	}
	return json(payload);
}
