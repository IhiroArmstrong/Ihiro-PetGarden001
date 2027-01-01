/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T165-K2 · Quiet Practice Notes — pure async, quiet reading board per Focus Circle.
 *
 * Stored in the existing Focus Circle KV namespace (TIP_KV) under
 * `circle:v1:practice-notes:<circleId>`.
 *
 * Product red lines: no comments, no replies, no likes / emoji reactions,
 * no real-time chat, no rankings / leaderboards / points. Members may only
 * leave one short note, read others' notes, and withdraw their own.
 */

import { isFocusCircleMemberId } from "./lib/focusCircleKv.ts";

export const FOCUS_CIRCLE_PRACTICE_NOTES_SCHEMA_VERSION = 1;
export const PRACTICE_NOTE_MAX_CHARS = 160;
export const PRACTICE_NOTE_COOLDOWN_MS = 60 * 1000;
export const PRACTICE_NOTE_DAILY_CAP = 5;
export const PRACTICE_NOTES_RETENTION_MAX = 30;
export const PRACTICE_NOTES_TTL_MS = 14 * 24 * 60 * 60 * 1000;
export const PRACTICE_NOTES_KV_TTL_SEC = 14 * 24 * 60 * 60;

export type PracticeNoteErrorCode =
	| "note_empty"
	| "note_too_long"
	| "note_gentle_filter"
	| "note_crisis_support"
	| "note_cooldown"
	| "note_daily_limit"
	| "note_not_found"
	| "note_forbidden"
	| "bad_note_id";

export type StoredPracticeNote = {
	id: string;
	text: string;
	createdAt: number;
	/** Opaque SHA-256 of circleId + memberId. Never returned to clients. */
	authorKey: string;
};

export type PracticeNoteRate = {
	lastPostAtMs: number;
	dayKey: string;
	dayCount: number;
};

export type FocusCirclePracticeNotesRecord = {
	schemaVersion: number;
	notes: StoredPracticeNote[];
	rates: Record<string, PracticeNoteRate>;
};

export type PracticeNoteView = {
	id: string;
	text: string;
	createdAt: number;
	authorLabel: string | null;
	isMine: boolean;
};

export type KvWithTtl = {
	get(key: string): Promise<string | null>;
	put(
		key: string,
		value: string,
		opts?: { expirationTtl?: number },
	): Promise<void>;
	delete(key: string): Promise<void>;
};

const NOTE_ID_RE =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function circlePracticeNotesKvKey(circleId: string): string {
	return `circle:v1:practice-notes:${circleId.trim()}`;
}

export function isPracticeNoteId(value: unknown): value is string {
	return typeof value === "string" && NOTE_ID_RE.test(value.trim());
}

export async function practiceNoteAuthorKey(
	circleId: string,
	memberId: string,
): Promise<string> {
	const data = new TextEncoder().encode(
		`practice-note:${circleId.trim()}:${memberId.trim()}`,
	);
	const digest = await crypto.subtle.digest("SHA-256", data);
	return [...new Uint8Array(digest)]
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

export function practiceNoteCharCount(text: string): number {
	return [...text].length;
}

/** Trim, drop control chars, collapse runs of spaces and 3+ blank lines. */
export function normalizePracticeNoteText(raw: unknown): string {
	if (typeof raw !== "string") return "";
	let s = raw.normalize("NFC");
	s = s.replace(/\r\n?/g, "\n");
	s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, "");
	s = s.replace(/[\t\u00A0\u3000]+/g, " ");
	s = s
		.split("\n")
		.map((line) => line.replace(/ {2,}/g, " ").trim())
		.join("\n");
	s = s.replace(/\n{3,}/g, "\n\n");
	return s.trim();
}

/** Crisis / self-harm phrases (aligned with Confide crisis prototypes). */
const CRISIS_PATTERNS: readonly RegExp[] = [
	/\bkill(ing)?\s+myself\b/i,
	/\bwant(ed)?\s+to\s+die\b/i,
	/\bwish(ed)?\s+i\s+(was|were)\s+dead\b/i,
	/\bdon'?t\s+want\s+to\s+(live|be\s+alive)\b/i,
	/\bend(ing)?\s+(my|it)\s+(life|all)\b/i,
	/\b(hurt|harm|cut)(ing)?\s+myself\b/i,
	/\bself[\s-]?harm/i,
	/\bsuicid/i,
	/\bno\s+reason\s+to\s+(keep\s+)?liv/i,
	/\bbetter\s+off\s+dead\b/i,
	/不想活/,
	/想死/,
	/自杀/,
	/自殺/,
	/伤害自己/,
	/傷害自己/,
	/结束生命/,
	/結束生命/,
	/死了算了/,
	/死にたい/,
	/消えたい/,
	/生きていたくない/,
	/自分を傷つけ/,
];

