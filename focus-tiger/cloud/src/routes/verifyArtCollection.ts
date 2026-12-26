import { errorJson, json } from "../lib/http";
import { isPlausibleEmail, normalizeEmail } from "../lib/companionAddonKv";
import { consumeRestoreOtp } from "../lib/restoreOtp";
import { issueOwnedArtDownloads } from "../lib/artCollectionHdGrant";
import { isArtPieceOwned, readArtCollection } from "../lib/artCollectionKv";
import type { Env } from "../types";

/**
 * POST /api/verify-art-collection
 * Body: { email: string, code: string }
 */
export async function handleVerifyArtCollection(
	request: Request,
	env: Env,
): Promise<Response> {
	if (!env.SANCTUARY_KV) {
		return errorJson(503, "misconfigured", "SANCTUARY_KV not bound");
	}
	if (!env.OTP_KV) {
		return errorJson(503, "misconfigured", "OTP_KV not bound");
	}

	let email = "";
	let code = "";
	try {
		const body = (await request.json()) as { email?: unknown; code?: unknown };
		if (typeof body?.email === "string") email = body.email;
		if (typeof body?.code === "string") code = body.code;
		else if (typeof body?.code === "number" && Number.isInteger(body.code) && body.code >= 0 && body.code <= 999999) code = String(body.code).padStart(6, "0");
	} catch {
		return errorJson(400, "invalid_json", "JSON body required");
	}
	if (!isPlausibleEmail(email)) {
		return errorJson(400, "invalid_email", "email looks invalid");
	}
	if (!String(code || "").trim()) {
		return errorJson(400, "otp_required", "Restore code required");
	}

	const normalized = normalizeEmail(email);
	// Read the ownership record before consuming the one-time code, so a KV
	// outage does not burn a valid code the user would then have to re-request.
	let record;
	try {
		record = await readArtCollection(env.SANCTUARY_KV, normalized);
	} catch {
		return errorJson(503, "storage_unavailable", "Restore is temporarily unavailable");
	}

	let otp;
	try {
		otp = await consumeRestoreOtp({
			kv: env.OTP_KV,
			pepper: (env.RESTORE_OTP_PEPPER || "").trim(),
			purpose: "art-collection",
			email: normalized,
			code,
		});
	} catch {
		return errorJson(503, "storage_unavailable", "Restore is temporarily unavailable");
	}
	if (!otp.ok) {
		if (otp.reason === "misconfigured") {
			return errorJson(503, "misconfigured", "RESTORE_OTP_PEPPER not configured");
		}
		if (otp.reason === "missing_code") {
			return errorJson(400, "otp_required", "Restore code required");
		}
		return errorJson(401, "invalid_or_expired_code", "Restore code invalid or expired");
	}

	const downloads = [];
	if (env.ART_COLLECTION_HD) {
		try {
			for (const [artId, piece] of Object.entries(record.items)) {
				if (!isArtPieceOwned(record, artId)) continue;
				const rows = await issueOwnedArtDownloads({
					kv: env.SANCTUARY_KV,
					pepper: (env.RESTORE_OTP_PEPPER || "").trim(),
					email: normalized,
					artId,
					receiptId: piece.receiptId,
				});
				downloads.push(...rows);
			}
		} catch {
			// Code already consumed and ownership verified: answer with the owned
			// items and no download links (client can re-confirm) instead of a 500.
			downloads.length = 0;
		}
	}
	return json({
		signedIn: true,
		email: normalized,
		items: record.items,
		downloads,
	});
}
