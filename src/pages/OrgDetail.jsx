import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

// ─── Badge helpers ────────────────────────────────────────────────────────────
function PlanBadge({ plan }) {
  const colors = {
    free: 'bg-slate-600 text-slate-300',
    basic: 'bg-blue-900 text-blue-300',
    pro: 'bg-purple-900 text-purple-300',
    enterprise: 'bg-yellow-900 text-yellow-300',
  }
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${colors[plan] || colors.free}`}>
      {plan}
    </span>
  )
}

function StatusBadge({ status }) {
  const styles = {
    active: 'bg-green-900 text-green-300',
    suspended: 'bg-red-900 text-red-300',
    cancelled: 'bg-slate-700 text-slate-400',
  }
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${styles[status] || styles.active}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${status === 'active' ? 'bg-green-400' : status === 'suspended' ? 'bg-red-400' : 'bg-slate-400'}`} />
      {status}
    </span>
  )
}

// ─── Plan helpers (plans are loaded from the DB `plans` table) ─────────────────
function fmtPrice(v) {
  const n = Number(v ?? 0)
  return `$${Number.isInteger(n) ? n : n.toFixed(2)}/mo`
}

// "Up to N farms · M users" — shows "Unlimited" when a limit is NULL.
function planLimitText(p) {
  const farms = p.max_farms == null
    ? 'Unlimited farms'
    : `Up to ${p.max_farms} farm${p.max_farms === 1 ? '' : 's'}`
  const users = p.max_users == null
    ? 'unlimited users'
    : `${p.max_users} user${p.max_users === 1 ? '' : 's'}`
  return `${farms} · ${users}`
}

// ─── Shared helpers ───────────────────────────────────────────────────────────
function fmt(dateStr) {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function fmtTime(dateStr) {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
}

function initials(name = '') {
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?'
}

const AVATAR_COLORS = [
  'bg-blue-700', 'bg-purple-700', 'bg-green-700', 'bg-amber-700',
  'bg-pink-700', 'bg-teal-700', 'bg-rose-700', 'bg-indigo-700',
]
function avatarColor(str = '') {
  let h = 0
  for (let i = 0; i < str.length; i++) h = str.charCodeAt(i) + ((h << 5) - h)
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length]
}

// ─── Reusable UI ──────────────────────────────────────────────────────────────
function SectionTitle({ children }) {
  return <h2 className="text-lg font-semibold text-slate-100 mb-4">{children}</h2>
}

function Card({ children, className = '' }) {
  return (
    <div className={`bg-slate-800 rounded-xl border border-slate-700 ${className}`}>
      {children}
    </div>
  )
}

function StatCard({ label, value, sub }) {
  return (
    <Card className="p-5 flex flex-col gap-1">
      <span className="text-xs text-slate-400 uppercase tracking-wider">{label}</span>
      <span className="text-2xl font-bold text-slate-100">{value ?? '—'}</span>
      {sub && <span className="text-xs text-slate-500">{sub}</span>}
    </Card>
  )
}

function Spinner() {
  return (
    <div className="h-8 w-8 rounded-full border-4 border-blue-500 border-t-transparent animate-spin mx-auto" />
  )
}

function ModalBackdrop({ children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div onClick={e => e.stopPropagation()}>{children}</div>
    </div>
  )
}

// ─── Modals ───────────────────────────────────────────────────────────────────

