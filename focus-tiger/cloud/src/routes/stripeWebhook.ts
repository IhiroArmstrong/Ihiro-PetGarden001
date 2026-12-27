import { errorJson, json } from "../lib/http";
import {
	chargeIdFromPaymentIntent,
	emailFromCheckoutSession,
	paymentIntentIdFromCheckoutSession,
	retrievePaymentIntent,
	verifyStripeWebhookSignatureDetailed,
	type StripeCharge,
	type StripeCheckoutSession,
	type StripeInvoice,
	type StripeSubscription,
} from "../lib/stripe";
import { normalizeEmail as normalizeTipEmail, writeTip } from "../lib/tipKv";
import {
	normalizeEmail as normalizeSanctuaryEmail,
	writeSanctuary,
} from "../lib/sanctuaryKv";
import { writeCompanionAddon } from "../lib/companionAddonKv";
import { findArtCollectionWork } from "../lib/artCollectionCatalog";
import {
	grantArtPurchase,
	indexArtCollectionPurchase,
	isArtPieceOwned,
	isArtReceiptRevoked,
	normalizeArtEmail,
	noteEditionSale,
	readArtCollection,
	writeArtCollection,
} from "../lib/artCollectionKv";
import { handleArtCollectionChargeRefunded } from "./artCollectionStripeWebhook";
import { notifyArtEditionMilestoneAfterSale } from "../lib/artEditionMilestoneNotify";
import {
	handleMembershipCheckoutCompleted,
	handleMembershipInvoicePaid,
	handleMembershipInvoicePaymentFailed,
	handleMembershipSubscriptionDeleted,
	handleMembershipSubscriptionUpdated,
} from "./membershipStripeWebhook";
import { withMembershipWebhookIdempotency } from "../lib/membershipWebhookIdempotency.ts";
import type { Env } from "../types";

type StripeEvent = {
	id?: string;
	type?: string;
	data?: {
		object?: Record<string, unknown>;
	};
};

/**
 * POST /api/stripe-webhook
 * - mode=payment + metadata.product tip|sanctuary → TIP_KV / SANCTUARY_KV
 * - Membership subscription lifecycle → MEMBERSHIP_KV (Prompt 9)
 * Missing tip/sanctuary metadata defaults to tip (legacy sessions).
 */
export async function handleStripeWebhook(
	request: Request,
	env: Env,
): Promise<Response> {
	const webhookSecret = (env.STRIPE_WEBHOOK_SECRET || "").trim();
	if (!webhookSecret) {
		return errorJson(503, "misconfigured", "Webhook secret not configured");
	}

	// Reject oversized bodies before reading / verifying (Stripe events are a few KB).
	const declaredLength = Number(request.headers.get("content-length") || "0");
	if (Number.isFinite(declaredLength) && declaredLength > MAX_WEBHOOK_BODY_CHARS) {
		return errorJson(413, "payload_too_large", "Webhook body is too large");
	}

	const payload = await request.text();
	if (payload.length > MAX_WEBHOOK_BODY_CHARS) {
		return errorJson(413, "payload_too_large", "Webhook body is too large");
	}
	const signatureHeader = request.headers.get("stripe-signature");
	const verified = await verifyStripeWebhookSignatureDetailed({
		payload,
		signatureHeader,
		webhookSecret,
	});
	if (!verified.ok) {
		console.error("[stripe-webhook] signature rejected", {
			reason: verified.reason,
		});
		return errorJson(
			400,
			"invalid_signature",
			"Stripe signature verification failed",
		);
	}

	let parsed: unknown;
	try {
		parsed = JSON.parse(payload);
	} catch {
		console.error("[stripe-webhook] invalid JSON body");
		return errorJson(400, "invalid_json", "Webhook body must be JSON");
	}
	// `null` parses fine but is not an event; reading `.type` from it used to throw.
	if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
		console.error("[stripe-webhook] JSON body is not an event object");
		return errorJson(400, "invalid_json", "Webhook body must be a JSON object");
	}
	const event = parsed as StripeEvent;

	const type = typeof event.type === "string" ? event.type : "";
	const rawObject: unknown = event.data && typeof event.data === "object" ? event.data.object : undefined;
	const object =
		rawObject && typeof rawObject === "object" && !Array.isArray(rawObject)
			? (rawObject as Record<string, unknown>)
			: undefined;
	const eventId = typeof event.id === "string" ? event.id.trim() : "";

	try {
		return await dispatchStripeEvent(env, type, object, eventId);
	} catch {
		// KV / storage failure: controlled 503 so Stripe retries later.
		// Never echo the internal error (may contain KV keys or emails).
		console.error("[stripe-webhook] storage failure while handling event", { type });
		return errorJson(503, "storage_unavailable", "Webhook storage is temporarily unavailable");
	}
}