/** Abusive or spammy patterns — gently declined, never stored. */
const GENTLE_FILTER_PATTERNS: readonly RegExp[] = [
	/https?:\/\//i,
	/\bwww\./i,
	/\b[a-z0-9-]+\.(com|net|org|io|xyz|top|cn)\b/i,
	/([^\p{Extended_Pictographic}])\1{9,}/u,
	/\b(fuck|shit|bitch|asshole|bastard)\w*\b/i,
	/\b(buy\s+now|free\s+money|click\s+here|crypto\s+giveaway)\b/i,
];

export function classifyPracticeNoteSafety(
	text: string,
): "ok" | "note_crisis_support" | "note_gentle_filter" {
	const flat = text.replace(/\s+/g, " ");
	if (CRISIS_PATTERNS.some((re) => re.test(flat))) return "note_crisis_support";
	if (GENTLE_FILTER_PATTERNS.some((re) => re.test(flat))) return "note_gentle_filter";
	return "ok";
}

export function utcDayKey(nowMs: number): string {
	return new Date(nowMs).toISOString().slice(0, 10);
}

function msUntilNextUtcDay(nowMs: number): number {
	const d = new Date(nowMs);
	const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
	return Math.max(1000, next - nowMs);
}

export function emptyPracticeNotesRecord(): FocusCirclePracticeNotesRecord {
	return {
		schemaVersion: FOCUS_CIRCLE_PRACTICE_NOTES_SCHEMA_VERSION,
		notes: [],
		rates: {},
	};
}

export function parsePracticeNotesRecord(
	raw: string | null,
): FocusCirclePracticeNotesRecord {
	if (!raw) return emptyPracticeNotesRecord();
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return emptyPracticeNotesRecord();
	}
	if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
		return emptyPracticeNotesRecord();
	}
	const o = parsed as Record<string, unknown>;
	const notes: StoredPracticeNote[] = [];
	if (Array.isArray(o.notes)) {
		for (const row of o.notes) {
			if (!row || typeof row !== "object") continue;
			const n = row as Record<string, unknown>;
			if (!isPracticeNoteId(n.id)) continue;
			if (typeof n.text !== "string" || !n.text) continue;
			if (typeof n.authorKey !== "string" || !/^[0-9a-f]{64}$/.test(n.authorKey)) continue;
			const createdAt = Number(n.createdAt);
			if (!Number.isFinite(createdAt)) continue;
			notes.push({ id: n.id, text: n.text, createdAt, authorKey: n.authorKey });
		}
	}
	const rates: Record<string, PracticeNoteRate> = {};
	if (o.rates && typeof o.rates === "object" && !Array.isArray(o.rates)) {
		for (const [key, value] of Object.entries(o.rates as Record<string, unknown>)) {
			if (!/^[0-9a-f]{64}$/.test(key) || !value || typeof value !== "object") continue;
			const r = value as Record<string, unknown>;
			const lastPostAtMs = Number(r.lastPostAtMs);
			if (!Number.isFinite(lastPostAtMs)) continue;
			rates[key] = {
				lastPostAtMs,
				dayKey: typeof r.dayKey === "string" ? r.dayKey : "",
				dayCount: Number.isFinite(Number(r.dayCount)) ? Math.max(0, Number(r.dayCount)) : 0,
			};
		}
	}
	return { schemaVersion: FOCUS_CIRCLE_PRACTICE_NOTES_SCHEMA_VERSION, notes, rates };
}

/** Drop notes older than the TTL, then keep only the newest N. */
export function prunePracticeNotes(
	notes: StoredPracticeNote[],
	nowMs: number,
): StoredPracticeNote[] {
	const cutoff = nowMs - PRACTICE_NOTES_TTL_MS;
	const live = notes
		.filter((n) => n.createdAt >= cutoff && n.createdAt <= nowMs + 5 * 60 * 1000)
		.sort((a, b) => b.createdAt - a.createdAt);
	return live.slice(0, PRACTICE_NOTES_RETENTION_MAX);
}

function pruneRates(
	rates: Record<string, PracticeNoteRate>,
	nowMs: number,
): Record<string, PracticeNoteRate> {
	const out: Record<string, PracticeNoteRate> = {};
	for (const [key, rate] of Object.entries(rates)) {
		if (nowMs - rate.lastPostAtMs <= 2 * 24 * 60 * 60 * 1000) out[key] = rate;
	}
	return out;
}

export async function loadPracticeNotesRecord(
	kv: KvWithTtl,
	circleId: string,
): Promise<FocusCirclePracticeNotesRecord> {
	return parsePracticeNotesRecord(await kv.get(circlePracticeNotesKvKey(circleId)));
}

export async function savePracticeNotesRecord(
	kv: KvWithTtl,
	circleId: string,
	record: FocusCirclePracticeNotesRecord,
): Promise<void> {
	const key = circlePracticeNotesKvKey(circleId);
	if (record.notes.length === 0 && Object.keys(record.rates).length === 0) {
		await kv.delete(key);
		return;
	}
	await kv.put(key, JSON.stringify(record), {
		expirationTtl: PRACTICE_NOTES_KV_TTL_SEC,
	});
}

