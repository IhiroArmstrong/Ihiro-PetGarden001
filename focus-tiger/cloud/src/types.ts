/**
 * Worker bindings for Focus Tiger cloud API.
 *
 * Secrets (wrangler secret put — never commit values):
 *   STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET
 *   RESEND_API_KEY, RESTORE_OTP_PEPPER, NEWSLETTER_DIGEST_PUBLISH_SECRET,
 *   SYSTEM_MAINT_PUBLISH_SECRET
 *
 * Vars / wrangler.jsonc (non-secret):
 *   STRIPE_PRICE_ID, STRIPE_SANCTUARY_PRICE_ID, STRIPE_MEMBERSHIP_PRICE_ID
 *   STRIPE_MEMBERSHIP_YEARLY_PRICE_ID (yearly Test Mode US$47.99; see wrangler vars)
 *   STRIPE_PRO_PRICE_ID reserved in docs (price_1U6EB1FuIhgJPGLiuciuX1to) — no checkout yet
 *   STRIPE_COMPANION_ADDON_PRICE_ID reserved in docs (price_1U6GnXFuIhgJPGLiNlXs0IKe) — no checkout yet
 *   Checkout success/cancel URLs, ALLOWED_ORIGIN, RESEND_FROM, NEWSLETTER_FROM
 */
export interface Env {
	TIP_KV: KVNamespace;
	SANCTUARY_KV: KVNamespace;
	MEMBERSHIP_KV: KVNamespace;
	/** Restore OTP challenges only (not entitlement records). */
	OTP_KV: KVNamespace;
	/** Practice-memory snapshot blobs (not tip/sanctuary/membership/OTP). */
	PRACTICE_BACKUP_KV: KVNamespace;
	/** Stay in touch list (email + unsub token). Not Resend Audiences. */
	NEWSLETTER_KV: KVNamespace;
	/** YPE L2 personalization signals + Pack (not tip/backup/funnel). */
	YPE_PERSONALIZATION_KV: KVNamespace;
	/** Growth metrics remote params (not entitlement / taste / YPE). */
	GROWTH_METRICS_KV: KVNamespace;
	/** Taste-layer weight pools + Honesty long-sit threshold (not growth / YPE). */
	TASTE_LAYER_KV: KVNamespace;
	/** Custom ritual short-link shares only (not recipe / backup / tip). */
	CUSTOM_RITUAL_SHARE_KV: KVNamespace;
	/** T54 de-identified study rows only (not YPE / backup / funnel / tip). Bind on deploy. */
	T54_RESEARCH_KV?: KVNamespace;
	/** T81 practice study weekly aggregates (not T54 / YPE / backup / funnel / tip). */
	CO_PRACTICE_RESEARCH_KV?: KVNamespace;

	STRIPE_SECRET_KEY?: string;
	STRIPE_WEBHOOK_SECRET?: string;
	RESEND_API_KEY?: string;
	/** HMAC pepper for restore OTP hashes (never log). */
	RESTORE_OTP_PEPPER?: string;

	STRIPE_PRICE_ID?: string;
	CHECKOUT_SUCCESS_URL?: string;
	CHECKOUT_CANCEL_URL?: string;

	/** Lifetime Sanctuary Price ID (separate from tip). */
	STRIPE_SANCTUARY_PRICE_ID?: string;
	SANCTUARY_CHECKOUT_SUCCESS_URL?: string;
	SANCTUARY_CHECKOUT_CANCEL_URL?: string;

	/** Yin Membership recurring Price ID (separate from tip / sanctuary). */
	STRIPE_MEMBERSHIP_PRICE_ID?: string;
	/** Yin Membership yearly Price ID (same product, interval=year). */
	STRIPE_MEMBERSHIP_YEARLY_PRICE_ID?: string;
	MEMBERSHIP_CHECKOUT_SUCCESS_URL?: string;
	MEMBERSHIP_CHECKOUT_CANCEL_URL?: string;
	/** Stripe Billing Portal return URL (Membership Manage). */
	MEMBERSHIP_PORTAL_RETURN_URL?: string;

	/** Focus Tiger Pro recurring Price ID (Support card 4). */
	STRIPE_PRO_PRICE_ID?: string;
	PRO_CHECKOUT_SUCCESS_URL?: string;
	PRO_CHECKOUT_CANCEL_URL?: string;

	/** Lifetime AI Companion add-on one-time Price ID (Support card 5). */
	STRIPE_COMPANION_ADDON_PRICE_ID?: string;
	COMPANION_ADDON_CHECKOUT_SUCCESS_URL?: string;
	COMPANION_ADDON_CHECKOUT_CANCEL_URL?: string;

	/** Yin's Art Collection one-time Checkout return URLs. Prices live in code. */
	ART_COLLECTION_CHECKOUT_SUCCESS_URL?: string;
	ART_COLLECTION_CHECKOUT_CANCEL_URL?: string;
	/**
	 * Private high-resolution PNGs. Not the public install bundle.
	 * Object keys are `private/art-hd/{hdId}.png`.
	 */
	ART_COLLECTION_HD?: R2Bucket;

