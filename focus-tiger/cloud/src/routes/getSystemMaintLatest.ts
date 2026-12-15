/**
 * GET /api/system-maint/latest?locale=en
 * Public read for in-app SYSTEM-MAINT sync.
 */

import { errorJson, json } from "../lib/http.ts";
import {
	pickSystemMaintLocaleBlock,
	readLatestSystemMaint,
} from "../lib/systemMaintKv.ts";
import { normalizeNewsletterLocale } from "../lib/newsletterKv.ts";
import type { Env } from "../types.ts";

export async function handleGetSystemMaintLatest(
	request: Request,
	env: Env,
): Promise<Response> {
	if (!env.NEWSLETTER_KV) {
		return errorJson(503, "misconfigured", "NEWSLETTER_KV not bound");
	}
	const url = new URL(request.url);
	const loc = normalizeNewsletterLocale(url.searchParams.get("locale"));
	const record = await readLatestSystemMaint(env.NEWSLETTER_KV);
	if (!record) {
		return json({
			schemaVersion: 1,
			note: null,
		});
	}
	const block = pickSystemMaintLocaleBlock(record, loc);
	return json({
		schemaVersion: 1,
		note: {
			id: record.id,
			publishedAt: record.publishedAt,
			important: record.important,
			locale: loc,
			subject: block.subject,
			text: block.text,
		},
	});
}