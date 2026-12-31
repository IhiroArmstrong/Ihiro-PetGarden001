/**
 * POST /api/focus-circle
 * Focus Circle MVP — create | join | leave | status.
 * No email, no account. 3–8 members per circle via 6-char invite code.
 */

import { errorJson, json } from "../lib/http";
import {
	FOCUS_CIRCLE_SCHEMA_VERSION,
	FOCUS_CIRCLE_MAX_MEMBERS,
	addFocusCircleMember,
	circleCodeKvKey,
	circleIdKvKey,
	countFocusCircleMembers,
	createFocusCircleRecord,
	generateFocusCircleCode,
	isFocusCircleId,
	isFocusCircleMemberId,
	normalizeFocusCircleCode,
	parseFocusCircleRecord,
	removeFocusCircleMember,
} from "../lib/focusCircleKv";
import {
	FOCUS_CIRCLE_PRESENCE_SCHEMA_VERSION,
	applyCirclePresenceHeartbeat,
	applyCirclePresenceLeave,
	circlePresenceKvKey,
	countCircleSittingSessions,
	parseFocusCirclePresenceRecord,
	pruneCircleSittingSessions,
} from "../lib/focusCirclePresenceKv";
import {
	applyCircleOnlineHeartbeat,
	applyCircleOnlineLeave,
	circleOnlineKvKey,
	countCircleOnline,
} from "../lib/focusCircleOnlineKv";
import {
	isWitnessLeavePhraseKey,
	isWitnessRespondPhraseKey,
} from "../lib/focusCircleWitnessPhrases";
import {
	FOCUS_CIRCLE_WITNESS_SCHEMA_VERSION,
	applyWitnessLeave,
	applyWitnessRespond,
	buildWitnessPeekTraces,
	circleWitnessKvKey,
	parseFocusCircleWitnessRecord,
} from "../lib/focusCircleWitnessKv";
import {
	FOCUS_CIRCLE_IDENTITY_SCHEMA_VERSION,
	applyIdentitySet,
	buildIdentityPeekMap,
	circleIdentityKvKey,
	isFocusCircleBadgeKey,
	normalizeFocusCircleNickname,
	parseFocusCircleIdentityRecord,
	type FocusCircleIdentityEntry,
} from "../lib/focusCircleIdentityKv";
import {
	FOCUS_CIRCLE_WAS_HERE_SCHEMA_VERSION,
	applyWasHereMark,
	circleWasHereKvKey,
	countHereTodayOthers,
	isFocusCircleEpochMs,
	isWasHereDayKey,
	parseFocusCircleWasHereRecord,
	toLocalDayKey,
} from "../lib/focusCircleWasHereKv";
import {
	besideCodeKvKey,
	besideStatusFields,
	consumeBesideJoin,
	deleteBesideCircle,
	generateBesideCode,
	invitedWasHereToday,
	issueBesideCode,
	loadBeside,
	normalizeBesideCode,
	previewBesideJoin,
	revokeBesideCode,
	revokeInviterUnusedStored,
	saveBeside,
	stampBesideSittingStored,
	tryAddBesideMember,
} from "../lib/focusCircleBesideKv";
import {
	FOCUS_CIRCLE_SHARED_SIT_SCHEMA_VERSION,
	addSharedSitParticipant,
	circleSharedSitKvKey,
	isSharedSitLive,
	isSharedSitRetained,
	normalizeSharedSitCountdownSec,
	isFocusCircleSharedSitDuration,
	parseFocusCircleSharedSitRecord,
	pruneSharedSitParticipants,
	removeSharedSitParticipant,
	sharedSitPhase,
	type FocusCircleSharedSit,
} from "../lib/focusCircleSharedSitKv";
import {
	FOCUS_CIRCLE_PRESENCE_STATE_DEFAULT,
	isFocusCirclePresenceState,
	parseCirclePresenceStates,
	pruneCirclePresenceStates,
	type CirclePresenceStates,
	type FocusCirclePresenceState,
} from "../lib/focusCirclePresenceStateKv";
import {
	deleteCirclePracticeNotes,
	evaluatePracticeNoteDelete,
	evaluatePracticeNotePost,
	loadPracticeNotesRecord,
	practiceNoteAuthorKey,
	prunePracticeNotes,
	savePracticeNotesRecord,
	toPracticeNoteViews,
} from "../focusCirclePracticeNotesKv";
import type { Env } from "../types";

const ACTIONS = new Set([
	"create",
	"join",
	"leave",
	"status",
	"presence_peek",
	"presence_heartbeat",
	"presence_leave",
	"witness_leave",
	"witness_peek",
	"witness_respond",
	"was_here_mark",
	"identity_set",
	"beside_issue",
	"beside_join",
	"beside_revoke",
	"online_heartbeat",
	"online_leave",
	"sit_start",
	"sit_join",
	"sit_leave",
	"sit_peek",
	"practice_notes_list",
	"practice_notes_post",
	"practice_notes_delete",
]);
const MAX_CODE_RETRIES = 12;

type KvLike = {
	get(key: string): Promise<string | null>;
	put(key: string, value: string): Promise<void>;
	delete(key: string): Promise<void>;
};

async function loadCircle(kv: KvLike, circleId: string) {
	const raw = await kv.get(circleIdKvKey(circleId));
	return parseFocusCircleRecord(raw);
}

