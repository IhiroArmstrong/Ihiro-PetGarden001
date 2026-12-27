/**
 * #28a in-app feedback intake — POST /api/feedback.
 *
 * Persists one feedback record to KV (FEEDBACK_KV, falling back to
 * GROWTH_METRICS_KV) and then makes a best-effort admin notification
 * (webhook and/or Resend email). Notification failures never change the
 * user's 200 response once the record is stored.
 */

import { json } from "../lib/http.ts";
import { sendTransactionalEmail } from "../lib/resend.ts";
import type { Env } from "../types.ts";

export const FEEDBACK_CATEGORIES = ["bug", "idea", "question", "other"] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export const FEEDBACK_LOCALES = ["en", "zh", "ja"] as const;
export type FeedbackLocale = (typeof FEEDBACK_LOCALES)[number];

export const FEEDBACK_MESSAGE_MAX = 2000;
export const FEEDBACK_EMAIL_MAX = 254;
export const FEEDBACK_META_MAX = 64;
export const FEEDBACK_RATE_LIMIT = 5;
export const FEEDBACK_RATE_WINDOW_SECONDS = 600;
export const FEEDBACK_NOTIFY_TIMEOUT_MS = 5000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CATEGORY_SET = new Set<string>(FEEDBACK_CATEGORIES);
const LOCALE_SET = new Set<string>(FEEDBACK_LOCALES);

export interface FeedbackRecord {
	id: string;
	submittedAt: string;
	category: FeedbackCategory;
	message: string;
	replyEmail: string | null;
	appVersion: string | null;
	locale: FeedbackLocale | null;
	platform: string | null;
}

export function feedbackKvKey(submittedAt: string, id: string): string {
	return `feedback:${submittedAt}:${id}`;
}

export function feedbackRateLimitKey(ip: string, nowMs: number): string {
	const windowIndex = Math.floor(nowMs / (FEEDBACK_RATE_WINDOW_SECONDS * 1000));
	return `feedback-rl:${ip}:${windowIndex}`;
}

function feedbackKv(env: Env): KVNamespace | undefined {
	return env.FEEDBACK_KV ?? env.GROWTH_METRICS_KV;
}

function clientIp(request: Request): string {
	return (
		request.headers.get("cf-connecting-ip") ||
		request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
		"unknown"
	);
}

function invalid(message: string): Response {
	return json({ ok: false, code: "INVALID_INPUT", message }, 400);
}

function storageUnavailable(): Response {
	return json(
		{
			ok: false,
			code: "STORAGE_UNAVAILABLE",
			message: "Feedback could not be saved right now. Please try again later.",
		},
		503,
	);
}

type Parsed = { ok: true; value: Omit<FeedbackRecord, "id" | "submittedAt"> } | { ok: false; response: Response };

function optionalTrimmed(
	record: Record<string, unknown>,
	field: string,
	max: number,
): { ok: true; value: string | null } | { ok: false; response: Response } {
	const raw = record[field];
	if (raw === undefined || raw === null) return { ok: true, value: null };
	if (typeof raw !== "string") {
		return { ok: false, response: invalid(`${field} must be a string`) };
	}
	const trimmed = raw.trim();
	if (trimmed === "") return { ok: true, value: null };
	if (trimmed.length > max) {
		return { ok: false, response: invalid(`${field} must be at most ${max} characters`) };
	}
	return { ok: true, value: trimmed };
}

export function parseFeedbackBody(body: unknown): Parsed {
	if (body === null || typeof body !== "object" || Array.isArray(body)) {
		return { ok: false, response: invalid("Request body must be a JSON object") };
	}
	const record = body as Record<string, unknown>;

	const category = record.category;
	if (typeof category !== "string" || !CATEGORY_SET.has(category)) {
		return {
			ok: false,
			response: invalid("category must be one of: bug, idea, question, other"),
		};
	}

	if (typeof record.message !== "string") {
		return { ok: false, response: invalid("message must be a string") };
	}
	const message = record.message.trim();
	if (message.length < 1 || message.length > FEEDBACK_MESSAGE_MAX) {
		return {
			ok: false,
			response: invalid(`message must be 1 to ${FEEDBACK_MESSAGE_MAX} characters`),
		};
	}

	const email = optionalTrimmed(record, "replyEmail", FEEDBACK_EMAIL_MAX);
	if (!email.ok) return email;
	if (email.value !== null && !EMAIL_RE.test(email.value)) {
		return { ok: false, response: invalid("replyEmail must be a valid email address") };
	}

	const appVersion = optionalTrimmed(record, "appVersion", FEEDBACK_META_MAX);
	if (!appVersion.ok) return appVersion;
	const platform = optionalTrimmed(record, "platform", FEEDBACK_META_MAX);
	if (!platform.ok) return platform;

	let locale: FeedbackLocale | null = null;
	const localeRaw = record.locale;
	if (localeRaw !== undefined && localeRaw !== null) {
		if (typeof localeRaw !== "string") {
			return { ok: false, response: invalid("locale must be one of: en, zh, ja") };
		}
		const trimmed = localeRaw.trim();
		if (trimmed !== "") {
			if (!LOCALE_SET.has(trimmed)) {
				return { ok: false, response: invalid("locale must be one of: en, zh, ja") };
			}
			locale = trimmed as FeedbackLocale;
		}
	}

	return {
		ok: true,
		value: {
			category: category as FeedbackCategory,
			message,
			replyEmail: email.value,
			appVersion: appVersion.value,
			locale,
			platform: platform.value,
		},
	};
}