export async function deleteCirclePracticeNotes(
	kv: KvWithTtl,
	circleId: string,
): Promise<void> {
	await kv.delete(circlePracticeNotesKvKey(circleId));
}

export function toPracticeNoteViews(
	notes: StoredPracticeNote[],
	viewerAuthorKey: string,
	labelForAuthorKey: (authorKey: string) => string | null,
): PracticeNoteView[] {
	return [...notes]
		.sort((a, b) => b.createdAt - a.createdAt)
		.map((n) => ({
			id: n.id,
			text: n.text,
			createdAt: n.createdAt,
			authorLabel: labelForAuthorKey(n.authorKey),
			isMine: n.authorKey === viewerAuthorKey,
		}));
}

export type PracticeNotePostResult =
	| { ok: true; note: StoredPracticeNote; record: FocusCirclePracticeNotesRecord }
	| {
			ok: false;
			code: PracticeNoteErrorCode;
			status: number;
			retryAfterSec?: number;
	  };

export function evaluatePracticeNotePost(input: {
	record: FocusCirclePracticeNotesRecord;
	authorKey: string;
	rawText: unknown;
	nowMs: number;
	noteId: string;
}): PracticeNotePostResult {
	const text = normalizePracticeNoteText(input.rawText);
	if (!text) return { ok: false, code: "note_empty", status: 400 };
	if (practiceNoteCharCount(text) > PRACTICE_NOTE_MAX_CHARS) {
		return { ok: false, code: "note_too_long", status: 400 };
	}
	const safety = classifyPracticeNoteSafety(text);
	if (safety !== "ok") return { ok: false, code: safety, status: 400 };

	const { nowMs, authorKey } = input;
	const rate = input.record.rates[authorKey];
	const today = utcDayKey(nowMs);
	if (rate) {
		if (rate.dayKey === today && rate.dayCount >= PRACTICE_NOTE_DAILY_CAP) {
			return {
				ok: false,
				code: "note_daily_limit",
				status: 429,
				retryAfterSec: Math.ceil(msUntilNextUtcDay(nowMs) / 1000),
			};
		}
		const since = nowMs - rate.lastPostAtMs;
		if (since >= 0 && since < PRACTICE_NOTE_COOLDOWN_MS) {
			return {
				ok: false,
				code: "note_cooldown",
				status: 429,
				retryAfterSec: Math.ceil((PRACTICE_NOTE_COOLDOWN_MS - since) / 1000),
			};
		}
	}

	const note: StoredPracticeNote = {
		id: input.noteId,
		text,
		createdAt: nowMs,
		authorKey,
	};
	const dayCount = rate && rate.dayKey === today ? rate.dayCount + 1 : 1;
	const record: FocusCirclePracticeNotesRecord = {
		schemaVersion: FOCUS_CIRCLE_PRACTICE_NOTES_SCHEMA_VERSION,
		notes: prunePracticeNotes([note, ...input.record.notes], nowMs),
		rates: {
			...pruneRates(input.record.rates, nowMs),
			[authorKey]: { lastPostAtMs: nowMs, dayKey: today, dayCount },
		},
	};
	return { ok: true, note, record };
}

export type PracticeNoteDeleteResult =
	| { ok: true; record: FocusCirclePracticeNotesRecord }
	| { ok: false; code: PracticeNoteErrorCode; status: number };

export function evaluatePracticeNoteDelete(input: {
	record: FocusCirclePracticeNotesRecord;
	authorKey: string;
	noteId: unknown;
	nowMs: number;
}): PracticeNoteDeleteResult {
	if (!isPracticeNoteId(input.noteId)) {
		return { ok: false, code: "bad_note_id", status: 400 };
	}
	const noteId = input.noteId.trim();
	const live = prunePracticeNotes(input.record.notes, input.nowMs);
	const target = live.find((n) => n.id === noteId);
	if (!target) return { ok: false, code: "note_not_found", status: 404 };
	if (target.authorKey !== input.authorKey) {
		return { ok: false, code: "note_forbidden", status: 403 };
	}
	// SC-11: withdrawing one's own note while inside the 60s posting cooldown
	// clears that cooldown so a typo can be withdrawn and re-posted at once.
	// dayCount is kept, so the daily cap of 5 still counts the withdrawn note.
	const rates = pruneRates(input.record.rates, input.nowMs);
	const rate = rates[input.authorKey];
	if (rate) {
		const since = input.nowMs - rate.lastPostAtMs;
		if (since >= 0 && since < PRACTICE_NOTE_COOLDOWN_MS) {
			rates[input.authorKey] = {
				...rate,
				lastPostAtMs: input.nowMs - PRACTICE_NOTE_COOLDOWN_MS,
			};
		}
	}
	return {
		ok: true,
		record: {
			schemaVersion: FOCUS_CIRCLE_PRACTICE_NOTES_SCHEMA_VERSION,
			notes: live.filter((n) => n.id !== noteId),
			rates,
		},
	};
}

export { isFocusCircleMemberId };
