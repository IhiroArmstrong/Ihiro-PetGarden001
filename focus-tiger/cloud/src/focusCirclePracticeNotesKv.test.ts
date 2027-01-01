/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T165-K2 · Quiet Practice Notes KV store + Focus Circle route actions. */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { register } from "node:module";

register("../scripts/cloud-ts-loader.mjs", import.meta.url);
const kvMod = (await import("./focusCirclePracticeNotesKv.ts")) as typeof import("./focusCirclePracticeNotesKv.ts");
const { handleFocusCircle } = (await import("./routes/focusCircle.ts")) as typeof import("./routes/focusCircle.ts");

const {
	PRACTICE_NOTES_KV_TTL_SEC,
	PRACTICE_NOTES_RETENTION_MAX,
	PRACTICE_NOTES_TTL_MS,
	circlePracticeNotesKvKey,
	classifyPracticeNoteSafety,
	evaluatePracticeNoteDelete,
	evaluatePracticeNotePost,
	normalizePracticeNoteText,
	parsePracticeNotesRecord,
	practiceNoteAuthorKey,
	prunePracticeNotes,
} = kvMod;

type Put = { key: string; value: string; opts?: { expirationTtl?: number } };

function makeKv() {
	const m = new Map<string, string>();
	const puts: Put[] = [];
	return {
		m,
		puts,
		async get(k: string) {
			return m.has(k) ? (m.get(k) as string) : null;
		},
		async put(k: string, v: string, opts?: { expirationTtl?: number }) {
			m.set(k, v);
			puts.push({ key: k, value: v, opts });
		},
		async delete(k: string) {
			m.delete(k);
		},
	};
}

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";
const NOW = Date.parse("2026-12-31T04:00:00.000Z");

