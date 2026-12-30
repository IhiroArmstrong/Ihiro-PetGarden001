/**
 * T160-K1 · Account email ↔ Focus Circle member binding records (TIP_KV).
 *
 * Keys (never under `tip:`; circle records stay untouched):
 *   account-circle:v1:email:<emailHash>   → binding for that signed-in email
 *   account-circle:v1:member:<memberId>   → reverse index (which email holds a memberId)
 *   account-circle:v1:cred:<credHash>     → member credential issued at bind / rotated on restore
 *
 * Only HMAC hashes are stored: the email is never written in plaintext and the
 * member credential plaintext is returned once, never stored.
 */

import {
	hashMembershipDeviceToken,
	membershipDeviceKvKey,
	parseMembershipDeviceRecord,
} from "./membershipDeviceToken.ts";
import {
	hashPracticeBackupDeviceToken,
	parsePracticeBackupDeviceRecord,
	practiceBackupDeviceKvKey,
} from "./practiceBackupDeviceToken.ts";

export const ACCOUNT_CIRCLE_SCHEMA_VERSION = 1;

export type AccountCircleEmailBinding = {
	schemaVersion: number;
	memberId: string;
	circleId: string;
	boundAt: number;
	credentialHash: string;
};

export type AccountCircleMemberIndex = {
	schemaVersion: number;
	emailHash: string;
	boundAt: number;
};

export type AccountCircleCredentialRecord = {
	schemaVersion: number;
	memberId: string;
	emailHash: string;
	issuedAt: number;
};

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
	const enc = new TextEncoder();
	const key = await crypto.subtle.importKey(
		"raw",
		enc.encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
	return [...new Uint8Array(sig)]
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

export async function hashAccountCircleEmail(
	pepper: string,
	email: string,
): Promise<string> {
	return hmacSha256Hex(pepper, `account-circle-email:${email.trim().toLowerCase()}`);
}

export async function hashAccountCircleCredential(
	pepper: string,
	credential: string,
): Promise<string> {
	return hmacSha256Hex(pepper, `account-circle-credential:${credential}`);
}

export function accountCircleEmailKvKey(emailHash: string): string {
	return `account-circle:v1:email:${emailHash}`;
}

export function accountCircleMemberKvKey(memberId: string): string {
	return `account-circle:v1:member:${memberId.trim().toLowerCase()}`;
}

export function accountCircleCredentialKvKey(credentialHash: string): string {
	return `account-circle:v1:cred:${credentialHash}`;
}

/** URL-safe opaque credential (no padding), 32 random bytes. */
export function generateAccountCircleCredential(): string {
	const bytes = new Uint8Array(32);
	crypto.getRandomValues(bytes);
	let bin = "";
	for (const b of bytes) bin += String.fromCharCode(b);
	return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function parseAccountCircleEmailBinding(
	raw: string | null,
): AccountCircleEmailBinding | null {
	if (!raw) return null;
	try {
		const o = JSON.parse(raw) as Partial<AccountCircleEmailBinding>;
		if (typeof o.memberId !== "string" || !o.memberId) return null;
		if (typeof o.circleId !== "string" || !o.circleId) return null;
		const boundAt = Number(o.boundAt);
		if (!Number.isFinite(boundAt)) return null;
		return {
			schemaVersion: ACCOUNT_CIRCLE_SCHEMA_VERSION,
			memberId: o.memberId,
			circleId: o.circleId,
			boundAt: Math.floor(boundAt),
			credentialHash:
				typeof o.credentialHash === "string" ? o.credentialHash : "",
		};
	} catch {
		return null;
	}
}

export function parseAccountCircleMemberIndex(
	raw: string | null,
): AccountCircleMemberIndex | null {
	if (!raw) return null;
	try {
		const o = JSON.parse(raw) as Partial<AccountCircleMemberIndex>;
		if (typeof o.emailHash !== "string" || !o.emailHash) return null;
		const boundAt = Number(o.boundAt);
		return {
			schemaVersion: ACCOUNT_CIRCLE_SCHEMA_VERSION,
			emailHash: o.emailHash,
			boundAt: Number.isFinite(boundAt) ? Math.floor(boundAt) : 0,
		};
	} catch {
		return null;
	}
}

export type AccountSessionResult =
	| { ok: true; email: string; kind: "membership" | "practice_backup" }
	| { ok: false; reason: "missing_token" | "invalid_token" };

/** Extract a Bearer token from `Authorization`. Null when absent/malformed. */
export function readBearerToken(request: Request): string | null {
	const header = request.headers.get("authorization");
	if (!header) return null;
	const m = /^Bearer\s+(\S+)\s*$/i.exec(header.trim());
	if (!m) return null;
	return m[1];
}

/**
 * Resolve the signed-in email from an OTP-issued device token.
 * Accepts either the membership device token (confirm-membership-session /
 * verify-membership) or the practice-backup device token (practice-backup/verify).
 * The email always comes from the stored token record, never from the request.
 */
export async function resolveAccountSessionFromBearer(opts: {
	request: Request;
	otpKv: KVNamespace;
	pepper: string;
	nowSec?: number;
}): Promise<AccountSessionResult> {
	const token = readBearerToken(opts.request);
	if (!token || token.length < 16 || token.length > 256) {
		return { ok: false, reason: token ? "invalid_token" : "missing_token" };
	}
	const now = opts.nowSec ?? Math.floor(Date.now() / 1000);

	const membershipHash = await hashMembershipDeviceToken(opts.pepper, token);
	const membership = parseMembershipDeviceRecord(
		await opts.otpKv.get(membershipDeviceKvKey(membershipHash)),
	);
	if (membership && membership.expiresAt >= now) {
		return { ok: true, email: membership.email, kind: "membership" };
	}

	const backupHash = await hashPracticeBackupDeviceToken(opts.pepper, token);
	const backup = parsePracticeBackupDeviceRecord(
		await opts.otpKv.get(practiceBackupDeviceKvKey(backupHash)),
	);
	if (backup && backup.expiresAt >= now) {
		return { ok: true, email: backup.email, kind: "practice_backup" };
	}
	return { ok: false, reason: "invalid_token" };
}
