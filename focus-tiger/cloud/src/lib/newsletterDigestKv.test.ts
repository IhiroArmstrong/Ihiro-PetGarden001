import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	calendarMonthYm,
	digestPreviewText,
	monthlyPublishAllowed,
	parseNewsletterDigestRecord,
} from "./newsletterDigestKv.ts";

describe("newsletterDigestKv", () => {
	it("parses digest record with en locale", () => {
		const raw = JSON.stringify({
			schemaVersion: 1,
			id: "winter-note",
			publishedAt: "2026-12-08T00:00:00.000Z",
			publishYm: "2026-12",
			locales: {
				en: {
					subject: "A quiet winter note",
					text: "Hello.\n\nSmall update.",
				},
			},
		});
		const rec = parseNewsletterDigestRecord(raw);
		assert.ok(rec);
		assert.equal(rec?.id, "winter-note");
		assert.equal(rec?.locales.en.subject, "A quiet winter note");
	});

	it("monthly cap blocks same YYYY-MM", () => {
		assert.equal(
			monthlyPublishAllowed(
				{
					schemaVersion: 1,
					lastDigestId: "a",
					lastPublishYm: "2026-12",
					lastPublishedAt: "2026-12-01T00:00:00.000Z",
				},
				"2026-12",
			),
			false,
		);
		assert.equal(monthlyPublishAllowed(null, "2026-12"), true);
	});

	it("calendarMonthYm uses UTC", () => {
		assert.equal(calendarMonthYm("2026-12-08T12:00:00.000Z"), "2026-12");
	});

	it("digestPreviewText truncates", () => {
		const long = "a".repeat(400);
		assert.equal(digestPreviewText(long, 10).length, 10);
	});
});