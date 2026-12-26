import { errorJson, json } from "../lib/http";
import { isPlausibleEmail, normalizeEmail } from "../lib/tipKv";
import { verifyPracticeBackupDeviceToken } from "../lib/practiceBackupDeviceToken";
import {
	parsePracticeBackupEnvelopeV2,
	putPracticeBackupEnvelope,
} from "../lib/practiceBackupKv";
import type { Env } from "../types";

/**
 * POST /api/practice-backup/put
 * Body: { email, deviceToken, envelope }
 * T121: envelope must be a zero-knowledge v2 encrypted envelope. Legacy
 * plaintext snapshots ({ snapshot }) are rejected with 400 invalid_envelope.
 * Never logs request body or envelope content.
 */
export async function handlePutPracticeBackup(
	request: Request,
	env: Env,
): Promise<Response> {
	if (!env.PRACTICE_BACKUP_KV) {
		return errorJson(503, "misconfigured", "PRACTICE_BACKUP_KV not bound");
	}
	if (!env.OTP_KV) {
		return errorJson(503, "misconfigured", "OTP_KV not bound");
	}

	let email = "";
	let deviceToken = "";
	let envelopeRaw: unknown;
	try {
		const body = (await request.json()) as {
			email?: unknown;
			deviceToken?: unknown;
			envelope?: unknown;
		};
		if (typeof body?.email === "string") email = body.email;
		if (typeof body?.deviceToken === "string") deviceToken = body.deviceToken;
		envelopeRaw = body?.envelope;
	} catch {
		return errorJson(400, "invalid_json", "JSON body required");
	}

	if (!isPlausibleEmail(email)) {
		return errorJson(400, "invalid_email", "email looks invalid");
	}
	const normalized = normalizeEmail(email);
	let auth;
	try {
		auth = await verifyPracticeBackupDeviceToken({
			kv: env.OTP_KV,
			pepper: (env.RESTORE_OTP_PEPPER || "").trim(),
			email: normalized,
			deviceToken,
		});
	} catch {
		return errorJson(503, "storage_unavailable", "Backup is temporarily unavailable");
	}
	if (!auth.ok) {
		if (auth.reason === "misconfigured") {
			return errorJson(503, "misconfigured", "RESTORE_OTP_PEPPER not configured");
		}
		return errorJson(401, "unauthorized", "Invalid or expired backup credential");
	}

	const parsed = parsePracticeBackupEnvelopeV2(envelopeRaw);
	if (!parsed.ok) {
		if (parsed.tooLarge) {
			return errorJson(413, "envelope_too_large", "envelope exceeds 96 KiB");
		}
		return errorJson(400, "invalid_envelope", parsed.reason);
	}

	try {
		await putPracticeBackupEnvelope(
			env.PRACTICE_BACKUP_KV,
			normalized,
			parsed.envelope,
		);
	} catch {
		return errorJson(503, "storage_unavailable", "Backup is temporarily unavailable");
	}
	return json({ ok: true });
}