/** Upper bound for a webhook body (characters); real Stripe events are far smaller. */
const MAX_WEBHOOK_BODY_CHARS = 1_000_000;

async function dispatchStripeEvent(
	env: Env,
	type: string,
	object: Record<string, unknown> | undefined,
	eventId: string,
): Promise<Response> {
	switch (type) {
		case "checkout.session.completed":
			return handleCheckoutSessionCompleted(env, object, eventId);
		case "invoice.paid":
			return withMembershipWebhookIdempotency(env, eventId, () =>
				handleMembershipInvoicePaid({
					env,
					invoice: (object || {}) as StripeInvoice,
				}),
			);
		case "invoice.payment_failed":
			return withMembershipWebhookIdempotency(env, eventId, () =>
				handleMembershipInvoicePaymentFailed({
					env,
					invoice: (object || {}) as StripeInvoice,
				}),
			);
		case "customer.subscription.updated":
			return withMembershipWebhookIdempotency(env, eventId, () =>
				handleMembershipSubscriptionUpdated({
					env,
					subscription: (object || {}) as StripeSubscription,
				}),
			);
		case "customer.subscription.deleted":
			return withMembershipWebhookIdempotency(env, eventId, () =>
				handleMembershipSubscriptionDeleted({
					env,
					subscription: (object || {}) as StripeSubscription,
				}),
			);
		case "charge.refunded":
			return handleArtCollectionChargeRefunded(
				env,
				(object || {}) as StripeCharge,
			);
		default:
			return json({ received: true, ignored: true, reason: "unhandled_type" });
	}
}

