/** T154-K1 Small Circle · Shared Practice (synchronized sit-together) per circle in TIP_KV. */

import { isFocusCircleMemberId } from "./focusCircleKv.ts";

export const FOCUS_CIRCLE_SHARED_SIT_SCHEMA_VERSION = 1;
export const FOCUS_CIRCLE_SHARED_SIT_DURATIONS = [5, 10, 20] as const;
export type FocusCircleSharedSitDuration =
	(typeof FOCUS_CIRCLE_SHARED_SIT_DURATIONS)[number];
export const FOCUS_CIRCLE_SHARED_SIT_COUNTDOWN_DEFAULT_SEC = 10;
export const FOCUS_CIRCLE_SHARED_SIT_COUNTDOWN_MAX_SEC = 60;
/** Keep a finished sit readable this long after endsAtMs so late peeks see the unified ending. */
export const FOCUS_CIRCLE_SHARED_SIT_FINISHED_GRACE_MS = 60_000;
export const FOCUS_CIRCLE_SHARED_SIT_MAX_PARTICIPANTS = 8;

export type FocusCircleSharedSitPhase = "countdown" | "sitting" | "finished";

export type FocusCircleSharedSitParticipant = {
	memberId: string;
	joinedAtMs: number;
};

export type FocusCircleSharedSit = {
	sessionId: string;
	hostMemberId: string;
	startsAtMs: number;
	durationMin: FocusCircleSharedSitDuration;
	endsAtMs: number;
	participants: FocusCircleSharedSitParticipant[];
};

export type FocusCircleSharedSitRecord = {
	schemaVersion: number;
	sit: FocusCircleSharedSit | null;
};

export function circleSharedSitKvKey(circleId: string): string {
	return `circle:v1:shared-sit:${circleId.trim()}`;
}

export function isFocusCircleSharedSitDuration(
	value: unknown,
): value is FocusCircleSharedSitDuration {
	return (
		typeof value === "number" &&
		Number.isInteger(value) &&
		(FOCUS_CIRCLE_SHARED_SIT_DURATIONS as readonly number[]).includes(value)
	);
}

/** Omitted → default; otherwise clamp a finite number into 0..60 (rounded). Invalid → null. */
export function normalizeSharedSitCountdownSec(value: unknown): number | null {
	if (value === undefined || value === null) {
		return FOCUS_CIRCLE_SHARED_SIT_COUNTDOWN_DEFAULT_SEC;
	}
	if (typeof value !== "number" || !Number.isFinite(value)) return null;
	return Math.min(
		FOCUS_CIRCLE_SHARED_SIT_COUNTDOWN_MAX_SEC,
		Math.max(0, Math.round(value)),
	);
}

function isEpoch(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value) && value > 0 && value < 8.64e15;
}

export function parseFocusCircleSharedSitRecord(
	raw: string | null,
): FocusCircleSharedSitRecord {
	const empty: FocusCircleSharedSitRecord = {
		schemaVersion: FOCUS_CIRCLE_SHARED_SIT_SCHEMA_VERSION,
		sit: null,
	};
	if (!raw) return empty;
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return empty;
		const sit = (parsed as Record<string, unknown>).sit;
		if (!sit || typeof sit !== "object" || Array.isArray(sit)) return empty;
		const s = sit as Record<string, unknown>;
		if (typeof s.sessionId !== "string" || !s.sessionId) return empty;
		if (typeof s.hostMemberId !== "string" || !isFocusCircleMemberId(s.hostMemberId)) return empty;
		if (!isEpoch(s.startsAtMs) || !isEpoch(s.endsAtMs)) return empty;
		if (!isFocusCircleSharedSitDuration(s.durationMin)) return empty;
		if (s.endsAtMs !== s.startsAtMs + s.durationMin * 60_000) return empty;
		const participants: FocusCircleSharedSitParticipant[] = [];
		const seen = new Set<string>();
		if (Array.isArray(s.participants)) {
			for (const p of s.participants) {
				if (!p || typeof p !== "object") continue;
				const po = p as Record<string, unknown>;
				if (typeof po.memberId !== "string" || !isFocusCircleMemberId(po.memberId)) continue;
				if (seen.has(po.memberId)) continue;
				seen.add(po.memberId);
				participants.push({
					memberId: po.memberId,
					joinedAtMs: isEpoch(po.joinedAtMs) ? po.joinedAtMs : s.startsAtMs,
				});
				if (participants.length >= FOCUS_CIRCLE_SHARED_SIT_MAX_PARTICIPANTS) break;
			}
		}
		return {
			schemaVersion: FOCUS_CIRCLE_SHARED_SIT_SCHEMA_VERSION,
			sit: {
				sessionId: s.sessionId,
				hostMemberId: s.hostMemberId,
				startsAtMs: s.startsAtMs,
				durationMin: s.durationMin,
				endsAtMs: s.endsAtMs,
				participants,
			},
		};
	} catch {
		return empty;
	}
}

export function sharedSitPhase(
	sit: FocusCircleSharedSit,
	nowMs: number,
): FocusCircleSharedSitPhase {
	if (nowMs < sit.startsAtMs) return "countdown";
	if (nowMs < sit.endsAtMs) return "sitting";
	return "finished";
}

/** Sit is still live (countdown or sitting): now < endsAtMs. */
export function isSharedSitLive(sit: FocusCircleSharedSit | null, nowMs: number): sit is FocusCircleSharedSit {
	return Boolean(sit) && nowMs < (sit as FocusCircleSharedSit).endsAtMs;
}

/** Sit is retained for reads: live, or finished within the grace window. */
export function isSharedSitRetained(sit: FocusCircleSharedSit | null, nowMs: number): sit is FocusCircleSharedSit {
	return (
		Boolean(sit) &&
		nowMs < (sit as FocusCircleSharedSit).endsAtMs + FOCUS_CIRCLE_SHARED_SIT_FINISHED_GRACE_MS
	);
}

/** Drop participants no longer on the circle roster. */
export function pruneSharedSitParticipants(
	sit: FocusCircleSharedSit,
	roster: Record<string, unknown>,
): FocusCircleSharedSit {
	return {
		...sit,
		participants: sit.participants.filter((p) => Boolean(roster[p.memberId])),
	};
}

/** Idempotent add. Returns same array reference-equal content when already present. */
export function addSharedSitParticipant(
	sit: FocusCircleSharedSit,
	memberId: string,
	nowMs: number,
): { sit: FocusCircleSharedSit; changed: boolean; full: boolean } {
	if (sit.participants.some((p) => p.memberId === memberId)) {
		return { sit, changed: false, full: false };
	}
	if (sit.participants.length >= FOCUS_CIRCLE_SHARED_SIT_MAX_PARTICIPANTS) {
		return { sit, changed: false, full: true };
	}
	return {
		sit: {
			...sit,
			participants: [...sit.participants, { memberId, joinedAtMs: nowMs }],
		},
		changed: true,
		full: false,
	};
}

export function removeSharedSitParticipant(
	sit: FocusCircleSharedSit,
	memberId: string,
): { sit: FocusCircleSharedSit; changed: boolean } {
	const participants = sit.participants.filter((p) => p.memberId !== memberId);
	if (participants.length === sit.participants.length) return { sit, changed: false };
	return { sit: { ...sit, participants }, changed: true };
}
