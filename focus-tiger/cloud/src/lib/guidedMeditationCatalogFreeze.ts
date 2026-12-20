/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Guided Meditation catalog remote overlay (read-only, TASTE_LAYER_KV).
 *
 * The freeze catalog is a 1:1 copy of the client built-in catalogs:
 *   - script lessons → src/core/guidedMeditationScriptCatalog.js
 *   - media lessons  → src/core/guidedMeditationLessons.js
 * guidedMeditationCatalog.test.ts fails if the two copies drift.
 *
 * KV taste-layer:v1:guided-meditation-catalog may override catalog metadata
 * (enabled / order / nominalMinutes / durationSec / titles / blurbs) per lesson
 * id. Script steps, media URLs and hashes always come from the freeze copy, and
 * any malformed KV payload falls back to the freeze catalog.
 */

export const GUIDED_MEDITATION_CATALOG_KV_KEY =
	"taste-layer:v1:guided-meditation-catalog";

export const GUIDED_MEDITATION_CATALOG_SCHEMA_VERSION = 1;

export const GUIDED_MEDITATION_CATALOG_MEDIA_HOST = "https://media.twinsology.com";

export type GuidedMeditationCatalogLocale = "en" | "zh" | "ja";
export type GuidedMeditationLocalizedText = Partial<
	Record<GuidedMeditationCatalogLocale, string>
>;

export type GuidedMeditationScriptStepFreeze = {
	id: string;
	pauseSec: number;
	sentences: string[];
};

export type GuidedMeditationScriptLessonFreeze = {
	id: string;
	delivery: "script";
	locales: string[];
	titleKey: string;
	blurbKey: string;
	nominalMinutes: number;
	steps: GuidedMeditationScriptStepFreeze[];
};

export type GuidedMeditationMediaLessonFreeze = {
	id: string;
	kind: "short" | "long";
	durationSec: number;
	nominalMinutes: number;
	locales: string[];
	titleKey: string;
	blurbKey: string;
	videoUrl: string;
	audioUrl: string;
	deliverySha256: string;
	deliveryBytes: number;
	audioSha256: string;
	audioBytes: number;
};

export type GuidedMeditationCatalogLessonOut<T> = T & {
	enabled?: boolean;
	titles?: GuidedMeditationLocalizedText;
	blurbs?: GuidedMeditationLocalizedText;
};

export type GuidedMeditationCatalogV1 = {
	schemaVersion: 1;
	source: "freeze" | "kv";
	scriptLessons: GuidedMeditationCatalogLessonOut<GuidedMeditationScriptLessonFreeze>[];
	mediaLessons: GuidedMeditationCatalogLessonOut<GuidedMeditationMediaLessonFreeze>[];
};

const EYES_PERMISSION =
	"If you feel comfortable, softly close your eyes; if you prefer to keep them open, simply lower your gaze toward the floor ahead.";

