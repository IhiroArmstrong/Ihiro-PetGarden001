import { errorJson, json } from "../lib/http";
import { isPlausibleEmail, normalizeEmail } from "../lib/tipKv";
import {
	consumeRestoreOtp,
	hashRestoreOtpCode,
	parseRestoreOtpRecord,
	restoreOtpKey,
	RESTORE_OTP_MAX_ATTEMPTS,
} from "../lib/restoreOtp";
import { mintPracticeBackupDeviceToken } from "../lib/practiceBackupDeviceToken";
import type { Env } from "../types";

function storageUnavailable(): Response {
	return errorJson(503, "storage_unavailable", "Backup is temporarily unavailable");
}

function timingSafeEqualHex(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) {
		diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	}
	return diff === 0;
}

/**
 * Read-only check that mirrors consumeRestoreOtp's success conditions without
 * deleting the challenge or counting a failed attempt. Lets the route mint the
 * device token before the one-time code is consumed. Throws on KV failure.
 */
export async function peekPracticeBackupOtpMatches(opts: {
	kv: KVNamespace;
	pepper: string;
	email: string;
	code: string;
	nowSec?: number;
}): Promise<boolean> {
	const pepper = (opts.pepper || "").trim();
	if (!pepper) return false;
	const code = String(opts.code || "").trim();
	if (!/^\d{6}$/.test(code)) return false;
	const now = opts.nowSec ?? Math.floor(Date.now() / 1000);
	const email = opts.email.trim().toLowerCase();
	const record = parseRestoreOtpRecord(
		await opts.kv.get(restoreOtpKey("practice-backup", email)),
	);
	if (!record || record.purpose !== "practice-backup" || record.expiresAt < now) {
		return false;
	}
	if (record.attempts >= RESTORE_OTP_MAX_ATTEMPTS) return false;
	const expected = await hashRestoreOtpCode({
		pepper,
		purpose: "practice-backup",
		email,
		code,
	});
	return timingSafeEqualHex(expected, record.codeHash);
}

/**
 * POST /api/practice-backup/verify
 * Body: { email, code } → deviceToken (no entitlement lookup).
 */
export async function handleVerifyPracticeBackup(
	request: Request,
	env: Env,
): Promise<Response> {
	if (!env.OTP_KV) {
		return errorJson(503, "misconfigured", "OTP_KV not bound");
	}

	let email = "";
	let code = "";
	try {
		const body = (await request.json()) as {
			email?: unknown;
			code?: unknown;
		};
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
		return errorJson(400, "otp_required", "Backup code required");
	}

	const normalized = normalizeEmail(email);
	const pepper = (env.RESTORE_OTP_PEPPER || "").trim();
	const consume = () =>
		consumeRestoreOtp({
			kv: env.OTP_KV,
			pepper,
			purpose: "practice-backup",
			email: normalized,
			code,
		});

	// Check the code without consuming it, mint the device token, and only then
	// consume — a KV fault while minting must not burn a valid one-time code.
	let matches: boolean;
	try {
		matches = await peekPracticeBackupOtpMatches({
			kv: env.OTP_KV,
			pepper,
			email: normalized,
			code,
		});
	} catch {
		return storageUnavailable();
	}

	if (!matches) {
		let otp;
		try {
			otp = await consume();
		} catch {
			return storageUnavailable();
		}
		if (!otp.ok && otp.reason === "misconfigured") {
			return errorJson(503, "misconfigured", "RESTORE_OTP_PEPPER not configured");
		}
		if (!otp.ok && otp.reason === "missing_code") {
			return errorJson(400, "otp_required", "Backup code required");
		}
		if (!otp.ok) {
			return errorJson(
				401,
				"invalid_or_expired_code",
				"Backup code invalid or expired",
			);
		}
		// The check missed but consume accepted the code (it changed in between).
		// It is already consumed, so mint the token now.
		let lateMint;
		try {
			lateMint = await mintPracticeBackupDeviceToken({
				kv: env.OTP_KV,
				pepper,
				email: normalized,
			});
		} catch {
			return storageUnavailable();
		}
		if (!lateMint.ok) {
			return errorJson(503, "misconfigured", "RESTORE_OTP_PEPPER not configured");
		}
		return json({
			ok: true,
			email: lateMint.email,
			deviceToken: lateMint.deviceToken,
			expiresAt: lateMint.expiresAt,
		});
	}

	let minted;
	try {
		minted = await mintPracticeBackupDeviceToken({
			kv: env.OTP_KV,
			pepper,
			email: normalized,
		});
	} catch {
		return storageUnavailable();
	}
	if (!minted.ok) {
		return errorJson(503, "misconfigured", "RESTORE_OTP_PEPPER not configured");
	}

	let otp;
	try {
		otp = await consume();
	} catch {
		return storageUnavailable();
	}
	if (!otp.ok) {
		if (otp.reason === "misconfigured") {
			return errorJson(503, "misconfigured", "RESTORE_OTP_PEPPER not configured");
		}
		// Another request consumed this code between the check and now.
		return errorJson(
			401,
			"invalid_or_expired_code",
			"Backup code invalid or expired",
		);
	}

	return json({
		ok: true,
		email: minted.email,
		deviceToken: minted.deviceToken,
		expiresAt: minted.expiresAt,
	});
}
