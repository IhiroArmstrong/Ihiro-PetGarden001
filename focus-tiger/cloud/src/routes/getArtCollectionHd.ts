import { errorJson } from "../lib/http.ts";
import { artHdObjectKey, consumeArtHdGrant, takeArtHdGrant } from "../lib/artCollectionHdGrant.ts";
import { stampPngReceipt } from "../lib/pngBuyerMark.ts";
import type { Env } from "../types.ts";

/** Download tokens are 32 random bytes as unpadded base64url (43 chars). */
const ART_HD_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

/**
 * GET /api/art-collection-hd?t=...
 * The token was issued only after a paid, still-active purchase.
 */
export async function handleGetArtCollectionHd(
	request: Request,
	env: Env,
): Promise<Response> {
	if (!env.SANCTUARY_KV) {
		return errorJson(503, "misconfigured", "SANCTUARY_KV not bound");
	}
	const token = new URL(request.url).searchParams.get("t") || "";
	const pepper = (env.RESTORE_OTP_PEPPER || "").trim();
	// Reject malformed / oversized / path-like tokens before touching KV.
	// Same answer as an unknown token; a blank pepper keeps the misconfigured path.
	if (pepper && token && !ART_HD_TOKEN_RE.test(token)) {
		return errorJson(403, "invalid_grant", "Download link is missing or expired");
	}
	let taken;
	try {
		taken = await takeArtHdGrant({
			kv: env.SANCTUARY_KV,
			tipKv: env.TIP_KV,
			pepper,
			token,
		});
	} catch {
		return errorJson(503, "storage_unavailable", "Download is temporarily unavailable");
	}
	if (!taken.ok) {
		if (taken.reason === "misconfigured") {
			return errorJson(503, "misconfigured", "RESTORE_OTP_PEPPER not configured");
		}
		if (taken.reason === "revoked") {
			return errorJson(403, "not_owned", "This purchase is no longer active");
		}
		return errorJson(403, "invalid_grant", "Download link is missing or expired");
	}
	if (!env.ART_COLLECTION_HD) {
		return errorJson(503, "misconfigured", "ART_COLLECTION_HD not bound");
	}
	const key = artHdObjectKey(taken.grant.hdId);
	if (!key) {
		return errorJson(404, "missing_hd", "High-resolution file is not on the shelf");
	}
	let object;
	try {
		object = await env.ART_COLLECTION_HD.get(key);
	} catch {
		// R2 failure: controlled 503, never an unhandled exception.
		return errorJson(503, "storage_unavailable", "Download is temporarily unavailable");
	}
	if (!object) {
		return errorJson(404, "missing_hd", "High-resolution file is not on the shelf");
	}
	let raw: Uint8Array;
	try {
		raw = new Uint8Array(await object.arrayBuffer());
	} catch {
		return errorJson(503, "storage_unavailable", "Download is temporarily unavailable");
	}
	const marked = stampPngReceipt(raw, taken.grant.receiptId);
	if (!marked) {
		return errorJson(502, "hd_unreadable", "High-resolution file could not be prepared");
	}
	try {
		await consumeArtHdGrant(env.SANCTUARY_KV, taken.tokenHash);
	} catch {
		// File is prepared; a failed one-time delete leaves the grant to its
		// short TTL instead of turning a successful download into a 500.
	}
	return new Response(marked, {
		status: 200,
		headers: {
			"content-type": "image/png",
			"cache-control": "private, no-store",
		},
	});
}