export const GUIDED_MEDITATION_SCRIPT_LESSONS_FREEZE: readonly GuidedMeditationScriptLessonFreeze[] =
	[
		{
			id: "breath-anchor-beginner",
			delivery: "script",
			locales: ["en"],
			titleKey: "GUIDED_MEDITATION_SCRIPT_BREATH_TITLE",
			blurbKey: "GUIDED_MEDITATION_SCRIPT_BREATH_BLURB",
			nominalMinutes: 3,
			steps: [
				{
					id: "settle",
					pauseSec: 5,
					sentences: [
						"Find a comfortable, stable position to sit. Keep your back naturally straight without being rigid. Let your shoulders drop, and rest your hands gently on your knees or thighs.",
						EYES_PERMISSION,
					],
				},
				{
					id: "notice-breath",
					pauseSec: 15,
					sentences: [
						"Now, gently bring your attention to your breath. There is no need to force or change its rhythm—simply observe it. Notice the coolness of the air entering through your nostrils as you inhale, and the warmth as you slowly exhale.",
					],
				},
				{
					id: "anchor",
					pauseSec: 20,
					sentences: [
						"With every inhale, imagine bringing fresh, clear energy into your body; with every exhale, feel your body softening. If your mind wanders along the way, that is completely normal. Gently and kindly guide your attention back to your breath.",
					],
				},
				{
					id: "return",
					pauseSec: 0,
					sentences: [
						"Wonderful. Carrying this quiet sense of stillness with you, slowly bring your awareness back to the room around you. Gently wiggle your fingers and toes, and whenever you feel ready, softly open your eyes to complete this brief practice.",
					],
				},
			],
		},
		{
			id: "body-scan-relaxation",
			delivery: "script",
			locales: ["en"],
			titleKey: "GUIDED_MEDITATION_SCRIPT_BODY_TITLE",
			blurbKey: "GUIDED_MEDITATION_SCRIPT_BODY_BLURB",
			nominalMinutes: 5,
			steps: [
				{
					id: "grounding",
					pauseSec: 10,
					sentences: [
						"Sit or lie down in a comfortable position.",
						EYES_PERMISSION,
						"Let’s take three deep breaths together: inhale deeply, letting your belly and chest expand... and exhale slowly and completely, letting any physical tension melt away with your breath.",
					],
				},
				{
					id: "head-face",
					pauseSec: 15,
					sentences: [
						"Bring your awareness to the crown of your head, feeling your scalp soften. Unclench your jaw, relax the muscles in your face, smooth out your brow, and let your shoulders drop naturally, releasing all weight and guard.",
					],
				},
				{
					id: "torso-limbs",
					pauseSec: 20,
					sentences: [
						"Guide your attention down through your neck into your chest and abdomen, noticing the gentle rise and fall with each breath. Next, feel your arms, hands, legs, and all the way down to the soles of your feet. Imagine your feet resting solidly on the ground, your entire body safely supported by the earth.",
					],
				},
				{
					id: "whole-body",
					pauseSec: 20,
					sentences: [
						"In this present moment, allow your body to rest completely. There is nothing you need to do, and nowhere you need to go.",
					],
				},
				{
					id: "close",
					pauseSec: 0,
					sentences: [
						"Holding onto this sense of lightness and ease, take a moment to notice how you feel right now. When you are ready, take one deep breath in, and slowly open your eyes.",
					],
				},
			],
		},
		{
			id: "thoughts-letting-go",
			delivery: "script",
			locales: ["en"],
			titleKey: "GUIDED_MEDITATION_SCRIPT_THOUGHTS_TITLE",
			blurbKey: "GUIDED_MEDITATION_SCRIPT_THOUGHTS_BLURB",
			nominalMinutes: 6,
			steps: [
				{
					id: "inner-space",
					pauseSec: 5,
					sentences: [
						"Take a few seconds to settle into a comfortable posture. Place your hands gently on your lap or over your heart, feeling the physical contact between your body and the surface beneath you.",
						EYES_PERMISSION,
					],
				},
				{
					id: "observe-thoughts",
					pauseSec: 15,
					sentences: [
						"Once you settle, you may notice thoughts, to-do lists, or random memories drifting through your mind like clouds. That’s okay—thinking is simply what the mind does. When it happens, don’t judge yourself; just silently acknowledge it by saying, “Ah, I notice I am thinking.”",
					],
				},
				{
					id: "watch-scenery",
					pauseSec: 20,
					sentences: [
						"Imagine these thoughts as clouds passing across the sky, or leaves floating down a stream. You are simply standing on the bank, quietly watching them come and go without getting swept away.",
					],
				},
				{
					id: "return-present",
					pauseSec: 20,
					sentences: [
						"Whenever you realize your mind has wandered off with a thought, gently invite it back to the rhythm of your breathing right here, right now. Each time you notice and return, you are quietly training your focus.",
					],
				},
				{
					id: "complete",
					pauseSec: 0,
					sentences: [
						"Carrying this calm awareness and acceptance with you, slowly transition back to your surroundings. Move your body gently, and step into the rest of your day with a quiet smile.",
					],
				},
			],
		},
	];

export const GUIDED_MEDITATION_MEDIA_LESSONS_FREEZE: readonly GuidedMeditationMediaLessonFreeze[] =
	[
		{
			id: "concepts-habits-intro",
			kind: "short",
			durationSec: 281,
			nominalMinutes: 5,
			locales: ["en"],
			titleKey: "GUIDED_MEDITATION_LESSON_SHORT_TITLE",
			blurbKey: "GUIDED_MEDITATION_LESSON_SHORT_BLURB",
			videoUrl: GUIDED_MEDITATION_CATALOG_MEDIA_HOST + "/v1/concepts-habits-intro.mp4",
			audioUrl: GUIDED_MEDITATION_CATALOG_MEDIA_HOST + "/v1/concepts-habits-intro.m4a",
			deliverySha256:
				"b49bcf602716c10248d9cb3055b6574175a60d9835f51504befaded2a6533c5d",
			deliveryBytes: 28523034,
			audioSha256:
				"f035a80640370e257acd0a6627545deb88bd13b6fcd83f2eb7f9c820f7792161",
			audioBytes: 2343753,
		},
		{
			id: "what-is-zen-ancient-wisdom",
			kind: "long",
			durationSec: 1303,
			nominalMinutes: 22,
			locales: ["en"],
			titleKey: "GUIDED_MEDITATION_LESSON_LONG_TITLE",
			blurbKey: "GUIDED_MEDITATION_LESSON_LONG_BLURB",
			videoUrl: GUIDED_MEDITATION_CATALOG_MEDIA_HOST + "/v1/what-is-zen-ancient-wisdom.mp4",
			audioUrl: GUIDED_MEDITATION_CATALOG_MEDIA_HOST + "/v1/what-is-zen-ancient-wisdom.m4a",
			deliverySha256:
				"67898a1efc878ab82f991fe777394b8effff5f73ce9a331431af3c281383459b",
			deliveryBytes: 136179423,
			audioSha256:
				"5596b7eba0877e9afef8dec8bd5a9446cf92b0b386177baf98bbd9b4782df123",
			audioBytes: 10753157,
		},
	];

