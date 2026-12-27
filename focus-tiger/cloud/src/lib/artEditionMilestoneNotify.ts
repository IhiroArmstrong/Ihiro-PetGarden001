/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #29 · Yin's Art Collection edition sales milestone alerts (best-effort).
 *
 * After `art-edition-sold:{setId}` increments on a confirmed purchase, notify the
 * admin when the sold count crosses a milestone (default 1 / 10 / 80 per set).
 * Channels reuse the #28a admin notify pattern:
 *   - ADMIN_NOTIFY_WEBHOOK_URL (POST concise JSON, no PII / secrets)
 *   - ADMIN_FEEDBACK_EMAIL + RESEND_API_KEY + RESEND_FROM (Resend email)
 *
 * Idempotency: KV key `art-edition-milestone-sent:{setId}:{threshold}` is written
 * before sending, so each (setId, threshold) alerts at most once across Stripe
 * redeliveries and the webhook / confirm-session double path.
 *
 * Hard invariant: nothing here throws. Missing config, KV errors, network errors,
 * timeouts and non-2xx responses are swallowed so the Stripe webhook / confirm
 * response is never affected.
 */

import type { Env } from "../types.ts";
import { editionSoldKey, findArtEditionSet } from "./artEditionCatalog.ts";

/** Local extension so `types.ts` stays untouched (fields already optional there since #28a). */
export type MilestoneNotifyEnv = Env & {
	ADMIN_NOTIFY_WEBHOOK_URL?: string;
	ADMIN_FEEDBACK_EMAIL?: string;
};

export const ART_EDITION_MILESTONE_THRESHOLDS: readonly number[] = Object.freeze([1, 10, 80]);

export const ART_EDITION_MILESTONE_NOTIFY_TIMEOUT_MS = 5000;

const RESEND_EMAILS_URL = "https://api.resend.com/emails";

export function artEditionMilestoneSentKey(setId: string, threshold: number): string {
	return `art-edition-milestone-sent:${setId}:${threshold}`;
}

function toCount(value: number): number {
	return Number.isFinite(value) ? Math.floor(value) : 0;
}

/** Thresholds crossed by moving from previousSoldCount to nextSoldCount. */
export function crossedArtEditionMilestones(
	previousSoldCount: number,
	nextSoldCount: number,
	thresholds: readonly number[] = ART_EDITION_MILESTONE_THRESHOLDS,
): number[] {
	const prev = toCount(previousSoldCount);
	const next = toCount(nextSoldCount);
	if (next <= prev) return [];
	return [...new Set(thresholds)]
		.filter((t) => Number.isInteger(t) && t > 0 && prev < t && next >= t)
		.sort((a, b) => a - b);
}

type FetchLike = typeof fetch;

function validWebhookUrl(raw: string | undefined): string | null {
	const value = (raw ?? "").trim();
	if (!value) return null;
	try {
		const url = new URL(value);
		if (url.protocol === "http:" || url.protocol === "https:") return url.toString();
	} catch {
		// misconfigured webhook URL: skip quietly
	}
	return null;
}

export type ArtEditionMilestoneNotice = {
	setId: string;
	threshold: number;
	soldCount: number;
	editionCap: number;
	remaining: number;
	timestamp: string;
};

function noticeText(n: ArtEditionMilestoneNotice): string {
	return `Yin's Art Collection: set ${n.setId} reached ${n.threshold} sold (sold ${n.soldCount} of ${n.editionCap}, ${n.remaining} remaining).`;
}

async function postWebhook(
	fetchImpl: FetchLike,
	url: string,
	notice: ArtEditionMilestoneNotice,
	timeoutMs: number,
): Promise<boolean> {
	try {
		const res = await fetchImpl(url, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				type: "art_edition_milestone",
				title: `Yin's Art Collection milestone: ${notice.setId} · ${notice.threshold}`,
				text: noticeText(notice),
				...notice,
			}),
			signal: AbortSignal.timeout(timeoutMs),
		});
		return res.ok;
	} catch {
		return false;
	}
}

async function postEmail(
	fetchImpl: FetchLike,
	opts: { apiKey: string; from: string; to: string; notice: ArtEditionMilestoneNotice; timeoutMs: number },
): Promise<boolean> {
	try {
		const res = await fetchImpl(RESEND_EMAILS_URL, {
			method: "POST",
			headers: {
				authorization: `Bearer ${opts.apiKey}`,
				"content-type": "application/json",
			},
			body: JSON.stringify({
				from: opts.from,
				to: [opts.to],
				subject: `[Samatia] Art Collection milestone: ${opts.notice.setId} reached ${opts.notice.threshold} sold`,
				text: [noticeText(opts.notice), "", `Time: ${opts.notice.timestamp}`].join("\n"),
			}),
			signal: AbortSignal.timeout(opts.timeoutMs),
		});
		return res.ok;
	} catch {
		return false;
	}
}

