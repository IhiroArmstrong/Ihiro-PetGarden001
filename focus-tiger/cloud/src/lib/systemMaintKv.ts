/**
 * T117 · SYSTEM-MAINT ops notes (KV; separate keys from newsletter digest).
 * Stored in NEWSLETTER_KV alongside subscriber rows.
 */

import {
	normalizeNewsletterLocale,
	type NewsletterLocale,
} from "./newsletterKv.ts";

export const SYSTEM_MAINT_SCHEMA_VERSION = 1;

export type SystemMaintLocaleBlock = {
	subject: string;
	text: string;
};

export type SystemMaintRecord = {
	schemaVersion: number;
	id: string;
	publishedAt: string;
	important: boolean;
	locales: Record<NewsletterLocale, SystemMaintLocaleBlock>;
};

const RECORD_PREFIX = "system-maint:v1:";
const LATEST_POINTER_KEY = `${RECORD_PREFIX}latest`;

export function systemMaintRecordKey(id: string): string {
	const slug = String(id || "")
		.trim()
		.replace(/[^a-zA-Z0-9._-]+/g, "-")
		.slice(0, 80);
	return `${RECORD_PREFIX}${slug || "untitled"}`;
}

function normalizeLocaleBlock(raw: unknown): SystemMaintLocaleBlock | null {
	if (!raw || typeof raw !== "object") return null;
	const o = raw as { subject?: unknown; text?: unknown };
	const subject = typeof o.subject === "string" ? o.subject.trim() : "";
	const text = typeof o.text === "string" ? o.text.trim() : "";
	if (!text) return null;
	if (subject.length > 200 || text.length > 20_000) return null;
	return { subject, text };
}

export function parseSystemMaintRecord(
	raw: string | null,
): SystemMaintRecord | null {
	if (!raw) return null;
	try {
		const o = JSON.parse(raw) as Partial<SystemMaintRecord>;
		if (o?.schemaVersion !== SYSTEM_MAINT_SCHEMA_VERSION) return null;
		if (typeof o.id !== "string" || !o.id.trim()) return null;
		if (typeof o.publishedAt !== "string" || !o.publishedAt) return null;
		const important = o.important === true;
		const localesRaw = o.locales;
		if (!localesRaw || typeof localesRaw !== "object") return null;
		const en = normalizeLocaleBlock(
			(localesRaw as Record<string, unknown>).en,
		);
		if (!en) return null;
		const locales: Record<NewsletterLocale, SystemMaintLocaleBlock> = {
			en,
			ja:
				normalizeLocaleBlock(
					(localesRaw as Record<string, unknown>).ja,
				) || en,
			zh:
				normalizeLocaleBlock(
					(localesRaw as Record<string, unknown>).zh,
				) || en,
		};
		return {
			schemaVersion: SYSTEM_MAINT_SCHEMA_VERSION,
			id: o.id.trim(),
			publishedAt: o.publishedAt,
			important,
			locales,
		};
	} catch {
		return null;
	}
}

export function pickSystemMaintLocaleBlock(
	record: SystemMaintRecord,
	locale: unknown,
): SystemMaintLocaleBlock {
	const loc = normalizeNewsletterLocale(locale);
	return record.locales[loc] || record.locales.en;
}

export async function readLatestSystemMaintId(
	kv: KVNamespace,
): Promise<string | null> {
	const raw = await kv.get(LATEST_POINTER_KEY);
	const id = typeof raw === "string" ? raw.trim() : "";
	return id || null;
}

export async function readSystemMaintById(
	kv: KVNamespace,
	id: string,
): Promise<SystemMaintRecord | null> {
	const key = systemMaintRecordKey(id);
	const raw = await kv.get(key);
	const parsed = parseSystemMaintRecord(raw);
	if (!parsed) return null;
	return parsed.id === id ? parsed : null;
}

export async function readLatestSystemMaint(
	kv: KVNamespace,
): Promise<SystemMaintRecord | null> {
	const id = await readLatestSystemMaintId(kv);
	if (!id) return null;
	return readSystemMaintById(kv, id);
}

export async function writeSystemMaint(opts: {
	kv: KVNamespace;
	record: SystemMaintRecord;
}): Promise<void> {
	const key = systemMaintRecordKey(opts.record.id);
	await opts.kv.put(key, JSON.stringify(opts.record));
	await opts.kv.put(LATEST_POINTER_KEY, opts.record.id);
}