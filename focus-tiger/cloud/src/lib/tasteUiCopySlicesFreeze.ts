/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * UI copy-slice overlay freeze + allowlist (first-release remote layer, PR 3).
 *
 * Cloud copy of four client locale slices (Why Samatia deck, home idle greeting,
 * return-after-gap / home Yin greeting tiers, Confide fixed rule replies).
 * remoteLayerFreezeParity.test.ts asserts this table equals the client slices
 * key by key, so a one-sided edit fails CI instead of silently drifting.
 *
 * Safety / crisis copy is never part of the allowlist and is filtered again
 * when reading KV overrides.
 */

export const UI_COPY_SLICES_SCHEMA_VERSION = 1;
export const UI_COPY_SLICES_KV_KEY = "taste-layer:v1:ui-copy-slices";
export const UI_COPY_SLICES_LOCALES = ["en", "zh", "ja"] as const;
export type UiCopySliceLocale = (typeof UI_COPY_SLICES_LOCALES)[number];

const SAFETY_KEY_RE = /safety|crisis|helpline|suicid|emergency|hotline/i;

export function isUiCopySliceSafetyKey(key: unknown): boolean {
	return typeof key === "string" && SAFETY_KEY_RE.test(key);
}

export function uiCopySliceLocale(raw: unknown): UiCopySliceLocale {
	if (raw === "ja") return "ja";
	if (raw === "zh") return "zh";
	return "en";
}

/** Bundled client slice text, keyed by slice id then locale then copy key. */
export const UI_COPY_SLICES_FREEZE: Readonly<
	Record<string, Readonly<Record<UiCopySliceLocale, Readonly<Record<string, string>>>>>