async function saveCircle(kv: KvLike, record: NonNullable<Awaited<ReturnType<typeof loadCircle>>>) {
	await kv.put(circleIdKvKey(record.circleId), JSON.stringify(record));
	await kv.put(circleCodeKvKey(record.code), record.circleId);
}

async function deleteCircle(kv: KvLike, record: NonNullable<Awaited<ReturnType<typeof loadCircle>>>) {
	await kv.delete(circleIdKvKey(record.circleId));
	await kv.delete(circleCodeKvKey(record.code));
	await kv.delete(circlePresenceKvKey(record.circleId));
	await kv.delete(circleWitnessKvKey(record.circleId));
	await kv.delete(circleWasHereKvKey(record.circleId));
	await kv.delete(circleIdentityKvKey(record.circleId));
	await kv.delete(circleOnlineKvKey(record.circleId));
	await deleteBesideCircle(kv, record.circleId);
	await kv.delete(circleSharedSitKvKey(record.circleId));
	await deleteCirclePracticeNotes(kv, record.circleId);
}

type SittingPeerEntry = {
	memberId: string;
	nickname?: string;
	badgeKey?: "tiger" | "yin";
};

const MAX_SITTING_PEERS = 7;

function buildSittingPeers(
	sessions: Record<string, number>,
	nowMs: number,
	excludeMemberId: string,
	identityMembers: Record<string, FocusCircleIdentityEntry>,
): SittingPeerEntry[] {
	const pruned = pruneCircleSittingSessions(sessions, nowMs);
	const peerIds = Object.keys(pruned)
		.filter((id) => id !== excludeMemberId)
		.sort()
		.slice(0, MAX_SITTING_PEERS);
	return peerIds.map((id) => {
		const entry = identityMembers[id];
		const peer: SittingPeerEntry = { memberId: id };
		if (entry?.nickname) peer.nickname = entry.nickname;
		if (entry?.badgeKey) peer.badgeKey = entry.badgeKey;
		return peer;
	});
}

async function loadCirclePresence(kv: KvLike, circleId: string) {
	const raw = await kv.get(circlePresenceKvKey(circleId));
	return parseFocusCirclePresenceRecord(raw).sessions;
}

async function loadCirclePresenceStates(kv: KvLike, circleId: string) {
	const raw = await kv.get(circlePresenceKvKey(circleId));
	return parseCirclePresenceStates(raw);
}

async function saveCirclePresence(
	kv: KvLike,
	circleId: string,
	sessions: Record<string, number>,
	states?: CirclePresenceStates,
) {
	const kept = pruneCirclePresenceStates(
		states ?? (await loadCirclePresenceStates(kv, circleId)),
		pruneCircleSittingSessions(sessions, Number.NEGATIVE_INFINITY),
	);
	// Only persist non-default states; absent ⇒ legacy "sitting".
	const stored: CirclePresenceStates = {};
	for (const [id, st] of Object.entries(kept)) {
		if (st !== FOCUS_CIRCLE_PRESENCE_STATE_DEFAULT) stored[id] = st;
	}
	await kv.put(
		circlePresenceKvKey(circleId),
		JSON.stringify({
			schemaVersion: FOCUS_CIRCLE_PRESENCE_SCHEMA_VERSION,
			sessions,
			...(Object.keys(stored).length ? { states: stored } : {}),
		}),
	);
}

function presenceStateOf(
	states: CirclePresenceStates,
	memberId: string,
): FocusCirclePresenceState {
	const st = states[memberId];
	return isFocusCirclePresenceState(st) ? st : FOCUS_CIRCLE_PRESENCE_STATE_DEFAULT;
}

function buildPresenceStates(
	sessions: Record<string, number>,
	states: CirclePresenceStates,
	nowMs: number,
): Array<{ memberId: string; presenceState: FocusCirclePresenceState }> {
	return Object.keys(pruneCircleSittingSessions(sessions, nowMs))
		.sort()
		.map((id) => ({ memberId: id, presenceState: presenceStateOf(states, id) }));
}

async function loadSharedSit(kv: KvLike, circleId: string) {
	const raw = await kv.get(circleSharedSitKvKey(circleId));
	return parseFocusCircleSharedSitRecord(raw).sit;
}

async function saveSharedSit(
	kv: KvLike,
	circleId: string,
	sit: FocusCircleSharedSit | null,
) {
	if (!sit) {
		await kv.delete(circleSharedSitKvKey(circleId));
		return;
	}
	await kv.put(
		circleSharedSitKvKey(circleId),
		JSON.stringify({ schemaVersion: FOCUS_CIRCLE_SHARED_SIT_SCHEMA_VERSION, sit }),
	);
}

function sharedSitView(
	sit: FocusCircleSharedSit,
	nowMs: number,
	identity: Record<string, FocusCircleIdentityEntry>,
) {
	return {
		sessionId: sit.sessionId,
		hostMemberId: sit.hostMemberId,
		startsAtMs: sit.startsAtMs,
		durationMin: sit.durationMin,
		endsAtMs: sit.endsAtMs,
		phase: sharedSitPhase(sit, nowMs),
		participants: sit.participants.map((p) => {
			const entry = identity[p.memberId];
			const row: {
				memberId: string;
				joinedAtMs: number;
				nickname?: string;
				badgeKey?: "tiger" | "yin";
			} = { memberId: p.memberId, joinedAtMs: p.joinedAtMs };
			if (entry?.nickname) row.nickname = entry.nickname;
			if (entry?.badgeKey) row.badgeKey = entry.badgeKey;
			return row;
		}),
		participantCount: sit.participants.length,
	};
}

