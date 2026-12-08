/**
 * GET /api/newsletter/digest/latest?locale=en
 * Public read for in-app NEWSLETTER-DIGEST sync (no email address required).
 */

import { errorJson, json } from "../lib/http.ts";
import {
	digestPreviewText,
	pickDigestLocaleBlock,
	readLatestNewsletterDigest,
} from "../lib/newsletterDigestKv.ts";
import { normalizeNewsletterLocale } from "../lib/newsletterKv.ts";
import type { Env } from "../types.ts";

export async function handleGetNewsletterDigestLatest(
	request: Request,
	env: Env,
): Promise<Response> {
	if (!env.NEWSLETTER_KV) {
		return errorJson(503, "misconfigured", "NEWSLETTER_KV not bound");
	}
	const url = new URL(request.url);
	const loc = normalizeNewsletterLocale(url.searchParams.get("locale"));
	const record = await readLatestNewsletterDigest(env.NEWSLETTER_KV);
	if (!record) {
		return json({
			schemaVersion: 1,
			digest: null,
		});
	}
	const block = pickDigestLocaleBlock(record, loc);
	return json({
		schemaVersion: 1,
		digest: {
			id: record.id,
			publishedAt: record.publishedAt,
			publishYm: record.publishYm,
			locale: loc,
			subject: block.subject,
			preview: digestPreviewText(block.text),
			body: block.text,
		},
	});
}