import { errorJson, json } from "../lib/http.ts";
import {
	emailFromCheckoutSession,
	emailFromSubscription,
	isActiveMembershipSubscriptionStatus,
	periodEndsAtFromSubscription,
	retrieveCheckoutSession,
	retrieveSubscription,
	subscriptionIdFromCheckoutSession,
} from "../lib/stripe.ts";
import {
	normalizeEmail,
	normalizeMembershipPlanId,
	readMembership,
	upsertActiveMembership,
} from "../lib/membershipKv.ts";
import { mintMembershipDeviceToken } from "../lib/membershipDeviceToken.ts";
import type { Env } from "../types.ts";

/** Stripe Checkout Session ids: `cs_` + ASCII letters / digits / `_` (≤ 255 chars). */
const CHECKOUT_SESSION_ID_RE = /^cs_[A-Za-z0-9_]{1,252}$/;
/** Stripe Subscription ids: `sub_` + ASCII letters / digits / `_` (≤ 255 chars). */
const SUBSCRIPTION_ID_RE = /^sub_[A-Za-z0-9_]{1,251}$/;

const STRIPE_UNAVAILABLE_DETAIL = "Could not confirm the membership right now";

/**
 * POST /api/confirm-membership-session
 * Body: { sessionId: string }
 *
 * Server retrieves Checkout Session + Subscription from Stripe.
 * Only unlocks when metadata.product === membership, mode === subscription,
 * and subscription status is active|trialing.
 * Client must NOT unlock from query alone (same restraint as Sanctuary).
 *
 * On success also mints a deviceToken (when email + OTP_KV + pepper available)
 * so Provider poll / Portal work without requiring a later restore OTP.
 */
export async function handleConfirmMembershipSession(
	request: Request,
	env: Env,
): Promise<Response> {
	const secret = (env.STRIPE_SECRET_KEY || "").trim();
	if (!secret) {
		return errorJson(503, "misconfigured", "Stripe secret not configured");
	}
	if (!env.MEMBERSHIP_KV) {
		return errorJson(503, "misconfigured", "MEMBERSHIP_KV not bound");
	}

	let sessionId = "";
	try {
		const body = (await request.json()) as { sessionId?: unknown };
		if (typeof body?.sessionId === "string") sessionId = body.sessionId.trim();
	} catch {
		return errorJson(400, "invalid_json", "JSON body required");
	}
	if (!CHECKOUT_SESSION_ID_RE.test(sessionId)) {
		return errorJson(400, "invalid_session", "sessionId must be a Checkout Session id");
	}

	let session;
	try {
		session = await retrieveCheckoutSession({
			secretKey: secret,
			sessionId,
		});
	} catch {
		// Never forward Stripe / network error text to the client.
		return errorJson(502, "stripe_error", STRIPE_UNAVAILABLE_DETAIL);
	}

	const product = session.metadata?.product;
	if (product !== "membership") {
		return errorJson(403, "not_membership", "Session is not a Membership purchase");
	}

	if (session.mode && session.mode !== "subscription") {
		return errorJson(403, "not_subscription", "Expected subscription Checkout mode");
	}

	const subscriptionId = subscriptionIdFromCheckoutSession(session);
	if (!subscriptionId || !SUBSCRIPTION_ID_RE.test(subscriptionId)) {
		return json({
			active: false,
			unlocked: false,
			reason: "missing_subscription",
		});
	}

	let subscription;
	try {
		subscription = await retrieveSubscription({
			secretKey: secret,
			subscriptionId,
		});
	} catch {
		// Never forward Stripe / network error text to the client.
		return errorJson(502, "stripe_error", STRIPE_UNAVAILABLE_DETAIL);
	}

	// A Checkout Session Stripe reports as unpaid must not unlock, even if the
	// subscription object already reads active. Trials report
	// "no_payment_required" and a missing field keeps the subscription-status gate.
	if (session.payment_status === "unpaid") {
		return json({
			active: false,
			unlocked: false,
			reason: "not_active",
			status: subscription.status || null,
		});
	}

	if (!isActiveMembershipSubscriptionStatus(subscription.status)) {
		return json({
			active: false,
			unlocked: false,
			reason: "not_active",
			status: subscription.status || null,
		});
	}

	const periodEndsAt = periodEndsAtFromSubscription(subscription);
	if (!periodEndsAt) {
		return errorJson(502, "stripe_error", "subscription missing current_period_end");
	}

	const planId = normalizeMembershipPlanId(session.metadata?.planId);

	let email: string | null = null;
	try {
		let emailRaw = emailFromCheckoutSession(session);
		if (!emailRaw) {
			emailRaw = await emailFromSubscription({
				secretKey: secret,
				subscription,
			});
		}

		if (emailRaw) {
			email = normalizeEmail(emailRaw);
			const existing = await readMembership(env.MEMBERSHIP_KV, email);
			const needsWrite =
				!existing ||
				existing.receiptId !== session.id ||
				existing.periodEndsAt !== periodEndsAt ||
				existing.subscriptionId !== subscriptionId ||
				Boolean(existing.lastPaymentFailedAt);
			if (needsWrite) {
				await upsertActiveMembership(env.MEMBERSHIP_KV, email, {
					active: true,
					periodEndsAt,
					planId,
					receiptId: session.id,
					subscriptionId,
					// clear lastPaymentFailedAt on successful confirm
				});
			} else {
				// Ensure reverse index exists even when record fields unchanged.
				await upsertActiveMembership(env.MEMBERSHIP_KV, email, existing);
			}
		}
	} catch {
		// KV failure: controlled 503 so the client can retry confirm later.
		return errorJson(503, "storage_unavailable", "Membership record is temporarily unavailable");
	}

	let deviceToken: string | null = null;
	if (email && env.OTP_KV) {
		try {
			const minted = await mintMembershipDeviceToken({
				kv: env.OTP_KV,
				pepper: (env.RESTORE_OTP_PEPPER || "").trim(),
				email,
				subscriptionId,
			});
			if (minted.ok) deviceToken = minted.deviceToken;
		} catch {
			// Token store unavailable: membership is already confirmed; answer
			// like the no-OTP_KV path (deviceToken null) instead of a 500.
			deviceToken = null;
		}
	}

	return json({
		active: true,
		unlocked: true,
		sessionId: session.id,
		subscriptionId,
		periodEndsAt,
		planId,
		email,
		deviceToken,
	});
}
