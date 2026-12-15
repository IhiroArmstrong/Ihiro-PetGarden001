/** Bearer token for POST /api/newsletter/digest/publish (ops only). */

export function parseNewsletterDigestPublishSecret(
	request: Request,
	envSecret: string | undefined,
): boolean {
	const expected = (envSecret || "").trim();
	if (!expected) return false;
	const auth = request.headers.get("authorization") || "";
	const match = /^Bearer\s+(\S+)/i.exec(auth.trim());
	if (!match) return false;
	return match[1] === expected;
}