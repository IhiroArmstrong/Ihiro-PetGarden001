/**
 * Send digest email to Stay in touch subscribers (one Resend call per address).
 */

import { newsletterListUnsubscribeHeaders } from "./newsletterCopy.ts";
import { newsletterDigestEmailFromLocaleBlock } from "./newsletterDigestCopy.ts";
import {
	listNewsletterSubscribers,
	pickDigestLocaleBlock,
	type NewsletterDigestRecord,
} from "./newsletterDigestKv.ts";
import { newsletterUnsubscribeUrl } from "./newsletterKv.ts";
import { sendTransactionalEmail } from "./resend.ts";

export type SendDigestBatchResult = {
	attempted: number;
	sent: number;
	failed: number;
};

export async function sendNewsletterDigestToSubscribers(opts: {
	kv: KVNamespace;
	origin: string;
	record: NewsletterDigestRecord;
	apiKey: string;
	from: string;
	sendEmail?: typeof sendTransactionalEmail;
}): Promise<SendDigestBatchResult> {
	const sendEmail = opts.sendEmail || sendTransactionalEmail;
	const subscribers = await listNewsletterSubscribers(opts.kv);
	let sent = 0;
	let failed = 0;
	for (const row of subscribers) {
		const unsubUrl = newsletterUnsubscribeUrl({
			origin: opts.origin,
			token: row.unsubToken,
		});
		const block = pickDigestLocaleBlock(opts.record, row.locale);
		const mail = newsletterDigestEmailFromLocaleBlock({
			block,
			unsubscribeUrl: unsubUrl,
		});
		const result = await sendEmail({
			apiKey: opts.apiKey,
			from: opts.from,
			to: row.email,
			subject: mail.subject,
			text: mail.text,
			html: mail.html,
			headers: newsletterListUnsubscribeHeaders(unsubUrl),
		});
		if (result.ok) sent += 1;
		else failed += 1;
	}
	return { attempted: subscribers.length, sent, failed };
}