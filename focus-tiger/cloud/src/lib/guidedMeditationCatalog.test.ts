/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Guided Meditation catalog: unit + anti-drift parity contract (2026-12-20).
 *  (a) cloud freeze catalog matches the client built-in catalogs 1:1;
 *  (b) valid KV overrides merge cleanly (metadata only);
 *  (c) malformed KV payloads fall back to the freeze catalog.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { GUIDED_MEDITATION_SCRIPT_LESSONS } from "../../../src/core/guidedMeditationScriptCatalog.js";
import {
	GUIDED_MEDITATION_LESSONS,
	GUIDED_MEDITATION_MEDIA_HOST,
} from "../../../src/core/guidedMeditationLessons.js";
import {
	applyGuidedMeditationCatalogOverlay,
	getActiveGuidedMeditationMediaLessons,
	getActiveGuidedMeditationScriptLessons,
	resetGuidedMeditationCatalogOverlayForTests,
} from "../../../src/core/guidedMeditationCatalogOverlay.js";
import {
	GUIDED_MEDITATION_CATALOG_KV_KEY,
	GUIDED_MEDITATION_CATALOG_MEDIA_HOST,
	GUIDED_MEDITATION_MEDIA_LESSONS_FREEZE,
	GUIDED_MEDITATION_SCRIPT_LESSONS_FREEZE,
	guidedMeditationCatalogFreeze,
	parseGuidedMeditationCatalogRecord,
	readGuidedMeditationCatalog,
} from "./guidedMeditationCatalogFreeze.ts";
import { handleGuidedMeditationCatalog } from "../routes/guidedMeditationCatalog.ts";

const plain = (v: unknown) => JSON.parse(JSON.stringify(v));

function kvWith(value: string | null, throws = false) {
	return {
		get: async (key: string) => {
			assert.equal(key, GUIDED_MEDITATION_CATALOG_KV_KEY);
			if (throws) throw new Error("kv down");
			return value;
		},
	} as unknown as KVNamespace;
}

describe("guided meditation catalog freeze parity", () => {
	it("(a) cloud freeze script catalog matches client built-in 1:1", () => {
		assert.deepEqual(
			plain(GUIDED_MEDITATION_SCRIPT_LESSONS_FREEZE),
			plain(GUIDED_MEDITATION_SCRIPT_LESSONS),
		);
	});

	it("(a) cloud freeze media catalog matches client built-in 1:1", () => {
		assert.equal(GUIDED_MEDITATION_CATALOG_MEDIA_HOST, GUIDED_MEDITATION_MEDIA_HOST);
		assert.deepEqual(
			plain(GUIDED_MEDITATION_MEDIA_LESSONS_FREEZE),
			plain(GUIDED_MEDITATION_LESSONS),
		);
	});

	it("freeze response is a no-op on the client (built-in catalog stays)", () => {
		resetGuidedMeditationCatalogOverlayForTests();
		assert.equal(
			applyGuidedMeditationCatalogOverlay(guidedMeditationCatalogFreeze(), {
				persist: false,
			}),
			false,
		);
		assert.equal(
			getActiveGuidedMeditationScriptLessons(),
			GUIDED_MEDITATION_SCRIPT_LESSONS,
		);
	});
});

