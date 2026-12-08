/**
 * POST /api/newsletter/digest/publish
 * Ops-only: store digest + email subscribers + expose same JSON for in-app pull.
 */

import { errorJson, json } from "../lib/http.ts";
import {
	calendarMonthYm,
	monthlyPublishAllowed,
	NEWSLETTER_DIGEST_SCHEMA_VERSION,
	parseNewsletterDigestRecord,
	readNewsletterDigestMeta,
	writeNewsletterDigest,
	type NewsletterDigestRecord,
} from "../lib/newsletterDigestKv.ts";
import { parseNewsletterDigestPublishSecret } from "../lib/newsletterDigestPublishSecret.ts";
import { sendNewsletterDigestToSubscribers } from "../lib/newsletterDigestSend.ts";
import type { Env } from "../types.ts";

export type PublishNewsletterDigestDeps = {
	sendBatch?: typeof sendNewsletterDigestToSubscribers;
};

function buildRecordFromBody(
	body: unknown,
	nowIso: string,
): { ok: true; record: NewsletterDigestRecord } | { ok: false; detail: string } {
	if (!body || typeof body !== "object") {
		return { ok: false, detail: "JSON object required" };
	}
	const o = body as {
		id?: unknown;
		locales?: unknown;
		dryRun?: unknown;
	};
	const id = typeof o.id === "string" ? o.id.trim() : "";
	if (!id || id.length > 80) {
		return { ok: false, detail: "id required (max 80 chars)" };
	}
	const draft = {
		schemaVersion: NEWSLETTER_DIGEST_SCHEMA_VERSION,
		id,
		publishedAt: nowIso,
		publishYm: calendarMonthYm(nowIso),
		locales: o.locales,
	};
	const parsed = parseNewsletterDigestRecord(JSON.stringify(draft));
	if (!parsed) {
		return {
			ok: false,
			detail: "locales.en.subject + locales.en.text required",
		};
	}
	return { ok: true, record: parsed };
}

export async function handlePublishNewsletterDigest(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
	deps: PublishNewsletterDigestDeps = {},
): Promise<Response> {
	if (!env.NEWSLETTER_KV) {
		return errorJson(503, "misconfigured", "NEWSLETTER_KV not bound");
	}
	if (!parseNewsletterDigestPublishSecret(request, env.NEWSLETTER_DIGEST_PUBLISH_SECRET)) {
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

	const meta = await readNewsletterDigestMeta(env.NEWSLETTER_KV);
	if (!monthlyPublishAllowed(meta, record.publishYm)) {
		return errorJson(
			429,
			"monthly_cap",
			`One digest per calendar month (last=${meta?.lastPublishYm})`,
		);
	}

	if (dryRun) {
		return json({
			ok: true,
			dryRun: true,
			digestId: record.id,
			publishYm: record.publishYm,
		});
	}

	const apiKey = (env.RESEND_API_KEY || "").trim();
	const from = (env.NEWSLETTER_FROM || "").trim();
	if (!apiKey || !from) {
		return errorJson(
			503,
			"misconfigured",
			"RESEND_API_KEY / NEWSLETTER_FROM required for publish",
		);
	}

	await writeNewsletterDigest({ kv: env.NEWSLETTER_KV, record });

	const origin = new URL(request.url).origin;
	const sendBatch = deps.sendBatch || sendNewsletterDigestToSubscribers;
	const batchPromise = sendBatch({
		kv: env.NEWSLETTER_KV,
		origin,
		record,
		apiKey,
		from,
	});

	ctx.waitUntil(
		batchPromise.then((stats) => {
			console.log("[newsletter-digest] send complete", stats);
		}),
	);

	const stats = await batchPromise;
	if (stats.attempted > 0 && stats.sent === 0 && stats.failed > 0) {
		return errorJson(
			502,
			"digest_unsent",
			`No digest emails accepted (failed=${stats.failed})`,
		);
	}

	return json({
		ok: true,
		digestId: record.id,
		publishYm: record.publishYm,
		emailed: stats,
	});
}