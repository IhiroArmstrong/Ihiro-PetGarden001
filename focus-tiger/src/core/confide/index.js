/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

export { CONFIDE_ROUTE, CONFIDE_EMOTION_BUCKETS, CONFIDE_EMOTION_PRIORITY } from './confideRoutes.js';
export { resolveConfideReply } from './confideReplyFlow.js';
export { confideClassify, canSubmitConfideText } from './confideClassify.js';
export {
  isPracticeDurationQuestion,
  isPracticeFactsQuestion,
  classifyPracticeFactsKind,
  shouldAnswerWithPracticeFacts,
  summarizePracticeFacts,
  summarizeIdleBadgeFacts,
  formatPracticeBadgeReply,
  summarizePracticeFactsFromJourneyLog,
  formatPracticeDurationReply,
  buildPracticeFactsReply
} from './confidePracticeFacts.js';
export {
  isMemoryListQuestion,
  shouldAnswerWithMemoryList,
  formatMemoryListReply
} from './confideMemoryList.js';
export {
  CONFIDE_TOOL_ID,
  CONFIDE_TOOL_RISK,
  CONFIDE_EXECUTABLE_TOOLS,
  matchConfideExecutableTool,
  getConfideExecutableToolById
} from './confideExecutableTools.js';
export {
  CONFIDE_CORPUS,
  pickConfideLine,
  confideLineText,
  isConfideSafetyCorpusOk,
  linesForRoute
} from './confideCorpus.js';
export {
  formatConfideBoundaryReply,
  isConfideBoundaryIntent,
  shouldHandleConfideBoundary
} from './confideBoundaryRespect.js';
export {
  formatConfideCompanionPresenceReply,
  isConfideBeginActionIntent,
  isConfideCompanionPresenceIntent,
  shouldHandleConfideCompanionPresence
} from './confideCompanionPresence.js';
export {
  formatConfidePreferenceHonestyReply,
  isConfidePreferenceQuery,
  shouldHandleConfidePreferenceHonesty
} from './confidePreferenceHonesty.js';
export {
  formatConfideObservationHonestyReply,
  isConfideObservationMetaQuery,
  shouldHandleConfideObservationHonesty
} from './confideObservationHonesty.js';
export {
  formatConfideReflectiveHonestyReply,
  isConfideReflectiveOpenAsk,
  shouldHandleConfideReflectiveHonesty
} from './confideReflectiveHonesty.js';
export {
  formatConfideCompanionGreetingReply,
  isConfideCompanionGreetingIntent,
  shouldHandleConfideCompanionGreeting
} from './confideCompanionGreeting.js';
export {
  CONFIDE_YIN_IDENTITY_REPLY_KEY,
  formatConfideYinIdentityReply,
  isConfideYinIdentityAsk,
  shouldHandleConfideYinIdentity
} from './confideYinIdentity.js';
export {
  CONFIDE_MENU_LOCATION_REPLY_KEY,
  formatConfideMenuLocationReply,
  isConfideMenuLocationAsk,
  shouldHandleConfideMenuLocation
} from './confideMenuLocationAsk.js';
export {
  isConfideKbRetrievalEnabled,
  mayTryConfideProductKnowledge,
  probeProductKnowledgeCatalog,
  retrieveProductKnowledge,
  listRetrievableProductKnowledgeEntries
} from './confideProductKnowledge.js';
export { formatConfideProductKnowledgeHonestyReply } from './confideProductKnowledgeHonesty.js';
export {
  CONFIDE_USER_MOUNT_ENABLED,
  CONFIDE_WEB_USER_MOUNT_ENABLED,
  resolveConfideProductMountEnabled,
  isConfideLocaleAllowed,
  isConfideUserVisible,
  isConfideDevHarness,
  isConfideChromeStageAllowed,
  canOpenConfidePanel,
  shouldShowConfideEarChrome
} from './confideUserVisibilityGate.js';
