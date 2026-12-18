import { errorJson, json } from "../lib/http.ts";
import { emailFromCheckoutSession, retrieveCheckoutSession } from "../lib/stripe.ts";
import { ART_COLLECTION_PRODUCT, findArtCollectionWork } from "../lib/artCollectionCatalog.ts";
import { issueOwnedArtDownloads } from "../lib/artCollectionHdGrant.ts";
import {
	grantArtPurchase,
	indexArtCollectionPurchase,
	noteEditionSale,
	isArtPieceOwned,
	isArtReceiptRevoked,
	normalizeArtEmail,
	readArtCollection,
	writeArtCollection,
} from "../lib/artCollectionKv.ts";
import type { Env } from "../types.ts";

/**
 * POST /api/confirm-art-collection-session
 * Body: { sessionId: string }
 */
export async function handleConfirmArtCollectionSession(
	request: Request,
	env: Env,
): Promise<Response> {
	const secret = (env.STRIPE_SECRET_KEY || "").trim();
	if (!secret) {
		return errorJson(503, "misconfigured", "Stripe secret not configured");
	}
	if (!env.SANCTUARY_KV) {
		return errorJson(503, "misconfigured", "SANCTUARY_KV not bound");
	}

	let sessionId = "";
	try {
		const body = (await request.json()) as { sessionId?: unknown };
		if (typeof body?.sessionId === "string") sessionId = body.sessionId.trim();
	} catch {
		return errorJson(400, "invalid_json", "JSON body required");
	}
	if (!sessionId.startsWith("cs_")) {
		return errorJson(400, "invalid_session", "sessionId must be a Checkout Session id");
	}

	let session;
	try {
		session = await retrieveCheckoutSession({ secretKey: secret, sessionId });
	} catch (err) {
		const detail = err instanceof Error ? err.message : "retrieve_failed";
		return errorJson(502, "stripe_error", detail);
	}

	if (session.metadata?.product !== ART_COLLECTION_PRODUCT) {
		return errorJson(403, "not_art_collection", "Session is not an art collection purchase");
	}
	const artId = session.metadata?.artId || "";
	if (!findArtCollectionWork(artId)) {
		return errorJson(403, "unknown_art", "Session piece is not on this shelf");
	}
	if (session.mode && session.mode !== "payment") {
		return errorJson(403, "not_one_time", "Expected one-time payment");
	}
	if (session.payment_status && session.payment_status !== "paid") {
		return json({ owned: false, pending: true, artId });
	}

	const emailRaw = emailFromCheckoutSession(session);
	if (!emailRaw) {
		return json({ owned: false, pending: false, reason: "email_required", artId });
	}
	const email = normalizeArtEmail(emailRaw);
	const existing = await readArtCollection(env.SANCTUARY_KV, email);
	const already = existing.items[artId];
	if (already && isArtPieceOwned(existing, artId)) {
		const downloads = env.ART_COLLECTION_HD
			? await issueOwnedArtDownloads({
					kv: env.SANCTUARY_KV,
					pepper: (env.RESTORE_OTP_PEPPER || "").trim(),
					email,
					artId,
					receiptId: already.receiptId,
				})
			: [];
		const only = downloads.length === 1 && downloads[0].artId === artId ? downloads[0] : null;
		return json({
			owned: true,
			email,
			artId,
			ownedAt: already.ownedAt,
			receiptId: already.receiptId,
			downloads,
			hd: only ? { url: only.url, expiresAt: only.expiresAt } : null,
		});
	}
	const receiptId = session.id;
	if (isArtReceiptRevoked(existing, artId, receiptId)) {
		return json({ owned: false, revoked: true, artId });
	}
	const ownedAt = new Date().toISOString();
	const editionNote = await noteEditionSale(
		env.SANCTUARY_KV,
		artId,
		isArtPieceOwned(existing, artId),
	);
	if (editionNote === "closed") {
		return json({ owned: false, pending: false, reason: "edition_closed", artId });
	}
	const next = grantArtPurchase(existing, artId, ownedAt, receiptId);
	await writeArtCollection(env.SANCTUARY_KV, email, next);
	await indexArtCollectionPurchase(env.SANCTUARY_KV, {
		email,
		artId,
		receiptId,
	});
	const saved = next.items[artId];
	const savedReceipt = saved?.receiptId || receiptId;
	const downloads = env.ART_COLLECTION_HD
		? await issueOwnedArtDownloads({
				kv: env.SANCTUARY_KV,
				pepper: (env.RESTORE_OTP_PEPPER || "").trim(),
				email,
				artId,
				receiptId: savedReceipt,
			})
		: [];
	const only = downloads.length === 1 && downloads[0].artId === artId ? downloads[0] : null;
	return json({
		owned: true,
		email,
		artId,
		ownedAt: saved?.ownedAt || ownedAt,
		receiptId: savedReceipt,
		downloads,
		hd: only ? { url: only.url, expiresAt: only.expiresAt } : null,
	});
}
