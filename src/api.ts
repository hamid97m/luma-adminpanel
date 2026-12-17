import type {
  AskFriendStats, Broadcast, BroadcastFilters, ChatListItem, ChatMessage, ChatTranscript, DeletionReasons, FakeLikerConfig, FakeLikerFake, FakeLikerRun, FakeLikerRunStats, FakeLikerStats, FaceVerificationList, FaceVerificationSource, FaceVerificationStatus,
  GenderFlagItem, GiftBalance, GiftConfig, GiftTransaction, JoinTagList, MessageButton, ModerationConfig, NewSeedUser, Paginated, PhotoCheckItem, PhotoCheckStats, TextCheckField, TextCheckItem, TextCheckStats,
  PurchaseMessageConfig, PurchaseMessageTranslations,
  PremiumConfig, PremiumPlan, PremiumPlanInput, PremiumTransaction,
  ReferralConfig, ReferralStats,
  ReportAiCheckItem, ReportHistoryItem, ReportSummaryItem, ReportUserDetail, SignupFunnel, Stats, SupportMessageItem, SupportTicketDetail,
  SupportTicketItem, UpdateSeedUser, UserDetail, UserLikeItem, UserListItem,
} from './types'
import { compressImage } from './utils/compress'

const BASE = import.meta.env.VITE_API_URL as string
const TOKEN_KEY = 'luma_admin_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}
export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}
export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getToken()
  const res = await fetch(`${BASE}/admin${path}`, {
    ...options,
    headers: {
      // Only advertise a JSON body when one is actually sent — Fastify rejects an
      // empty body with content-type application/json (FST_ERR_CTP_EMPTY_JSON_BODY),
      // which breaks body-less POSTs like the fake-liker run and ban/unban actions.
      ...(options?.body != null ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  })
  if (res.status === 401 && path !== '/auth/login') {
    clearToken()
    window.location.href = '/login'
    throw new Error('unauthorized')
  }
  if (!res.ok) {
    const text = await res.text()
    throw Object.assign(new Error(text), { status: res.status })
  }
  return res.json() as Promise<T>
}

function putWithProgress(url: string, blob: Blob, onProgress?: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url)
    xhr.setRequestHeader('Content-Type', 'image/jpeg')
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve()
      else reject(new Error(`storage_put_failed: ${xhr.status}`))
    }
    xhr.onerror = () => reject(new Error('storage_put_failed'))
    xhr.send(blob)
  })
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  me: () => request<{ adminId: string; username: string }>('/me'),
  stats: () => request<Stats>('/stats'),
  signupFunnel: (days: number) => request<SignupFunnel>(`/signup-funnel?days=${days}`),
  askFriend: (days: number) => request<AskFriendStats>(`/ask-friend?days=${days}`),
  deletionReasons: (days: number) => request<DeletionReasons>(`/deletion-reasons?days=${days}`),
  users: {
    list: (params: { query?: string; status?: string; gender?: string; tag?: string; page?: number }) => {
      const qs = new URLSearchParams()
      if (params.query) qs.set('query', params.query)
      if (params.status) qs.set('status', params.status)
      if (params.gender && params.gender !== 'all') qs.set('gender', params.gender)
      if (params.tag) qs.set('tag', params.tag)
      qs.set('page', String(params.page ?? 1))
      return request<Paginated<UserListItem>>(`/users?${qs}`)
    },
    detail: (id: string) => request<UserDetail>(`/users/${id}`),
    likes: (id: string, dir: 'sent' | 'received', page = 1) =>
      request<Paginated<UserLikeItem>>(`/users/${id}/likes?dir=${dir}&page=${page}`),
    create: (data: NewSeedUser) =>
      request<{ id: string }>('/users', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: UpdateSeedUser) =>
      request<{ ok: boolean }>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    // No body on purpose — request() must not send Content-Type: application/json here.
    remove: (id: string) => request<{ ok: boolean }>(`/users/${id}`, { method: 'DELETE' }),
    ban: (id: string) => request<{ ok: boolean }>(`/users/${id}/ban`, { method: 'POST' }),
    unban: (id: string) => request<{ ok: boolean }>(`/users/${id}/unban`, { method: 'POST' }),
    unsuspend: (id: string) => request<{ ok: boolean }>(`/users/${id}/unsuspend`, { method: 'POST' }),
    // No body on purpose — request() must not send Content-Type: application/json here.
    pause: (id: string) => request<{ ok: boolean }>(`/users/${id}/pause`, { method: 'POST' }),
    unpause: (id: string) => request<{ ok: boolean }>(`/users/${id}/unpause`, { method: 'POST' }),
    // No body on purpose — request() must not send Content-Type: application/json here.
    requireFaceVerification: (id: string) =>
      request<{ ok: boolean }>(`/users/${id}/face-verification`, { method: 'POST' }),
    cancelFaceVerification: (id: string) =>
      request<{ ok: boolean }>(`/users/${id}/face-verification`, { method: 'DELETE' }),
    grantPremium: (id: string, days: number) =>
      request<{ premiumUntil: string }>(`/users/${id}/premium/grant`, {
        method: 'POST', body: JSON.stringify({ days }),
      }),
    revokePremium: (id: string) =>
      request<{ ok: boolean }>(`/users/${id}/premium/revoke`, { method: 'POST' }),
    push: (id: string, input: { title: string; body: string }) =>
      request<{ sent: number; dead: number; failed: number }>(`/users/${id}/push`, {
        method: 'POST', body: JSON.stringify(input),
      }),
    sendMessage: (id: string, input: { kind: 'text' | 'forward'; text?: string; title?: string; link?: string; button?: MessageButton }) =>
      request<{ ok: boolean }>(`/users/${id}/message`, {
        method: 'POST', body: JSON.stringify(input),
      }),
  },
  chats: {
    list: (page = 1, filter?: string) => {
      const qs = new URLSearchParams({ page: String(page) })
      if (filter) qs.set('filter', filter)
      return request<Paginated<ChatListItem>>(`/chats?${qs}`)
    },
    forUser: (userId: string, page = 1, sentOnly = true) => {
      const qs = new URLSearchParams({ page: String(page), userId })
      if (sentOnly) qs.set('sent', '1')
      return request<Paginated<ChatListItem>>(`/chats?${qs}`)
    },
    transcript: (matchId: string, page = 1) =>
      request<ChatTranscript>(`/chats/${matchId}?page=${page}`),
    sendAsFake: (matchId: string, body: string) =>
      request<{ message: ChatMessage }>(`/chats/${matchId}/messages`, {
        method: 'POST', body: JSON.stringify({ body }),
      }),
    unreadCount: () => request<{ count: number }>('/chats/unread-count'),
  },
  reports: {
    list: (params: { status?: string; page?: number }) => {
      const qs = new URLSearchParams()
      if (params.status) qs.set('status', params.status)
      qs.set('page', String(params.page ?? 1))
      return request<Paginated<ReportSummaryItem | ReportHistoryItem>>(`/reports?${qs}`)
    },
    userDetail: (userId: string) => request<ReportUserDetail>(`/reports/user/${userId}`),
    resolve: (userId: string, action: 'ban' | 'dismiss') =>
      request<{ ok: boolean }>(`/reports/user/${userId}/resolve`, {
        method: 'POST', body: JSON.stringify({ action }),
      }),
  },
  reportAiChecks: {
    list: (page = 1) => request<Paginated<ReportAiCheckItem>>(`/report-ai-checks?page=${page}`),
  },
  photoChecks: {
    stats: () => request<PhotoCheckStats>('/photo-checks/stats'),
    list: (params: { verdict?: 'all' | 'approved' | 'rejected'; page?: number }) => {
      const qs = new URLSearchParams()
      if (params.verdict) qs.set('verdict', params.verdict)
      qs.set('page', String(params.page ?? 1))
      return request<Paginated<PhotoCheckItem>>(`/photo-checks?${qs}`)
    },
  },
  faceVerifications: {
    list: (params: {
      status?: FaceVerificationStatus | 'all'
      source?: FaceVerificationSource | 'all'
      limit?: number
      offset?: number
    }) => {
      const qs = new URLSearchParams()
      if (params.status) qs.set('status', params.status)
      if (params.source && params.source !== 'all') qs.set('source', params.source)
      if (params.limit != null) qs.set('limit', String(params.limit))
      if (params.offset != null) qs.set('offset', String(params.offset))
      return request<FaceVerificationList>(`/face-verifications?${qs}`)
    },
    // No body on purpose — request() must not send Content-Type: application/json here.
    approve: (id: string) => request<{ ok: boolean }>(`/face-verifications/${id}/approve`, { method: 'POST' }),
    reject: (id: string) => request<{ ok: boolean }>(`/face-verifications/${id}/reject`, { method: 'POST' }),
  },
  genderFlags: {
    list: (page = 1) => request<Paginated<GenderFlagItem>>(`/gender-flags?page=${page}`),
    count: () => request<{ count: number }>('/gender-flags/count'),
    dismiss: (userId: string) =>
      request<{ ok: boolean }>(`/gender-flags/${userId}/dismiss`, { method: 'POST' }),
    /** Uses the existing admin user update route (PUT /admin/users/:id). */
    changeGender: (userId: string, gender: string) =>
      request<{ ok: boolean; gender: string }>(`/users/${userId}/gender`, { method: 'PUT', body: JSON.stringify({ gender }) }),
  },
  textChecks: {
    stats: () => request<TextCheckStats>('/text-checks/stats'),
    list: (params: {
      verdict?: 'all' | 'approved' | 'rejected'
      field?: 'all' | TextCheckField
      userId?: string
      page?: number
    }) => {
      const qs = new URLSearchParams()
      if (params.verdict) qs.set('verdict', params.verdict)
      if (params.field) qs.set('field', params.field)
      if (params.userId) qs.set('userId', params.userId)
      qs.set('page', String(params.page ?? 1))
      return request<Paginated<TextCheckItem>>(`/text-checks?${qs}`)
    },
  },
  support: {
    list: (params: { status?: string; page?: number }) => {
      const qs = new URLSearchParams()
      if (params.status) qs.set('status', params.status)
      qs.set('page', String(params.page ?? 1))
      return request<Paginated<SupportTicketItem>>(`/support/tickets?${qs}`)
    },
    detail: (id: string) => request<SupportTicketDetail>(`/support/tickets/${id}`),
    reply: (id: string, body: string) =>
      request<{ message: SupportMessageItem }>(`/support/tickets/${id}/reply`, {
        method: 'POST', body: JSON.stringify({ body }),
      }),
    close: (id: string) => request<{ ok: boolean }>(`/support/tickets/${id}/close`, { method: 'POST' }),
    reopen: (id: string) => request<{ ok: boolean }>(`/support/tickets/${id}/reopen`, { method: 'POST' }),
  },
  gifts: {
    config: () => request<GiftConfig>('/gifts/config'),
    updateConfig: (data: Partial<GiftConfig>) =>
      request<GiftConfig>('/gifts/config', { method: 'PUT', body: JSON.stringify(data) }),
    balance: () => request<GiftBalance>('/gifts/balance'),
    transactions: (params: { page?: number; status?: string; context?: string } = {}) => {
      const qs = new URLSearchParams()
      if (params.status && params.status !== 'all') qs.set('status', params.status)
      if (params.context && params.context !== 'all') qs.set('context', params.context)
      qs.set('page', String(params.page ?? 1))
      return request<Paginated<GiftTransaction>>(`/gifts/transactions?${qs}`)
    },
  },
  premium: {
    config: () => request<PremiumConfig>('/premium/config'),
    updateConfig: (data: Partial<PremiumConfig>) =>
      request<PremiumConfig>('/premium/config', { method: 'PUT', body: JSON.stringify(data) }),
    plans: () => request<{ plans: PremiumPlan[] }>('/premium/plans'),
    createPlan: (data: PremiumPlanInput) =>
      request<PremiumPlan>('/premium/plans', { method: 'POST', body: JSON.stringify(data) }),
    updatePlan: (id: string, data: Partial<PremiumPlanInput>) =>
      request<PremiumPlan>(`/premium/plans/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    deletePlan: (id: string) =>
      request<{ ok: boolean }>(`/premium/plans/${id}`, { method: 'DELETE' }),
    transactions: (params: { page?: number; status?: string; source?: string; provider?: string } = {}) => {
      const qs = new URLSearchParams()
      if (params.status && params.status !== 'all') qs.set('status', params.status)
      if (params.source && params.source !== 'all') qs.set('source', params.source)
      if (params.provider && params.provider !== 'all') qs.set('provider', params.provider)
      qs.set('page', String(params.page ?? 1))
      return request<Paginated<PremiumTransaction>>(`/premium/transactions?${qs}`)
    },
  },
  joinTags: {
    list: () => request<JoinTagList>('/join-tags'),
  },
  referrals: {
    config: () => request<ReferralConfig>('/referrals/config'),
    updateConfig: (body: ReferralConfig) =>
      request<ReferralConfig>('/referrals/config', { method: 'PUT', body: JSON.stringify(body) }),
    stats: () => request<ReferralStats>('/referrals/stats'),
  },
  fakeLiker: {
    config: () => request<FakeLikerConfig>('/fake-liker/config'),
    updateConfig: (data: Partial<FakeLikerConfig>) =>
      request<FakeLikerConfig>('/fake-liker/config', { method: 'PUT', body: JSON.stringify(data) }),
    stats: () => request<FakeLikerStats>('/fake-liker/stats'),
    run: () => request<{ ok: true; stats: FakeLikerRunStats }>('/fake-liker/run', { method: 'POST' }),
    runs: (page = 1) => request<Paginated<FakeLikerRun>>(`/fake-liker/runs?page=${page}`),
    fakes: (page = 1) => request<Paginated<FakeLikerFake>>(`/fake-liker/fakes?page=${page}`),
  },
  moderation: {
    config: () => request<ModerationConfig>('/moderation/config'),
    updateConfig: (data: Partial<ModerationConfig>) =>
      request<ModerationConfig>('/moderation/config', { method: 'PUT', body: JSON.stringify(data) }),
  },
  broadcasts: {
    preview: (filters: BroadcastFilters, channel: 'bot' | 'push' = 'bot') =>
      request<{ count: number }>('/broadcasts/preview', {
        method: 'POST', body: JSON.stringify({ filters, channel }),
      }),
    create: (input: {
      kind: 'text' | 'forward'
      channel?: 'bot' | 'push'
      title?: string
      filters: BroadcastFilters
      message?: string
      link?: string
      button?: MessageButton
    }) =>
      request<{ broadcast: Broadcast }>('/broadcasts', {
        method: 'POST', body: JSON.stringify(input),
      }),
    list: () => request<{ items: Broadcast[] }>('/broadcasts'),
    get: (id: string) => request<{ broadcast: Broadcast }>(`/broadcasts/${id}`),
    purchaseMessage: {
      get: () => request<{ config: PurchaseMessageConfig }>('/broadcasts/purchase-message'),
      save: (input: {
        enabled: boolean
        kind: 'text' | 'forward'
        message?: string
        link?: string
        button?: MessageButton
        translations?: PurchaseMessageTranslations
      }) =>
        request<{ config: PurchaseMessageConfig }>('/broadcasts/purchase-message', {
          method: 'PUT', body: JSON.stringify(input),
        }),
    },
  },
  uploads: {
    getImageUrl: (contentType: string) =>
      request<{ uploadUrl: string; publicUrl: string }>('/uploads/image-url', {
        method: 'POST',
        body: JSON.stringify({ contentType }),
      }),
    upload: async (
      file: File,
      opts: { maxDim?: number; quality?: number } = {},
      onProgress?: (pct: number) => void,
    ): Promise<string> => {
      const blob = await compressImage(file, opts)
      const { uploadUrl, publicUrl } = await api.uploads.getImageUrl('image/jpeg')
      await putWithProgress(uploadUrl, blob, onProgress)
      return publicUrl
    },
  },
}