const LOCALES: readonly string[] = ["en", "zh", "ja"];
const MAX_ENTRIES = 50;
const MAX_TEXT_LEN = 300;
const MAX_ORDER = 1000;
const MAX_MINUTES = 240;
const MAX_DURATION_SEC = 4 * 60 * 60;

type Override = {
	id: string;
	enabled?: boolean;
	order?: number;
	nominalMinutes?: number;
	durationSec?: number;
	titles?: GuidedMeditationLocalizedText;
	blurbs?: GuidedMeditationLocalizedText;
	position: number;
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function intInRange(value: unknown, min: number, max: number): value is number {
	return (
		typeof value === "number" &&
		Number.isInteger(value) &&
		value >= min &&
		value <= max
	);
}

function parseLocalizedText(
	value: unknown,
): GuidedMeditationLocalizedText | null {
	if (!isPlainObject(value)) return null;
	const out: Record<string, string> = {};
	for (const [locale, text] of Object.entries(value)) {
		if (!LOCALES.includes(locale)) return null;
		if (typeof text !== "string") return null;
		const trimmed = text.trim();
		if (!trimmed || trimmed.length > MAX_TEXT_LEN) return null;
		out[locale] = trimmed;
	}
	if (!out.en) return null;
	return out as GuidedMeditationLocalizedText;
}

export function normalizeGuidedMeditationMediaRef(value: unknown): string | null {
	if (typeof value !== "string") return null;
	const raw = value.trim();
	if (!raw || raw.length > 512 || /[\s<>"'\x60]/.test(raw)) return null;
	if (raw.includes("..")) return null;
	let absolute = raw;
	if (!/^https:\/\//i.test(raw)) {
		if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith("//")) return null;
		const path = raw.replace(/^\/+/, "");
		if (!path) return null;
		absolute = GUIDED_MEDITATION_CATALOG_MEDIA_HOST + "/" + path;
	}
	try {
		const url = new URL(absolute);
		if (url.protocol !== "https:") return null;
		if (url.username || url.password) return null;
		if (url.origin !== GUIDED_MEDITATION_CATALOG_MEDIA_HOST) return null;
		return url.toString();
	} catch {
		return null;
	}
}

function parseOverride(
	raw: unknown,
	section: "script" | "media",
	position: number,
	knownIds: Set<string>,
): Override | null {
	if (!isPlainObject(raw)) return null;
	const id = raw.id;
	if (typeof id !== "string" || !knownIds.has(id)) return null;
	const out: Override = { id, position };
	if (raw.enabled !== undefined) {
		if (typeof raw.enabled !== "boolean") return null;
		out.enabled = raw.enabled;
	}
	if (raw.order !== undefined) {
		if (!intInRange(raw.order, 0, MAX_ORDER)) return null;
		out.order = raw.order;
	}
	if (raw.nominalMinutes !== undefined) {
		if (!intInRange(raw.nominalMinutes, 1, MAX_MINUTES)) return null;
		out.nominalMinutes = raw.nominalMinutes;
	}
	if (section === "media" && raw.durationSec !== undefined) {
		if (!intInRange(raw.durationSec, 1, MAX_DURATION_SEC)) return null;
		out.durationSec = raw.durationSec;
	}
	for (const field of ["titles", "blurbs"] as const) {
		if (raw[field] !== undefined) {
			const text = parseLocalizedText(raw[field]);
			if (!text) return null;
			out[field] = text;
		}
	}
	if (section === "media") {
		for (const field of ["videoUrl", "audioUrl"]) {
			if (
				raw[field] !== undefined &&
				!normalizeGuidedMeditationMediaRef(raw[field])
			) {
				return null;
			}
		}
	}
	return out;
}

function parseOverrideList(
	raw: unknown,
	section: "script" | "media",
	knownIds: Set<string>,
): Override[] | null {
	if (raw === undefined) return [];
	if (!Array.isArray(raw) || raw.length > MAX_ENTRIES) return null;
	const out: Override[] = [];
	const seen = new Set<string>();
	for (let i = 0; i < raw.length; i++) {
		const parsed = parseOverride(raw[i], section, i, knownIds);
		if (!parsed || seen.has(parsed.id)) continue;
		seen.add(parsed.id);
		out.push(parsed);
	}
	return out;
}

function cloneScript(
	row: GuidedMeditationScriptLessonFreeze,
): GuidedMeditationScriptLessonFreeze {
	return {
		...row,
		locales: [...row.locales],
		steps: row.steps.map((s) => ({ ...s, sentences: [...s.sentences] })),
	};
}

function mergeSection<T extends { id: string }>(
	freeze: readonly T[],
	overrides: Override[],
	clone: (row: T) => T,
): GuidedMeditationCatalogLessonOut<T>[] {
	const byId = new Map(overrides.map((o) => [o.id, o]));
	const fullList = overrides.length === freeze.length;
	const merged = freeze.map((row, index) => {
		const o = byId.get(row.id);
		const out = clone(row) as GuidedMeditationCatalogLessonOut<T>;
		if (o) {
			if (o.enabled === false) out.enabled = false;
			if (o.nominalMinutes !== undefined) {
				(out as { nominalMinutes?: number }).nominalMinutes = o.nominalMinutes;
			}
			if (o.durationSec !== undefined) {
				(out as { durationSec?: number }).durationSec = o.durationSec;
			}
			if (o.titles) out.titles = o.titles;
			if (o.blurbs) out.blurbs = o.blurbs;
		}
		// Array position only orders when the KV list names every lesson
		// (a partial list must not silently move lessons to the front).
		const positional =
			o && fullList && o.position !== index ? o.position : index;
		return {
			out,
			order: o?.order ?? positional,
			index,
		};
	});
	merged.sort((a, b) => a.order - b.order || a.index - b.index);
	return merged.map((m) => m.out);
}

export function guidedMeditationCatalogFreeze(): GuidedMeditationCatalogV1 {
	return {
		schemaVersion: GUIDED_MEDITATION_CATALOG_SCHEMA_VERSION,
		source: "freeze",
		scriptLessons: GUIDED_MEDITATION_SCRIPT_LESSONS_FREEZE.map(cloneScript),
		mediaLessons: GUIDED_MEDITATION_MEDIA_LESSONS_FREEZE.map((row) => ({
			...row,
			locales: [...row.locales],
		})),
	};
}

/**
 * Parse a KV record and merge valid overrides onto the freeze catalog.
 * Returns null when the record is unusable (caller falls back to freeze).
 */
export function parseGuidedMeditationCatalogRecord(
	raw: string,
): GuidedMeditationCatalogV1 | null {
	try {
		const parsed = JSON.parse(raw) as unknown;
		if (!isPlainObject(parsed)) return null;
		if (parsed.schemaVersion !== GUIDED_MEDITATION_CATALOG_SCHEMA_VERSION) {
			return null;
		}
		const scriptIds = new Set(
			GUIDED_MEDITATION_SCRIPT_LESSONS_FREEZE.map((r) => r.id),
		);
		const mediaIds = new Set(
			GUIDED_MEDITATION_MEDIA_LESSONS_FREEZE.map((r) => r.id),
		);
		const script = parseOverrideList(parsed.scriptLessons, "script", scriptIds);
		const media = parseOverrideList(parsed.mediaLessons, "media", mediaIds);
		if (script == null || media == null) return null;
		if (script.length === 0 && media.length === 0) return null;
		return {
			schemaVersion: GUIDED_MEDITATION_CATALOG_SCHEMA_VERSION,
			source: "kv",
			scriptLessons: mergeSection(
				GUIDED_MEDITATION_SCRIPT_LESSONS_FREEZE,
				script,
				cloneScript,
			),
			mediaLessons: mergeSection(
				GUIDED_MEDITATION_MEDIA_LESSONS_FREEZE,
				media,
				(row) => ({ ...row, locales: [...row.locales] }),
			),
		};
	} catch {
		return null;
	}
}

export async function readGuidedMeditationCatalog(
	kv: KVNamespace | undefined,
): Promise<GuidedMeditationCatalogV1> {
	if (!kv) return guidedMeditationCatalogFreeze();
	try {
		const raw = await kv.get(GUIDED_MEDITATION_CATALOG_KV_KEY);
		if (!raw) return guidedMeditationCatalogFreeze();
		return (
			parseGuidedMeditationCatalogRecord(raw) ?? guidedMeditationCatalogFreeze()
		);
	} catch {
		return guidedMeditationCatalogFreeze();
	}
}
