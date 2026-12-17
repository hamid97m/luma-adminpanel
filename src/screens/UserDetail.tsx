import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../api'
import type { UserDetail as UserDetailType } from '../types'
import { PageLoader } from '../components/Loading'
import { countryName } from '../utils/geo'
import { timeAgo } from '../utils/timeAgo'
import { deletionReasonLabel } from '../utils/deletionReasons'
import DevicesCard from '../components/DevicesCard'
import SendPushCard from '../components/SendPushCard'
import UserChatsCard from '../components/UserChatsCard'
import { isSuspended } from '../utils/reportAi'
import UserLikesCard from '../components/UserLikesCard'
import UserTextChecksCard from '../components/UserTextChecksCard'
import GenderFlagActions from '../components/GenderFlagActions'
import { genderLabel } from '../utils/genderFlags'
import { FaceImages, FaceScores, FaceSourceBadge, FaceStatusBadge } from '../components/FaceVerificationBits'
import { MessageButtonEditor, buildButton, emptyButtonDraft, type ButtonDraft } from '../components/MessageButtonEditor'

const BOT_STATUS_LABEL: Record<string, string> = {
  active: '✅ Active',
  blocked: '⛔ Blocked the bot',
  deactivated: '🗑 Deleted Telegram account',
  not_started: '— Never started the bot',
  unknown: 'Not checked yet',
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <div className="text-xs text-slate-400">{label}</div>
      <div className="text-sm text-slate-800">{value ?? '—'}</div>
    </div>
  )
}