async function sharedSitResponse(
	kv: KvLike,
	circleId: string,
	sit: FocusCircleSharedSit | null,
	nowMs: number,
	extra: Record<string, unknown> = {},
) {
	const identity = sit ? await loadCircleIdentity(kv, circleId) : {};
	const live = isSharedSitLive(sit, nowMs);
	return json({
		ok: true,
		schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
		serverNowMs: nowMs,
		active: live,
		sit: sit ? sharedSitView(sit, nowMs, identity) : null,
		...extra,
	});
}

async function loadCircleOnline(kv: KvLike, circleId: string) {
	const raw = await kv.get(circleOnlineKvKey(circleId));
	return parseFocusCirclePresenceRecord(raw).sessions;
}

async function saveCircleOnline(
	kv: KvLike,
	circleId: string,
	sessions: Record<string, number>,
) {
	await kv.put(
		circleOnlineKvKey(circleId),
		JSON.stringify({
			schemaVersion: FOCUS_CIRCLE_PRESENCE_SCHEMA_VERSION,
			sessions,
		}),
	);
}

async function touchCircleOnline(
	kv: KvLike,
	circleId: string,
	memberId: string,
	nowMs: number,
) {
	const sessions = await loadCircleOnline(kv, circleId);
	const next = applyCircleOnlineHeartbeat(sessions, memberId, nowMs);
	await saveCircleOnline(kv, circleId, next);
	return countCircleOnline(next, nowMs);
}

async function clearCircleMemberPresence(
	kv: KvLike,
	circleId: string,
	memberId: string,
	nowMs: number,
) {
	const sessions = await loadCirclePresence(kv, circleId);
	const next = applyCirclePresenceLeave(sessions, memberId, nowMs);
	await saveCirclePresence(kv, circleId, next);
	const online = await loadCircleOnline(kv, circleId);
	await saveCircleOnline(kv, circleId, applyCircleOnlineLeave(online, memberId, nowMs));
}

async function loadCircleWitness(kv: KvLike, circleId: string) {
	const raw = await kv.get(circleWitnessKvKey(circleId));
	return parseFocusCircleWitnessRecord(raw).traces;
}

async function saveCircleWitness(
	kv: KvLike,
	circleId: string,
	traces: Awaited<ReturnType<typeof loadCircleWitness>>,
) {
	await kv.put(
		circleWitnessKvKey(circleId),
		JSON.stringify({
			schemaVersion: FOCUS_CIRCLE_WITNESS_SCHEMA_VERSION,
			traces,
		}),
	);
}

async function loadCircleWasHere(kv: KvLike, circleId: string) {
	const raw = await kv.get(circleWasHereKvKey(circleId));
	return parseFocusCircleWasHereRecord(raw).members;
}

async function saveCircleWasHere(
	kv: KvLike,
	circleId: string,
	members: Record<string, { markedAtMs: number; markerDayKey: string }>,
) {
	await kv.put(
		circleWasHereKvKey(circleId),
		JSON.stringify({
			schemaVersion: FOCUS_CIRCLE_WAS_HERE_SCHEMA_VERSION,
			members,
		}),
	);
}

async function loadCircleIdentity(kv: KvLike, circleId: string) {
	const raw = await kv.get(circleIdentityKvKey(circleId));
	return parseFocusCircleIdentityRecord(raw).members;
}

async function saveCircleIdentity(
	kv: KvLike,
	circleId: string,
	members: Record<string, FocusCircleIdentityEntry>,
) {
	await kv.put(
		circleIdentityKvKey(circleId),
		JSON.stringify({
			schemaVersion: FOCUS_CIRCLE_IDENTITY_SCHEMA_VERSION,
			members,
		}),
	);
}

function readViewerClock(o: Record<string, unknown>, nowMs: number) {
	const viewerDayKey =
		typeof o.viewerDayKey === "string" && isWasHereDayKey(o.viewerDayKey.trim())
			? o.viewerDayKey.trim()
			: toLocalDayKey(nowMs, "UTC");
	const viewerTimeZone =
		typeof o.viewerTimeZone === "string" && o.viewerTimeZone.trim()
			? o.viewerTimeZone.trim()
			: "UTC";
	return { viewerDayKey, viewerTimeZone };
}

async function besideFieldsForMember(
	kv: KvLike,
	record: NonNullable<Awaited<ReturnType<typeof loadCircle>>>,
	memberId: string,
	nowMs: number,
	viewerDayKey: string,
	viewerTimeZone: string,
) {
	const beside = await loadBeside(kv, record.circleId);
	const wasHere = await loadCircleWasHere(kv, record.circleId);
	const sitting = await loadCirclePresence(kv, record.circleId);
	const identity = await loadCircleIdentity(kv, record.circleId);
	const view = invitedWasHereToday({
		record: beside,
		inviterMemberId: memberId,
		circle: record,
		wasHere,
		sitting,
		nowMs,
		viewerDayKey,
		viewerTimeZone,
		nicknameOf: (id) => {
			const nick = identity[id]?.nickname;
			return typeof nick === "string" && nick.trim() ? nick.trim() : null;
		},
	});
	return besideStatusFields(beside, memberId, view);
}