async function handleCheckoutSessionCompleted(
	env: Env,
	object: Record<string, unknown> | undefined,
	eventId: string,
): Promise<Response> {
	const session = object as StripeCheckoutSession | undefined;
	if (!session) {
		return json({ received: true, ignored: true, reason: "no_object" });
	}

	const mode = session.mode;

	if (mode === "subscription") {
		// An explicitly unpaid subscription Checkout (async payment still pending)
		// must not activate membership. Missing payment_status keeps the existing
		// behaviour: the handler still requires the subscription to be active/trialing.
		if (session.payment_status === "unpaid") {
			return json({ received: true, ignored: true, reason: "not_paid" });
		}
		return withMembershipWebhookIdempotency(env, eventId, () =>
			handleMembershipCheckoutCompleted({ env, session }),
		);
	}

	if (mode && mode !== "payment") {
		return json({ received: true, ignored: true, reason: "unsupported_mode" });
	}

	// —— one-time payment: tip / sanctuary (unchanged) ——
	// Grant only when payment_status === "paid"; a missing payment_status
	// must not write tip / sanctuary / add-on / art entitlements either.
	if (session.payment_status !== "paid") {
		return json({ received: true, ignored: true, reason: "not_paid" });
	}

	const product = session.metadata?.product || "tip";
	const emailRaw = emailFromCheckoutSession(session);
	if (!emailRaw) {
		console.warn(
			"[stripe-webhook] checkout.session.completed without email; session=",
			session.id,
		);
		return json({ received: true, ignored: true, reason: "missing_email" });
	}

	if (product === "companion-addon") {
		if (!env.SANCTUARY_KV) {
			return errorJson(503, "misconfigured", "SANCTUARY_KV not bound");
		}
		const email = normalizeSanctuaryEmail(emailRaw);
		await writeCompanionAddon(env.SANCTUARY_KV, email, {
			unlocked: true,
			unlockedAt: new Date().toISOString(),
			receiptId: typeof session.id === "string" ? session.id : "unknown",
			itemId: session.metadata?.itemId || "companion.addon.lifetime",
		});
		return json({ received: true, stored: true, product: "companion-addon" });
	}

	if (product === "art-collection") {
		if (!env.SANCTUARY_KV) {
			return errorJson(503, "misconfigured", "SANCTUARY_KV not bound");
		}
		const artId = session.metadata?.artId || "";
		if (!findArtCollectionWork(artId)) {
			return json({ received: true, ignored: true, reason: "unknown_art" });
		}
		const email = normalizeArtEmail(emailRaw);
		const existing = await readArtCollection(env.SANCTUARY_KV, email);
		const receiptId = typeof session.id === "string" ? session.id : "unknown";
		if (isArtReceiptRevoked(existing, artId, receiptId)) {
			return json({
				received: true,
				ignored: true,
				reason: "already_revoked",
				product: "art-collection",
			});
		}
		const ownedAt = new Date().toISOString();
		const editionNote = await noteEditionSale(
			env.SANCTUARY_KV,
			artId,
			isArtPieceOwned(existing, artId),
		);
		if (editionNote === "closed") {
			return json({ received: true, stored: false, reason: "edition_closed" });
		}
		if (editionNote === "ok") {
			// #29 best-effort sales milestone alert; never affects the response.
			try {
				await notifyArtEditionMilestoneAfterSale(env, artId);
			} catch {
				// swallow
			}
		}
		const next = grantArtPurchase(existing, artId, ownedAt, receiptId);
		await writeArtCollection(env.SANCTUARY_KV, email, next);
		const chargeId = await resolveArtCollectionChargeId(env, session);
		await indexArtCollectionPurchase(env.SANCTUARY_KV, {
			email,
			artId,
			receiptId,
			chargeId,
		});
		return json({ received: true, stored: true, product: "art-collection" });
	}

	if (product === "sanctuary") {
		if (!env.SANCTUARY_KV) {
			return errorJson(503, "misconfigured", "SANCTUARY_KV not bound");
		}
		const email = normalizeSanctuaryEmail(emailRaw);
		await writeSanctuary(env.SANCTUARY_KV, email, {
			unlocked: true,
			unlockedAt: new Date().toISOString(),
			receiptId: typeof session.id === "string" ? session.id : "unknown",
			itemId: session.metadata?.itemId || "yin-sanctuary-lifetime",
		});
		return json({ received: true, stored: true, product: "sanctuary" });
	}

	if (product === "membership") {
		// Belongs on subscription Checkout; refuse to write tip by mistake.
		console.warn(
			"[stripe-webhook] membership metadata on payment-mode session; session=",
			session.id,
		);
		return json({
			received: true,
			ignored: true,
			reason: "membership_requires_subscription_mode",
		});
	}

	if (!env.TIP_KV) {
		return errorJson(503, "misconfigured", "TIP_KV not bound");
	}

	const email = normalizeTipEmail(emailRaw);
	const lastTippedAt = new Date().toISOString();
	const receiptId = typeof session.id === "string" ? session.id : "unknown";

	const existingRaw = await env.TIP_KV.get(`tip:${email}`);
	let tipCount = 1;
	if (existingRaw) {
		try {
			const prev = JSON.parse(existingRaw) as {
				tipCount?: number;
				receiptId?: unknown;
			};
			// Stripe may redeliver checkout.session.completed for the same
			// session under a new event id; the same receipt must not count twice.
			if (
				receiptId !== "unknown" &&
				typeof prev.receiptId === "string" &&
				prev.receiptId === receiptId
			) {
				return json({
					received: true,
					stored: true,
					duplicate: true,
					product: "tip",
				});
			}
			const n = Number(prev.tipCount);
			if (Number.isFinite(n) && n > 0) tipCount = Math.floor(n) + 1;
		} catch {
			tipCount = 1;
		}
	}

	await writeTip(env.TIP_KV, email, {
		tipped: true,
		tipCount,
		lastTippedAt,
		receiptId,
	});

	return json({ received: true, stored: true, product: "tip" });
}

async function resolveArtCollectionChargeId(
	env: Env,
	session: StripeCheckoutSession,
): Promise<string | undefined> {
	const secret = (env.STRIPE_SECRET_KEY || "").trim();
	const paymentIntentId = paymentIntentIdFromCheckoutSession(session);
	if (!secret || !paymentIntentId) return undefined;
	try {
		const paymentIntent = await retrievePaymentIntent({
			secretKey: secret,
			paymentIntentId,
		});
		return chargeIdFromPaymentIntent(paymentIntent) || undefined;
	} catch {
		return undefined;
	}
}