function post(body: unknown) {
	return new Request("https://cloud.test/api/focus-circle", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
}

async function call(env: unknown, body: unknown, nowMs = NOW) {
	const res = await handleFocusCircle(post(body), env as never, nowMs);
	const text = await res.text();
	let json: Record<string, unknown> | null = null;
	try {
		json = JSON.parse(text) as Record<string, unknown>;
	} catch {
		json = null;
	}
	return { status: res.status, json: json as Record<string, any> };
}

async function setupCircle() {
	const kv = makeKv();
	const env = { TIP_KV: kv };
	const created = await call(env, { schemaVersion: 1, action: "create", memberId: A });
	assert.equal(created.status, 200);
	const circleId = created.json.circleId as string;
	const code = created.json.code as string;
	const joined = await call(env, { schemaVersion: 1, action: "join", code, memberId: B });
	assert.equal(joined.status, 200);
	return { kv, env, circleId, code };
}

const list = (circleId: string, memberId: string) => ({
	schemaVersion: 1,
	action: "practice_notes_list",
	circleId,
	memberId,
});
const leave = (circleId: string, memberId: string, text: unknown) => ({
	schemaVersion: 1,
	action: "practice_notes_post",
	circleId,
	memberId,
	text,
});

describe("practice notes normalization + validation", () => {
	it("trims, strips control chars and collapses blank lines", () => {
		assert.equal(normalizePracticeNoteText("  hello \u0007world\r\n\r\n\r\n\r\nnext  "), "hello world\n\nnext");
		assert.equal(normalizePracticeNoteText("   "), "");
		assert.equal(normalizePracticeNoteText(42), "");
	});

	it("rejects empty and >160 chars, counts code points", () => {
		const record = parsePracticeNotesRecord(null);
		const empty = evaluatePracticeNotePost({ record, authorKey: "a".repeat(64), rawText: "  \n ", nowMs: NOW, noteId: A });
		assert.equal(empty.ok, false);
		if (!empty.ok) assert.equal(empty.code, "note_empty");
		const long = evaluatePracticeNotePost({ record, authorKey: "a".repeat(64), rawText: "あ".repeat(161), nowMs: NOW, noteId: A });
		assert.equal(long.ok, false);
		if (!long.ok) assert.equal(long.code, "note_too_long");
		const ok = evaluatePracticeNotePost({ record, authorKey: "a".repeat(64), rawText: "🐯".repeat(160), nowMs: NOW, noteId: A });
		assert.equal(ok.ok, true);
	});

	it("gently classifies crisis and spam/abuse", () => {
		assert.equal(classifyPracticeNoteSafety("I want to kill myself"), "note_crisis_support");
		assert.equal(classifyPracticeNoteSafety("もう死にたい"), "note_crisis_support");
		assert.equal(classifyPracticeNoteSafety("我不想活了"), "note_crisis_support");
		assert.equal(classifyPracticeNoteSafety("visit http://spam.example now"), "note_gentle_filter");
		assert.equal(classifyPracticeNoteSafety("Sat quietly for ten minutes."), "ok");
	});
});

describe("practice notes rate limits, retention, ownership", () => {
	it("enforces 60s cooldown and daily cap of 5 per UTC day", async () => {
		const key = await practiceNoteAuthorKey("circle", A);
		let record = parsePracticeNotesRecord(null);
		let now = NOW;
		for (let i = 0; i < 5; i += 1) {
			const r = evaluatePracticeNotePost({ record, authorKey: key, rawText: `note ${i}`, nowMs: now, noteId: crypto.randomUUID() });
			assert.equal(r.ok, true);
			if (r.ok) record = r.record;
			if (i < 4) {
			const soon = evaluatePracticeNotePost({ record, authorKey: key, rawText: "again", nowMs: now + 1000, noteId: crypto.randomUUID() });
			assert.equal(soon.ok, false);
			if (!soon.ok) {
				assert.equal(soon.code, "note_cooldown");
				assert.ok((soon.retryAfterSec ?? 0) > 0);
			}
			}
			now += 61_000;
		}
		const sixth = evaluatePracticeNotePost({ record, authorKey: key, rawText: "sixth", nowMs: now, noteId: crypto.randomUUID() });
		assert.equal(sixth.ok, false);
		if (!sixth.ok) assert.equal(sixth.code, "note_daily_limit");
		const nextDay = evaluatePracticeNotePost({ record, authorKey: key, rawText: "tomorrow", nowMs: Date.parse("2027-01-01T00:00:01.000Z"), noteId: crypto.randomUUID() });
		assert.equal(nextDay.ok, true);
	});

	it("keeps newest 30 and prunes notes older than 14 days", () => {
		const notes = Array.from({ length: 35 }, (_, i) => ({
			id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
			text: `n${i}`,
			createdAt: NOW - i * 1000,
			authorKey: "b".repeat(64),
		}));
		notes.push({ id: "00000000-0000-4000-8000-999999999999", text: "old", createdAt: NOW - PRACTICE_NOTES_TTL_MS - 1, authorKey: "b".repeat(64) });
		const pruned = prunePracticeNotes(notes, NOW);
		assert.equal(pruned.length, PRACTICE_NOTES_RETENTION_MAX);
		assert.equal(pruned[0].text, "n0");
		assert.ok(!pruned.some((n) => n.text === "old"));
	});

	it("only the author can withdraw; stores opaque author key", async () => {
		const keyA = await practiceNoteAuthorKey("circle", A);
		const keyB = await practiceNoteAuthorKey("circle", B);
		assert.match(keyA, /^[0-9a-f]{64}$/);
		assert.notEqual(keyA, keyB);
		const posted = evaluatePracticeNotePost({ record: parsePracticeNotesRecord(null), authorKey: keyA, rawText: "mine", nowMs: NOW, noteId: A });
		assert.equal(posted.ok, true);
		if (!posted.ok) return;
		const other = evaluatePracticeNoteDelete({ record: posted.record, authorKey: keyB, noteId: A, nowMs: NOW });
		assert.equal(other.ok, false);
		if (!other.ok) assert.equal(other.code, "note_forbidden");
		const missing = evaluatePracticeNoteDelete({ record: posted.record, authorKey: keyA, noteId: B, nowMs: NOW });
		assert.equal(missing.ok, false);
		if (!missing.ok) assert.equal(missing.code, "note_not_found");
		const own = evaluatePracticeNoteDelete({ record: posted.record, authorKey: keyA, noteId: A, nowMs: NOW });
		assert.equal(own.ok, true);
		if (own.ok) assert.equal(own.record.notes.length, 0);
	});
});

describe("practice notes routes", () => {
	it("lists, posts and withdraws with membership checks and no token leaks", async () => {
		const { kv, env, circleId } = await setupCircle();
		const empty = await call(env, list(circleId, A));
		assert.equal(empty.status, 200);
		assert.deepEqual(empty.json.notes, []);

		const posted = await call(env, leave(circleId, A, "  Sat quietly today.  "));
		assert.equal(posted.status, 200);
		assert.equal(posted.json.notes.length, 1);
		assert.equal(posted.json.notes[0].text, "Sat quietly today.");
		assert.equal(posted.json.notes[0].isMine, true);
		const noteId = posted.json.notes[0].id as string;
		const serialized = JSON.stringify(posted.json);
		assert.ok(!serialized.includes(A) && !serialized.includes(B));
		assert.ok(!serialized.includes("authorKey"));

		const asB = await call(env, list(circleId, B));
		assert.equal(asB.json.notes[0].isMine, false);

		const ttlPut = kv.puts.find((p) => p.key === circlePracticeNotesKvKey(circleId));
		assert.equal(ttlPut?.opts?.expirationTtl, PRACTICE_NOTES_KV_TTL_SEC);

		const forbidden = await call(env, { schemaVersion: 1, action: "practice_notes_delete", circleId, memberId: B, noteId });
		assert.equal(forbidden.status, 403);
		assert.equal(forbidden.json.error, "note_forbidden");

		const withdrawn = await call(env, { schemaVersion: 1, action: "practice_notes_delete", circleId, memberId: A, noteId });
		assert.equal(withdrawn.status, 200);
		assert.deepEqual(withdrawn.json.notes, []);

		const stranger = await call(env, list(circleId, C));
		assert.equal(stranger.status, 403);
		assert.equal(stranger.json.error, "not_member");
	});

	it("returns gentle structured codes for invalid, filtered and limited notes", async () => {
		const { env, circleId } = await setupCircle();
		const empty = await call(env, leave(circleId, A, "   "));
		assert.equal(empty.json.error, "note_empty");
		const long = await call(env, leave(circleId, A, "x".repeat(161)));
		assert.equal(long.json.error, "note_too_long");
		const crisis = await call(env, leave(circleId, A, "I want to die"));
		assert.equal(crisis.json.error, "note_crisis_support");
		assert.match(String(crisis.json.detail), /not posted/);
		const spam = await call(env, leave(circleId, A, "free money at www.example.com"));
		assert.equal(spam.json.error, "note_gentle_filter");
		const ok = await call(env, leave(circleId, A, "Ten calm breaths."));
		assert.equal(ok.status, 200);
		const cool = await call(env, leave(circleId, A, "Another one."), NOW + 5000);
		assert.equal(cool.status, 429);
		assert.equal(cool.json.error, "note_cooldown");
		assert.ok(cool.json.retryAfterSec > 0);
	});

	it("orders newest first and exposes no chat/likes/replies/rankings fields", async () => {
		const { env, circleId } = await setupCircle();
		await call(env, leave(circleId, A, "first"), NOW);
		await call(env, leave(circleId, B, "second"), NOW + 1000);
		const got = await call(env, list(circleId, A), NOW + 2000);
		assert.deepEqual(got.json.notes.map((n: { text: string }) => n.text), ["second", "first"]);
		for (const n of got.json.notes) {
			assert.deepEqual(Object.keys(n).sort(), ["authorLabel", "createdAt", "id", "isMine", "text"]);
		}
		const blob = JSON.stringify(got.json).toLowerCase();
		for (const banned of ["like", "reply", "replies", "comment", "rank", "score", "points"]) {
			assert.ok(!blob.includes(banned), banned);
		}
	});

	it("removes notes when the circle is deleted", async () => {
		const { kv, env, circleId } = await setupCircle();
		await call(env, leave(circleId, A, "hello circle"));
		assert.ok(kv.m.has(circlePracticeNotesKvKey(circleId)));
		await call(env, { schemaVersion: 1, action: "leave", circleId, memberId: B });
		await call(env, { schemaVersion: 1, action: "leave", circleId, memberId: A });
		assert.equal(kv.m.has(circlePracticeNotesKvKey(circleId)), false);
	});
});

describe("SC-11 withdrawing a note clears the 60s posting cooldown", () => {
	it("post -> immediately withdraw -> immediately re-post succeeds", async () => {
		const key = await practiceNoteAuthorKey("circle", A);
		let record = parsePracticeNotesRecord(null);
		const first = evaluatePracticeNotePost({ record, authorKey: key, rawText: "typo heer", nowMs: NOW, noteId: crypto.randomUUID() });
		assert.equal(first.ok, true);
		if (!first.ok) return;
		record = first.record;
		const blocked = evaluatePracticeNotePost({ record, authorKey: key, rawText: "typo here", nowMs: NOW + 2000, noteId: crypto.randomUUID() });
		assert.equal(blocked.ok, false);
		if (!blocked.ok) assert.equal(blocked.code, "note_cooldown");
		const del = evaluatePracticeNoteDelete({ record, authorKey: key, noteId: first.note.id, nowMs: NOW + 3000 });
		assert.equal(del.ok, true);
		if (!del.ok) return;
		record = del.record;
		assert.equal(record.notes.length, 0);
		const again = evaluatePracticeNotePost({ record, authorKey: key, rawText: "typo here", nowMs: NOW + 4000, noteId: crypto.randomUUID() });
		assert.equal(again.ok, true);
		if (again.ok) assert.equal(again.record.rates[key].dayCount, 2);
	});

	it("post -> immediately post again (no withdraw) still hits the 60s cooldown", async () => {
		const key = await practiceNoteAuthorKey("circle", A);
		const first = evaluatePracticeNotePost({ record: parsePracticeNotesRecord(null), authorKey: key, rawText: "one", nowMs: NOW, noteId: crypto.randomUUID() });
		assert.equal(first.ok, true);
		if (!first.ok) return;
		const soon = evaluatePracticeNotePost({ record: first.record, authorKey: key, rawText: "two", nowMs: NOW + 1000, noteId: crypto.randomUUID() });
		assert.equal(soon.ok, false);
		if (!soon.ok) assert.equal(soon.code, "note_cooldown");
		const later = evaluatePracticeNotePost({ record: first.record, authorKey: key, rawText: "two", nowMs: NOW + 61_000, noteId: crypto.randomUUID() });
		assert.equal(later.ok, true);
	});

	it("a failed withdraw (someone else's note) does not clear the cooldown", async () => {
		const keyA = await practiceNoteAuthorKey("circle", A);
		const keyB = await practiceNoteAuthorKey("circle", B);
		const a = evaluatePracticeNotePost({ record: parsePracticeNotesRecord(null), authorKey: keyA, rawText: "from A", nowMs: NOW, noteId: crypto.randomUUID() });
		assert.equal(a.ok, true);
		if (!a.ok) return;
		const b = evaluatePracticeNotePost({ record: a.record, authorKey: keyB, rawText: "from B", nowMs: NOW + 1000, noteId: crypto.randomUUID() });
		assert.equal(b.ok, true);
		if (!b.ok) return;
		const forbidden = evaluatePracticeNoteDelete({ record: b.record, authorKey: keyB, noteId: a.note.id, nowMs: NOW + 2000 });
		assert.equal(forbidden.ok, false);
		const soon = evaluatePracticeNotePost({ record: b.record, authorKey: keyB, rawText: "B again", nowMs: NOW + 3000, noteId: crypto.randomUUID() });
		assert.equal(soon.ok, false);
		if (!soon.ok) assert.equal(soon.code, "note_cooldown");
	});

	it("daily cap of 5 still counts withdrawn notes", async () => {
		const key = await practiceNoteAuthorKey("circle", A);
		let record = parsePracticeNotesRecord(null);
		let now = NOW;
		for (let i = 0; i < 5; i += 1) {
			const r = evaluatePracticeNotePost({ record, authorKey: key, rawText: "note " + i, nowMs: now, noteId: crypto.randomUUID() });
			assert.equal(r.ok, true);
			if (!r.ok) return;
			record = r.record;
			now += 61_000;
			if (i === 4) {
				const del = evaluatePracticeNoteDelete({ record, authorKey: key, noteId: r.note.id, nowMs: now + 1000 });
				assert.equal(del.ok, true);
				if (del.ok) record = del.record;
			}
		}
		const sixth = evaluatePracticeNotePost({ record, authorKey: key, rawText: "sixth", nowMs: now, noteId: crypto.randomUUID() });
		assert.equal(sixth.ok, false);
		if (!sixth.ok) assert.equal(sixth.code, "note_daily_limit");
	});

	it("route: practice_notes_delete lets the same member re-post right away", async () => {
		const { env, circleId } = await setupCircle();
		const posted = await call(env, leave(circleId, A, "quiet sittng"), NOW);
		assert.equal(posted.status, 200);
		const mine = posted.json.notes.find((n: { isMine: boolean }) => n.isMine);
		assert.ok(mine);
		const withdrawn = await call(env, { schemaVersion: 1, action: "practice_notes_delete", circleId, memberId: A, noteId: mine.id }, NOW + 2000);
		assert.equal(withdrawn.status, 200);
		const repost = await call(env, leave(circleId, A, "quiet sitting"), NOW + 3000);
		assert.equal(repost.status, 200);
	});
});
