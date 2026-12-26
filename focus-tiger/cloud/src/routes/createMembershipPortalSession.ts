import { errorJson, json } from "../lib/http";
import {
	isPlausibleEmail,
	normalizeEmail,
	readMembership,
} from "../lib/membershipKv";
import { verifyMembershipDeviceToken } from "../lib/membershipDeviceToken";
import {
	createBillingPortalSession,
	customerIdFromStripeObject,
	retrieveSubscription,
} from "../lib/stripe";
import type { Env } from "../types";

/** Stripe Subscription ids: `sub_` + ASCII letters / digits / `_` (≤ 255 chars). */
const SUBSCRIPTION_ID_RE = /^sub_[A-Za-z0-9_]{1,251}$/;
/** Stripe Customer ids: `cus_` + ASCII letters / digits / `_` (≤ 255 chars). */
const CUSTOMER_ID_RE = /^cus_[A-Za-z0-9_]{1,251}$/;

const STRIPE_UNAVAILABLE_DETAIL = "Billing portal is temporarily unavailable";
const STORAGE_UNAVAILABLE_DETAIL = "Billing portal is temporarily unavailable";

/**
 * POST /api/create-membership-portal-session
 * Body: { email, deviceToken }
 * Returns Stripe Customer Portal URL (self-serve cancel / payment method).
 */
export async function handleCreateMembershipPortalSession(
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
	if (!env.OTP_KV) {
		return errorJson(503, "misconfigured", "OTP_KV not bound");
	}

	const portalReturn = (
		env.MEMBERSHIP_PORTAL_RETURN_URL ||
		env.MEMBERSHIP_CHECKOUT_CANCEL_URL ||
		"http://127.0.0.1:5173/?product=1"
	).trim();

	let email = "";
	let deviceToken = "";
	try {
		const body = (await request.json()) as {
			email?: unknown;
			deviceToken?: unknown;
		};
		if (typeof body?.email === "string") email = body.email;
		if (typeof body?.deviceToken === "string") deviceToken = body.deviceToken;
	} catch {
		return errorJson(400, "invalid_json", "JSON body required");
	}
	if (!isPlausibleEmail(email)) {
		return errorJson(400, "invalid_email", "email looks invalid");
	}
	if (!deviceToken.trim()) {
		return errorJson(401, "invalid_token", "deviceToken required");
	}

	let verified;
	try {
		verified = await verifyMembershipDeviceToken({
			kv: env.OTP_KV,
			pepper: (env.RESTORE_OTP_PEPPER || "").trim(),
			email,
			deviceToken,
		});
	} catch {
		return errorJson(503, "storage_unavailable", STORAGE_UNAVAILABLE_DETAIL);
	}
	if (!verified.ok) {
		if (verified.reason === "misconfigured") {
			return errorJson(503, "misconfigured", "RESTORE_OTP_PEPPER not configured");
		}
		return errorJson(401, "invalid_token", "device token invalid or expired");
	}

	let record;
	try {
		record = await readMembership(env.MEMBERSHIP_KV, normalizeEmail(email));
	} catch {
		return errorJson(503, "storage_unavailable", STORAGE_UNAVAILABLE_DETAIL);
	}
	if (!record?.subscriptionId) {
		return errorJson(404, "not_found", "No membership subscription for email");
	}
	if (!SUBSCRIPTION_ID_RE.test(record.subscriptionId.trim())) {
		// Corrupt stored id: never forward it into a Stripe URL path.
		// Same 502 stripe_error the previous invalid_subscription_id path returned.
		return errorJson(502, "stripe_error", STRIPE_UNAVAILABLE_DETAIL);
	}

	let customerId: string | null = null;
	try {
		const sub = await retrieveSubscription({
			secretKey: secret,
			subscriptionId: record.subscriptionId,
		});
		customerId = customerIdFromStripeObject(sub);
	} catch {
		// Never forward Stripe / network error text to the client.
		return errorJson(502, "stripe_error", STRIPE_UNAVAILABLE_DETAIL);
	}
	if (!customerId) {
		return errorJson(502, "stripe_error", "subscription missing customer");
	}
	if (!CUSTOMER_ID_RE.test(customerId)) {
		return errorJson(502, "stripe_error", "subscription missing customer");
	}

	try {
		const session = await createBillingPortalSession({
			secretKey: secret,
			customerId,
			returnUrl: portalReturn,
		});
		return json({ url: session.url });
	} catch {
		// Never forward Stripe / network error text to the client.
		return errorJson(502, "stripe_error", STRIPE_UNAVAILABLE_DETAIL);
	}
}
