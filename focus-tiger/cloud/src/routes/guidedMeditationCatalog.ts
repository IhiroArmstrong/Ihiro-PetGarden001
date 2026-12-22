/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { json } from "../lib/http.ts";
import { readGuidedMeditationCatalog } from "../lib/guidedMeditationCatalogFreeze.ts";
import type { Env } from "../types.ts";

/**
 * Read-only Guided Meditation catalog overlay.
 * Empty / malformed KV → cloud freeze catalog (== client built-in catalog).
 */
export async function handleGuidedMeditationCatalog(
	request: Request,
	env: Env,
): Promise<Response> {
	if (request.headers.get("content-type")?.includes("application/json")) {
		try {
			await request.json();
		} catch {
			return json({ error: "invalid_json" }, 400);
		}
	}
	const catalog = await readGuidedMeditationCatalog(env.TASTE_LAYER_KV);
	return json(catalog);
}
