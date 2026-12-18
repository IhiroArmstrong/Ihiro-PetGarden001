/**
 * Focus Tiger · Yin's Art Collection confirm route regression tests.
 * Run: cd focus-tiger/cloud && node --experimental-strip-types --experimental-json-modules --test src/routes/confirmArtCollectionSession.test.ts
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import {
	emptyArtCollectionRecord,
	grantArtPiece,
	isArtPieceOwned,
	parseArtCollectionRecord,
	revokeArtPiece,
} from "../lib/artCollectionKv.ts";
import { handleConfirmArtCollectionSession } from "./confirmArtCollectionSession.ts";
import type { Env } from "../types.ts";

describe("handleConfirmArtCollectionSession · refunded session replay", { concurrency: false }, () => {
	const originalFetch = globalThis.fetch;

	before(() => {
		globalThis.fetch = (async () =>
			new Response(
				JSON.stringify({
					id: "cs_test_refunded",
					mode: "payment",
					payment_status: "paid",
					customer_details: { email: "buyer@example.com" },
					metadata: {
						product: "art-collection",
						artId: "celadon-taotie-gu",
					},
				}),
				{ status: 200 },
			)) as typeof fetch;
	});

	after(() => {
		globalThis.fetch = originalFetch;
	});

	it("refuses to re-unlock or issue HD grants when replaying a refunded Checkout Session", async () => {
		const memory = new Map<string, string>();
		const kv = {
			put: async (key: string, value: string) => {
				memory.set(key, value);
			},
			get: async (key: string) => memory.get(key) ?? null,
		} as KVNamespace;

		const owned = grantArtPiece(
			emptyArtCollectionRecord(),
			"celadon-taotie-gu",
			"2026-10-03T00:00:00.000Z",
			"cs_test_refunded",
		);
		const revoked = revokeArtPiece(
			owned,
			"celadon-taotie-gu",
			"2026-10-04T00:00:00.000Z",
			"cs_test_refunded",
		);
		await kv.put("art-collection:buyer@example.com", JSON.stringify(revoked));

		const res = await handleConfirmArtCollectionSession(
			new Request("https://example.com/api/confirm-art-collection-session", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ sessionId: "cs_test_refunded" }),
			}),
			{
				STRIPE_SECRET_KEY: "sk_test_x",
				SANCTUARY_KV: kv,
				RESTORE_OTP_PEPPER: "pepper-test",
			} as Env,
		);

		assert.equal(res.status, 200);
		const body = (await res.json()) as {
			owned?: boolean;
			revoked?: boolean;
			downloads?: unknown[];
			hd?: unknown;
		};
		assert.equal(body.owned, false);
		assert.equal(body.revoked, true);
		assert.equal(body.downloads, undefined);
		assert.equal(body.hd, undefined);

		const saved = parseArtCollectionRecord(
			await kv.get("art-collection:buyer@example.com"),
		);
		assert.equal(saved.items["celadon-taotie-gu"]?.revokedAt, "2026-10-04T00:00:00.000Z");
		assert.equal(isArtPieceOwned(saved, "celadon-taotie-gu"), false);
	});
});
