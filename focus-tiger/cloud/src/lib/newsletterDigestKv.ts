/**
 * T114 · occasional newsletter digest (KV source of truth for in-app + email).
 * Keys live in NEWSLETTER_KV alongside subscriber rows.
 */

import {
	normalizeNewsletterLocale,
	parseNewsletterRecord,
	type NewsletterLocale,
} from "./newsletterKv.ts";

export const NEWSLETTER_DIGEST_SCHEMA_VERSION = 1;

export type NewsletterDigestLocaleBlock = {
	subject: string;
	text: string;
};

export type NewsletterDigestRecord = {
	schemaVersion: number;
	id: string;
	publishedAt: string;
	/** Calendar month YYYY-MM when published (shared monthly cap with in-app). */
	publishYm: string;
	locales: Record<NewsletterLocale, NewsletterDigestLocaleBlock>;
};

export type NewsletterDigestMeta = {
	schemaVersion: number;
	lastDigestId: string;
	lastPublishYm: string;
	lastPublishedAt: string;
};

const DIGEST_KEY_PREFIX = "newsletter-digest:v1:";
const META_KEY = "newsletter-digest-meta:v1";
const LATEST_POINTER_KEY = `${DIGEST_KEY_PREFIX}latest`;

export function newsletterDigestRecordKey(id: string): string {
	const slug = String(id || "")
		.trim()
		.replace(/[^a-zA-Z0-9._-]+/g, "-")
		.slice(0, 80);
	return `${DIGEST_KEY_PREFIX}${slug || "untitled"}`;
}

export function calendarMonthYm(isoOrDate: string | Date = new Date()): string {
	const d =
		typeof isoOrDate === "string" ? new Date(isoOrDate) : new Date(isoOrDate.getTime());
	const y = d.getUTCFullYear();
	const m = String(d.getUTCMonth() + 1).padStart(2, "0");
	return `${y}-${m}`;
}

function normalizeLocaleBlock(raw: unknown): NewsletterDigestLocaleBlock | null {
	if (!raw || typeof raw !== "object") return null;
	const o = raw as { subject?: unknown; text?: unknown };
	const subject = typeof o.subject === "string" ? o.subject.trim() : "";
	const text = typeof o.text === "string" ? o.text.trim() : "";
	if (!subject || !text) return null;
	if (subject.length > 200 || text.length > 20_000) return null;
	return { subject, text };
}

export function parseNewsletterDigestRecord(
	raw: string | null,
): NewsletterDigestRecord | null {
	if (!raw) return null;
	try {
		const o = JSON.parse(raw) as Partial<NewsletterDigestRecord>;
		if (o?.schemaVersion !== NEWSLETTER_DIGEST_SCHEMA_VERSION) return null;
		if (typeof o.id !== "string" || !o.id.trim()) return null;
		if (typeof o.publishedAt !== "string" || !o.publishedAt) return null;
		if (typeof o.publishYm !== "string" || !/^\d{4}-\d{2}$/.test(o.publishYm)) {
			return null;
		}
		const localesRaw = o.locales;
		if (!localesRaw || typeof localesRaw !== "object") return null;
		const en = normalizeLocaleBlock(
			(localesRaw as Record<string, unknown>).en,
		);
		if (!en) return null;
		const locales: Record<NewsletterLocale, NewsletterDigestLocaleBlock> = {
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
			schemaVersion: NEWSLETTER_DIGEST_SCHEMA_VERSION,
			id: o.id.trim(),
			publishedAt: o.publishedAt,
			publishYm: o.publishYm,
			locales,
		};
	} catch {
		return null;
	}
}

