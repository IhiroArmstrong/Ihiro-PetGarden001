import { errorJson } from "../lib/http.ts";

/**
 * Hard-coded per-minute budget for local / single-isolate stubs.
 * TODO: move counters to Workers KV (or Durable Object) so limits are shared
 * across isolates and survive warm restarts. In-memory Map is isolate-local only.
 */
export const RATE_LIMIT_PER_MINUTE = 60;

/**
 * Tip Jar: email restore — tighter than global (product: 5–10/min/IP).
 * Also used for verify-sanctuary / verify-membership (OTP confirm).
 */
export const VERIFY_TIP_RATE_LIMIT_PER_MINUTE = 10;

/** Restore OTP request — blunt email-bomb / Resend burn (per IP). */
export const RESTORE_OTP_REQUEST_RATE_LIMIT_PER_MINUTE = 5;

/** Stay in touch subscribe — same Resend-burn budget as OTP request. */
export const NEWSLETTER_SUBSCRIBE_RATE_LIMIT_PER_MINUTE = 5;

/** Quiet Together peek/heartbeat/leave — anonymous, no email. */
export const LANTERN_PRESENCE_RATE_LIMIT_PER_MINUTE = 40;
export const FOCUS_CIRCLE_RATE_LIMIT_PER_MINUTE = 20;

/** T81 practice study ingest / delete (per IP; no study rows on 429). */
export const CO_PRACTICE_RESEARCH_INGEST_RATE_LIMIT_PER_MINUTE = 20;

/** T119 custom ritual short-link share (per IP; memory only). */
export const CUSTOM_RITUAL_SHARE_POST_RATE_LIMIT_PER_MINUTE = 10;
export const CUSTOM_RITUAL_SHARE_GET_RATE_LIMIT_PER_MINUTE = 60;
export const CUSTOM_RITUAL_SHARE_DELETE_RATE_LIMIT_PER_MINUTE = 10;

/**
 * Stripe webhook: exempt from global 60/min, but still capped to blunt
 * unsigned flood DoS on HMAC verification (product: ~300/min/IP).
 */
export const STRIPE_WEBHOOK_RATE_LIMIT_PER_MINUTE = 300;

const WINDOW_MS = 60_000;

type Bucket = {
	count: number;
	windowStart: number;
};

const buckets = new Map<string, Bucket>();

/** Prefer Bearer token; fall back to CF / proxy IP; last resort "anonymous". */
export function rateLimitKey(request: Request): string {
	const auth = request.headers.get("authorization");
	if (auth) {
		const match = /^Bearer\s+(\S+)/i.exec(auth.trim());
		if (match?.[1]) {
			return `token:${match[1]}`;
		}
	}

	const ip =
		request.headers.get("cf-connecting-ip") ||
		request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
		request.headers.get("x-real-ip");

	if (ip) {
		return `ip:${ip}`;
	}

	return "anonymous";
}

/**
 * Fixed window: at most `limit` hits per key / minute.
 * Returns null if allowed; otherwise a 429 Response.
 */
export function enforceRateLimit(
	request: Request,
	opts: { limit?: number; bucketPrefix?: string } = {},
): Response | null {
	const limit = opts.limit ?? RATE_LIMIT_PER_MINUTE;
	const prefix = opts.bucketPrefix ?? "global";
	const key = `${prefix}:${rateLimitKey(request)}`;
	const now = Date.now();
	let bucket = buckets.get(key);

	if (!bucket || now - bucket.windowStart >= WINDOW_MS) {
		bucket = { count: 0, windowStart: now };
		buckets.set(key, bucket);
	}

	bucket.count += 1;

	if (bucket.count > limit) {
		const retryAfterSec = Math.max(
			1,
			Math.ceil((bucket.windowStart + WINDOW_MS) / 1000 - now / 1000),
		);
		const res = errorJson(
			429,
			"rate_limited",
			`Too many requests; limit is ${limit} per minute`,
		);
		res.headers.set("retry-after", String(retryAfterSec));
		return res;
	}

	return null;
}

/** Test / local reset hook (not exposed on HTTP). */
export function __resetRateLimitForTests(): void {
	buckets.clear();
}
