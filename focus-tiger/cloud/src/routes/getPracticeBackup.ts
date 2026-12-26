import { errorJson, json } from "../lib/http";
import { isPlausibleEmail, normalizeEmail } from "../lib/tipKv";
import { verifyPracticeBackupDeviceToken } from "../lib/practiceBackupDeviceToken";
import { getPracticeBackupEnvelope } from "../lib/practiceBackupKv";
import type { Env } from "../types";

/**
 * POST /api/practice-backup/get
 * Body: { email, deviceToken }
 * T121: responds { ok: true, envelope } where envelope is the stored v2
 * encrypted envelope, or null when absent / not a valid v2 envelope.
 * Never logs envelope content.
 */
export async function handleGetPracticeBackup(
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

	let envelope;
	try {
		envelope = await getPracticeBackupEnvelope(
			env.PRACTICE_BACKUP_KV,
			normalized,
		);
	} catch {
		return errorJson(503, "storage_unavailable", "Backup is temporarily unavailable");
	}
	return json({ ok: true, envelope });
}
