export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageCount: number
}

export interface UserListItem {
  id: string
  telegramId: number | null
  email: string | null
  signInMethods: ('telegram' | 'google' | 'email')[]
  username: string | null
  name: string
  age: number
  gender: string
  lookingFor?: string
  isActive: boolean
  isSeed: boolean
  bannedAt: string | null
  pausedAt: string | null
  deletedAt: string | null
  /** Temporary suspension (AI report review); in effect while in the future. */
  suspendedUntil?: string | null
  accountStatus: 'preparing' | 'active'
  createdAt: string
  lastActive: string
  // Hidden from app users; resolved from the typed location, used by discovery.
  geoCity: string | null
  geoCountry: string | null
  locale: string | null
  joinTag: string | null
  /** Can the bot reach them in Telegram; null = not checked yet. */
  botStatus: 'active' | 'blocked' | 'deactivated' | 'not_started' | null
  botStatusAt: string | null
}

export interface DayCount {
  date: string
  count: number
}

export interface Stats {
  totals: {
    users: number
    matches: number
    messages: number
    swipes: number
    likeRate: number
    banned: number
    deleted: number
    seed: number
  }
  today: { newUsers: number; matches: number; messages: number }
  week: { newUsers: number }
  dau: number
  wau: number
  genders: { man: number; woman: number; nonbinary: number }
  /** Real (non-seed) users active in the last 24h / 48h / 7d. */
  activeByGender: Record<'day' | 'twoDays' | 'week', { man: number; woman: number }>
  /** Real users' bot reachability per gender ('unknown' = not checked yet). */
  botStatusByGender: Record<'man' | 'woman', Record<'active' | 'blocked' | 'deactivated' | 'not_started' | 'unknown', number>>
  /** Real users per client source (device seen in 90 days); 'android' = native build without a store header. */
  sources: Record<'telegram' | 'web' | 'bazaar' | 'myket' | 'android', number>
  signupsPerDay: DayCount[]
  matchesPerDay: DayCount[]
  premium: { activeUsers: number; revenueStars: number; newPremiumPerDay: DayCount[] }
}

export interface MatchSummary {
  matchId: string
  matchedAt: string
  user: { id: string | null; name: string; photo: string | null }
}

export interface UserDetail {
  user: UserListItem & {
    lookingFor: string
    bio: string | null
    interests: string[]
    location: string | null
    icebreakerPrompt: string | null
    icebreakerAnswer: string | null
    allowsWriteToPm: boolean | null
    photos: string[]
    premiumUntil: string | null
    referredBy: string | null
  }
  counts: { swipesGiven: number; likesReceived: number; matches: number; messagesSent: number }
  matches: MatchSummary[]
  devices: Device[]
  deletionReasons: { reason: string | null; note: string | null; createdAt: string }[]
  genderFlag?: GenderFlagEvidence | null
  /** Set while the user is blocked until they pass a face check. */
  faceVerificationRequiredAt?: string | null
  faceVerifiedAt?: string | null
  faceVerificationLatest?: FaceVerificationAttempt | null
}

export interface Device {
  deviceId: string
  platform: 'telegram' | 'web' | 'android'
  /** Android only: the store the build came from (X-Client-Store); null elsewhere or on old builds. */
  store: 'bazaar' | 'myket' | null
  appVersion: string | null
  deviceModel: string | null
  os: string | null
  userAgent: string | null
  hasPush: boolean
  pushTokenAt: string | null
  firstSeenAt: string
  lastSeenAt: string
}

export interface Participant {
  id: string | null
  name: string
  photo: string | null
  isSeed: boolean
}

export interface ChatListItem {
  matchId: string
  matchedAt: string
  users: Participant[]
  messageCount: number
  lastMessage: { body: string; createdAt: string } | null
  /** Only when listed for one user (`?userId=`): that user's own message count. */
  sentCount?: number
}

export interface ChatMessage {
  id: string
  senderId: string
  body: string
  createdAt: string
  readAt: string | null
  type?: string
  icebreakerAnswer?: string | null
}

export interface ChatTranscript {
  match: { id: string; matchedAt: string; users: Participant[] }
  messages: Paginated<ChatMessage>
}

export interface ReportSummaryItem {
  reportedUser: { id: string; name: string; photo: string | null; bannedAt: string | null; deletedAt: string | null; suspendedUntil?: string | null }
  reportCount: number
  reasons: string[]
  contexts: string[]
  latestAt: string
}

export interface ReportHistoryItem {
  id: string
  reportedUser: { id: string; name: string }
  reason: string
  context: 'discovery' | 'chat'
  status: 'resolved_banned' | 'resolved_suspended' | 'dismissed'
  createdAt: string
  resolvedAt: string
}