export default function UserDetail() {
  const { id } = useParams<{ id: string }>()
  const [data, setData] = useState<UserDetailType | null>(null)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [grantDays, setGrantDays] = useState('30')
  const [msgMode, setMsgMode] = useState<'text' | 'forward'>('text')
  const [msgText, setMsgText] = useState('')
  const [msgLink, setMsgLink] = useState('')
  const [msgTitle, setMsgTitle] = useState('')
  const [msgButton, setMsgButton] = useState<ButtonDraft>(emptyButtonDraft)
  const [sending, setSending] = useState(false)
  const [msgResult, setMsgResult] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(() => {
    if (!id) return
    api.users.detail(id).then(setData).catch(() => setError('Failed to load user'))
  }, [id])

  useEffect(load, [load])

  async function toggleBan() {
    if (!data || !id) return
    const banned = Boolean(data.user.bannedAt)
    const verb = banned ? 'Unban' : 'Ban'
    if (!window.confirm(`${verb} ${data.user.name}?`)) return
    setActionError('')
    setBusy(true)
    try {
      await (banned ? api.users.unban(id) : api.users.ban(id))
      load()
    } catch {
      setActionError(`${verb} failed`)
    } finally {
      setBusy(false)
    }
  }

  async function liftSuspension() {
    if (!data || !id) return
    if (!window.confirm(`Lift the suspension of ${data.user.name}?`)) return
    setActionError('')
    setBusy(true)
    try {
      await api.users.unsuspend(id)
      load()
    } catch {
      setActionError('Lift suspension failed')
    } finally {
      setBusy(false)
    }
  }

  async function togglePause() {
    if (!data || !id) return
    const paused = Boolean(data.user.pausedAt)
    const verb = paused ? 'Resume' : 'Pause'
    if (!window.confirm(`${verb} ${data.user.name}?`)) return
    setActionError('')
    setBusy(true)
    try {
      await (paused ? api.users.unpause(id) : api.users.pause(id))
      load()
    } catch {
      setActionError(`${verb} failed`)
    } finally {
      setBusy(false)
    }
  }

  async function toggleFaceRequirement() {
    if (!data || !id) return
    const required = Boolean(data.faceVerificationRequiredAt)
    const ok = window.confirm(required
      ? `Cancel the face verification requirement for ${data.user.name}? They are unblocked right away.`
      : `Require face verification from ${data.user.name}?\n\nThey will be blocked from using the app until they take three live selfies that match their profile photos (or you approve the attempt). They get a bot message / push about it.`)
    if (!ok) return
    setActionError('')
    setBusy(true)
    try {
      await (required ? api.users.cancelFaceVerification(id) : api.users.requireFaceVerification(id))
      load()
    } catch {
      setActionError(required ? 'Cancel requirement failed' : 'Require face verification failed')
    } finally {
      setBusy(false)
    }
  }

  async function grant() {
    if (!id) return
    const days = Number(grantDays)
    if (!Number.isInteger(days) || days < 1) return
    setActionError(''); setBusy(true)
    try { await api.users.grantPremium(id, days); load() }
    catch { setActionError('Grant failed') }
    finally { setBusy(false) }
  }

  async function revoke() {
    if (!id || !window.confirm(`Revoke premium for ${data?.user.name}?`)) return
    setActionError(''); setBusy(true)
    try { await api.users.revokePremium(id); load() }
    catch { setActionError('Revoke failed') }
    finally { setBusy(false) }
  }

  async function sendMessage() {
    if (!id) return
    const text = msgText.trim()
    const link = msgLink.trim()
    if (msgMode === 'text' ? !text : !link) return
    setMsgResult(null); setSending(true)
    try {
      if (msgMode === 'forward') {
        await api.users.sendMessage(id, { kind: 'forward', link })
        setMsgLink('')
        setMsgResult({ ok: true, text: 'Message forwarded.' })
      } else {
        await api.users.sendMessage(id, { kind: 'text', text, title: msgTitle.trim() || undefined, button: buildButton(msgButton) })
        setMsgText('')
        setMsgTitle('')
        setMsgButton(emptyButtonDraft)
        setMsgResult({ ok: true, text: 'Message sent.' })
      }
    } catch (e: any) {
      const code = String(e?.message ?? '')
      const friendly =
        code.includes('user_blocked_bot') ? 'User has blocked the bot — message not delivered.'
        : code.includes('not_messageable') ? "This user can't receive bot messages."
        : code.includes('message_too_long') ? 'Message is too long (max 4096 characters).'
        : code.includes('invalid_link') ? 'That doesn’t look like a valid t.me message link.'
        : code.includes('send_failed') ? 'Send failed — the bot may not have access to that channel.'
        : 'Failed to send message.'
      setMsgResult({ ok: false, text: friendly })
    } finally {
      setSending(false)
    }
  }

  if (error) return <p className="text-red-600">{error}</p>
  if (!data) return <PageLoader />

  const { user, counts } = data
  const suspended = isSuspended(user.suspendedUntil)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">
          {user.name || '(deleted)'}{' '}
          {user.accountStatus !== 'active' && !user.deletedAt && (
            <span className="text-sm text-sky-600 font-normal">· preparing</span>
          )}
          {user.bannedAt && <span className="text-sm text-red-600 font-normal">· banned</span>}
          {user.pausedAt && <span className="text-sm text-amber-600 font-normal">· paused (photo)</span>}
          {suspended && (
            <span className="text-sm text-amber-600 font-normal">
              · suspended until {new Date(user.suspendedUntil!).toLocaleString()}
            </span>
          )}
          {user.isSeed && <span className="text-sm text-amber-600 font-normal">· seed</span>}
          {user.deletedAt && <span className="text-sm text-slate-500 font-normal">· deleted</span>}
        </h1>
        <div className="flex gap-2">
          {suspended && (
            <button
              onClick={liftSuspension}
              disabled={busy}
              className="rounded-lg px-4 py-2 text-sm text-white bg-emerald-600 disabled:opacity-50"
            >
              Lift suspension
            </button>
          )}
          <button
            onClick={togglePause}
            disabled={busy}
            className={`rounded-lg px-4 py-2 text-sm text-white disabled:opacity-50 ${user.pausedAt ? 'bg-emerald-600' : 'bg-amber-600'}`}
          >
            {user.pausedAt ? 'Resume' : 'Pause (new photo)'}
          </button>
          <button
            onClick={toggleBan}
            disabled={busy}
            className={`rounded-lg px-4 py-2 text-sm text-white disabled:opacity-50 ${user.bannedAt ? 'bg-emerald-600' : 'bg-red-600'}`}
          >
            {user.bannedAt ? 'Unban' : 'Ban'}
          </button>
        </div>
      </div>

      {actionError && <p className="text-sm text-red-600">{actionError}</p>}

      {data.genderFlag && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2">
          <h2 className="text-sm font-medium text-amber-800">Possible wrong gender</h2>
          <p className="text-sm text-amber-900">
            Selected <span className="font-medium">{genderLabel(user.gender)}</span>
            {' · '}AI photo guess <span className="font-medium">{genderLabel(data.genderFlag.photoGender)}</span>
            {' · '}AI name guess <span className="font-medium">{genderLabel(data.genderFlag.nameGender)}</span>
            <span className="text-xs text-amber-700"> · checked {timeAgo(data.genderFlag.checkedAt)}</span>
          </p>
          <p className="text-xs text-amber-700">AI hint only — nothing happens automatically.</p>
          <GenderFlagActions userId={user.id} gender={user.gender} onDone={load} />
        </div>
      )}

      {(data.deletionReasons ?? []).length > 0 && (
        <div className="bg-white rounded-xl shadow-sm p-4 space-y-2">
          <h2 className="text-sm font-medium text-slate-600">Deletion reason</h2>
          <ul className="divide-y divide-slate-100">
            {data.deletionReasons.map((r, i) => (
              <li key={i} className="py-1.5 text-sm">
                <span className="text-slate-400 text-xs mr-2">{new Date(r.createdAt).toLocaleString()}</span>
                <span className={r.reason === null ? 'text-slate-500 italic' : 'text-slate-800'}>
                  {deletionReasonLabel(r.reason)}
                </span>
                {r.note && <p className="text-slate-600 whitespace-pre-wrap break-words">“{r.note}”</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {user.photos.length > 0 && (
        <div className="flex gap-3 flex-wrap">
          {user.photos.map((url) => (
            <img key={url} src={url} className="w-28 h-28 rounded-xl object-cover" />
          ))}
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm p-4 grid grid-cols-2 md:grid-cols-4 gap-4">
        <Field label="Telegram ID" value={user.telegramId} />
        <Field label="Email" value={user.email} />
        <Field label="Sign-in" value={user.signInMethods.join(', ') || null} />
        <Field label="Username" value={user.username} />
        <Field label="Age" value={user.age || null} />
        <Field label="Gender" value={user.gender} />
        <Field label="Looking for" value={user.lookingFor} />
        <Field label="Location (typed)" value={user.location} />
        <Field label="City (resolved)" value={user.geoCity} />
        <Field label="Country (resolved)" value={countryName(user.geoCountry)} />
        <Field label="Joined" value={new Date(user.createdAt).toLocaleString()} />
        <Field label="Joined from" value={user.joinTag ?? (user.referredBy ? 'Invited by a friend' : 'Unknown')} />
        <Field
          label="Bot"
          value={
            <span>
              {BOT_STATUS_LABEL[user.botStatus ?? 'unknown']}
              {user.botStatusAt && <span className="text-xs text-slate-400"> · since {timeAgo(user.botStatusAt)}</span>}
            </span>
          }
        />
        <Field
          label="Last active"
          value={user.lastActive && (
            <span title={new Date(user.lastActive).toLocaleString()}>
              {timeAgo(user.lastActive)}{' '}
              <span className="text-xs text-slate-400">· {new Date(user.lastActive).toLocaleString()}</span>
            </span>
          )}
        />
        <Field label="Bio" value={user.bio} />
        <Field label="Interests" value={user.interests.join(', ') || null} />
        <Field label="Icebreaker" value={user.icebreakerPrompt ? `${user.icebreakerPrompt} — ${user.icebreakerAnswer ?? ''}` : null} />
        <Field label="Bot PMs allowed" value={user.allowsWriteToPm === null ? '—' : String(user.allowsWriteToPm)} />
      </div>

      <div className="bg-white rounded-xl shadow-sm p-4 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-sm font-medium text-slate-600">Face verification</h2>
          <button
            onClick={toggleFaceRequirement}
            disabled={busy}
            className={`rounded-lg px-4 py-2 text-sm text-white disabled:opacity-50 ${data.faceVerificationRequiredAt ? 'bg-emerald-600' : 'bg-amber-600'}`}
          >
            {data.faceVerificationRequiredAt ? 'Cancel requirement' : 'Require face verification'}
          </button>
        </div>
        <p className="text-sm text-slate-800">
          {data.faceVerificationRequiredAt ? (
            <span className="text-amber-700">
              Required since {new Date(data.faceVerificationRequiredAt).toLocaleString()} — user is blocked until they pass
            </span>
          ) : data.faceVerifiedAt ? (
            <span className="text-green-700">Verified at {new Date(data.faceVerifiedAt).toLocaleString()}</span>
          ) : (
            <span className="text-slate-500">Not required · never verified</span>
          )}
          {data.faceVerificationRequiredAt && data.faceVerifiedAt && (
            <span className="text-xs text-slate-400"> · last verified {new Date(data.faceVerifiedAt).toLocaleString()}</span>
          )}
        </p>
        {data.faceVerificationLatest && (
          <div className="flex flex-col md:flex-row md:items-center gap-4 rounded-lg border border-slate-100 p-3">
            <FaceImages profileUrl={user.photos[0]} attempt={data.faceVerificationLatest} size="w-20 h-20" />
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                Latest attempt · {new Date(data.faceVerificationLatest.createdAt).toLocaleString()}
                <FaceStatusBadge status={data.faceVerificationLatest.status} />
                <FaceSourceBadge source={data.faceVerificationLatest.source} />
              </div>
              <FaceScores attempt={data.faceVerificationLatest} />
            </div>
          </div>
        )}
        <p className="text-xs text-slate-400">Selfies are kept privately for 7 days, then deleted automatically. Review attempts in Face checks.</p>
      </div>

      <UserTextChecksCard userId={user.id} />

      <DevicesCard devices={data.devices ?? []} />

      <div className="bg-white rounded-xl shadow-sm p-4 space-y-3">
        <h2 className="text-sm font-medium text-slate-600">Premium</h2>
        <p className="text-sm text-slate-800">
          {user.premiumUntil && new Date(user.premiumUntil) > new Date()
            ? <>Active until <span className="font-medium">{new Date(user.premiumUntil).toLocaleString()}</span></>
            : 'Not premium'}
        </p>
        <div className="flex items-center gap-2">
          <input
            type="number" min={1} value={grantDays}
            onChange={(e) => setGrantDays(e.target.value)}
            className="w-24 border border-slate-300 rounded-lg px-3 py-2 bg-white text-sm"
          />
          <button
            onClick={grant} disabled={busy || !grantDays}
            className="bg-slate-900 text-white rounded-lg px-4 py-2 text-sm disabled:opacity-50"
          >
            Grant days
          </button>
          {user.premiumUntil && (
            <button
              onClick={revoke} disabled={busy}
              className="bg-red-600 text-white rounded-lg px-4 py-2 text-sm disabled:opacity-50"
            >
              Revoke
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-4 space-y-3">
        <h2 className="text-sm font-medium text-slate-600">Send message</h2>
        <p className="text-xs text-slate-400">
          Sends a push notification if the user has a push device, otherwise a Telegram bot DM.
        </p>
        <div className="inline-flex rounded-lg border border-slate-300 p-0.5 text-sm">
          {(['text', 'forward'] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={`rounded-md px-3 py-1 ${msgMode === m ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
              onClick={() => { setMsgMode(m); setMsgResult(null) }}
            >
              {m === 'text' ? 'Write a message' : 'Forward from channel'}
            </button>
          ))}
        </div>
        {msgMode === 'text' ? (
          <>
            <input
              value={msgTitle}
              onChange={(e) => setMsgTitle(e.target.value)}
              maxLength={100}
              placeholder="Push title (optional)"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-sm"
            />
            <textarea
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              maxLength={4096}
              rows={3}
              placeholder="Message to send via the bot…"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-sm"
            />
            <MessageButtonEditor draft={msgButton} onChange={setMsgButton} />
          </>
        ) : (
          <div className="space-y-1">
            <input
              value={msgLink}
              onChange={(e) => setMsgLink(e.target.value)}
              placeholder="https://t.me/yourchannel/123"
              className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-sm"
            />
            <p className="text-xs text-slate-400">
              Paste a link to a channel message (open the message → Copy Link). The bot must be an
              admin/member of that channel. The user sees a “Forwarded from …” header.
            </p>
          </div>
        )}
        <div className="flex items-center gap-3">
          <button
            onClick={sendMessage}
            disabled={sending || (msgMode === 'text' ? !msgText.trim() : !msgLink.trim())}
            className="bg-slate-900 text-white rounded-lg px-4 py-2 text-sm disabled:opacity-50"
          >
            {sending ? 'Sending…' : msgMode === 'forward' ? 'Forward message' : 'Send message'}
          </button>
          {msgMode === 'text' && <span className="text-xs text-slate-400">{msgText.length}/4096</span>}
          {msgResult && (
            <span className={`text-sm ${msgResult.ok ? 'text-green-600' : 'text-red-600'}`}>
              {msgResult.text}
            </span>
          )}
        </div>
      </div>

      {(data.devices ?? []).some((d) => d.hasPush) && id && <SendPushCard userId={id} />}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-sm p-4 text-center">
          <div className="text-2xl font-semibold">{counts.swipesGiven}</div>
          <div className="text-xs text-slate-500">swipes given</div>
        </div>
        <div className="bg-white rounded-xl shadow-sm p-4 text-center">
          <div className="text-2xl font-semibold">{counts.likesReceived}</div>
          <div className="text-xs text-slate-500">likes received</div>
        </div>
        <div className="bg-white rounded-xl shadow-sm p-4 text-center">
          <div className="text-2xl font-semibold">{counts.matches}</div>
          <div className="text-xs text-slate-500">matches</div>
        </div>
        <div className="bg-white rounded-xl shadow-sm p-4 text-center">
          <div className="text-2xl font-semibold">{counts.messagesSent}</div>
          <div className="text-xs text-slate-500">messages sent</div>
        </div>
      </div>

      <UserChatsCard userId={user.id} />

      <UserLikesCard userId={user.id} />
    </div>
  )
}
