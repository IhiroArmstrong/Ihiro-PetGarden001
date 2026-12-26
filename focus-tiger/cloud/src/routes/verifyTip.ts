import { errorJson, json } from "../lib/http";
import { issueTeaGiftHdGrant } from "../lib/artCollectionHdGrant";
import { requireJsonFields } from "../lib/validate";
import {
	isPlausibleEmail,
	normalizeEmail,
	readTip,
} from "../lib/tipKv";
import type { Env } from "../types";

/**
 * POST /api/verify-tip
 * Body: { email: string }
 * Lookup-only restore — not login / magic link.
 */
export async function handleVerifyTip(
	request: Request,
	env: Env,
): Promise<Response> {
	if (!env.TIP_KV) {
		return errorJson(503, "misconfigured", "TIP_KV not bound");
	}

	const fields = await requireJsonFields(request, ["email"]);
	if (fields instanceof Response) return fields;

	if (!isPlausibleEmail(fields.email)) {
		return errorJson(400, "invalid_email", "email looks invalid");
	}

	const email = normalizeEmail(fields.email);
	let record;
	try {
		record = await readTip(env.TIP_KV, email);
	} catch {
		// KV failure: controlled 503 instead of an unhandled exception.
		return errorJson(503, "storage_unavailable", "Tip record is temporarily unavailable");
	}
	if (!record) {
		return json({ tipped: false });
	}

	let hd = null;
	if (env.ART_COLLECTION_HD && env.SANCTUARY_KV) {
		try {
			hd = await issueTeaGiftHdGrant({
				kv: env.SANCTUARY_KV,
				tipKv: env.TIP_KV,
				pepper: (env.RESTORE_OTP_PEPPER || "").trim(),
				email,
			});
		} catch {
			// Tip is verified; a grant-store failure answers like "no HD" (hd null).
			hd = null;
		}
	}
	return json({
		tipped: true,
		tipCount: record.tipCount,
		lastTippedAt: record.lastTippedAt,
		hd,
	});
}