> = Object.freeze({
	"why-samatia-deck": Object.freeze({
		en: Object.freeze({
			"WHY_SAMATIA_DECK_SKIP": "Skip",
			"WHY_SAMATIA_DECK_PAGE_ARIA": "Why Samatia",
			"WHY_SAMATIA_DECK_DOTS_ARIA": "Story pages",
			"WHY_SAMATIA_DECK_P1_TITLE": "A personal space on your Mac for mental clarity and inner growth.",
			"WHY_SAMATIA_DECK_P1_BODY": "Between meetings, after long screen hours, or whenever your mind feels scattered — step into a quiet room to reset and settle back into yourself.",
			"WHY_SAMATIA_DECK_P1_CTA": "Sit 5 min",
			"WHY_SAMATIA_DECK_P2_TITLE": "Between one thing and the next",
			"WHY_SAMATIA_DECK_P2_BODY": "After a hard block of work, a short breath can reset the body before the next task asks for more.",
			"WHY_SAMATIA_DECK_P2_CTA": "Try 1-min breath",
			"WHY_SAMATIA_DECK_P3_TITLE": "Sit with one honest question",
			"WHY_SAMATIA_DECK_P3_BODY": "Bring one real question into a quiet sit — not to solve it fast, but to meet it kindly.",
			"WHY_SAMATIA_DECK_P3_CTA": "Sit with a question",
			"WHY_SAMATIA_DECK_P4_TITLE": "Someone quiet to tell",
			"WHY_SAMATIA_DECK_P4_BODY": "When the day feels heavy or unclear, you can say one true line to Yin — private, on this device.",
			"WHY_SAMATIA_DECK_P4_CTA": "Say one line to Yin",
			"WHY_SAMATIA_DECK_P4_WAITING": "Getting ready…",
			"WHY_SAMATIA_DECK_P5_TITLE": "No streak to break",
			"WHY_SAMATIA_DECK_P5_BODY": "Missed days are not failure here. Your trail simply waits. When you return, you begin again — quietly, without shame. Focus Circle · Zero-Chat Co-Sitting: No avatars. No chat boxes. No cameras. Just 1–3 quiet lights focusing beside you, and a silent bow before you leave.",
			"WHY_SAMATIA_DECK_P5_BEGIN_TITLE": "How would you like to begin?",
		}),
		zh: Object.freeze({
			"WHY_SAMATIA_DECK_SKIP": "跳过",
			"WHY_SAMATIA_DECK_PAGE_ARIA": "为什么是 Samatia",
			"WHY_SAMATIA_DECK_DOTS_ARIA": "故事页",
			"WHY_SAMATIA_DECK_P1_TITLE": "为内心清明与内在成长而设的、Mac 上的个人空间。",
			"WHY_SAMATIA_DECK_P1_BODY": "会议之间、长时间面对屏幕之后，或心里散乱的时候——走进一间安静的房间，重新回到自己。",
			"WHY_SAMATIA_DECK_P1_CTA": "坐 5 分钟",
			"WHY_SAMATIA_DECK_P2_TITLE": "两件事之间",
			"WHY_SAMATIA_DECK_P2_BODY": "紧绷的工作之后、下一件事之前，短短几次呼吸可以让身体松下来。",
			"WHY_SAMATIA_DECK_P2_CTA": "试试 1 分钟呼吸",
			"WHY_SAMATIA_DECK_P3_TITLE": "带着一个问题坐下",
			"WHY_SAMATIA_DECK_P3_BODY": "把一句真实的问题带进安静坐下——不急着解开，只是温柔地陪着它。",
			"WHY_SAMATIA_DECK_P3_CTA": "带着问题坐",
			"WHY_SAMATIA_DECK_P4_TITLE": "可以轻声倾诉的人",
			"WHY_SAMATIA_DECK_P4_BODY": "当一天显得沉重或混沌，你可以对阿寅说一句真话——私密，只在这台设备里。",
			"WHY_SAMATIA_DECK_P4_CTA": "对阿寅说一句话",
			"WHY_SAMATIA_DECK_P4_WAITING": "准备中…",
			"WHY_SAMATIA_DECK_P5_TITLE": "没有连胜可断",
			"WHY_SAMATIA_DECK_P5_BODY": "空过的日子不算失败。你的轨迹只是等着。回来时，再安静开始——没有羞耻。 Focus Circle · 无言同席：没有头像，没有聊天框，没有摄像头。只有 1–3 盏在你身旁一同专注的微光，以及离开前无声的一礼。",
			"WHY_SAMATIA_DECK_P5_BEGIN_TITLE": "今天想怎么开始？",
		}),
		ja: Object.freeze({
			"WHY_SAMATIA_DECK_SKIP": "とばす",
			"WHY_SAMATIA_DECK_PAGE_ARIA": "Samatia の考え方",
			"WHY_SAMATIA_DECK_DOTS_ARIA": "ストーリーのページ",
			"WHY_SAMATIA_DECK_P1_TITLE": "心の静けさと内面の成長のための、Mac の中のパーソナルスペース。",
			"WHY_SAMATIA_DECK_P1_BODY": "会議のあと、長い画面作業の合間、気が散ったときに——自分のペースで静かに整える場所。",
			"WHY_SAMATIA_DECK_P1_CTA": "5分、坐ってみる",
			"WHY_SAMATIA_DECK_P2_TITLE": "つぎのあいだに",
			"WHY_SAMATIA_DECK_P2_BODY": "緊張した仕事のあと、つぎの用事の前に、短い呼吸でからだをほどけます。",
			"WHY_SAMATIA_DECK_P2_CTA": "1分、呼吸してみる",
			"WHY_SAMATIA_DECK_P3_TITLE": "ひとつの問いに坐る",
			"WHY_SAMATIA_DECK_P3_BODY": "ほんとうの問いをひとつ抱えて、静かに坐る。急いで答えを出さず、やさしく向かい合うために。",
			"WHY_SAMATIA_DECK_P3_CTA": "問いとともに坐る",
			"WHY_SAMATIA_DECK_P4_TITLE": "そっと話せる相手",
			"WHY_SAMATIA_DECK_P4_BODY": "日が重く、心が霞むとき、阿寅にほんとうの一言を話せます。この端末のなかで、静かに。",
			"WHY_SAMATIA_DECK_P4_CTA": "阿寅に一言話す",
			"WHY_SAMATIA_DECK_P4_WAITING": "準備しています…",
			"WHY_SAMATIA_DECK_P5_TITLE": "途切れない約束はない",
			"WHY_SAMATIA_DECK_P5_BODY": "空いた日も、失敗ではありません。あとは、ただ待っています。戻ってきたら、また静かに始めればいい。 Focus Circle · 無言の同席——アイコンも、チャットも、カメラもない。同じ時刻に静かに集中する 1〜3 つの灯りと、離れる前の無言の一礼だけ。",
			"WHY_SAMATIA_DECK_P5_BEGIN_TITLE": "きょうは、どう始めますか？",
		}),
	}),
	"home-idle-greeting": Object.freeze({
		en: Object.freeze({
			"HOME_IDLE_GREETING_1": "Yin is here.",
			"HOME_IDLE_GREETING_2": "Whenever you are ready.",
			"HOME_IDLE_GREETING_3": "A quiet sit is enough.",
			"HOME_IDLE_GREETING_4": "Sit when you like.",
		}),
		zh: Object.freeze({
			"HOME_IDLE_GREETING_1": "阿寅在这儿。",
			"HOME_IDLE_GREETING_2": "准备好了再坐就好。",
			"HOME_IDLE_GREETING_3": "安静坐一会儿就够。",
			"HOME_IDLE_GREETING_4": "想坐的时候再坐。",
		}),
		ja: Object.freeze({
			"HOME_IDLE_GREETING_1": "寅はここにいるよ。",
			"HOME_IDLE_GREETING_2": "準備ができたらでいいよ。",
			"HOME_IDLE_GREETING_3": "静かに坐るだけでいい。",
			"HOME_IDLE_GREETING_4": "坐りたくなったら坐ろう。",
		}),
	}),
	"return-after-gap-welcome": Object.freeze({
		en: Object.freeze({
			"RETURN_AFTER_GAP_WELCOME": "Welcome back. Nothing here kept score while you were away.",
			"HOME_YIN_GREETING_FIRST_VISIT": "Welcome. Whenever you feel like sitting, Yin is here.",
			"HOME_YIN_GREETING_RETURNING_TODAY_UNPRACTICED": "Good to see you again. Today can begin whenever you like.",
			"HOME_YIN_GREETING_PRACTICED_TODAY": "You already sat today. Yin is still right here with you.",
		}),
		zh: Object.freeze({
			"RETURN_AFTER_GAP_WELCOME": "回来就好。你不在的日子里，这里没有替你记过分。",
			"HOME_YIN_GREETING_FIRST_VISIT": "欢迎。想坐的时候，阿寅都在这儿。",
			"HOME_YIN_GREETING_RETURNING_TODAY_UNPRACTICED": "又见到你了。今天想开始的时候再开始就好。",
			"HOME_YIN_GREETING_PRACTICED_TODAY": "今天已经坐过了。阿寅还在这儿陪着你。",
		}),
		ja: Object.freeze({
			"RETURN_AFTER_GAP_WELCOME": "おかえり。いなかったあいだも、ここでは点数をつけていません。",
			"HOME_YIN_GREETING_FIRST_VISIT": "ようこそ。坐りたくなったら、寅はここにいます。",
			"HOME_YIN_GREETING_RETURNING_TODAY_UNPRACTICED": "また会えてうれしいです。今日は、好きなときに始めればいい。",
			"HOME_YIN_GREETING_PRACTICED_TODAY": "今日はもう坐りましたね。寅はこれからもそばにいます。",
		}),
	}),
	"confide-fixed-rule-replies": Object.freeze({
		en: Object.freeze({
			"CONFIDE_YIN_IDENTITY_REPLY": "I am Yin — your quiet practice companion in Samatia. I sit with you; I am not a chatbot that invents answers.",
			"CONFIDE_MENU_LOCATION_REPLY": "Open More (three dots) near the top, or the side drawer on a narrow screen. That menu holds Practice, Preferences, Records, and the rest.",
		}),
		zh: Object.freeze({
			"CONFIDE_YIN_IDENTITY_REPLY": "我是阿寅——Samatia 里安静陪你练习的同伴。我陪你坐着；不会凭空编答案。",
			"CONFIDE_MENU_LOCATION_REPLY": "点顶部附近的「更多」(三点)，窄屏则打开侧栏抽屉。练习、偏好、记录等都在那里。",
		}),
		ja: Object.freeze({
			"CONFIDE_YIN_IDENTITY_REPLY": "わたしは阿寅——Samatia であなたの静かな練習の同伴です。ともに坐ります。答えをでっち上げるチャットボットではありません。",
			"CONFIDE_MENU_LOCATION_REPLY": "上部付近の「その他」(三点)を開くか、狭い画面では横の引き出しを開いてください。練習・設定・記録などはそこにあります。",
		}),
	}),
});