/**
 * Placeholder invite code for status responses to non-members.
 * Must match the client code alphabet/length so parseCircleResponse still
 * accepts the body, and must never equal the circle's real invite code.
 */
function statusCodeForNonMember(realCode: string): string {
	const placeholder = "AAAAAA";
	return realCode === placeholder ? "BBBBBB" : placeholder;
}

function circlePayload(
	record: NonNullable<Awaited<ReturnType<typeof loadCircle>>>,
	memberId: string,
	onlineCount?: number,
) {
	return {
		ok: true as const,
		schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
		circleId: record.circleId,
		code: record.code,
		memberId,
		memberCount: countFocusCircleMembers(record),
		...(typeof onlineCount === "number" ? { onlineCount } : {}),
	};
}

/** Calm product wording for Quiet Practice Notes outcomes (never raw system errors). */
function practiceNoteGentleDetail(code: string): string {
	switch (code) {
		case "note_empty":
			return "Write a few words before leaving your note.";
		case "note_too_long":
			return "Please keep your note within 160 characters.";
		case "note_crisis_support":
			return "It sounds like things may be really hard right now. Your note was not posted. If you are in danger, please reach out to someone you trust or local emergency support.";
		case "note_gentle_filter":
			return "This note could not be shared as written. Try a short, kind line about your practice.";
		case "note_cooldown":
			return "Thank you for sharing. Please wait a moment before leaving another note.";
		case "note_daily_limit":
			return "You have shared several notes today. You can leave another one tomorrow.";
		case "note_not_found":
			return "That note is no longer here.";
		case "note_forbidden":
			return "You can only withdraw notes you left yourself.";
		default:
			return "That note could not be updated right now.";
	}
}

/**
 * @param {Request} request
 * @param {Env} env
 */
