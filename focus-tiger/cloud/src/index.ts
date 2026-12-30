import { errorJson, json } from "./lib/http";
import {
	marketingPublicSharePreflightResponse,
	preflightResponse,
	resolveAllowedOrigin,
	resolveMarketingPublicShareOrigin,
	withCors,
	withMarketingPublicShareCors,
} from "./lib/cors";
import type { Env } from "./types";
import {
	enforceRateLimit,
	RATE_LIMIT_PER_MINUTE,
	RESTORE_OTP_REQUEST_RATE_LIMIT_PER_MINUTE,
	NEWSLETTER_SUBSCRIBE_RATE_LIMIT_PER_MINUTE,
	STRIPE_WEBHOOK_RATE_LIMIT_PER_MINUTE,
	VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
	LANTERN_PRESENCE_RATE_LIMIT_PER_MINUTE,
	FOCUS_CIRCLE_RATE_LIMIT_PER_MINUTE,
	CO_PRACTICE_RESEARCH_INGEST_RATE_LIMIT_PER_MINUTE,
} from "./middleware/rateLimit";
import {
	handleCustomRitualShare,
	isCustomRitualSharePath,
} from "./routes/customRitualShare";
import { handleDailyMessage } from "./routes/dailyMessage";
import { handleQuietLine } from "./routes/quietLine";
import { handleConfideCopy } from "./routes/confideCopy";
import { handleCalmActionCopy } from "./routes/calmActionCopy";
import { handleCompanionChannelCopy } from "./routes/companionChannelCopy";
import { handleUiCopySlices } from "./routes/uiCopySlices";
import { handleEmotionWeight } from "./routes/emotionWeight";
import { handleMonetizationFunnelIngest } from "./routes/monetizationFunnelIngest";
import { handleCreateTipCheckoutSession } from "./routes/createTipCheckoutSession";
import { handleCreateSanctuaryCheckoutSession } from "./routes/createSanctuaryCheckoutSession";
import { handleCreateMembershipCheckoutSession } from "./routes/createMembershipCheckoutSession";
import { handleCreateProCheckoutSession } from "./routes/createProCheckoutSession";
import { handleCreateCompanionAddonCheckoutSession } from "./routes/createCompanionAddonCheckoutSession";
import { handleCreateArtCollectionCheckoutSession } from "./routes/createArtCollectionCheckoutSession";
import { handleConfirmSanctuarySession } from "./routes/confirmSanctuarySession";
import { handleConfirmMembershipSession } from "./routes/confirmMembershipSession";
import { handleConfirmProSession } from "./routes/confirmProSession";
import { handleConfirmCompanionAddonSession } from "./routes/confirmCompanionAddonSession";
import { handleConfirmArtCollectionSession } from "./routes/confirmArtCollectionSession";
import { handleCreateMembershipPortalSession } from "./routes/createMembershipPortalSession";
import { handleMembershipEntitlement } from "./routes/membershipEntitlement";
import { handleRequestRestoreOtp } from "./routes/requestRestoreOtp";
import { handleRequestPracticeBackupOtp } from "./routes/requestPracticeBackupOtp";
import { handleVerifyPracticeBackup } from "./routes/verifyPracticeBackup";
import { handlePutPracticeBackup } from "./routes/putPracticeBackup";
import { handleGetPracticeBackup } from "./routes/getPracticeBackup";
import { handleDeletePracticeBackup } from "./routes/deletePracticeBackup";
import {
	isPracticeBackupCloudWritesDisabled,
	practiceBackupCloudWritesDisabledJson,
} from "./lib/practiceBackupWritesDisabled";
import {
	isPlanAOption1NewCheckoutDisabled,
	planAOption1NewCheckoutDisabledJson,
} from "./lib/planAOption1NewCheckoutDisabled";
import { handleVerifySanctuary } from "./routes/verifySanctuary";
import { handleVerifyMembership } from "./routes/verifyMembership";
import { handleVerifyCompanionAddon } from "./routes/verifyCompanionAddon";
import { handleVerifyArtCollection } from "./routes/verifyArtCollection";
import { handleGetArtCollectionHd } from "./routes/getArtCollectionHd";
import { handleStripeWebhook } from "./routes/stripeWebhook";
import { handleVerifyTip } from "./routes/verifyTip";
import { handleSubscribeNewsletter } from "./routes/subscribeNewsletter";
import { handleFeedback } from "./routes/feedback";
import { handleUnsubscribeNewsletter } from "./routes/unsubscribeNewsletter";
import { handleGetNewsletterDigestLatest } from "./routes/getNewsletterDigestLatest";
import { handlePublishNewsletterDigest } from "./routes/publishNewsletterDigest";
import { handleGetSystemMaintLatest } from "./routes/getSystemMaintLatest";
import { handlePublishSystemMaint } from "./routes/publishSystemMaint";
import { handleYpePersonalizationIngest } from "./routes/ypePersonalizationIngest";
import { handleYpePersonalizationDelete } from "./routes/ypePersonalizationDelete";
import { handleT54ResearchIngest } from "./routes/t54ResearchIngest";
import {
	handleCoPracticeResearchIngestDelete,
	handleCoPracticeResearchIngestPost,
} from "./routes/coPracticeResearchIngest";
import { handleDesktopCheckoutReturn } from "./routes/desktopCheckoutReturn";
import { handleLanternPresence } from "./routes/lanternPresence";
import { handleFocusCircle } from "./routes/focusCircle";
import {
	handleAccountFocusCircle,
	isAccountFocusCirclePath,
} from "./routes/accountFocusCircleBinding";
import { handleGrowthMetricsConfig } from "./routes/growthMetricsConfig";
import { handleGuidedMeditationCatalog } from "./routes/guidedMeditationCatalog";
import {
	handleSiteAnalytics,
	isSiteAnalyticsPath,
} from "./lib/siteAnalytics";

