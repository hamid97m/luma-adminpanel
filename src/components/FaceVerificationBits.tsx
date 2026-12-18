import { useState } from 'react'
import type { FaceVerificationAttempt, FaceVerificationSource, FaceVerificationStatus } from '../types'

/** Mirrors the backend defaults FACE_MATCH_PASS / FACE_SELF_MIN. */
export const FACE_MATCH_PASS = 0.4
export const FACE_SELF_MIN = 0.2

const STATUS_STYLE: Record<FaceVerificationStatus, { label: string; className: string }> = {
  pending_photos: { label: 'Waiting for photos', className: 'bg-sky-100 text-sky-700' },
  review: { label: 'Needs review', className: 'bg-amber-100 text-amber-700' },
  passed: { label: 'Auto-passed', className: 'bg-green-100 text-green-700' },
  approved: { label: 'Approved', className: 'bg-emerald-100 text-emerald-700' },
  rejected: { label: 'Rejected', className: 'bg-red-100 text-red-700' },
}

export function FaceSourceBadge({ source }: { source: FaceVerificationSource | undefined }) {
  if (!source) return null
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
      source === 'signup' ? 'bg-indigo-100 text-indigo-700'
        : source === 'self' ? 'bg-sky-100 text-sky-700'
        : 'bg-slate-100 text-slate-600'
    }`}>
      {source === 'signup' ? 'Signup' : source === 'self' ? 'Self (badge)' : 'Admin'}
    </span>
  )
}

const ERROR_LABELS: Record<string, string> = {
  engine_unavailable: 'Face engine unavailable — no scores computed',
  no_profile_face: 'No face found in the profile photos',
  profile_mismatch: 'Profile photos were clearly a different person: photos removed, user asked to upload their own (selfie kept and compared with the new photo)',
}

export const faceErrorLabel = (code: string) => ERROR_LABELS[code] ?? code

export function FaceStatusBadge({ status }: { status: FaceVerificationStatus }) {
  const s = STATUS_STYLE[status] ?? { label: status, className: 'bg-slate-100 text-slate-600' }
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${s.className}`}>{s.label}</span>
}

function Score({ label, value, threshold }: { label: string; value: number | null; threshold: number }) {
  const color = value == null ? 'text-slate-400' : value >= threshold ? 'text-green-600' : 'text-red-600'
  return (
    <div>
      <div className="text-xs text-slate-400">{label}</div>
      <div className={`text-sm font-medium tabular-nums ${color}`} title={`threshold ${threshold.toFixed(2)}`}>
        {value == null ? '—' : value.toFixed(2)}
        <span className="text-xs font-normal text-slate-400"> / {threshold.toFixed(2)}</span>
      </div>
    </div>
  )
}

const yaw = (v: number | null | undefined) => (v == null ? '—' : v.toFixed(2))

export function FaceScores({ attempt }: { attempt: FaceVerificationAttempt }) {
  const hasYaw = attempt.yawFront != null || attempt.yawLeft != null || attempt.yawRight != null
  return (
    <div className="space-y-1">
      <div className="flex gap-6">
        <Score label="Profile match" value={attempt.profileMatch} threshold={FACE_MATCH_PASS} />
        <Score label="Self consistency" value={attempt.selfConsistency} threshold={FACE_SELF_MIN} />
      </div>
      {hasYaw && (
        <div className="text-xs text-slate-400 tabular-nums">
          Yaw front {yaw(attempt.yawFront)} · left {yaw(attempt.yawLeft)} · right {yaw(attempt.yawRight)}
        </div>
      )}
      {attempt.error && <div className="text-xs text-red-600">{faceErrorLabel(attempt.error)}</div>}
    </div>
  )
}

/** The user's main profile photo; opens full size on click. */
export function ProfilePhoto({ url, size = 'w-24 h-24' }: { url: string | null | undefined; size?: string }) {
  const [failed, setFailed] = useState(false)
  if (!url || failed) {
    return (
      <div className={`${size} shrink-0 rounded-lg bg-slate-100 flex items-center justify-center text-xs text-slate-400`}>
        No photo
      </div>
    )
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className="shrink-0" title="Main profile photo">
      <img src={url} onError={() => setFailed(true)} className={`${size} rounded-lg object-cover`} />
    </a>
  )
}

/** One selfie thumbnail; null URL = deleted by the 7-day cleanup. */
function Selfie({ label, url, size }: { label: string; url: string | null; size: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="shrink-0 text-center">
      {!url || failed ? (
        <div className={`${size} rounded-lg bg-slate-100 flex items-center justify-center text-[10px] leading-tight text-slate-400 p-1`}>
          {url ? 'Failed to load' : 'Deleted after 7 days'}
        </div>
      ) : (
        <a href={url} target="_blank" rel="noreferrer" title={`${label} selfie`}>
          <img src={url} onError={() => setFailed(true)} className={`${size} rounded-lg object-cover`} />
        </a>
      )}
      <div className="text-[11px] text-slate-400 mt-0.5">{label}</div>
    </div>
  )
}

/** Main profile photo | front | left | right, side by side. */
export function FaceImages({ profileUrl, attempt, size = 'w-24 h-24' }: {
  profileUrl: string | null | undefined
  attempt: FaceVerificationAttempt
  size?: string
}) {
  return (
    <div className="flex gap-2">
      <div className="shrink-0 text-center">
        <ProfilePhoto url={profileUrl} size={size} />
        <div className="text-[11px] text-slate-400 mt-0.5">Profile</div>
      </div>
      <Selfie label="Front" url={attempt.frontUrl} size={size} />
      <Selfie label="Left" url={attempt.leftUrl} size={size} />
      <Selfie label="Right" url={attempt.rightUrl} size={size} />
    </div>
  )
}
