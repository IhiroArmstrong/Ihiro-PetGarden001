import { errorJson, json } from "../lib/http";
import { resolveSessionReturnUrls } from "../lib/checkoutReturnUrls";
import { createArtCollectionCheckoutSession } from "../lib/stripe";
import { findArtForSale } from "../lib/artCollectionCatalog";
import {
	decideEditionSale,
	editionSoldKey,
	findArtEditionSet,
} from "../lib/artEditionCatalog";
import { isPlausibleEmail, normalizeEmail } from "../lib/tipKv";
import type { Env } from "../types";

/**
 * POST /api/create-art-collection-checkout-session
 * Body: { artId: string, email: string, returnSurface?: "desktop", pageOrigin?: string }
 */
export async function handleCreateArtCollectionCheckoutSession(
	request: Request,
	env: Env,
): Promise<Response> {
	const secret = (env.STRIPE_SECRET_KEY || "").trim();
	const successUrl = (env.ART_COLLECTION_CHECKOUT_SUCCESS_URL || "").trim();
	const cancelUrl = (env.ART_COLLECTION_CHECKOUT_CANCEL_URL || "").trim();
	if (!secret || !successUrl || !cancelUrl) {
		return errorJson(
			503,
			"misconfigured",
			"Art Collection Checkout is not configured",
		);
	}

	let artId = "";
	let customerEmail = "";
	let parsedBody: unknown = null;
	try {
		parsedBody = await request.json();
		const body = parsedBody as { artId?: unknown; email?: unknown };
		if (typeof body?.artId === "string") artId = body.artId.trim();
		if (typeof body?.email === "string") customerEmail = body.email;
	} catch {
		return errorJson(400, "invalid_json", "JSON body required");
	}
	if (!isPlausibleEmail(customerEmail)) {
		return errorJson(400, "invalid_email", "A purchase needs an email");
	}
	customerEmail = normalizeEmail(customerEmail);
	const work = findArtForSale(artId);
	if (!work) {
		return errorJson(400, "unknown_art", "That piece is not for sale");
	}
	const edition = findArtEditionSet(work.id);
	if (edition && env.SANCTUARY_KV) {
		let raw: string | null;
		try {
			raw = await env.SANCTUARY_KV.get(editionSoldKey(edition.id));
		} catch {
			// KV failure: controlled 503 instead of an unhandled exception.
			return errorJson(503, "storage_unavailable", "Art Collection is temporarily unavailable");
		}
		const sold = raw ? Number(raw) : 0;
		if (!decideEditionSale(Number.isFinite(sold) ? sold : 0, edition.editionLimit).ok) {
			return errorJson(409, "edition_closed", "This edition is closed");
		}
	}

	const returns = resolveSessionReturnUrls(
		successUrl,
		cancelUrl,
		parsedBody,
		request,
	);

	try {
		const session = await createArtCollectionCheckoutSession({
			secretKey: secret,
			artId: work.id,
			productName: work.name,
			unitAmount: work.unitAmount,
			customerEmail,
			successUrl: returns.successUrl,
			cancelUrl: returns.cancelUrl
		});
		return json({ url: session.url, sessionId: session.id });
	} catch {
		// Never forward Stripe / network error text to the client.
		return errorJson(502, "stripe_error", "Could not start the art collection checkout right now");
	}
}
