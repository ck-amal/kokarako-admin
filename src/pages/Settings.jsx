import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

function SettingRow({ label, description, children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-4 py-5 border-b border-slate-700 last:border-0">
      <div className="sm:w-64 shrink-0">
        <p className="text-sm font-medium text-slate-200">{label}</p>
        <p className="text-xs text-slate-500 mt-0.5 leading-snug">{description}</p>
      </div>
      <div className="flex-1">{children}</div>
    </div>
  )
}

export default function Settings() {
  const [trialDays,    setTrialDays]    = useState('')
  const [saving,       setSaving]       = useState(false)
  const [saveMsg,      setSaveMsg]      = useState('')
  const [loading,      setLoading]      = useState(true)
  const [error,        setError]        = useState('')

  useEffect(() => {
    supabase.from('app_settings').select('key, value')
      .then(({ data, error: err }) => {
        if (err) { setError(err.message); setLoading(false); return }
        const byKey = Object.fromEntries((data || []).map(r => [r.key, r.value]))
        setTrialDays(byKey.free_trial_days ?? '90')
        setLoading(false)
      })
  }, [])

  async function handleSave(e) {
    e.preventDefault()
    const days = parseInt(trialDays, 10)
    if (isNaN(days) || days < 0) { setError('Enter a valid number of days (0 or more)'); return }
    setSaving(true); setError(''); setSaveMsg('')

    const upserts = [
      { key: 'free_trial_days', value: String(days), description: 'Number of days of free trial granted to every new organisation. Set to 0 to disable.' },
    ]
    const { error: err } = await supabase.from('app_settings').upsert(upserts, { onConflict: 'key' })
    setSaving(false)
    if (err) { setError(err.message); return }
    setSaveMsg('Settings saved.')
    setTimeout(() => setSaveMsg(''), 3000)
  }

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-100">Settings</h1>
        <p className="text-sm text-slate-400 mt-1">Global configuration for the Kokarako platform.</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 rounded-full border-4 border-blue-500 border-t-transparent animate-spin" />
        </div>
      ) : (
        <form onSubmit={handleSave}>
          <div className="bg-slate-800 rounded-xl border border-slate-700 px-6">
            <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider pt-5 pb-3 border-b border-slate-700">
              Free Trial
            </h2>

            <SettingRow
              label="Trial period (days)"
              description="How many days every new organisation gets free access after signup. Set to 0 to disable the trial."
            >
              <div className="flex items-center gap-3">
                <input
                  type="number" min="0" max="365" step="1"
                  value={trialDays} onChange={e => setTrialDays(e.target.value)}
                  className="w-28 rounded-lg bg-slate-900 border border-slate-600 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-sm text-slate-400">days</span>
              </div>
              {trialDays === '0' || trialDays === '' ? (
                <p className="text-xs text-slate-500 mt-2">Trial disabled — new orgs start on their chosen plan immediately.</p>
              ) : (
                <p className="text-xs text-slate-400 mt-2">
                  New organisations will get <span className="font-semibold text-slate-200">{trialDays} days</span> free before needing to subscribe.
                  The Razorpay first-charge date is also delayed by this many days.
                </p>
              )}
            </SettingRow>
          </div>

          {error   && <p className="mt-4 text-sm text-red-400 bg-red-900/30 border border-red-800 rounded-lg px-4 py-2">{error}</p>}
          {saveMsg && <p className="mt-4 text-sm text-green-400 bg-green-900/30 border border-green-800 rounded-lg px-4 py-2">✓ {saveMsg}</p>}

          <div className="mt-5 flex justify-end">
            <button type="submit" disabled={saving}
              className="rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-5 py-2 text-sm font-semibold text-white transition">
              {saving ? 'Saving…' : 'Save settings'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