export interface ReportRow {
  id: string
  reporterId: string
  reporterName: string
  context: 'discovery' | 'chat'
  reason: string
  note: string | null
  matchId: string | null
  status: 'pending' | 'resolved_banned' | 'resolved_suspended' | 'dismissed'
  createdAt: string
  /** Latest AI review of this report (null = never reviewed). */
  ai?: ReportAiResult | null
}

export type ReportAiVerdict =
  | 'ban' | 'suspend' | 'would_ban' | 'would_suspend'
  | 'not_valid' | 'unverified' | 'unclear' | 'skipped' | 'error'

export type ReportAiMode = 'off' | 'review' | 'auto'

export interface ReportAiResult {
  verdict: ReportAiVerdict
  category: string | null
  quote: string | null
  explanation: string | null
  createdAt: string
  reporterNotifiedAt: string | null
}

export interface ReportAiCheckItem {
  id: string
  reportId: string
  reporter: { id: string; name: string }
  reported: { id: string; name: string }
  mode: ReportAiMode
  verdict: ReportAiVerdict
  category: string | null
  quote: string | null
  explanation: string | null
  skipReason: string | null
  reporterNotifiedAt: string | null
  createdAt: string
}

export interface ReportUserDetail {
  reportedUser: {
    id: string; name: string; age: number; gender: string; bio: string | null
    username: string | null; telegramId: number | null
    bannedAt: string | null; deletedAt: string | null; photos: string[]
    suspendedUntil?: string | null
  }
  reports: ReportRow[]
}

export interface SupportMessageItem {
  id: string
  sender: 'user' | 'admin'
  body: string
  createdAt: string
}

export interface SupportTicketItem {
  id: string
  user: { id: string | null; name: string; photo: string | null }
  status: 'open' | 'closed'
  lastSender: 'user' | 'admin'
  lastMessageAt: string
  createdAt: string
  preview: string
  needsReply: boolean
}

export interface SupportTicketDetail {
  ticket: {
    id: string
    status: 'open' | 'closed'
    createdAt: string
    closedAt: string | null
    user: { id: string | null; name: string; photo: string | null; telegramId: number | null }
  }
  messages: SupportMessageItem[]
}

export interface GiftConfig {
  markupPercent: number
  lowBalanceThreshold: number
}

export interface ModerationConfig {
  photoReportThreshold: number
  reportAiMode: ReportAiMode
  reportSuspendDays: number
  /** Face check as a signup step (before the profile photo). Default on. */
  faceVerifySignup?: boolean
}

export interface PhotoCheckStats {
  total: number
  approved: number
  rejected: number
  last24h: { total: number; rejected: number }
  last7d: { total: number; rejected: number }
  byReason: Record<string, number>
  promptTokens: number
  completionTokens: number
  estimatedCostUsd: number
}

export interface PhotoCheckItem {
  photoId: string
  user: {
    id: string
    name: string
    gender: string | null
    pausedAt: string | null
    bannedAt: string | null
    deletedAt: string | null
  }
  approved: boolean
  reason: string | null
  createdAt: string
  imageUrl: string | null
}

export type TextCheckField = 'name' | 'bio' | 'icebreaker_answer'

export interface TextCheckStats {
  total: number
  approved: number
  rejected: number
  last24h: { total: number; rejected: number }
  last7d: { total: number; rejected: number }
  byReason: Record<string, number>
  byField: Record<string, number>
  promptTokens: number
  completionTokens: number
  estimatedCostUsd: number
}

export interface TextCheckItem {
  id: string
  user: {
    id: string
    name: string
    gender: string | null
    bannedAt: string | null
    deletedAt: string | null
  }
  field: TextCheckField | string
  text: string
  approved: boolean
  reason: string | null
  source: 'regex' | 'ai' | string
  createdAt: string
}

export interface GiftBalance {
  balance: number | null
  lowBalanceThreshold: number
  low: boolean
}

export interface GiftTransaction {
  id: string
  buyerName: string
  recipientName: string
  emoji: string | null
  giftStarCost: number
  chargedStars: number
  markupStars: number
  status: 'pending_payment' | 'paid' | 'sent' | 'send_failed' | 'refunded'
  context: 'chat' | 'discovery'
  introStatus: 'pending' | 'accepted' | 'dismissed' | null
  createdAt: string
}

export interface PremiumConfig {
  premiumEnabled: boolean
  tomanPerStar: number
}