describe("guided meditation catalog KV", () => {
	it("empty KV / missing binding / KV error → freeze", async () => {
		const freeze = guidedMeditationCatalogFreeze();
		assert.deepEqual(await readGuidedMeditationCatalog(kvWith(null)), freeze);
		assert.deepEqual(await readGuidedMeditationCatalog(undefined), freeze);
		assert.deepEqual(await readGuidedMeditationCatalog(kvWith(null, true)), freeze);
	});

	it("(b) valid KV override merges metadata and reaches the client overlay", async () => {
		const kv = kvWith(
			JSON.stringify({
				schemaVersion: 1,
				scriptLessons: [
					{ id: "thoughts-letting-go", titles: { en: "Letting go", zh: "放下" } },
					{ id: "body-scan-relaxation", enabled: false },
					{ id: "breath-anchor-beginner", nominalMinutes: 4 },
				],
				mediaLessons: [{ id: "concepts-habits-intro", durationSec: 290 }],
			}),
		);
		const catalog = await readGuidedMeditationCatalog(kv);
		assert.equal(catalog.source, "kv");
		assert.deepEqual(
			catalog.scriptLessons.map((l) => l.id),
			["thoughts-letting-go", "body-scan-relaxation", "breath-anchor-beginner"],
		);
		assert.deepEqual(catalog.scriptLessons[0].titles, { en: "Letting go", zh: "放下" });
		assert.equal(catalog.scriptLessons[1].enabled, false);
		assert.equal(catalog.scriptLessons[2].nominalMinutes, 4);
		// steps always from freeze
		assert.deepEqual(
			plain(catalog.scriptLessons[2].steps),
			plain(GUIDED_MEDITATION_SCRIPT_LESSONS[0].steps),
		);
		assert.equal(catalog.mediaLessons[0].durationSec, 290);

		resetGuidedMeditationCatalogOverlayForTests();
		assert.equal(
			applyGuidedMeditationCatalogOverlay(plain(catalog), { persist: false }),
			true,
		);
		assert.deepEqual(
			getActiveGuidedMeditationScriptLessons().map((l) => l.id),
			["thoughts-letting-go", "breath-anchor-beginner"],
		);
		assert.equal(getActiveGuidedMeditationMediaLessons()[0].durationSec, 290);
		resetGuidedMeditationCatalogOverlayForTests();
	});

	it("(b) full-list KV array order reorders; partial list does not", () => {
		const full = parseGuidedMeditationCatalogRecord(
			JSON.stringify({
				schemaVersion: 1,
				scriptLessons: [
					{ id: "thoughts-letting-go" },
					{ id: "body-scan-relaxation" },
					{ id: "breath-anchor-beginner" },
				],
			}),
		);
		assert.deepEqual(
			full?.scriptLessons.map((l) => l.id),
			["thoughts-letting-go", "body-scan-relaxation", "breath-anchor-beginner"],
		);
		const partial = parseGuidedMeditationCatalogRecord(
			JSON.stringify({
				schemaVersion: 1,
				scriptLessons: [{ id: "thoughts-letting-go", nominalMinutes: 7 }],
			}),
		);
		assert.deepEqual(
			partial?.scriptLessons.map((l) => l.id),
			["breath-anchor-beginner", "body-scan-relaxation", "thoughts-letting-go"],
		);
	});

	it("(c) malformed KV payloads fall back to freeze", async () => {
		const freeze = guidedMeditationCatalogFreeze();
		for (const raw of [
			"{not json",
			"[]",
			JSON.stringify({ schemaVersion: 2, scriptLessons: [{ id: "breath-anchor-beginner", enabled: false }] }),
			JSON.stringify({ schemaVersion: 1, scriptLessons: "nope" }),
			JSON.stringify({ schemaVersion: 1, scriptLessons: [{ id: "unknown-lesson", enabled: false }] }),
			JSON.stringify({ schemaVersion: 1 }),
		]) {
			assert.deepEqual(await readGuidedMeditationCatalog(kvWith(raw)), freeze, raw);
		}
	});

	it("(c) invalid entries inside an otherwise valid KV record are dropped", async () => {
		const catalog = await readGuidedMeditationCatalog(
			kvWith(
				JSON.stringify({
					schemaVersion: 1,
					scriptLessons: [
						{ id: "breath-anchor-beginner", nominalMinutes: 0 },
						{ id: "body-scan-relaxation", titles: { en: "Body scan" } },
					],
					mediaLessons: [
						{ id: "concepts-habits-intro", durationSec: 10, videoUrl: "https://evil.example/x.mp4" },
					],
				}),
			),
		);
		assert.equal(catalog.scriptLessons[0].nominalMinutes, 3);
		assert.deepEqual(catalog.scriptLessons[1].titles, { en: "Body scan" });
		assert.equal(catalog.mediaLessons[0].durationSec, 281);
	});

	it("route returns JSON catalog", async () => {
		const res = await handleGuidedMeditationCatalog(
			new Request("https://example.test/api/guided-meditation-catalog", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ clientSchema: 1 }),
			}),
			{ TASTE_LAYER_KV: kvWith(null) } as unknown as Env,
		);
		assert.equal(res.status, 200);
		assert.deepEqual(await res.json(), plain(guidedMeditationCatalogFreeze()));
	});
});