export type MaybeNotifyArtEditionMilestoneOptions = {
	env: MilestoneNotifyEnv;
	setId: string;
	previousSoldCount: number;
	nextSoldCount: number;
	editionCap: number;
	thresholds?: readonly number[];
	fetchImpl?: FetchLike;
	timeoutMs?: number;
	now?: () => Date;
};

export type ArtEditionMilestoneResult = {
	/** Thresholds for which at least one channel was attempted (marker claimed). */
	attempted: number[];
	webhookOk: number;
	emailOk: number;
};

/**
 * Best-effort milestone notification. Never throws; resolves with a summary.
 */
export async function maybeNotifyArtEditionMilestone(
	opts: MaybeNotifyArtEditionMilestoneOptions,
): Promise<ArtEditionMilestoneResult> {
	const result: ArtEditionMilestoneResult = { attempted: [], webhookOk: 0, emailOk: 0 };
	try {
		const setId = (opts.setId || "").trim();
		const kv = opts.env?.SANCTUARY_KV;
		if (!setId || !kv) return result;

		const crossed = crossedArtEditionMilestones(
			opts.previousSoldCount,
			opts.nextSoldCount,
			opts.thresholds ?? ART_EDITION_MILESTONE_THRESHOLDS,
		);
		if (crossed.length === 0) return result;

		const webhook = validWebhookUrl(opts.env.ADMIN_NOTIFY_WEBHOOK_URL);
		const adminEmail = (opts.env.ADMIN_FEEDBACK_EMAIL ?? "").trim();
		const apiKey = (opts.env.RESEND_API_KEY ?? "").trim();
		const from = (opts.env.RESEND_FROM ?? "").trim();
		const emailReady = Boolean(adminEmail && apiKey && from);
		// Nothing configured: do not claim markers, so a later configuration can still alert.
		if (!webhook && !emailReady) return result;

		const fetchImpl = opts.fetchImpl ?? fetch;
		const timeoutMs = opts.timeoutMs ?? ART_EDITION_MILESTONE_NOTIFY_TIMEOUT_MS;
		const soldCount = toCount(opts.nextSoldCount);
		const editionCap = toCount(opts.editionCap);

		for (const threshold of crossed) {
			const key = artEditionMilestoneSentKey(setId, threshold);
			try {
				if (await kv.get(key)) continue;
				await kv.put(key, (opts.now ?? (() => new Date()))().toISOString());
			} catch {
				// KV unavailable: skip rather than risk duplicate alerts.
				continue;
			}
			result.attempted.push(threshold);
			const notice: ArtEditionMilestoneNotice = {
				setId,
				threshold,
				soldCount,
				editionCap,
				remaining: Math.max(0, editionCap - soldCount),
				timestamp: (opts.now ?? (() => new Date()))().toISOString(),
			};
			const tasks: Promise<void>[] = [];
			if (webhook) {
				tasks.push(
					postWebhook(fetchImpl, webhook, notice, timeoutMs).then((ok) => {
						if (ok) result.webhookOk += 1;
					}),
				);
			}
			if (emailReady) {
				tasks.push(
					postEmail(fetchImpl, { apiKey, from, to: adminEmail, notice, timeoutMs }).then((ok) => {
						if (ok) result.emailOk += 1;
					}),
				);
			}
			await Promise.all(tasks);
		}
	} catch {
		// never throw
	}
	return result;
}

/**
 * Thin hook for the purchase paths. Call right after `noteEditionSale` returned "ok".
 * Reads the stored sold count, derives previous = next - 1, and notifies. Never throws.
 */
export async function notifyArtEditionMilestoneAfterSale(
	env: MilestoneNotifyEnv,
	artId: string,
	extra: { fetchImpl?: FetchLike; thresholds?: readonly number[] } = {},
): Promise<void> {
	try {
		const set = findArtEditionSet(artId);
		if (!set || !env?.SANCTUARY_KV) return;
		const raw = await env.SANCTUARY_KV.get(editionSoldKey(set.id));
		const next = raw ? Number(raw) : 0;
		if (!Number.isInteger(next) || next <= 0) return;
		await maybeNotifyArtEditionMilestone({
			env,
			setId: set.id,
			previousSoldCount: next - 1,
			nextSoldCount: next,
			editionCap: set.editionLimit,
			...extra,
		});
	} catch {
		// never throw
	}
}