/** Locales that carry admin-entered translations. Persian is always the base
 * `title`/`description`/`message` and is never a key in a translations object. */
export type AdminLocale = 'en' | 'ar'
export const ADMIN_LOCALES: { value: AdminLocale; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'ar', label: 'Arabic' },
]
/** All user locales — used by the broadcast audience filter. */
export const ALL_LOCALES: { value: 'fa' | 'en' | 'ar'; label: string }[] = [
  { value: 'fa', label: 'Persian' },
  ...ADMIN_LOCALES,
]
export type PlanTranslations = Partial<Record<AdminLocale, { title?: string; description?: string }>>
export type PurchaseMessageTranslations = Partial<Record<AdminLocale, { message?: string; buttonTitle?: string }>>

export interface PremiumPlan {
  id: string
  title: string
  description: string
  translations: PlanTranslations
  priceStars: number
  discountPercent: number | null
  discountEndsAt: string | null
  durationDays: number
  isActive: boolean
  sortOrder: number
  bazaarSku: string | null
  myketSku: string | null
  bazaarPriceToman: number | null
  myketPriceToman: number | null
  createdAt: string
}

export interface PremiumPlanInput {
  title: string
  description: string
  translations?: PlanTranslations
  priceStars: number
  discountPercent: number | null
  discountEndsAt: string | null
  durationDays: number
  isActive: boolean
  sortOrder: number
  bazaarSku?: string | null
  myketSku?: string | null
  bazaarPriceToman?: number | null
  myketPriceToman?: number | null
}

export interface PremiumTransaction {
  id: string
  userName: string
  userUsername: string | null
  planTitle: string
  priceStars: number
  durationDays: number
  // `canceled` = abandoned/expired TonPays checkout. `paid_grant_failed` =
  // money arrived but the premium grant failed — needs a manual grant.
  status: 'pending_payment' | 'paid' | 'refunded' | 'canceled' | 'paid_grant_failed'
  source: 'purchase' | 'admin_grant' | 'referral'
  createdAt: string
  paidAt: string | null
  provider: 'stars' | 'tonpays' | 'bazaar' | 'myket'
  storeSku: string | null
  priceToman: number | null
  tonpaysStatus: string | null
}

export interface FakeLikerConfig {
  enabled: boolean
  maxTargetsPerRun: number
}

export interface FakeLikerRunStats {
  likesSent: number
  matchesCreated: number
  salamsSent: number
  skipped: number
  errors: number
}

export interface FakeLikerFake {
  id: string
  name: string
  likesSent: number
  matches: number
  unreadCount: number
}

export interface FakeLikerStats {
  fakeWomenCount: number
  totalLikesSent: number
  totalMatchesCreated: number
  totalSalamsSent: number
  lastRunAt: string | null
  nextRunAt: string | null
}

export interface FakeLikerRun {
  id: string
  trigger: string
  startedAt: string
  finishedAt: string | null
  likesSent: number
  matchesCreated: number
  salamsSent: number
  errors: number
}

export interface NewSeedUser {
  name: string
  age: number
  gender: string
  looking_for: string
  bio?: string
  interests?: string[]
  location?: string
  icebreaker_prompt?: string
  icebreaker_answer?: string
  photos?: string[]
  locale?: 'fa' | 'en' | 'ar'
}

/** PUT /admin/users/:id — any subset of these fields; photos is a full replacement (max 6). */
export interface UpdateSeedUser {
  name?: string
  age?: number
  gender?: string
  looking_for?: string
  bio?: string | null
  location?: string | null
  interests?: string[]
  icebreaker_prompt?: string | null
  icebreaker_answer?: string | null
  is_active?: boolean
  photos?: string[]
  locale?: 'fa' | 'en' | 'ar'
}

export type MessageButton =
  | { title: string; kind: 'url'; url: string }
  | { title: string; kind: 'screen'; screen: 'discovery' | 'likes' | 'matches' | 'profile' | 'plans' }

export interface BroadcastFilters {
  genders?: string[]
  lookingFor?: string[]
  activity?: { activeWithinDays?: number; inactiveOverDays?: number }
  premium?: 'premium' | 'free'
  /** User locales to include; empty/absent = all languages. */
  locales?: string[]
  /** Client platforms to include; empty/absent = all platforms. */
  platforms?: ('telegram' | 'web' | 'android')[]
  /** Android stores to include; empty/absent = any store. */
  stores?: ('bazaar' | 'myket')[]
}

export interface PurchaseMessageConfig {
  enabled: boolean
  kind: 'text' | 'forward'
  message: string
  button: MessageButton | null
  translations: PurchaseMessageTranslations
  activeSince: string | null
  sentCount: number
}