export const UI_COPY_SLICE_IDS = Object.freeze(Object.keys(UI_COPY_SLICES_FREEZE));

/** Allowlist = every EN key of the four slices, minus any safety / crisis key. */
export const UI_COPY_SLICE_ALLOWLIST: readonly string[] = Object.freeze(
	Object.values(UI_COPY_SLICES_FREEZE).flatMap((pack) =>
		Object.keys(pack.en).filter((k) => !isUiCopySliceSafetyKey(k)),
	),
);
const ALLOWLIST = new Set(UI_COPY_SLICE_ALLOWLIST);

export function isUiCopySliceAllowedKey(key: unknown): boolean {
	return typeof key === "string" && ALLOWLIST.has(key) && !isUiCopySliceSafetyKey(key);
}

export type UiCopySliceEntries = Record<string, string>;

/** Freeze entries for one locale (allowlisted keys only). */
export function uiCopySlicesFreezeEntries(locale: UiCopySliceLocale): UiCopySliceEntries {
	const out: UiCopySliceEntries = {};
	for (const pack of Object.values(UI_COPY_SLICES_FREEZE)) {
		for (const [k, v] of Object.entries(pack[locale])) {
			if (isUiCopySliceAllowedKey(k)) out[k] = v;
		}
	}
	return out;
}