function ChangePlanModal({ current, orgId, plans, onClose, onDone }) {
  const [selected, setSelected] = useState(current)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  async function confirm() {
    setSaving(true)
    setErr('')
    const { error } = await supabase.rpc('admin_update_plan', {
      p_org_id: orgId,
      p_plan: selected,
      p_reason: reason || null,
    })
    setSaving(false)
    if (error) { setErr(error.message); return }
    onDone()
  }

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <h3 className="text-lg font-semibold text-slate-100 mb-1">Change Plan</h3>
        <p className="text-sm text-slate-400 mb-5">Select the new plan for this organization.</p>

        <div className="space-y-2 mb-5">
          {plans.length === 0 && (
            <p className="text-sm text-slate-500">No plans available.</p>
          )}
          {plans.map((p) => (
            <label
              key={p.key}
              className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                selected === p.key
                  ? 'border-blue-500 bg-blue-900/30'
                  : 'border-slate-600 hover:border-slate-500'
              }`}
            >
              <input
                type="radio"
                name="plan"
                value={p.key}
                checked={selected === p.key}
                onChange={() => setSelected(p.key)}
                className="accent-blue-500"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <PlanBadge plan={p.key} />
                  <span className="text-sm text-slate-100">{p.name}</span>
                  <span className="text-sm text-slate-400">{fmtPrice(p.price_monthly)}</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{planLimitText(p)}</p>
              </div>
            </label>
          ))}
        </div>

        <div className="mb-5">
          <label className="block text-xs text-slate-400 mb-1">Reason (optional)</label>
          <textarea
            rows={2}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="e.g. Upgraded after trial ended"
            className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-none"
          />
        </div>

        {err && <p className="text-red-400 text-xs mb-3">{err}</p>}

        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm text-slate-300 hover:text-slate-100 transition-colors">
            Cancel
          </button>
          <button
            onClick={confirm}
            disabled={saving || selected === current}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? 'Saving…' : 'Confirm Change'}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  )
}

const SUSPEND_REASONS = [
  'Payment overdue',
  'Terms violation',
  "At owner's request",
  'Other',
]

function SuspendModal({ orgId, onClose, onDone }) {
  const [reason, setReason] = useState(SUSPEND_REASONS[0])
  const [other, setOther] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  async function confirm() {
    const finalReason = reason === 'Other' ? other.trim() : reason
    if (!finalReason) { setErr('Please provide a reason.'); return }
    setSaving(true)
    setErr('')
    const { error } = await supabase.rpc('admin_update_service_status', {
      p_org_id: orgId,
      p_status: 'suspended',
      p_reason: finalReason,
    })
    setSaving(false)
    if (error) { setErr(error.message); return }
    onDone()
  }

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">Suspend Organization</h3>

        <div className="bg-amber-900/30 border border-amber-700 rounded-lg p-4 mb-5">
          <p className="text-sm text-amber-300 font-semibold mb-1">Warning</p>
          <p className="text-xs text-amber-400">
            Suspending this organization will immediately restrict user access. They will see a suspension notice when logging in.
          </p>
        </div>

        <div className="mb-4">
          <label className="block text-xs text-slate-400 mb-1">Reason for suspension</label>
          <select
            value={reason}
            onChange={e => setReason(e.target.value)}
            className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
          >
            {SUSPEND_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>

        {reason === 'Other' && (
          <div className="mb-4">
            <label className="block text-xs text-slate-400 mb-1">Specify reason</label>
            <input
              type="text"
              value={other}
              onChange={e => setOther(e.target.value)}
              placeholder="Describe the reason…"
              className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
        )}

        {err && <p className="text-red-400 text-xs mb-3">{err}</p>}

        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm text-slate-300 hover:text-slate-100 transition-colors">
            Cancel
          </button>
          <button
            onClick={confirm}
            disabled={saving}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-600 hover:bg-red-500 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? 'Suspending…' : 'Confirm Suspension'}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  )
}

function ReactivateModal({ orgId, onClose, onDone }) {
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  async function confirm() {
    setSaving(true)
    setErr('')
    const { error } = await supabase.rpc('admin_update_service_status', {
      p_org_id: orgId,
      p_status: 'active',
      p_reason: null,
    })
    setSaving(false)
    if (error) { setErr(error.message); return }
    onDone()
  }

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
        <h3 className="text-lg font-semibold text-slate-100 mb-2">Reactivate Organization</h3>
        <p className="text-sm text-slate-400 mb-6">
          This will restore full access for all users in this organization.
        </p>
        {err && <p className="text-red-400 text-xs mb-3">{err}</p>}
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm text-slate-300 hover:text-slate-100 transition-colors">
            Cancel
          </button>
          <button
            onClick={confirm}
            disabled={saving}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-green-600 hover:bg-green-500 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? 'Reactivating…' : 'Reactivate'}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  )
}

function CancelModal({ org, orgId, onClose, onDone }) {
  const [nameInput, setNameInput] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const nameMatches = nameInput.trim() === (org?.name || '').trim()

  async function confirm() {
    if (!nameMatches) return
    setSaving(true)
    setErr('')
    const { error } = await supabase.rpc('admin_update_service_status', {
      p_org_id: orgId,
      p_status: 'cancelled',
      p_reason: reason || null,
    })
    setSaving(false)
    if (error) { setErr(error.message); return }
    onDone()
  }

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">Cancel Organization</h3>

        <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 mb-5">
          <p className="text-sm text-red-300 font-semibold mb-1">Danger Zone</p>
          <p className="text-xs text-red-400">
            This marks the organization as cancelled. All user access will be revoked. Data is retained for 30 days before permanent deletion.
          </p>
        </div>

        <div className="mb-4">
          <label className="block text-xs text-slate-400 mb-1">Reason (optional)</label>
          <textarea
            rows={2}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="e.g. Non-payment, owner requested closure"
            className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-red-500 resize-none"
          />
        </div>

        <div className="mb-5">
          <label className="block text-xs text-slate-400 mb-1">
            Type <span className="text-slate-200 font-mono">"{org?.name}"</span> to confirm
          </label>
          <input
            type="text"
            value={nameInput}
            onChange={e => setNameInput(e.target.value)}
            placeholder="Organization name"
            className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-red-500"
          />
        </div>

        {err && <p className="text-red-400 text-xs mb-3">{err}</p>}

        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm text-slate-300 hover:text-slate-100 transition-colors">
            Cancel
          </button>
          <button
            onClick={confirm}
            disabled={saving || !nameMatches}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-700 hover:bg-red-600 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? 'Cancelling…' : 'Permanently Cancel'}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function OrgDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [org, setOrg] = useState(null)
  const [users, setUsers] = useState([])
  const [farms, setFarms] = useState([])
  const [activeBatches, setActiveBatches] = useState([])
  const [activity, setActivity] = useState([])
  const [stats, setStats] = useState(null)
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [notes, setNotes] = useState('')
  const [notesSaving, setNotesSaving] = useState(false)
  const [notesSaved, setNotesSaved] = useState(false)

  const [showPlanModal, setShowPlanModal] = useState(false)
  const [showSuspendModal, setShowSuspendModal] = useState(false)
  const [showReactivateModal, setShowReactivateModal] = useState(false)
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [serviceDropOpen, setServiceDropOpen] = useState(false)
  const dropRef = useRef(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [orgRes, usersRes, farmsRes, batchesRes, activityRes, allOrgsRes] = await Promise.all([
        supabase.from('organizations').select('*').eq('id', id).single(),
        supabase.rpc('admin_get_org_users', { p_org_id: id }),
        supabase.from('farms').select('*').eq('organization_id', id).order('name'),
        supabase.from('batches').select('*, farms(name)').eq('organization_id', id).eq('status', 'active').order('start_date'),
        supabase.from('admin_activity_log').select('*').eq('organization_id', id).order('created_at', { ascending: false }).limit(20),
        supabase.rpc('admin_get_organizations'),
      ])

      if (orgRes.error) throw orgRes.error
      setOrg(orgRes.data)
      setNotes(orgRes.data?.admin_notes || '')
      setUsers(usersRes.data || [])
      setFarms(farmsRes.data || [])
      setActiveBatches(batchesRes.data || [])
      setActivity(activityRes.data || [])

      if (allOrgsRes.data) {
        const row = allOrgsRes.data.find(r => String(r.id) === String(id))
        setStats(row || null)
      }
    } catch (e) {
      setError(e.message || 'Failed to load organization data.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { loadData() }, [loadData])

  // Load subscription plans once (ordered by sort_order) — drives the plan
  // limit display and the Change Plan modal.
  useEffect(() => {
    let active = true
    supabase.from('plans').select('*').order('sort_order').then(({ data }) => {
      if (active) setPlans(data || [])
    })
    return () => { active = false }
  }, [])

  // Close dropdown on outside click
  useEffect(() => {
    function handle(e) {
      if (dropRef.current && !dropRef.current.contains(e.target)) setServiceDropOpen(false)
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [])

  async function saveNotes() {
    setNotesSaving(true)
    await supabase.rpc('admin_update_notes', { p_org_id: id, p_notes: notes })
    setNotesSaving(false)
    setNotesSaved(true)
    setTimeout(() => setNotesSaved(false), 2000)
  }

  function dayNumber(startDate) {
    const start = new Date(startDate)
    const now = new Date()
    return Math.floor((now - start) / (1000 * 60 * 60 * 24)) + 1
  }

  function dayColor(day) {
    if (day >= 45) return 'text-red-400 font-semibold'
    if (day >= 40) return 'text-amber-400 font-semibold'
    return 'text-green-400 font-semibold'
  }

  const currentPlan = plans.find(p => p.key === org?.subscription_plan) || null
  const maxFarms = currentPlan?.max_farms ?? null   // null = unlimited
  const maxUsers = currentPlan?.max_users ?? null
  const farmCount = farms.length
  const userCount = users.length

  // ── Loading / Error ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <Spinner />
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-400 mb-4">{error}</p>
          <button onClick={loadData} className="px-4 py-2 bg-slate-700 rounded-lg text-slate-100 text-sm hover:bg-slate-600 transition-colors">
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (!org) return null

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-900">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Back */}
        <button
          onClick={() => navigate('/organizations')}
          className="flex items-center gap-2 text-slate-400 hover:text-slate-100 transition-colors text-sm"
        >
          <span>←</span> All Organizations
        </button>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-3xl font-bold text-slate-100">{org.name}</h1>
              <StatusBadge status={org.status} />
              <PlanBadge plan={org.subscription_plan} />
            </div>
            {org.business_name && (
              <p className="text-slate-400 mt-1">{org.business_name}</p>
            )}
            <p className="text-slate-500 text-sm mt-1">Created {fmt(org.created_at)}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPlanModal(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
            >
              Change Plan
            </button>

            <div className="relative" ref={dropRef}>
              <button
                onClick={() => setServiceDropOpen(v => !v)}
                className="flex items-center gap-1.5 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-100 text-sm font-semibold rounded-lg transition-colors"
              >
                Manage Service
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {serviceDropOpen && (
                <div className="absolute right-0 mt-1 w-48 bg-slate-800 border border-slate-700 rounded-lg shadow-xl z-20 overflow-hidden">
                  {org.status !== 'suspended' && (
                    <button
                      onClick={() => { setServiceDropOpen(false); setShowSuspendModal(true) }}
                      className="w-full text-left px-4 py-2.5 text-sm text-amber-300 hover:bg-slate-700 transition-colors"
                    >
                      Suspend
                    </button>
                  )}
                  {org.status !== 'cancelled' && (
                    <button
                      onClick={() => { setServiceDropOpen(false); setShowCancelModal(true) }}
                      className="w-full text-left px-4 py-2.5 text-sm text-red-400 hover:bg-slate-700 transition-colors"
                    >
                      Cancel
                    </button>
                  )}
                  {(org.status === 'suspended' || org.status === 'cancelled') && (
                    <button
                      onClick={() => { setServiceDropOpen(false); setShowReactivateModal(true) }}
                      className="w-full text-left px-4 py-2.5 text-sm text-green-400 hover:bg-slate-700 transition-colors"
                    >
                      Reactivate
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Overview Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <StatCard label="Users" value={userCount} />
          <StatCard label="Farms" value={farmCount} />
          <StatCard label="Active Batches" value={activeBatches.length} />
          <StatCard
            label="Live Chicks"
            value={stats?.live_chicks != null ? stats.live_chicks.toLocaleString() : '—'}
          />
          <StatCard
            label="Total Sold (all time)"
            value={stats?.total_sold != null ? stats.total_sold.toLocaleString() : '—'}
          />
        </div>

        {/* Plan + Service */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          {/* Plan Section */}
          <Card className="p-5">
            <SectionTitle>Plan Details</SectionTitle>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Current plan</span>
                <PlanBadge plan={org.subscription_plan} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-slate-400">Farms used</span>
                  <span className="text-sm text-slate-200 flex items-center gap-1">
                    {farmCount} / {maxFarms == null ? 'Unlimited' : maxFarms}
                    {maxFarms != null && farmCount >= maxFarms && <span title="At limit">⚠️</span>}
                  </span>
                </div>
                <div className="w-full bg-slate-700 rounded-full h-1.5">
                  <div
                    className={`h-1.5 rounded-full transition-all ${maxFarms != null && farmCount >= maxFarms ? 'bg-red-500' : 'bg-blue-500'}`}
                    style={{ width: `${maxFarms == null ? 8 : Math.min(100, (farmCount / maxFarms) * 100)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-slate-400">Users</span>
                  <span className="text-sm text-slate-200 flex items-center gap-1">
                    {userCount} / {maxUsers == null ? 'Unlimited' : maxUsers}
                    {maxUsers != null && userCount >= maxUsers && <span title="At limit">⚠️</span>}
                  </span>
                </div>
                <div className="w-full bg-slate-700 rounded-full h-1.5">
                  <div
                    className={`h-1.5 rounded-full transition-all ${maxUsers != null && userCount >= maxUsers ? 'bg-red-500' : 'bg-purple-500'}`}
                    style={{ width: `${maxUsers == null ? 8 : Math.min(100, (userCount / maxUsers) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Plan changed</span>
                <span className="text-sm text-slate-200">{org.plan_changed_at ? fmt(org.plan_changed_at) : 'Never changed'}</span>
              </div>

              <button
                onClick={() => setShowPlanModal(true)}
                className="w-full mt-1 px-4 py-2 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-600/40 text-blue-300 text-sm font-semibold rounded-lg transition-colors"
              >
                Change Plan
              </button>
            </div>
          </Card>

          {/* Service Section */}
          <Card className="p-5">
            <SectionTitle>Service Status</SectionTitle>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Status</span>
                <StatusBadge status={org.status} />
              </div>

              {org.status_reason && (
                <div className="bg-slate-700/50 rounded-lg px-3 py-2">
                  <p className="text-xs text-slate-400 mb-0.5">Reason</p>
                  <p className="text-sm text-slate-200">{org.status_reason}</p>
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Status changed</span>
                <span className="text-sm text-slate-200">{org.status_changed_at ? fmt(org.status_changed_at) : '—'}</span>
              </div>

              <div className="flex gap-2 pt-1">
                {org.status !== 'suspended' && (
                  <button
                    onClick={() => setShowSuspendModal(true)}
                    className="flex-1 px-3 py-2 bg-amber-900/20 hover:bg-amber-900/40 border border-amber-700/40 text-amber-300 text-sm font-semibold rounded-lg transition-colors"
                  >
                    Suspend
                  </button>
                )}
                {(org.status === 'suspended' || org.status === 'cancelled') && (
                  <button
                    onClick={() => setShowReactivateModal(true)}
                    className="flex-1 px-3 py-2 bg-green-900/20 hover:bg-green-900/40 border border-green-700/40 text-green-300 text-sm font-semibold rounded-lg transition-colors"
                  >
                    Reactivate
                  </button>
                )}
                {org.status !== 'cancelled' && (
                  <button
                    onClick={() => setShowCancelModal(true)}
                    className="flex-1 px-3 py-2 bg-red-900/20 hover:bg-red-900/40 border border-red-700/40 text-red-400 text-sm font-semibold rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* Users Table */}
        <div>
          <SectionTitle>Users ({userCount})</SectionTitle>
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">User</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Email</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Role</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Status</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Joined</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Last sign in</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">No users found</td>
                    </tr>
                  ) : (
                    users.map(u => (
                      <tr key={u.id} className="hover:bg-slate-700/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold text-white ${avatarColor(u.full_name || u.email)}`}>
                              {initials(u.full_name || u.email)}
                            </div>
                            <span className="text-slate-100 font-medium">{u.full_name || '—'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-300">{u.email}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full text-xs bg-slate-700 text-slate-300 capitalize">{u.role || 'member'}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${u.is_active !== false ? 'bg-green-900 text-green-300' : 'bg-slate-700 text-slate-400'}`}>
                            {u.is_active !== false ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-400">{fmt(u.created_at)}</td>
                        <td className="px-4 py-3 text-slate-400">{u.last_sign_in_at ? fmtTime(u.last_sign_in_at) : '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Farms Table */}
        <div>
          <SectionTitle>Farms ({farmCount})</SectionTitle>
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Farm Name</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Location</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Capacity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50">
                  {farms.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-slate-500">No farms found</td>
                    </tr>
                  ) : (
                    farms.map(f => (
                      <tr key={f.id} className="hover:bg-slate-700/30 transition-colors">
                        <td className="px-4 py-3 text-slate-100 font-medium">{f.name}</td>
                        <td className="px-4 py-3 text-slate-400">{f.location || '—'}</td>
                        <td className="px-4 py-3 text-slate-300">{f.capacity ? f.capacity.toLocaleString() : '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Active Batches Table */}
        <div>
          <SectionTitle>Active Batches ({activeBatches.length})</SectionTitle>
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Farm</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Start Date</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Day</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Chick Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50">
                  {activeBatches.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-500">No active batches</td>
                    </tr>
                  ) : (
                    activeBatches.map(b => {
                      const day = dayNumber(b.start_date)
                      return (
                        <tr key={b.id} className="hover:bg-slate-700/30 transition-colors">
                          <td className="px-4 py-3 text-slate-100">{b.farms?.name || '—'}</td>
                          <td className="px-4 py-3 text-slate-400">{fmt(b.start_date)}</td>
                          <td className={`px-4 py-3 ${dayColor(day)}`}>Day {day}</td>
                          <td className="px-4 py-3 text-slate-300">{b.chick_count != null ? b.chick_count.toLocaleString() : '—'}</td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Admin Notes */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-100">Admin Notes</h2>
            {notesSaved && (
              <span className="text-xs text-green-400 flex items-center gap-1">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                Saved
              </span>
            )}
            {notesSaving && <span className="text-xs text-slate-400">Saving…</span>}
          </div>
          <Card className="p-5">
            <textarea
              rows={4}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              onBlur={saveNotes}
              placeholder="Internal notes about this organization…"
              className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-none"
            />
          </Card>
        </div>

        {/* Activity Log */}
        <div>
          <SectionTitle>Recent Activity</SectionTitle>
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Date</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Action</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50">
                  {activity.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-slate-500">No activity recorded</td>
                    </tr>
                  ) : (
                    activity.map(a => {
                      const details = typeof a.details === 'string' ? (() => { try { return JSON.parse(a.details) } catch { return {} } })() : (a.details || {})
                      return (
                        <tr key={a.id} className="hover:bg-slate-700/30 transition-colors">
                          <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{fmtTime(a.created_at)}</td>
                          <td className="px-4 py-3">
                            <span className="text-slate-100 capitalize">{(a.action || '').replace(/_/g, ' ')}</span>
                          </td>
                          <td className="px-4 py-3 text-slate-400 text-xs font-mono">
                            {Object.keys(details).length > 0
                              ? Object.entries(details).map(([k, v]) => `${k}: ${v}`).join(' · ')
                              : '—'}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

      </div>

      {/* Modals */}
      {showPlanModal && (
        <ChangePlanModal
          current={org.subscription_plan}
          orgId={id}
          plans={plans}
          onClose={() => setShowPlanModal(false)}
          onDone={() => { setShowPlanModal(false); loadData() }}
        />
      )}
      {showSuspendModal && (
        <SuspendModal
          orgId={id}
          onClose={() => setShowSuspendModal(false)}
          onDone={() => { setShowSuspendModal(false); loadData() }}
        />
      )}
      {showReactivateModal && (
        <ReactivateModal
          orgId={id}
          onClose={() => setShowReactivateModal(false)}
          onDone={() => { setShowReactivateModal(false); loadData() }}
        />
      )}
      {showCancelModal && (
        <CancelModal
          org={org}
          orgId={id}
          onClose={() => setShowCancelModal(false)}
          onDone={() => { setShowCancelModal(false); loadData() }}
        />
      )}
    </div>
  )
}
