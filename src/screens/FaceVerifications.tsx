import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import type { FaceVerificationItem, FaceVerificationSource, FaceVerificationStatus } from '../types'
import Pagination from '../components/Pagination'
import { Skeleton } from '../components/Loading'
import { FaceImages, FaceScores, FaceSourceBadge, FaceStatusBadge } from '../components/FaceVerificationBits'
import { genderLabel } from '../utils/genderFlags'

type Tab = FaceVerificationStatus | 'all'

const TABS: { value: Tab; label: string }[] = [
  { value: 'review', label: 'Review' },
  { value: 'pending_photos', label: 'Waiting for photos' },
  { value: 'passed', label: 'Passed' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
]

type SourceFilter = FaceVerificationSource | 'all'

const PAGE_SIZE = 20

function SignupToggle() {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    api.moderation.config()
      .then((c) => setEnabled(c.faceVerifySignup ?? true))
      .catch(() => setErr('Failed to load setting'))
  }, [])

  async function toggle() {
    if (enabled == null) return
    const next = !enabled
    setSaving(true); setErr('')
    try {
      const cfg = await api.moderation.updateConfig({ faceVerifySignup: next })
      setEnabled(cfg.faceVerifySignup ?? next)
    } catch {
      setErr('Save failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-sm p-4 flex items-center justify-between gap-4">
      <div>
        <div className="text-sm font-medium text-slate-800">Face check at signup</div>
        <div className="text-xs text-slate-500">
          New users take the three selfies as a signup step, before choosing their profile photo.
        </div>
        {err && <div className="text-xs text-red-600 mt-1">{err}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(enabled)}
        onClick={toggle}
        disabled={enabled == null || saving}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
          enabled ? 'bg-emerald-600' : 'bg-slate-300'
        }`}
      >
        <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
          enabled ? 'translate-x-5' : 'translate-x-0.5'
        }`} />
      </button>
    </div>
  )
}

export default function FaceVerifications() {
  const [tab, setTab] = useState<Tab>('review')
  const [source, setSource] = useState<SourceFilter>('all')
  const [page, setPage] = useState(1)
  const [items, setItems] = useState<FaceVerificationItem[] | null>(null)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setItems(null)
    setError('')
    api.faceVerifications.list({ status: tab, source, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE })
      .then((d) => { if (!cancelled) { setItems(d.items); setTotal(d.total) } })
      .catch(() => { if (!cancelled) setError('Failed to load face checks') })
    return () => { cancelled = true }
  }, [tab, source, page, reloadKey])

  async function decide(item: FaceVerificationItem, action: 'approve' | 'reject') {
    if (action === 'reject' && !window.confirm(
      item.source !== 'admin'
        ? `Reject the ${item.source === 'self' ? 'voluntary' : 'signup'} face check of ${item.user.name || 'this user'}? They will be blocked until they retake the face check.`
        : `Reject the face check of ${item.user.name || 'this user'}? They stay blocked and are asked to retake the selfies.`,
    )) return
    setActionError('')
    setBusyId(item.id)
    try {
      await (action === 'approve' ? api.faceVerifications.approve(item.id) : api.faceVerifications.reject(item.id))
      if (tab === 'review') {
        // Optimistic: the item leaves the review queue.
        setItems((cur) => cur?.filter((i) => i.id !== item.id) ?? cur)
        setTotal((t) => Math.max(0, t - 1))
      } else {
        setReloadKey((k) => k + 1)
      }
    } catch {
      setActionError(`${action === 'approve' ? 'Approve' : 'Reject'} failed`)
    } finally {
      setBusyId(null)
    }
  }

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Face checks{items ? <span className="text-slate-400 font-normal"> · {total}</span> : null}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          New users at signup, and users you required to verify their face, take three live selfies (front, left,
          right). A clear match with their profile photos passes automatically; everything else waits here.
          Signup selfies taken before any profile photo show as “Waiting for photos”.
        </p>
        <p className="text-sm text-amber-700 mt-1">
          Selfies are kept privately for 7 days, then deleted automatically.
        </p>
      </div>

      <SignupToggle />

      <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-sm">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            className={`rounded-md px-3 py-1 ${tab === t.value ? 'bg-slate-900 text-white' : 'text-slate-600'}`}
            onClick={() => { setTab(t.value); setPage(1) }}
          >
            {t.label}
          </button>
        ))}
      </div>
        <select
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          value={source}
          onChange={(e) => { setSource(e.target.value as SourceFilter); setPage(1) }}
        >
          <option value="all">All sources</option>
          <option value="signup">Signup</option>
          <option value="admin">Admin-required</option>
          <option value="self">Self (badge)</option>
        </select>
      </div>

      {error && <p className="text-red-600">{error}</p>}
      {actionError && <p className="text-sm text-red-600">{actionError}</p>}

      {!error && (
        <div className="bg-white rounded-xl shadow-sm divide-y divide-slate-100">
          {!items && Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="p-4 flex gap-4">
              {Array.from({ length: 4 }).map((_, j) => <Skeleton key={j} className="w-24 h-24 rounded-lg" />)}
              <div className="flex-1 space-y-2"><Skeleton className="h-3 w-1/4" /><Skeleton className="h-3 w-1/2" /></div>
            </div>
          ))}
          {items?.map((v) => (
            <div key={v.id} className="p-4 flex flex-col md:flex-row md:items-center gap-4">
              <FaceImages profileUrl={v.user.photoUrl} attempt={v} />
              <div className="md:w-44 shrink-0 space-y-1">
                <Link to={`/users/${v.user.id}`} className="block text-sm font-medium text-slate-800 truncate hover:underline" dir="auto">
                  {v.user.name || '(no name)'}
                </Link>
                <div className="text-xs text-slate-500">{genderLabel(v.user.gender)}</div>
                <div className="flex flex-wrap gap-1">
                  <FaceStatusBadge status={v.status} />
                  <FaceSourceBadge source={v.source} />
                </div>
                <div className="text-xs text-slate-400">{new Date(v.createdAt).toLocaleString()}</div>
              </div>
              <div className="flex-1">
                <FaceScores attempt={v} />
              </div>
              {v.status === 'review' && (
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => decide(v, 'approve')}
                    disabled={busyId === v.id}
                    className="rounded-lg px-4 py-2 text-sm text-white bg-emerald-600 disabled:opacity-50"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => decide(v, 'reject')}
                    disabled={busyId === v.id}
                    className="rounded-lg px-4 py-2 text-sm text-white bg-red-600 disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
          {items && items.length === 0 && (
            <div className="p-6 text-center text-sm text-slate-400">
              {tab === 'review' ? 'Nothing to review.' : 'No face checks.'}
            </div>
          )}
        </div>
      )}

      {items && <Pagination page={page} pageCount={pageCount} onPage={setPage} />}
    </div>
  )
}
