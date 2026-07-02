import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'

// ─── Helpers ──────────────────────────────────────────────────────────────────
function limitLabel(v) {
  return v == null ? 'Unlimited' : v
}

function fmtPrice(v, suffix = '/mo') {
  const n = Number(v ?? 0)
  return `$${Number.isInteger(n) ? n : n.toFixed(2)}${suffix}`
}

// Blank → null (unlimited); otherwise an integer.
function toIntOrNull(v) {
  if (v === '' || v === null || v === undefined) return null
  const n = Number(v)
  return Number.isNaN(n) ? null : Math.trunc(n)
}

// Blank → fallback; otherwise Number().
function toNum(v, fallback = 0) {
  if (v === '' || v === null || v === undefined) return fallback
  const n = Number(v)
  return Number.isNaN(n) ? fallback : n
}

// ─── Badge ────────────────────────────────────────────────────────────────────
function PlanBadge({ plan }) {
  const colors = {
    free: 'bg-slate-600 text-slate-300',
    basic: 'bg-blue-900 text-blue-300',
    pro: 'bg-purple-900 text-purple-300',
    enterprise: 'bg-yellow-900 text-yellow-300',
  }
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${colors[plan] || colors.free}`}>
      {plan}
    </span>
  )
}

// ─── Toggle switch ────────────────────────────────────────────────────────────
function Toggle({ on, busy, onClick, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      title={title}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
        on ? 'bg-green-600' : 'bg-slate-600'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          on ? 'translate-x-4' : 'translate-x-0.5'
        }`}
      />
    </button>
  )
}

// ─── Modal shell ──────────────────────────────────────────────────────────────
function ModalBackdrop({ children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div onClick={e => e.stopPropagation()}>{children}</div>
    </div>
  )
}