	/** Exact browser Origin allowed for CORS, or comma-separated list. */
	ALLOWED_ORIGIN?: string;
	/** Optional alias of ALLOWED_ORIGIN (comma-separated). */
	ALLOWED_ORIGINS?: string;

	/**
	 * T93 D2: set `true`/`1` to keep practice-backup routes 410 (audit).
	 * Missing / other values → OTP and snapshot routes are allowed in source.
	 * Production stays 410 until a deploy of this code.
	 */
	PRACTICE_BACKUP_WRITES_DISABLED?: string;

	/** Plan A option 1: set false/0 to pause new Pro / companion add-on checkout (410). */
	PLAN_A_OPTION1_NEW_CHECKOUT_ENABLED?: string;

	/** Resend From header, e.g. "Yin <restore@twinsology.com>". */
	RESEND_FROM?: string;
	/** Newsletter welcome From — hello@ only; never fall back to RESEND_FROM. */
	NEWSLETTER_FROM?: string;
	/** Bearer secret for POST /api/newsletter/digest/publish (ops only). */
	NEWSLETTER_DIGEST_PUBLISH_SECRET?: string;
	/** Bearer secret for POST /api/system-maint/publish (ops only; not newsletter). */
	SYSTEM_MAINT_PUBLISH_SECRET?: string;
	/** Read token for GET /api/site-analytics/summary (Marketing B2; unset → 503). */
	SITE_ANALYTICS_READ_TOKEN?: string;

	/** #28a in-app feedback records + IP soft rate limit. Falls back to GROWTH_METRICS_KV when unbound. */
	FEEDBACK_KV?: KVNamespace;
	/** #28a optional admin webhook (Slack / Discord / Bark / generic). Unset → skipped. */
	ADMIN_NOTIFY_WEBHOOK_URL?: string;
	/** #28a optional admin inbox for feedback notification email (needs RESEND_API_KEY + RESEND_FROM). */
	ADMIN_FEEDBACK_EMAIL?: string;
}

/** Provisional request bodies — awaiting product review of field names. */
export interface DailyMessageRequest {
	/** BCP-47 / app locale, e.g. "en" | "zh" */
	locale: string;
	/** Client local calendar day YYYY-MM-DD (daily message keying) */
	localDate: string;
}

export interface EmotionWeightRequest {
	/** EmotionController / EMOTION_BIBLE key, e.g. "Idle" | "Celebrating" */
	emotionKey: string;
	/** Session phase hint, e.g. "arrive" | "focus" | "recover" | "reflect" */
	sessionPhase: string;
}

export interface DailyMessageResponse {
	schemaVersion: number;
	locale: string;
	pool: Array<{ id: string; text: string; attribution?: string }>;
	message: string;
	variantSeed: string;
}

export interface QuietLineResponse {
	schemaVersion: number;
	locale: string;
	pool: Array<{ key: string; text: string }>;
	variantSeed: string;
}

export interface ConfideCopyResponse {
	schemaVersion: number;
	locale: string;
	templates: Array<{ key: string; text: string }>;
	corpus: Array<{ id: string; text: string }>;
	variantSeed: string;
}

export interface CalmActionCopyResponse {
	schemaVersion: number;
	locale: string;
	recover: Array<{ id: string; text: string }>;
	arrive: Array<{ id: string; text: string }>;
	reflect: Array<{ id: string; text: string }>;
	variantSeed: string;
}

export interface CompanionChannelCopyLine {
	id: string;
	text: string;
	reviewed: true;
	reviewer: string;
	reviewerType: string;
	reviewedOn: string;
	contentHash: string;
}

export interface CompanionChannelCopyResponse {
	schemaVersion: number;
	locale: string;
	overlayLive: boolean;
	companionChannelCopy: {
		channels: Array<{
			channelId: string;
			subtypeId: string;
			anchorId: string;
			lines: CompanionChannelCopyLine[];
		}>;
	};
	variantSeed: string;
}

export interface EmotionWeightResponse {
	schemaVersion: number;
	variant: string;
	weight: number;
	riseInterruptPool: Array<{ key: string; weight: number }>;
	welcomePool: Array<{ key: string; weight: number }>;
	lightCompletePool: Array<{ key: string; weight: number }>;
	honestyLongMinMinutes: number;
}

export interface GrowthMetricsConfigResponse {
	schemaVersion: number;
	dailyScoreCapMinutes: number;
	lotusFirstBloomMinutes: number;
	lotusEarlyStepMinutes: number;
	lotusEarlyBloomLast: number;
	lotusLaterStepMinutes: number;
	lotusRingCapacity: number;
	/** Optional reminder cadence overrides (schema v1, additive). */
	sharedDailyReminderLimit?: number;
	mindfulAcknowledgeThresholdSeconds?: number;
	mindfulStretchThresholdSeconds?: number;
	stretchResetAfterInactiveMs?: number;
	activeRecoverCooldownMs?: number;
}

export interface CreateCheckoutSessionResponse {
	url: string;
}

export interface VerifySupporterResponse {
	tipped: boolean;
	lastTippedAt?: string;
}