export function parseNewsletterDigestMeta(
	raw: string | null,
): NewsletterDigestMeta | null {
	if (!raw) return null;
	try {
		const o = JSON.parse(raw) as Partial<NewsletterDigestMeta>;
		if (o?.schemaVersion !== NEWSLETTER_DIGEST_SCHEMA_VERSION) return null;
		if (typeof o.lastDigestId !== "string" || !o.lastDigestId) return null;
		if (typeof o.lastPublishYm !== "string" || !/^\d{4}-\d{2}$/.test(o.lastPublishYm)) {
			return null;
		}
		if (typeof o.lastPublishedAt !== "string" || !o.lastPublishedAt) return null;
		return {
			schemaVersion: NEWSLETTER_DIGEST_SCHEMA_VERSION,
			lastDigestId: o.lastDigestId,
			lastPublishYm: o.lastPublishYm,
			lastPublishedAt: o.lastPublishedAt,
		};
	} catch {
		return null;
	}
}

export function pickDigestLocaleBlock(
	record: NewsletterDigestRecord,
	locale: unknown,
): NewsletterDigestLocaleBlock {
	const loc = normalizeNewsletterLocale(locale);
	return record.locales[loc] || record.locales.en;
}

export function digestPreviewText(text: string, max = 280): string {
	const flat = text.replace(/\s+/g, " ").trim();
	if (flat.length <= max) return flat;
	return `${flat.slice(0, max - 1)}…`;
}

export async function readNewsletterDigestMeta(
	kv: KVNamespace,
): Promise<NewsletterDigestMeta | null> {
	return parseNewsletterDigestMeta(await kv.get(META_KEY));
}

export async function readLatestDigestId(kv: KVNamespace): Promise<string | null> {
	const raw = await kv.get(LATEST_POINTER_KEY);
	const id = typeof raw === "string" ? raw.trim() : "";
	return id || null;
}

export async function readNewsletterDigestById(
	kv: KVNamespace,
	id: string,
): Promise<NewsletterDigestRecord | null> {
	const key = newsletterDigestRecordKey(id);
	const raw = await kv.get(key);
	const parsed = parseNewsletterDigestRecord(raw);
	if (!parsed) return null;
	return parsed.id === id ? parsed : null;
}

export async function readLatestNewsletterDigest(
	kv: KVNamespace,
): Promise<NewsletterDigestRecord | null> {
	const id = await readLatestDigestId(kv);
	if (!id) return null;
	return readNewsletterDigestById(kv, id);
}

export function monthlyPublishAllowed(
	meta: NewsletterDigestMeta | null,
	ym: string,
): boolean {
	if (!meta) return true;
	return meta.lastPublishYm !== ym;
}

export async function writeNewsletterDigest(opts: {
	kv: KVNamespace;
	record: NewsletterDigestRecord;
}): Promise<void> {
	const key = newsletterDigestRecordKey(opts.record.id);
	await opts.kv.put(key, JSON.stringify(opts.record));
	await opts.kv.put(LATEST_POINTER_KEY, opts.record.id);
	const meta: NewsletterDigestMeta = {
		schemaVersion: NEWSLETTER_DIGEST_SCHEMA_VERSION,
		lastDigestId: opts.record.id,
		lastPublishYm: opts.record.publishYm,
		lastPublishedAt: opts.record.publishedAt,
	};
	await opts.kv.put(META_KEY, JSON.stringify(meta));
}

export type NewsletterSubscriberRow = {
	email: string;
	locale: NewsletterLocale;
	unsubToken: string;
};

/** Lists active Stay in touch subscribers (newsletter:v1:* keys only). */
export async function listNewsletterSubscribers(
	kv: KVNamespace,
): Promise<NewsletterSubscriberRow[]> {
	const rows: NewsletterSubscriberRow[] = [];
	let cursor: string | undefined;
	const prefix = "newsletter:v1:";
	for (;;) {
		const page = await kv.list({ prefix, cursor });
		for (const key of page.keys) {
			if (!key.name.startsWith(prefix)) continue;
			if (key.name.includes("newsletter-unsub")) continue;
			const raw = await kv.get(key.name);
			const rec = parseNewsletterRecord(raw);
			if (!rec) continue;
			rows.push({
				email: rec.email,
				locale: rec.locale,
				unsubToken: rec.unsubToken,
			});
		}
		if (page.list_complete) break;
		cursor = page.cursor;
	}
	return rows;
}