// ─── Create / Edit modal ──────────────────────────────────────────────────────
function PlanFormModal({ plan, onClose, onDone }) {
  const isEdit = !!plan
  const [form, setForm] = useState(() => ({
    key: plan?.key ?? '',
    name: plan?.name ?? '',
    max_farms: plan?.max_farms ?? '',
    max_users: plan?.max_users ?? '',
    price_monthly: plan?.price_monthly ?? '',
    price_yearly: plan?.price_yearly ?? '',
    trial_period_days: plan?.trial_period_days ?? 0,
    razorpay_plan_id_monthly: plan?.razorpay_plan_id_monthly ?? '',
    razorpay_plan_id_yearly:  plan?.razorpay_plan_id_yearly ?? '',
    description: plan?.description ?? '',
    is_active: plan?.is_active ?? true,
    sort_order: plan?.sort_order ?? 0,
  }))
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  function set(field, value) {
    setForm(f => ({ ...f, [field]: value }))
  }

  async function save() {
    setErr('')
    if (!isEdit && !form.key.trim()) { setErr('Key is required.'); return }
    if (!form.name.trim()) { setErr('Name is required.'); return }

    setSaving(true)
    const payload = {
      name: form.name.trim(),
      max_farms: toIntOrNull(form.max_farms),
      max_users: toIntOrNull(form.max_users),
      price_monthly: toNum(form.price_monthly, 0),
      price_yearly: toNum(form.price_yearly, 0),
      trial_period_days: Math.max(0, toIntOrNull(form.trial_period_days) ?? 0),
      razorpay_plan_id_monthly: form.razorpay_plan_id_monthly?.trim() || null,
      razorpay_plan_id_yearly:  form.razorpay_plan_id_yearly?.trim() || null,
      description: form.description.trim() || null,
      is_active: !!form.is_active,
      sort_order: toIntOrNull(form.sort_order) ?? 0,
    }

    let error
    if (isEdit) {
      // key is immutable on edit — not included in the update payload.
      payload.updated_at = new Date().toISOString()
      ;({ error } = await supabase.from('plans').update(payload).eq('id', plan.id))
    } else {
      payload.key = form.key.trim()
      ;({ error } = await supabase.from('plans').insert(payload))
    }

    setSaving(false)
    if (error) { setErr(error.message); return }
    onDone()
  }

  const inputCls =
    'w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500'

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-semibold text-slate-100 mb-1">{isEdit ? 'Edit Plan' : 'New Plan'}</h3>
        <p className="text-sm text-slate-400 mb-5">
          {isEdit ? 'Update this subscription plan.' : 'Create a new subscription plan.'}
        </p>

        <div className="space-y-4">
          {/* Key + Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Key <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={form.key}
                onChange={e => set('key', e.target.value)}
                disabled={isEdit}
                placeholder="e.g. starter"
                className={`${inputCls} ${isEdit ? 'opacity-60 cursor-not-allowed' : ''}`}
              />
              <p className="text-[11px] text-slate-500 mt-1">
                {isEdit ? 'Key cannot be changed.' : 'Stable identifier, e.g. free, basic, pro.'}
              </p>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Name <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={form.name}
                onChange={e => set('name', e.target.value)}
                placeholder="e.g. Starter"
                className={inputCls}
              />
            </div>
          </div>

          {/* Max farms + Max users */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Max farms</label>
              <input
                type="number"
                min="0"
                value={form.max_farms ?? ''}
                onChange={e => set('max_farms', e.target.value)}
                placeholder="Unlimited"
                className={inputCls}
              />
              <p className="text-[11px] text-slate-500 mt-1">Leave blank for unlimited.</p>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Max users</label>
              <input
                type="number"
                min="0"
                value={form.max_users ?? ''}
                onChange={e => set('max_users', e.target.value)}
                placeholder="Unlimited"
                className={inputCls}
              />
              <p className="text-[11px] text-slate-500 mt-1">Leave blank for unlimited.</p>
            </div>
          </div>

          {/* Price + Sort order */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Price (monthly)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">$</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price_monthly ?? ''}
                  onChange={e => set('price_monthly', e.target.value)}
                  placeholder="0"
                  className={`${inputCls} pl-7`}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Price (yearly)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">$</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price_yearly ?? ''}
                  onChange={e => set('price_yearly', e.target.value)}
                  placeholder="0"
                  className={`${inputCls} pl-7`}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Sort order</label>
              <input
                type="number"
                value={form.sort_order ?? ''}
                onChange={e => set('sort_order', e.target.value)}
                placeholder="0"
                className={inputCls}
              />
            </div>
          </div>

          {/* Free trial */}
          <div className="rounded-lg border border-slate-600 bg-slate-700/40 px-4 py-3">
            <p className="text-xs font-semibold text-slate-300 mb-0.5">Free Trial</p>
            <p className="text-[11px] text-slate-500 mb-3">
              Days before the first Razorpay charge. Set to 0 to charge immediately on signup.
            </p>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min="0"
                max="365"
                step="1"
                value={form.trial_period_days}
                onChange={e => set('trial_period_days', e.target.value)}
                className="w-24 bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <span className="text-sm text-slate-400">days</span>
              {Number(form.trial_period_days) > 0 && (
                <span className="text-xs text-green-400 font-medium">
                  ≈ {Math.round(Number(form.trial_period_days) / 30)} month{Math.round(Number(form.trial_period_days) / 30) !== 1 ? 's' : ''} free
                </span>
              )}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={e => set('description', e.target.value)}
              placeholder="Short description shown to customers…"
              className={`${inputCls} resize-none`}
            />
          </div>

          {/* Razorpay plan IDs (for autopay subscriptions) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Razorpay plan id — monthly</label>
              <input
                type="text"
                value={form.razorpay_plan_id_monthly ?? ''}
                onChange={e => set('razorpay_plan_id_monthly', e.target.value)}
                placeholder="plan_XXXXXXXXXXXX"
                className={`${inputCls} font-mono text-xs`}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Razorpay plan id — yearly</label>
              <input
                type="text"
                value={form.razorpay_plan_id_yearly ?? ''}
                onChange={e => set('razorpay_plan_id_yearly', e.target.value)}
                placeholder="plan_XXXXXXXXXXXX"
                className={`${inputCls} font-mono text-xs`}
              />
            </div>
          </div>

          {/* Active */}
          <label className="flex items-center gap-3 cursor-pointer">
            <Toggle on={!!form.is_active} onClick={() => set('is_active', !form.is_active)} />
            <span className="text-sm text-slate-300">{form.is_active ? 'Active' : 'Inactive'}</span>
          </label>
        </div>

        {err && <p className="text-red-400 text-xs mt-4">{err}</p>}

        <div className="flex justify-end gap-3 mt-6">
          <button onClick={onClose} className="px-4 py-2 text-sm text-slate-300 hover:text-slate-100 transition-colors">
            Cancel
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Plan'}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  )
}

// ─── Delete modal ─────────────────────────────────────────────────────────────
function DeletePlanModal({ plan, onClose, onDeleted }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function confirm() {
    setBusy(true)
    setErr('')
    const { error } = await supabase.from('plans').delete().eq('id', plan.id)
    setBusy(false)
    if (error) {
      setErr(
        (error.message || '').includes('PLAN_IN_USE')
          ? 'This plan is in use by organizations — move them first.'
          : error.message || 'Failed to delete plan.',
      )
      return
    }
    onDeleted()
  }

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">Delete Plan</h3>

        <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 mb-5">
          <p className="text-sm text-red-300 font-semibold mb-1">Danger Zone</p>
          <p className="text-xs text-red-400">
            This permanently deletes the <span className="font-semibold">{plan.name}</span> plan
            (<span className="font-mono">{plan.key}</span>). Plans in use by organizations cannot be deleted.
          </p>
        </div>

        {err && <p className="text-red-400 text-xs mb-3">{err}</p>}

        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm text-slate-300 hover:text-slate-100 transition-colors">
            Cancel
          </button>
          <button
            onClick={confirm}
            disabled={busy}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-red-700 hover:bg-red-600 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {busy ? 'Deleting…' : 'Delete Plan'}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function Plans() {
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [togglingId, setTogglingId] = useState(null)

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null) // plan being edited, or null for create
  const [deleting, setDeleting] = useState(null) // plan pending delete

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const { data, error: err } = await supabase.from('plans').select('*').order('sort_order')
    if (err) setError(err.message)
    else setPlans(data || [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function toggleActive(plan) {
    setTogglingId(plan.id)
    const { error: err } = await supabase
      .from('plans')
      .update({ is_active: !plan.is_active, updated_at: new Date().toISOString() })
      .eq('id', plan.id)
    setTogglingId(null)
    if (err) { setError(err.message); return }
    load()
  }

  function openCreate() {
    setEditing(null)
    setShowForm(true)
  }

  function openEdit(plan) {
    setEditing(plan)
    setShowForm(true)
  }

  return (
    <div className="min-h-screen bg-slate-900">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-100">Subscription Plans</h1>
            <p className="text-sm text-slate-400 mt-1">
              Manage the plans organizations can subscribe to
            </p>
          </div>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            New Plan
          </button>
        </div>

        {/* Table */}
        <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="h-8 w-8 rounded-full border-4 border-blue-500 border-t-transparent animate-spin" />
            </div>
          ) : error ? (
            <div className="py-20 text-center">
              <p className="text-red-400 text-sm mb-2">{error}</p>
              <button
                onClick={load}
                className="text-xs text-slate-400 underline hover:text-slate-200"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Sort</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Name</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Key</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Max Farms</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Max Users</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Price</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Trial</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Active</th>
                    <th className="text-right px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50">
                  {plans.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-16 text-center text-slate-500">
                        No plans yet. Create your first plan to get started.
                      </td>
                    </tr>
                  ) : (
                    plans.map(plan => (
                      <tr key={plan.id} className="hover:bg-slate-700/30 transition-colors">
                        <td className="px-4 py-3 text-slate-400">{plan.sort_order}</td>
                        <td className="px-4 py-3">
                          <div className="text-slate-100 font-medium">{plan.name}</div>
                          {plan.description && (
                            <div className="text-xs text-slate-500 mt-0.5 max-w-xs truncate">{plan.description}</div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <PlanBadge plan={plan.key} />
                        </td>
                        <td className="px-4 py-3 text-slate-300">{limitLabel(plan.max_farms)}</td>
                        <td className="px-4 py-3 text-slate-300">{limitLabel(plan.max_users)}</td>
                        <td className="px-4 py-3 text-slate-300 whitespace-nowrap">
                          <div>{fmtPrice(plan.price_monthly)}</div>
                          {Number(plan.price_yearly) > 0 && (
                            <div className="text-xs text-slate-500">{fmtPrice(plan.price_yearly, '/yr')}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {plan.trial_period_days > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-900/50 border border-green-700 text-green-400 text-xs font-medium">
                              🎁 {plan.trial_period_days}d
                            </span>
                          ) : (
                            <span className="text-xs text-slate-600">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Toggle
                              on={plan.is_active}
                              busy={togglingId === plan.id}
                              onClick={() => toggleActive(plan)}
                              title={plan.is_active ? 'Active — click to deactivate' : 'Inactive — click to activate'}
                            />
                            <span className={`text-xs ${plan.is_active ? 'text-green-400' : 'text-slate-500'}`}>
                              {plan.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-3">
                            <button
                              onClick={() => openEdit(plan)}
                              className="text-blue-400 hover:text-blue-300 text-xs font-medium transition-colors"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => setDeleting(plan)}
                              className="text-red-400 hover:text-red-300 text-xs font-medium transition-colors"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {showForm && (
        <PlanFormModal
          plan={editing}
          onClose={() => setShowForm(false)}
          onDone={() => { setShowForm(false); load() }}
        />
      )}
      {deleting && (
        <DeletePlanModal
          plan={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => { setDeleting(null); load() }}
        />
      )}
    </div>
  )
}