/**
 * Extract per-locale override entries from a KV record, dropping malformed or
 * non-allowlisted / safety entries. Accepts either
 *   { entries: { en: {...}, zh: {...}, ja: {...} } }  or  { en: {...}, ... }.
 */
export function sanitizeUiCopySlicesKvRecord(
	raw: unknown,
): Partial<Record<UiCopySliceLocale, UiCopySliceEntries>> {
	const result: Partial<Record<UiCopySliceLocale, UiCopySliceEntries>> = {};
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return result;
	const rec = raw as Record<string, unknown>;
	if (
		rec.schemaVersion !== undefined &&
		rec.schemaVersion !== UI_COPY_SLICES_SCHEMA_VERSION
	) {
		return result;
	}
	const root =
		rec.entries && typeof rec.entries === "object" && !Array.isArray(rec.entries)
			? (rec.entries as Record<string, unknown>)
			: rec;
	for (const locale of UI_COPY_SLICES_LOCALES) {
		const block = root[locale];
		if (!block || typeof block !== "object" || Array.isArray(block)) continue;
		const clean: UiCopySliceEntries = {};
		for (const [k, v] of Object.entries(block as Record<string, unknown>)) {
			if (!isUiCopySliceAllowedKey(k)) continue;
			if (typeof v !== "string" || !v.trim() || v.length > 600) continue;
			clean[k] = v.trim();
		}
		result[locale] = clean;
	}
	return result;
}

/** Read KV overrides; any KV failure / bad JSON falls back to no overrides. */
export async function readUiCopySlicesKvOverrides(
	kv: KVNamespace | undefined | null,
): Promise<Partial<Record<UiCopySliceLocale, UiCopySliceEntries>>> {
	if (!kv) return {};
	try {
		const raw = await kv.get(UI_COPY_SLICES_KV_KEY);
		if (!raw) return {};
		return sanitizeUiCopySlicesKvRecord(JSON.parse(raw));
	} catch {
		return {};
	}
}

export type UiCopySlicesResponse = {
	schemaVersion: number;
	locale: UiCopySliceLocale;
	entries: UiCopySliceEntries;
};

/** Freeze merged with sanitized KV overrides for the requested locale. */
export async function buildUiCopySlicesPayload(
	kv: KVNamespace | undefined | null,
	localeRaw: unknown,
): Promise<UiCopySlicesResponse> {
	const locale = uiCopySliceLocale(localeRaw);
	const entries = uiCopySlicesFreezeEntries(locale);
	const overrides = await readUiCopySlicesKvOverrides(kv);
	Object.assign(entries, overrides[locale] ?? {});
	return { schemaVersion: UI_COPY_SLICES_SCHEMA_VERSION, locale, entries };
}
