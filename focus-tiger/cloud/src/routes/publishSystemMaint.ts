/**
 * POST /api/system-maint/publish
 * Ops-only: store SYSTEM-MAINT note for in-app pull (no email).
 */

import { errorJson, json } from "../lib/http.ts";
import {
	parseSystemMaintRecord,
	SYSTEM_MAINT_SCHEMA_VERSION,
	writeSystemMaint,
	type SystemMaintRecord,
} from "../lib/systemMaintKv.ts";
import { parseSystemMaintPublishSecret } from "../lib/systemMaintPublishSecret.ts";
import type { Env } from "../types.ts";

function buildRecordFromBody(
	body: unknown,
	nowIso: string,
): { ok: true; record: SystemMaintRecord } | { ok: false; detail: string } {
	if (!body || typeof body !== "object") {
		return { ok: false, detail: "JSON object required" };
	}
	const o = body as {
		id?: unknown;
		important?: unknown;
		locales?: unknown;
	};
	const id = typeof o.id === "string" ? o.id.trim() : "";
	if (!id || id.length > 80) {
		return { ok: false, detail: "id required (max 80 chars)" };
	}
	const draft = {
		schemaVersion: SYSTEM_MAINT_SCHEMA_VERSION,
		id,
		publishedAt: nowIso,
		important: o.important === true,
		locales: o.locales,
	};
	const parsed = parseSystemMaintRecord(JSON.stringify(draft));
	if (!parsed) {
		return {
			ok: false,
			detail: "locales.en.text required (subject optional)",
		};
	}
	return { ok: true, record: parsed };
}

export async function handlePublishSystemMaint(
	request: Request,
	env: Env,
): Promise<Response> {
	if (!env.NEWSLETTER_KV) {
		return errorJson(503, "misconfigured", "NEWSLETTER_KV not bound");
	}
	if (!parseSystemMaintPublishSecret(request, env.SYSTEM_MAINT_PUBLISH_SECRET)) {
		return errorJson(401, "unauthorized", "Bearer publish secret required");
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return errorJson(400, "invalid_json", "JSON body required");
	}
	const dryRun =
		!!body &&
		typeof body === "object" &&
		(body as { dryRun?: unknown }).dryRun === true;

	const nowIso = new Date().toISOString();
	const built = buildRecordFromBody(body, nowIso);
	if (!built.ok) {
		return errorJson(400, "invalid_body", built.detail);
	}
	const record = built.record;

	if (dryRun) {
		return json({
			ok: true,
			dryRun: true,
			id: record.id,
			important: record.important,
		});
	}

	await writeSystemMaint({ kv: env.NEWSLETTER_KV, record });

	return json({
		ok: true,
		id: record.id,
		publishedAt: record.publishedAt,
		important: record.important,
	});
}