function notificationText(record: FeedbackRecord): string {
	return [
		`New Samatia feedback (${record.category})`,
		record.message,
		`Reply: ${record.replyEmail ?? "-"}`,
		`Locale: ${record.locale ?? "-"} · Version: ${record.appVersion ?? "-"} · Platform: ${record.platform ?? "-"}`,
		`ID: ${record.id} · ${record.submittedAt}`,
	].join("\n");
}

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

async function notifyWebhook(url: string, record: FeedbackRecord): Promise<boolean> {
	const title = `Samatia feedback: ${record.category}`;
	const res = await fetch(url, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({
			text: notificationText(record),
			title,
			category: record.category,
			message: record.message,
			replyEmail: record.replyEmail,
			locale: record.locale,
			appVersion: record.appVersion,
			platform: record.platform,
			id: record.id,
			submittedAt: record.submittedAt,
		}),
		signal: AbortSignal.timeout(FEEDBACK_NOTIFY_TIMEOUT_MS),
	});
	return res.ok;
}

async function notifyEmail(env: Env, to: string, record: FeedbackRecord): Promise<boolean> {
	const result = await sendTransactionalEmail({
		apiKey: env.RESEND_API_KEY ?? "",
		from: env.RESEND_FROM ?? "",
		to,
		subject: `[Samatia feedback] ${record.category}`,
		text: notificationText(record),
	});
	return result.ok;
}

/** Best-effort: resolves true when at least one configured channel succeeded. Never throws. */
export async function notifyAdmins(env: Env, record: FeedbackRecord): Promise<boolean> {
	const tasks: Promise<boolean>[] = [];
	const webhook = validWebhookUrl(env.ADMIN_NOTIFY_WEBHOOK_URL);
	if (webhook) {
		tasks.push(notifyWebhook(webhook, record).catch(() => false));
	}
	const adminEmail = (env.ADMIN_FEEDBACK_EMAIL ?? "").trim();
	if (adminEmail && (env.RESEND_API_KEY ?? "").trim()) {
		tasks.push(notifyEmail(env, adminEmail, record).catch(() => false));
	}
	if (tasks.length === 0) return false;
	const results = await Promise.all(tasks);
	return results.some(Boolean);
}

export async function handleFeedback(request: Request, env: Env): Promise<Response> {
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return invalid("Request body must be valid JSON");
	}
	const parsed = parseFeedbackBody(body);
	if (!parsed.ok) return parsed.response;

	const kv = feedbackKv(env);
	if (!kv) return storageUnavailable();

	const rlKey = feedbackRateLimitKey(clientIp(request), Date.now());
	let count: number;
	try {
		const raw = await kv.get(rlKey);
		const n = raw === null ? 0 : Number.parseInt(raw, 10);
		count = Number.isFinite(n) && n > 0 ? n : 0;
		if (count >= FEEDBACK_RATE_LIMIT) {
			const res = json(
				{
					ok: false,
					code: "RATE_LIMITED",
					message: "Too many feedback submissions. Please try again in a little while.",
				},
				429,
			);
			res.headers.set("retry-after", String(FEEDBACK_RATE_WINDOW_SECONDS));
			return res;
		}
		await kv.put(rlKey, String(count + 1), {
			expirationTtl: FEEDBACK_RATE_WINDOW_SECONDS,
		});
	} catch {
		return storageUnavailable();
	}

	const record: FeedbackRecord = {
		id: crypto.randomUUID(),
		submittedAt: new Date().toISOString(),
		...parsed.value,
	};

	try {
		await kv.put(feedbackKvKey(record.submittedAt, record.id), JSON.stringify(record));
	} catch {
		return storageUnavailable();
	}

	let notified = false;
	try {
		notified = await notifyAdmins(env, record);
	} catch {
		notified = false;
	}

	return json({ ok: true, id: record.id, notified }, 200);
}