export interface Broadcast {
  id: string
  kind: 'text' | 'forward' | 'push'
  channel: 'bot' | 'push'
  title: string | null
  message: string
  filters: BroadcastFilters
  status: 'running' | 'completed' | 'failed' | 'interrupted'
  totalRecipients: number
  sentCount: number
  failedCount: number
  createdAt: string
  finishedAt: string | null
  error: string | null
  createdByUsername: string | null
}

export interface JoinTagStats {
  tag: string
  opened: number
  signups: number
  completed: number
  men: number
  women: number
  active7d: number
  payingUsers: number
  starsEarned: number
  tomanEarned: number
}

export interface JoinTagList {
  items: JoinTagStats[]
  botUsername: string | null
}

export type ReferralAudience = 'all' | 'women' | 'men'

export interface ReferralConfig {
  enabled: boolean
  audience: ReferralAudience
}

export interface ReferralStats {
  total: number
  qualified: number
  rewardsGranted: number
  topReferrers: { userId: string; name: string; qualifiedCount: number }[]
}

export interface SignupFunnel {
  days: number
  funnel: { name: string; step: string | null; sessions: number }[]
  failures: { name: string; detail: string | null; count: number }[]
  lastStep: { step: string | null; sessions: number }[]
}

export interface AskFriendStats {
  days: number
  // Distinct women. Asks/answers come from the ask records; the first two steps from app events.
  entry: { sawTip: number; tapped: number; asked: number }
  asks: { total: number; women: number; withAnswer: number; medianHoursToFirstAnswer: number | null }
  byQuestion: { question: string; count: number }[]
  outcomes: { outcome: string; count: number }[]
  friends: Record<'member' | 'link', { sent: number; viewed: number; answered: number }>
  verdicts: { yes: number; unsure: number; no: number }
  notes: number
  signups: number
  friendships: { active: number; removed: number }
  perDay: { date: string; asks: number; answers: number }[]
}

export interface DeletionReasons {
  days: number
  total: number
  // reason null = deleted without answering.
  byReason: { reason: string | null; count: number; men: number; women: number; premium: number }[]
  recent: {
    id: number
    userId: string | null
    userName: string
    username: string | null
    telegramId: number | null
    reason: string | null
    note: string | null
    gender: string | null
    wasPremium: boolean | null
    daysSinceSignup: number | null
    createdAt: string
  }[]
}

export interface UserLikeItem {
  user: { id: string; name: string; photo: string | null; isSeed: boolean }
  likedAt: string
  /** Chat id when the like turned into a match. */
  matchId: string | null
}

export interface GenderFlagEvidence {
  /** AI guess from the current main photo: 'man' | 'woman' | 'unclear' | null */
  photoGender: string | null
  /** AI guess from the current name: 'man' | 'woman' | 'unisex' | 'unknown' | null */
  nameGender: string | null
  checkedAt: string
}

export interface GenderFlagItem extends GenderFlagEvidence {
  user: {
    id: string
    name: string
    gender: string
    age: number | null
    photoUrl: string | null
    bannedAt: string | null
    pausedAt: string | null
  }
}

export type FaceVerificationStatus = 'pending_photos' | 'passed' | 'review' | 'approved' | 'rejected'
export type FaceVerificationSource = 'admin' | 'signup' | 'self'

/**
 * One face-verification attempt. Selfies are kept privately for 7 days; the URLs are
 * short-lived signed URLs, null once the files were deleted.
 */
export interface FaceVerificationAttempt {
  id: string
  status: FaceVerificationStatus
  /** admin = an admin required it; signup = taken during the signup step. */
  source?: FaceVerificationSource
  /** max cosine(front selfie, profile faces); pass threshold 0.40 (FACE_MATCH_PASS). */
  profileMatch: number | null
  /** min cosine(front, left/right selfie); minimum 0.20 (FACE_SELF_MIN). */
  selfConsistency: number | null
  yawFront?: number | null
  yawLeft?: number | null
  yawRight?: number | null
  frontUrl: string | null
  leftUrl: string | null
  rightUrl: string | null
  /** e.g. 'engine_unavailable', 'no_profile_face'. */
  error: string | null
  decidedAt?: string | null
  createdAt: string
}

export interface FaceVerificationItem extends FaceVerificationAttempt {
  user: {
    id: string
    name: string
    gender: string
    /** Public URL of the user's current main profile photo, null when none. */
    photoUrl: string | null
  }
}

export interface FaceVerificationList {
  items: FaceVerificationItem[]
  total: number
}
