/**
 * Custom ritual short-link shares (CUSTOM_RITUAL_SHARE_KV only).
 * Not ritual-recipe, practice-backup, tip, or membership records.
 */

export const CUSTOM_RITUAL_SHARE_KV_PREFIX = "crs:v1";
export const CUSTOM_RITUAL_SHARE_TTL_SECONDS = 90 * 24 * 60 * 60;
export const CUSTOM_RITUAL_SHARE_ID_MIN_LENGTH = 10;
export const CUSTOM_RITUAL_SHARE_ID_LENGTH = 12;

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

export type CustomRitualShareStored = {
	v: 1;
	editTokenHash: string;
	createdAt: string;
	payload: {
		kind: "custom-ritual-share";
		shareVersion: 1;
		ritual: Record<string, unknown>;
	};
};

export function customRitualShareKvKey(id: string): string {
	return `${CUSTOM_RITUAL_SHARE_KV_PREFIX}:${id}`;
}

export function isCustomRitualShareId(id: unknown): id is string {
	return (
		typeof id === "string" &&
		id.length >= CUSTOM_RITUAL_SHARE_ID_MIN_LENGTH &&
		id.length <= 32 &&
		/^[0-9A-Za-z]+$/.test(id)
	);
}

export function randomBase62(length: number): string {
	const bytes = new Uint8Array(length);
	crypto.getRandomValues(bytes);
	let out = "";
	for (const b of bytes) {
		out += BASE62[b % 62];
	}
	return out;
}

export async function hashEditToken(token: string): Promise<string> {
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(token),
	);
	return [...new Uint8Array(digest)]
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i += 1) {
		diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	}
	return diff === 0;
}

export function parseCustomRitualShareStored(
	raw: string | null,
): CustomRitualShareStored | null {
	if (!raw) return null;
	try {
		const o = JSON.parse(raw) as Partial<CustomRitualShareStored>;
		if (o?.v !== 1) return null;
		if (typeof o.editTokenHash !== "string" || o.editTokenHash.length < 32) {
			return null;
		}
		if (typeof o.createdAt !== "string" || !o.createdAt) return null;
		const payload = o.payload;
		if (!payload || typeof payload !== "object") return null;
		if (payload.kind !== "custom-ritual-share") return null;
		if (payload.shareVersion !== 1) return null;
		if (!payload.ritual || typeof payload.ritual !== "object") return null;
		return {
			v: 1,
			editTokenHash: o.editTokenHash,
			createdAt: o.createdAt,
			payload: {
				kind: "custom-ritual-share",
				shareVersion: 1,
				ritual: payload.ritual as Record<string, unknown>,
			},
		};
	} catch {
		return null;
	}
}

export async function putCustomRitualShare(
	kv: KVNamespace,
	id: string,
	record: CustomRitualShareStored,
): Promise<void> {
	await kv.put(customRitualShareKvKey(id), JSON.stringify(record), {
		expirationTtl: CUSTOM_RITUAL_SHARE_TTL_SECONDS,
	});
}

export async function readCustomRitualShare(
	kv: KVNamespace,
	id: string,
): Promise<CustomRitualShareStored | null> {
	const raw = await kv.get(customRitualShareKvKey(id));
	return parseCustomRitualShareStored(raw);
}

export async function touchCustomRitualShareTtl(
	kv: KVNamespace,
	id: string,
	record: CustomRitualShareStored,
): Promise<void> {
	await putCustomRitualShare(kv, id, record);
}

export async function deleteCustomRitualShare(
	kv: KVNamespace,
	id: string,
): Promise<void> {
	await kv.delete(customRitualShareKvKey(id));
}

export async function allocateCustomRitualShareId(
	kv: KVNamespace,
): Promise<string> {
	for (let i = 0; i < 8; i += 1) {
		const id = randomBase62(CUSTOM_RITUAL_SHARE_ID_LENGTH);
		const existing = await kv.get(customRitualShareKvKey(id));
		if (!existing) return id;
	}
	throw new Error("could not allocate share id");
}
