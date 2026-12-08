/**
 * T114 · digest email bodies (transactional send per subscriber).
 */

import type { NewsletterDigestLocaleBlock } from "./newsletterDigestKv.ts";

function escapeHtml(text: string): string {
	return text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

function digestHtml(text: string, unsubscribeUrl: string): string {
	const escaped = escapeHtml(text).replace(/\n/g, "<br>\n");
	const href = escapeHtml(unsubscribeUrl);
	return [
		`<!doctype html><html><body style="font-family:Georgia,serif;line-height:1.55;color:#2c1f14">`,
		`<p>${escaped}</p>`,
		`<p style="margin-top:1.5em;font-size:0.92em"><a href="${href}">Unsubscribe</a></p>`,
		`</body></html>`,
	].join("");
}

export function newsletterDigestEmailFromLocaleBlock(opts: {
	block: NewsletterDigestLocaleBlock;
	unsubscribeUrl: string;
}): { subject: string; text: string; html: string } {
	const footer = [
		"",
		"Unsubscribe anytime:",
		opts.unsubscribeUrl,
		"",
		"Yin",
		"Samatia",
	].join("\n");
	const text = `${opts.block.text}\n${footer}`;
	return {
		subject: opts.block.subject,
		text,
		html: digestHtml(opts.block.text, opts.unsubscribeUrl),
	};
}