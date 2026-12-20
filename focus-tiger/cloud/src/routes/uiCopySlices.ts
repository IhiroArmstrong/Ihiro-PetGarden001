/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { errorJson, json } from "../lib/http.ts";
import { buildUiCopySlicesPayload } from "../lib/tasteUiCopySlicesFreeze.ts";
import type { Env } from "../types";

/**
 * Read-only UI copy-slice overlay (Why Samatia deck, home idle greeting,
 * return-after-gap / home Yin greeting tiers, Confide fixed rule replies).
 * Serves the cloud freeze merged with sanitized TASTE_LAYER_KV overrides at
 * taste-layer:v1:ui-copy-slices. Empty KV → freeze, which the client treats
 * as "no change". Safety / crisis keys are never included.
 *
 * Body validation mirrors requireJsonFields (locale + localDate required
 * strings) without importing it, so the route stays loadable by node --test.
 */
export async function handleUiCopySlices(
	request: Request,
	env: Env,
): Promise<Response> {
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return errorJson(400, "invalid_json", "Request body must be valid JSON");
	}
	if (body === null || typeof body !== "object" || Array.isArray(body)) {
		return errorJson(400, "invalid_body", "Request body must be a JSON object");
	}
	const record = body as Record<string, unknown>;
	const missing = ["locale", "localDate"].filter(
		(f) => typeof record[f] !== "string" || (record[f] as string).trim() === "",
	);
	if (missing.length > 0) {
		return errorJson(
			400,
			"missing_fields",
			"Missing or empty required fields: " + missing.join(", "),
		);
	}
	const payload = await buildUiCopySlicesPayload(env?.TASTE_LAYER_KV, record.locale);
	return json(payload);
}