/**
 * Focus Tiger · Cloudflare Workers API.
 * A Tip Jar + B Sanctuary Lifetime + Yin Membership (separate Price / KV / routes).
 */
export default {
	async fetch(
		request: Request,
		env: Env,
		ctx: ExecutionContext,
	): Promise<Response> {
		const url = new URL(request.url);
		const configuredOrigin = resolveAllowedOrigin(env, request);
		// Marketing-site origins may read one public share item (GET + its GET preflight).
		// Null whenever the configured allowlist already decided, so nothing else changes.
		const marketingShareOrigin = resolveMarketingPublicShareOrigin(
			request,
			url.pathname,
			configuredOrigin,
		);
		const origin = configuredOrigin ?? marketingShareOrigin;

		// Marketing B2 first-party site analytics (own CORS allowlist + token).
		if (isSiteAnalyticsPath(url.pathname)) {
			return handleSiteAnalytics(request, env);
		}

		if (request.method === "GET" && url.pathname === "/health") {
			return json({ ok: true, service: "focus-tiger-cloud" });
		}

		if (request.method === "GET" && url.pathname === "/checkout/desktop-return") {
			return handleDesktopCheckoutReturn(request);
		}

		if (
			request.method === "OPTIONS" &&
			(url.pathname === "/api/create-tip-checkout-session" ||
				url.pathname === "/api/verify-tip" ||
				url.pathname === "/api/create-sanctuary-checkout-session" ||
				url.pathname === "/api/confirm-sanctuary-session" ||
				url.pathname === "/api/verify-sanctuary" ||
				url.pathname === "/api/create-membership-checkout-session" ||
				url.pathname === "/api/create-pro-checkout-session" ||
				url.pathname === "/api/create-companion-addon-checkout-session" ||
				url.pathname === "/api/confirm-membership-session" ||
				url.pathname === "/api/confirm-pro-session" ||
				url.pathname === "/api/confirm-companion-addon-session" ||
				url.pathname === "/api/verify-membership" ||
				url.pathname === "/api/verify-companion-addon" ||
				url.pathname === "/api/membership-entitlement" ||
				url.pathname === "/api/create-membership-portal-session" ||
				url.pathname === "/api/restore/request-otp" ||
				url.pathname === "/api/practice-backup/request-otp" ||
				url.pathname === "/api/practice-backup/verify" ||
				url.pathname === "/api/practice-backup/put" ||
				url.pathname === "/api/practice-backup/get" ||
				url.pathname === "/api/practice-backup/delete" ||
				url.pathname === "/api/daily-message" ||
				url.pathname === "/api/quiet-line" ||
				url.pathname === "/api/confide-copy" ||
				url.pathname === "/api/calm-action-copy" ||
				url.pathname === "/api/companion-channel-copy" ||
				url.pathname === "/api/ui-copy-slices" ||
				url.pathname === "/api/emotion-weight" ||
				url.pathname === "/api/monetization-funnel-ingest" ||
				url.pathname === "/api/ype-personalization-ingest" ||
				url.pathname === "/api/ype-personalization-delete" ||
				url.pathname === "/api/t54-research-ingest" ||
				url.pathname === "/api/co-practice-research-ingest" ||
				url.pathname === "/api/growth-metrics-config" ||
				url.pathname === "/api/guided-meditation-catalog" ||
				url.pathname === "/api/lantern-presence" ||
				url.pathname === "/api/focus-circle" ||
				isAccountFocusCirclePath(url.pathname) ||
				url.pathname === "/api/create-art-collection-checkout-session" ||
				url.pathname === "/api/confirm-art-collection-session" ||
				url.pathname === "/api/verify-art-collection" ||
				url.pathname === "/api/art-collection-hd" ||
				url.pathname === "/api/newsletter/subscribe" ||
				url.pathname === "/api/feedback" ||
				url.pathname === "/api/newsletter/digest/latest" ||
				url.pathname === "/api/system-maint/latest" ||
				isCustomRitualSharePath(url.pathname))
		) {
			if (marketingShareOrigin) {
				return marketingPublicSharePreflightResponse(marketingShareOrigin);
			}
			return preflightResponse(origin);
		}

		if (url.pathname === "/api/stripe-webhook") {
			if (request.method !== "POST") {
				return errorJson(405, "method_not_allowed", "Use POST");
			}
			const webhookLimited = enforceRateLimit(request, {
				limit: STRIPE_WEBHOOK_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "stripe-webhook",
			});
			if (webhookLimited) return webhookLimited;
			return handleStripeWebhook(request, env);
		}

		if (url.pathname === "/api/feedback") {
			if (request.method !== "POST") {
				return withCors(
					json(
						{ ok: false, code: "METHOD_NOT_ALLOWED", message: "Use POST" },
						405,
					),
					origin,
				);
			}
			return withCors(await handleFeedback(request, env), origin);
		}

		if (url.pathname === "/api/newsletter/subscribe") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const subLimited = enforceRateLimit(request, {
				limit: NEWSLETTER_SUBSCRIBE_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "newsletter-subscribe",
			});
			if (subLimited) return withCors(subLimited, origin);
			return withCors(
				await handleSubscribeNewsletter(request, env, ctx),
				origin,
			);
		}

		if (url.pathname === "/api/newsletter/unsubscribe") {
			if (request.method !== "GET" && request.method !== "POST") {
				return errorJson(405, "method_not_allowed", "Use GET or POST");
			}
			const unsubLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "newsletter-unsubscribe",
			});
			if (unsubLimited) return unsubLimited;
			return handleUnsubscribeNewsletter(request, env);
		}

		if (url.pathname === "/api/newsletter/digest/latest") {
			if (request.method !== "GET") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use GET"),
					origin,
				);
			}
			const digestReadLimited = enforceRateLimit(request, {
				limit: RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "newsletter-digest-latest",
			});
			if (digestReadLimited) return withCors(digestReadLimited, origin);
			return withCors(
				await handleGetNewsletterDigestLatest(request, env),
				origin,
			);
		}

		if (url.pathname === "/api/newsletter/digest/publish") {
			if (request.method !== "POST") {
				return errorJson(405, "method_not_allowed", "Use POST");
			}
			const digestPubLimited = enforceRateLimit(request, {
				limit: 6,
				bucketPrefix: "newsletter-digest-publish",
			});
			if (digestPubLimited) return digestPubLimited;
			return handlePublishNewsletterDigest(request, env, ctx);
		}

		if (url.pathname === "/api/system-maint/latest") {
			if (request.method !== "GET") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use GET"),
					origin,
				);
			}
			const maintReadLimited = enforceRateLimit(request, {
				limit: RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "system-maint-latest",
			});
			if (maintReadLimited) return withCors(maintReadLimited, origin);
			return withCors(await handleGetSystemMaintLatest(request, env), origin);
		}

		if (url.pathname === "/api/system-maint/publish") {
			if (request.method !== "POST") {
				return errorJson(405, "method_not_allowed", "Use POST");
			}
			const maintPubLimited = enforceRateLimit(request, {
				limit: 6,
				bucketPrefix: "system-maint-publish",
			});
			if (maintPubLimited) return maintPubLimited;
			return handlePublishSystemMaint(request, env);
		}

		if (url.pathname === "/api/restore/request-otp") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const otpLimited = enforceRateLimit(request, {
				limit: RESTORE_OTP_REQUEST_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "restore-otp-request",
			});
			if (otpLimited) return withCors(otpLimited, origin);
			return withCors(await handleRequestRestoreOtp(request, env, ctx), origin);
		}

		if (url.pathname === "/api/practice-backup/request-otp") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			if (isPracticeBackupCloudWritesDisabled(env)) {
				return withCors(practiceBackupCloudWritesDisabledJson(), origin);
			}
			const otpLimited = enforceRateLimit(request, {
				limit: RESTORE_OTP_REQUEST_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "practice-backup-otp-request",
			});
			if (otpLimited) return withCors(otpLimited, origin);
			return withCors(
				await handleRequestPracticeBackupOtp(request, env, ctx),
				origin,
			);
		}

		if (url.pathname === "/api/practice-backup/verify") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			if (isPracticeBackupCloudWritesDisabled(env)) {
				return withCors(practiceBackupCloudWritesDisabledJson(), origin);
			}
			const verifyLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "practice-backup-verify",
			});
			if (verifyLimited) return withCors(verifyLimited, origin);
			return withCors(await handleVerifyPracticeBackup(request, env), origin);
		}

		if (url.pathname === "/api/practice-backup/put") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			if (isPracticeBackupCloudWritesDisabled(env)) {
				return withCors(practiceBackupCloudWritesDisabledJson(), origin);
			}
			const limited = enforceRateLimit(request, {
				limit: RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "practice-backup-put",
			});
			if (limited) return withCors(limited, origin);
			return withCors(await handlePutPracticeBackup(request, env), origin);
		}

		if (url.pathname === "/api/practice-backup/get") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			if (isPracticeBackupCloudWritesDisabled(env)) {
				return withCors(practiceBackupCloudWritesDisabledJson(), origin);
			}
			const limited = enforceRateLimit(request, {
				limit: RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "practice-backup-get",
			});
			if (limited) return withCors(limited, origin);
			return withCors(await handleGetPracticeBackup(request, env), origin);
		}

		if (url.pathname === "/api/practice-backup/delete") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			if (isPracticeBackupCloudWritesDisabled(env)) {
				return withCors(practiceBackupCloudWritesDisabledJson(), origin);
			}
			const limited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "practice-backup-delete",
			});
			if (limited) return withCors(limited, origin);
			return withCors(await handleDeletePracticeBackup(request, env), origin);
		}

		if (url.pathname === "/api/verify-tip") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const verifyLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "verify-tip",
			});
			if (verifyLimited) return withCors(verifyLimited, origin);
			return withCors(await handleVerifyTip(request, env), origin);
		}

		if (url.pathname === "/api/verify-sanctuary") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const verifyLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "verify-sanctuary",
			});
			if (verifyLimited) return withCors(verifyLimited, origin);
			return withCors(await handleVerifySanctuary(request, env), origin);
		}

		if (url.pathname === "/api/verify-companion-addon") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const verifyLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "verify-companion-addon",
			});
			if (verifyLimited) return withCors(verifyLimited, origin);
			return withCors(await handleVerifyCompanionAddon(request, env), origin);
		}

		if (url.pathname === "/api/verify-membership") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const verifyLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "verify-membership",
			});
			if (verifyLimited) return withCors(verifyLimited, origin);
			return withCors(await handleVerifyMembership(request, env), origin);
		}

		if (url.pathname === "/api/confirm-sanctuary-session") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const confirmLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "confirm-sanctuary",
			});
			if (confirmLimited) return withCors(confirmLimited, origin);
			return withCors(await handleConfirmSanctuarySession(request, env), origin);
		}

		if (url.pathname === "/api/confirm-companion-addon-session") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const confirmLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "confirm-companion-addon",
			});
			if (confirmLimited) return withCors(confirmLimited, origin);
			return withCors(
				await handleConfirmCompanionAddonSession(request, env),
				origin,
			);
		}

		if (url.pathname === "/api/confirm-art-collection-session") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const confirmLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "confirm-art-collection",
			});
			if (confirmLimited) return withCors(confirmLimited, origin);
			return withCors(
				await handleConfirmArtCollectionSession(request, env),
				origin,
			);
		}

		if (url.pathname === "/api/verify-art-collection") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const verifyLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "verify-art-collection",
			});
			if (verifyLimited) return withCors(verifyLimited, origin);
			return withCors(await handleVerifyArtCollection(request, env), origin);
		}

		if (url.pathname === "/api/art-collection-hd") {
			if (request.method !== "GET") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use GET"),
					origin,
				);
			}
			const hdLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "art-collection-hd",
			});
			if (hdLimited) return withCors(hdLimited, origin);
			return withCors(await handleGetArtCollectionHd(request, env), origin);
		}

		if (url.pathname === "/api/confirm-pro-session") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const confirmLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "confirm-pro",
			});
			if (confirmLimited) return withCors(confirmLimited, origin);
			return withCors(await handleConfirmProSession(request, env), origin);
		}

		if (url.pathname === "/api/confirm-membership-session") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const confirmLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "confirm-membership",
			});
			if (confirmLimited) return withCors(confirmLimited, origin);
			return withCors(await handleConfirmMembershipSession(request, env), origin);
		}

		if (url.pathname === "/api/membership-entitlement") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const entitlementLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "membership-entitlement",
			});
			if (entitlementLimited) return withCors(entitlementLimited, origin);
			return withCors(await handleMembershipEntitlement(request, env), origin);
		}

		if (url.pathname === "/api/create-membership-portal-session") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const portalLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "membership-portal",
			});
			if (portalLimited) return withCors(portalLimited, origin);
			return withCors(
				await handleCreateMembershipPortalSession(request, env),
				origin,
			);
		}

		const rateLimited = enforceRateLimit(request, {
			limit: RATE_LIMIT_PER_MINUTE,
			bucketPrefix: "global",
		});
		if (rateLimited) {
			return withCors(rateLimited, origin);
		}

		if (url.pathname === "/api/create-tip-checkout-session") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(await handleCreateTipCheckoutSession(request, env), origin);
		}

		if (url.pathname === "/api/create-sanctuary-checkout-session") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(
				await handleCreateSanctuaryCheckoutSession(request, env),
				origin,
			);
		}

		if (url.pathname === "/api/create-companion-addon-checkout-session") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			if (isPlanAOption1NewCheckoutDisabled(env)) {
				return withCors(planAOption1NewCheckoutDisabledJson(), origin);
			}
			return withCors(
				await handleCreateCompanionAddonCheckoutSession(request, env),
				origin,
			);
		}

		if (url.pathname === "/api/create-art-collection-checkout-session") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(
				await handleCreateArtCollectionCheckoutSession(request, env),
				origin,
			);
		}

		if (url.pathname === "/api/create-pro-checkout-session") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			if (isPlanAOption1NewCheckoutDisabled(env)) {
				return withCors(planAOption1NewCheckoutDisabledJson(), origin);
			}
			return withCors(await handleCreateProCheckoutSession(request, env), origin);
		}

		if (url.pathname === "/api/create-membership-checkout-session") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(
				await handleCreateMembershipCheckoutSession(request, env),
				origin,
			);
		}

		if (url.pathname === "/api/daily-message") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(await handleDailyMessage(request), origin);
		}

		if (url.pathname === "/api/quiet-line") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(await handleQuietLine(request), origin);
		}

		if (url.pathname === "/api/confide-copy") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(await handleConfideCopy(request), origin);
		}

		if (url.pathname === "/api/calm-action-copy") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(await handleCalmActionCopy(request), origin);
		}

		if (url.pathname === "/api/companion-channel-copy") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(await handleCompanionChannelCopy(request), origin);
		}

		if (url.pathname === "/api/ui-copy-slices") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(await handleUiCopySlices(request, env), origin);
		}

		if (url.pathname === "/api/emotion-weight") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(await handleEmotionWeight(request, env), origin);
		}

		if (url.pathname === "/api/growth-metrics-config") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(
				await handleGrowthMetricsConfig(request, env),
				origin,
			);
		}

		if (url.pathname === "/api/guided-meditation-catalog") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(
				await handleGuidedMeditationCatalog(request, env),
				origin,
			);
		}

		if (url.pathname === "/api/monetization-funnel-ingest") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(
				await handleMonetizationFunnelIngest(request, env),
				origin,
			);
		}

		if (url.pathname === "/api/ype-personalization-ingest") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(
				await handleYpePersonalizationIngest(request, env),
				origin,
			);
		}

		if (url.pathname === "/api/ype-personalization-delete") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(
				await handleYpePersonalizationDelete(request, env),
				origin,
			);
		}

		if (url.pathname === "/api/t54-research-ingest") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			return withCors(await handleT54ResearchIngest(request, env), origin);
		}

		if (url.pathname === "/api/co-practice-research-ingest") {
			const cprLimited = enforceRateLimit(request, {
				limit: CO_PRACTICE_RESEARCH_INGEST_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "co-practice-research-ingest",
			});
			if (cprLimited) return withCors(cprLimited, origin);

			if (request.method === "POST") {
				return withCors(
					await handleCoPracticeResearchIngestPost(request, env),
					origin,
				);
			}
			if (request.method === "DELETE") {
				return withCors(
					await handleCoPracticeResearchIngestDelete(request, env),
					origin,
				);
			}
			return withCors(
				errorJson(405, "method_not_allowed", "Use POST or DELETE"),
				origin,
			);
		}

		if (url.pathname === "/api/lantern-presence") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const lanternLimited = enforceRateLimit(request, {
				limit: LANTERN_PRESENCE_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "lantern-presence",
			});
			if (lanternLimited) return withCors(lanternLimited, origin);
			return withCors(await handleLanternPresence(request, env), origin);
		}

		if (isCustomRitualSharePath(url.pathname)) {
			const shareResponse = await handleCustomRitualShare(request, env);
			if (marketingShareOrigin && request.method === "GET") {
				return withMarketingPublicShareCors(shareResponse, marketingShareOrigin);
			}
			return withCors(shareResponse, origin);
		}

		if (isAccountFocusCirclePath(url.pathname)) {
			const accountLimited = enforceRateLimit(request, {
				limit: VERIFY_TIP_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "account-focus-circle",
			});
			if (accountLimited) return withCors(accountLimited, origin);
			return withCors(
				await handleAccountFocusCircle(request, env, url.pathname),
				origin,
			);
		}

		if (url.pathname === "/api/focus-circle") {
			if (request.method !== "POST") {
				return withCors(
					errorJson(405, "method_not_allowed", "Use POST"),
					origin,
				);
			}
			const circleLimited = enforceRateLimit(request, {
				limit: FOCUS_CIRCLE_RATE_LIMIT_PER_MINUTE,
				bucketPrefix: "focus-circle",
			});
			if (circleLimited) return withCors(circleLimited, origin);
			return withCors(await handleFocusCircle(request, env), origin);
		}

		return withCors(
			errorJson(404, "not_found", `No route for ${url.pathname}`),
			origin,
		);
	},
} satisfies ExportedHandler<Env>;
