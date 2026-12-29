/** T154-K1 four-state silent presence codes stored beside sitting sessions. */

import { isFocusCircleMemberId } from "./focusCircleKv.ts";

export const FOCUS_CIRCLE_PRESENCE_STATES = [
	"sitting",
	"breathing",
	"reflecting",
	"finished",
] as const;
export type FocusCirclePresenceState = (typeof FOCUS_CIRCLE_PRESENCE_STATES)[number];
export const FOCUS_CIRCLE_PRESENCE_STATE_DEFAULT: FocusCirclePresenceState = "sitting";

export type CirclePresenceStates = Record<string, FocusCirclePresenceState>;

export function isFocusCirclePresenceState(
	value: unknown,
): value is FocusCirclePresenceState {
	return (
		typeof value === "string" &&
		(FOCUS_CIRCLE_PRESENCE_STATES as readonly string[]).includes(value)
	);
}

export function parseCirclePresenceStates(raw: string | null): CirclePresenceStates {
	const out: CirclePresenceStates = {};
	if (!raw) return out;
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return out;
		const states = (parsed as Record<string, unknown>).states;
		if (!states || typeof states !== "object" || Array.isArray(states)) return out;
		for (const [id, st] of Object.entries(states as Record<string, unknown>)) {
			if (!isFocusCircleMemberId(id)) continue;
			if (!isFocusCirclePresenceState(st)) continue;
			out[id] = st;
		}
		return out;
	} catch {
		return out;
	}
}

/** Keep states only for members whose sitting session is still live. */
export function pruneCirclePresenceStates(
	states: CirclePresenceStates,
	liveSessions: Record<string, number>,
): CirclePresenceStates {
	const out: CirclePresenceStates = {};
	for (const id of Object.keys(liveSessions)) {
		out[id] = isFocusCirclePresenceState(states[id])
			? states[id]
			: FOCUS_CIRCLE_PRESENCE_STATE_DEFAULT;
	}
	return out;
}