export async function handleFocusCircle(
	request: Request,
	env: Env,
	nowMs = Date.now(),
): Promise<Response> {
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return errorJson(400, "invalid_json", "Request body must be valid JSON");
	}
	if (!body || typeof body !== "object" || Array.isArray(body)) {
		return errorJson(400, "invalid_body", "Request body must be a JSON object");
	}
	const o = body as Record<string, unknown>;
	if (o.schemaVersion !== FOCUS_CIRCLE_SCHEMA_VERSION) {
		return errorJson(400, "bad_schema", "Unsupported schemaVersion");
	}
	const action = typeof o.action === "string" ? o.action : "";
	if (!ACTIONS.has(action)) {
		return errorJson(
			400,
			"bad_action",
			"action must be create, join, leave, status, presence_peek, presence_heartbeat, presence_leave, witness_leave, witness_peek, witness_respond, was_here_mark, identity_set, beside_issue, beside_join, beside_revoke, online_heartbeat, or online_leave",
		);
	}

	const kv = env.TIP_KV;
	if (!kv) {
		return errorJson(500, "kv_missing", "Circle store unavailable");
	}

	try {
		if (action === "create") {
			const memberId =
				typeof o.memberId === "string" ? o.memberId.trim() : "";
			if (!isFocusCircleMemberId(memberId)) {
				return errorJson(400, "bad_member_id", "memberId must be a UUID");
			}
			const circleId = crypto.randomUUID();
			for (let attempt = 0; attempt < MAX_CODE_RETRIES; attempt += 1) {
				const code = generateFocusCircleCode();
				const existingId = await kv.get(circleCodeKvKey(code));
				if (existingId) continue;
				const record = createFocusCircleRecord(
					circleId,
					code,
					memberId,
					nowMs,
				);
				await saveCircle(kv, record);
				const onlineCount = await touchCircleOnline(kv, circleId, memberId, nowMs);
				return json(circlePayload(record, memberId, onlineCount));
			}
			return errorJson(500, "code_collision", "Could not allocate invite code");
		}

		if (action === "join") {
			const code = normalizeFocusCircleCode(o.code);
			if (!code) {
				return errorJson(400, "bad_code", "code must be 6 characters");
			}
			const memberId =
				typeof o.memberId === "string" ? o.memberId.trim() : "";
			if (!isFocusCircleMemberId(memberId)) {
				return errorJson(400, "bad_member_id", "memberId must be a UUID");
			}
			const circleId = await kv.get(circleCodeKvKey(code));
			if (!circleId || !isFocusCircleId(circleId)) {
				return errorJson(404, "circle_not_found", "No circle for that code");
			}
			const record = await loadCircle(kv, circleId);
			if (!record || record.code !== code) {
				return errorJson(404, "circle_not_found", "No circle for that code");
			}
			const alreadyMember = Boolean(record.members[memberId]);
			if (!alreadyMember) {
				const onlineNow = countCircleOnline(await loadCircleOnline(kv, circleId), nowMs);
				if (onlineNow >= FOCUS_CIRCLE_MAX_MEMBERS) {
					return errorJson(409, "circle_full", "This circle is full");
				}
			}
			const added = addFocusCircleMember(record, memberId, nowMs, {
				skipRosterCap: !alreadyMember,
			});
			if (!added.ok) {
				return errorJson(409, "circle_full", "This circle is full");
			}
			await saveCircle(kv, added.record);
			const onlineCount = await touchCircleOnline(kv, circleId, memberId, nowMs);
			return json(circlePayload(added.record, memberId, onlineCount));
		}

		if (action === "beside_join") {
			const code = normalizeBesideCode(o.code);
			if (!code) {
				return errorJson(400, "bad_beside_code", "code must be 8 characters");
			}
			const memberId =
				typeof o.memberId === "string" ? o.memberId.trim() : "";
			if (!isFocusCircleMemberId(memberId)) {
				return errorJson(400, "bad_member_id", "memberId must be a UUID");
			}
			const circleId = await kv.get(besideCodeKvKey(code));
			if (!circleId || !isFocusCircleId(circleId)) {
				return errorJson(404, "beside_not_found", "No seat code");
			}
			const record = await loadCircle(kv, circleId);
			if (!record) {
				return errorJson(404, "beside_not_found", "No seat code");
			}
			const beside = await loadBeside(kv, record.circleId);
			if (record.members[memberId]) {
				const onlineCount = await touchCircleOnline(kv, record.circleId, memberId, nowMs);
				return json(circlePayload(record, memberId, onlineCount));
			}
			const preview = previewBesideJoin(beside, code, memberId, record);
			if (!preview.ok && preview.reason === "used") {
				return errorJson(409, "beside_used", "That seat code was already used");
			}
			if (!preview.ok && preview.reason === "self") {
				return errorJson(400, "beside_self", "Use this code for someone else");
			}
			if (!preview.ok) {
				return errorJson(404, "beside_not_found", "No seat code");
			}
			const onlineNow = countCircleOnline(
				await loadCircleOnline(kv, record.circleId),
				nowMs,
			);
			if (onlineNow >= FOCUS_CIRCLE_MAX_MEMBERS) {
				return errorJson(409, "circle_full", "This circle is full");
			}
			const added = tryAddBesideMember(record, memberId, nowMs, { skipRosterCap: true });
			if (!added.ok) {
				return errorJson(409, "circle_full", "This circle is full");
			}
			await saveCircle(kv, added.record);
			await saveBeside(
				kv,
				record.circleId,
				consumeBesideJoin(beside, code, memberId, nowMs),
			);
			const onlineCount = await touchCircleOnline(kv, record.circleId, memberId, nowMs);
			return json(circlePayload(added.record, memberId, onlineCount));
		}

		const circleId =
			typeof o.circleId === "string" ? o.circleId.trim() : "";
		const memberId =
			typeof o.memberId === "string" ? o.memberId.trim() : "";
		if (!isFocusCircleId(circleId)) {
			return errorJson(400, "bad_circle_id", "circleId must be a UUID");
		}
		if (!isFocusCircleMemberId(memberId)) {
			return errorJson(400, "bad_member_id", "memberId must be a UUID");
		}

		const record = await loadCircle(kv, circleId);
		if (!record) {
			return errorJson(404, "circle_not_found", "Circle not found");
		}

		if (
			action === "practice_notes_list" ||
			action === "practice_notes_post" ||
			action === "practice_notes_delete"
		) {
			if (!record.members[memberId]) {
				return errorJson(403, "not_member", "Not a member of this circle");
			}
			const notesRecord = await loadPracticeNotesRecord(kv, circleId);
			const authorKey = await practiceNoteAuthorKey(circleId, memberId);
			const identity = await loadCircleIdentity(kv, circleId);
			const labelByAuthorKey = new Map<string, string>();
			for (const id of Object.keys(record.members)) {
				const nick = identity[id]?.nickname;
				if (typeof nick === "string" && nick.trim()) {
					labelByAuthorKey.set(await practiceNoteAuthorKey(circleId, id), nick.trim());
				}
			}
			const viewOf = (notes: typeof notesRecord.notes) =>
				toPracticeNoteViews(notes, authorKey, (key) => labelByAuthorKey.get(key) ?? null);

			if (action === "practice_notes_post") {
				const result = evaluatePracticeNotePost({
					record: notesRecord,
					authorKey,
					rawText: o.text,
					nowMs,
					noteId: crypto.randomUUID(),
				});
				if (!result.ok) {
					return json(
						{
							error: result.code,
							detail: practiceNoteGentleDetail(result.code),
							...(typeof result.retryAfterSec === "number"
								? { retryAfterSec: result.retryAfterSec }
								: {}),
						},
						result.status,
					);
				}
				await savePracticeNotesRecord(kv, circleId, result.record);
				return json({
					ok: true,
					schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
					notes: viewOf(result.record.notes),
				});
			}

			if (action === "practice_notes_delete") {
				const result = evaluatePracticeNoteDelete({
					record: notesRecord,
					authorKey,
					noteId: o.noteId,
					nowMs,
				});
				if (!result.ok) {
					return json(
						{ error: result.code, detail: practiceNoteGentleDetail(result.code) },
						result.status,
					);
				}
				await savePracticeNotesRecord(kv, circleId, result.record);
				return json({
					ok: true,
					schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
					notes: viewOf(result.record.notes),
				});
			}

			const live = prunePracticeNotes(notesRecord.notes, nowMs);
			return json({
				ok: true,
				schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
				notes: viewOf(live),
			});
		}

		if (action === "online_heartbeat" || action === "online_leave") {
			// online_leave clears this memberId's online + sitting presence, so it
			// needs the same membership check as online_heartbeat. A caller whose
			// memberId is not on this circle's roster must not erase anyone.
			if (!record.members[memberId]) {
				return errorJson(403, "not_member", "Not a member of this circle");
			}
			if (action === "online_leave") {
				await clearCircleMemberPresence(kv, circleId, memberId, nowMs);
				const onlineCount = countCircleOnline(await loadCircleOnline(kv, circleId), nowMs);
				return json({
					ok: true,
					schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
					onlineCount,
				});
			}
			const onlineCount = await touchCircleOnline(kv, circleId, memberId, nowMs);
			return json(circlePayload(record, memberId, onlineCount));
		}

		if (action === "beside_issue" || action === "beside_revoke") {
			if (!record.members[memberId]) {
				return errorJson(403, "not_member", "Not a member of this circle");
			}
			const beside = await loadBeside(kv, circleId);
			if (action === "beside_revoke") {
				const code = normalizeBesideCode(o.code);
				if (!code) {
					return errorJson(400, "bad_beside_code", "code must be 8 characters");
				}
				const revoked = revokeBesideCode(beside, memberId, code);
				if (!revoked.ok) {
					return errorJson(404, "beside_not_found", "No unused seat code");
				}
				await saveBeside(kv, circleId, revoked.record);
				const clock = readViewerClock(o, nowMs);
				const fields = await besideFieldsForMember(
					kv,
					record,
					memberId,
					nowMs,
					clock.viewerDayKey,
					clock.viewerTimeZone,
				);
				return json({ ...circlePayload(record, memberId), ...fields });
			}
			let issued: ReturnType<typeof issueBesideCode> | null = null;
			let issuedCode = "";
			for (let attempt = 0; attempt < MAX_CODE_RETRIES; attempt += 1) {
				const code = generateBesideCode();
				if (await kv.get(besideCodeKvKey(code))) continue;
				issued = issueBesideCode(beside, memberId, code, nowMs);
				if (!issued.ok) break;
				issuedCode = code;
				break;
			}
			if (!issued || !issued.ok) {
				if (issued && issued.reason === "quota") {
					return errorJson(409, "beside_quota", "Unused seat codes are full");
				}
				return errorJson(500, "code_collision", "Could not allocate seat code");
			}
			await saveBeside(kv, circleId, issued.record);
			await kv.put(besideCodeKvKey(issuedCode), circleId);
			const clock = readViewerClock(o, nowMs);
			const fields = await besideFieldsForMember(
				kv,
				record,
				memberId,
				nowMs,
				clock.viewerDayKey,
				clock.viewerTimeZone,
			);
			return json({
				...circlePayload(record, memberId),
				...fields,
				besideCode: issuedCode,
			});
		}

		if (
			action === "witness_peek" ||
			action === "witness_leave" ||
			action === "witness_respond"
		) {
			if (!record.members[memberId]) {
				return errorJson(403, "not_member", "Not a member of this circle");
			}
			const traces = await loadCircleWitness(kv, circleId);
			if (action === "witness_peek") {
				const peekTraces = buildWitnessPeekTraces(traces, nowMs, memberId);
				const identityMembers = await loadCircleIdentity(kv, circleId);
				const identities = buildIdentityPeekMap(
					identityMembers,
					Object.keys(record.members),
				);
				return json({
					ok: true,
					schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
					traces: peekTraces,
					identities,
				});
			}
			if (action === "witness_leave") {
				const phraseKey =
					typeof o.phraseKey === "string" ? o.phraseKey.trim() : "";
				if (!isWitnessLeavePhraseKey(phraseKey)) {
					return errorJson(400, "bad_phrase", "phraseKey is not allowed");
				}
				const traceId = crypto.randomUUID();
				const next = applyWitnessLeave(
					traces,
					memberId,
					phraseKey,
					traceId,
					nowMs,
				);
				await saveCircleWitness(kv, circleId, next);
				return json({
					ok: true,
					schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
					traceId,
				});
			}
			const traceId =
				typeof o.traceId === "string" ? o.traceId.trim() : "";
			const phraseKey =
				typeof o.phraseKey === "string" ? o.phraseKey.trim() : "";
			if (!traceId) {
				return errorJson(400, "bad_trace_id", "traceId is required");
			}
			if (!isWitnessRespondPhraseKey(phraseKey)) {
				return errorJson(400, "bad_phrase", "phraseKey is not allowed");
			}
			const responded = applyWitnessRespond(
				traces,
				traceId,
				memberId,
				phraseKey,
				nowMs,
			);
			if (responded.outcome === "not_found") {
				return errorJson(404, "trace_not_found", "Trace not found");
			}
			if (responded.outcome === "already_responded") {
				return json({
					ok: false,
					schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
					reason: "already_responded",
				});
			}
			await saveCircleWitness(kv, circleId, responded.traces);
			return json({
				ok: true,
				schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
			});
		}

		if (
			action === "presence_peek" ||
			action === "presence_heartbeat" ||
			action === "presence_leave" ||
			action === "was_here_mark"
		) {
			if (!record.members[memberId]) {
				return errorJson(403, "not_member", "Not a member of this circle");
			}
			const sessions = await loadCirclePresence(kv, circleId);
			if (action === "was_here_mark") {
				const markerDayKey =
					typeof o.markerDayKey === "string" ? o.markerDayKey.trim() : "";
				if (!isWasHereDayKey(markerDayKey)) {
					return errorJson(400, "bad_day_key", "markerDayKey must be YYYY-MM-DD");
				}
				// Finite but out-of-Date-range values (e.g. 1e20) are treated like a
				// missing timestamp so they are never stored and cannot poison later peeks.
				const markedAtMs = isFocusCircleEpochMs(o.markedAtMs)
					? o.markedAtMs
					: nowMs;
				const members = await loadCircleWasHere(kv, circleId);
				const next = applyWasHereMark(
					members,
					memberId,
					markerDayKey,
					markedAtMs,
				);
				await saveCircleWasHere(kv, circleId, next);
				return json({
					ok: true,
					schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
				});
			}
			if (action === "presence_peek") {
				const sittingOthers = countCircleSittingSessions(
					sessions,
					nowMs,
					memberId,
				);
				const viewerDayKey =
					typeof o.viewerDayKey === "string" && isWasHereDayKey(o.viewerDayKey.trim())
						? o.viewerDayKey.trim()
						: toLocalDayKey(nowMs, "UTC");
				const viewerTimeZone =
					typeof o.viewerTimeZone === "string" && o.viewerTimeZone.trim()
						? o.viewerTimeZone.trim()
						: "UTC";
				const wasHereMembers = await loadCircleWasHere(kv, circleId);
				const hereTodayOthers = countHereTodayOthers(
					wasHereMembers,
					viewerDayKey,
					viewerTimeZone,
					memberId,
					sessions,
					nowMs,
				);
				const identityMembers = await loadCircleIdentity(kv, circleId);
				const sittingPeers = buildSittingPeers(
					sessions,
					nowMs,
					memberId,
					identityMembers,
				);
				const peekStates = await loadCirclePresenceStates(kv, circleId);
				return json({
					ok: true,
					schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
					sittingOthers,
					hereTodayOthers,
					viewerDayKey,
					sittingPeers,
					presenceStates: buildPresenceStates(sessions, peekStates, nowMs),
				});
			}
			let heartbeatState: FocusCirclePresenceState | undefined;
			if (action === "presence_heartbeat" && Object.prototype.hasOwnProperty.call(o, "state")) {
				if (!isFocusCirclePresenceState(o.state)) {
					return errorJson(
						400,
						"bad_presence_state",
						"state must be sitting, breathing, reflecting, or finished",
					);
				}
				heartbeatState = o.state;
			}
			const next =
				action === "presence_heartbeat"
					? applyCirclePresenceHeartbeat(sessions, memberId, nowMs)
					: applyCirclePresenceLeave(sessions, memberId, nowMs);
			const nextStates = await loadCirclePresenceStates(kv, circleId);
			if (action === "presence_heartbeat") {
				// Omitted state keeps the member's previous code (legacy callers ⇒ "sitting").
				if (heartbeatState) nextStates[memberId] = heartbeatState;
				else if (!nextStates[memberId]) nextStates[memberId] = FOCUS_CIRCLE_PRESENCE_STATE_DEFAULT;
			} else {
				delete nextStates[memberId];
			}
			await saveCirclePresence(kv, circleId, next, nextStates);
			if (action === "presence_heartbeat") {
				await stampBesideSittingStored(
					kv,
					circleId,
					memberId,
					toLocalDayKey(nowMs, "UTC"),
				);
			}
			const sittingOthers = countCircleSittingSessions(next, nowMs, memberId);
			const identityMembers =
				action === "presence_heartbeat"
					? await loadCircleIdentity(kv, circleId)
					: {};
			const sittingPeers =
				action === "presence_heartbeat"
					? buildSittingPeers(next, nowMs, memberId, identityMembers)
					: undefined;
			return json({
				ok: true,
				schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
				sittingOthers,
				...(sittingPeers ? { sittingPeers } : {}),
				...(action === "presence_heartbeat"
					? {
							presenceState: presenceStateOf(nextStates, memberId),
							presenceStates: buildPresenceStates(next, nextStates, nowMs),
						}
					: {}),
			});
		}

		if (
			action === "sit_start" ||
			action === "sit_join" ||
			action === "sit_leave" ||
			action === "sit_peek"
		) {
			if (!record.members[memberId]) {
				return errorJson(403, "not_member", "Not a member of this circle");
			}
			let sit = await loadSharedSit(kv, circleId);
			if (sit) sit = pruneSharedSitParticipants(sit, record.members);

			if (action === "sit_peek") {
				if (sit && !isSharedSitRetained(sit, nowMs)) {
					await saveSharedSit(kv, circleId, null);
					sit = null;
				}
				return sharedSitResponse(kv, circleId, sit, nowMs);
			}

			if (action === "sit_start") {
				if (!isFocusCircleSharedSitDuration(o.durationMin)) {
					return errorJson(400, "bad_duration", "durationMin must be 5, 10, or 20");
				}
				const countdownSec = normalizeSharedSitCountdownSec(o.countdownSec);
				if (countdownSec === null) {
					return errorJson(400, "bad_countdown", "countdownSec must be a number");
				}
				if (isSharedSitLive(sit, nowMs)) {
					// A live shared sit already exists: join it idempotently instead of restarting.
					const joined = addSharedSitParticipant(sit, memberId, nowMs);
					if (joined.full) {
						return errorJson(409, "sit_full", "This shared sit is full");
					}
					if (joined.changed) await saveSharedSit(kv, circleId, joined.sit);
					return sharedSitResponse(kv, circleId, joined.sit, nowMs, {
						created: false,
					});
					}
				const startsAtMs = nowMs + countdownSec * 1000;
				const fresh: FocusCircleSharedSit = {
					sessionId: crypto.randomUUID(),
					hostMemberId: memberId,
					startsAtMs,
					durationMin: o.durationMin,
					endsAtMs: startsAtMs + o.durationMin * 60_000,
					participants: [{ memberId, joinedAtMs: nowMs }],
				};
				await saveSharedSit(kv, circleId, fresh);
				return sharedSitResponse(kv, circleId, fresh, nowMs, { created: true });
			}

			if (action === "sit_join") {
				if (!isSharedSitLive(sit, nowMs)) {
					if (sit && !isSharedSitRetained(sit, nowMs)) {
						await saveSharedSit(kv, circleId, null);
					}
					return sharedSitResponse(kv, circleId, null, nowMs);
				}
				const joined = addSharedSitParticipant(sit, memberId, nowMs);
				if (joined.full) {
					return errorJson(409, "sit_full", "This shared sit is full");
				}
				if (joined.changed) await saveSharedSit(kv, circleId, joined.sit);
				return sharedSitResponse(kv, circleId, joined.sit, nowMs);
			}

			// sit_leave (idempotent)
			if (!sit || !isSharedSitRetained(sit, nowMs)) {
				if (sit) await saveSharedSit(kv, circleId, null);
				return sharedSitResponse(kv, circleId, null, nowMs);
			}
			const left = removeSharedSitParticipant(sit, memberId);
			if (left.sit.participants.length === 0) {
				if (left.changed || !isSharedSitLive(sit, nowMs)) {
					await saveSharedSit(kv, circleId, null);
				}
				return sharedSitResponse(kv, circleId, null, nowMs);
			}
			if (left.changed) await saveSharedSit(kv, circleId, left.sit);
			return sharedSitResponse(kv, circleId, left.sit, nowMs);
		}

		if (action === "identity_set") {
			if (!record.members[memberId]) {
				return errorJson(403, "not_member", "Not a member of this circle");
			}
			const nicknameProvided = Object.prototype.hasOwnProperty.call(o, "nickname");
			if (!nicknameProvided) {
				return errorJson(400, "bad_nickname", "nickname is required");
			}
			const nicknameRaw = o.nickname;
			let nickname: string | null = null;
			if (nicknameRaw === null || nicknameRaw === "") {
				nickname = null;
			} else if (typeof nicknameRaw === "string") {
				nickname = normalizeFocusCircleNickname(nicknameRaw);
				if (!nickname) {
					return errorJson(400, "bad_nickname", "nickname is invalid");
				}
			} else {
				return errorJson(400, "bad_nickname", "nickname must be a string or null");
			}
			const badgeProvided = Object.prototype.hasOwnProperty.call(o, "badgeKey");
			if (!badgeProvided) {
				return errorJson(400, "bad_badge", "badgeKey is required");
			}
			let badgeKey: "tiger" | "yin" | null = null;
			if (o.badgeKey === null || o.badgeKey === "") {
				badgeKey = null;
			} else if (typeof o.badgeKey === "string") {
				const trimmed = o.badgeKey.trim();
				if (!isFocusCircleBadgeKey(trimmed)) {
					return errorJson(400, "bad_badge", "badgeKey must be tiger or yin");
				}
				badgeKey = trimmed;
			} else {
				return errorJson(400, "bad_badge", "badgeKey must be a string or null");
			}
			const identityMembers = await loadCircleIdentity(kv, circleId);
			const nextIdentity = applyIdentitySet(
				identityMembers,
				memberId,
				nickname,
				badgeKey,
			);
			await saveCircleIdentity(kv, circleId, nextIdentity);
			return json({
				ok: true,
				schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
			});
		}

		if (action === "status") {
			const isMember = Boolean(record.members[memberId]);
			const clock = readViewerClock(o, nowMs);
			const fields = isMember
				? await besideFieldsForMember(
						kv,
						record,
						memberId,
						nowMs,
						clock.viewerDayKey,
						clock.viewerTimeZone,
					)
				: {
						besideUnused: [] as string[],
						besideRemaining: 0,
						invitedWasHere: false,
						invitedWasHereName: null as string | null,
					};
			const onlineCount = isMember
				? await touchCircleOnline(kv, record.circleId, memberId, nowMs)
				: countCircleOnline(await loadCircleOnline(kv, record.circleId), nowMs);
			return json({
				ok: true,
				schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
				circleId: record.circleId,
				// Non-members who know circleId must not learn the invite code.
				// Keep a syntactically valid placeholder so existing clients still
				// parse the 200 + isMember:false body and clear stale local membership.
				code: isMember ? record.code : statusCodeForNonMember(record.code),
				memberId,
				memberCount: countFocusCircleMembers(record),
				onlineCount,
				isMember,
				...fields,
			});
		}

		await revokeInviterUnusedStored(kv, circleId, memberId);
		const next = removeFocusCircleMember(record, memberId);
		await clearCircleMemberPresence(kv, circleId, memberId, nowMs);
		if (!next) {
			await deleteCircle(kv, record);
			return json({
				ok: true,
				schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
				left: true,
				memberCount: 0,
			});
		}
		await saveCircle(kv, next);
		return json({
			ok: true,
			schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
			left: true,
			circleId: next.circleId,
			code: next.code,
			memberId,
			memberCount: countFocusCircleMembers(next),
		});
	} catch {
		return errorJson(500, "kv_failed", "Could not update circle");
	}
}
