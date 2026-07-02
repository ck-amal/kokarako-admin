import { useState, useEffect, useMemo } from 'react'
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

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmtTimestamp(dateStr) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

const ACTION_LABELS = {
  plan_changed: 'Plan changed',
  service_status_changed: 'Service status changed',
  login: 'Admin login',
}

function humanAction(action) {
  return ACTION_LABELS[action] || (action || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}

function parseDetails(raw) {
  if (!raw) return {}
  if (typeof raw === 'object') return raw
  try { return JSON.parse(raw) } catch { return {} }
}

function summariseDetails(action, details) {
  if (!details || Object.keys(details).length === 0) return '—'
  if (action === 'plan_changed') {
    const from = details.from || details.old_plan || details.previous
    const to = details.to || details.new_plan || details.plan
    if (from && to) return `${capitalize(from)} → ${capitalize(to)}`
  }
  if (action === 'service_status_changed') {
    const status = details.status || details.new_status || details.to
    if (status) return `Status: ${status}`
  }
  // Fallback: join key:value pairs
  return Object.entries(details)
    .slice(0, 3)
    .map(([k, v]) => `${k}: ${v}`)
    .join(' · ')
}

function capitalize(s = '') {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function actionToBadge(action) {
  switch (action) {
    case 'plan_changed':
      return 'bg-blue-900/60 text-blue-300'
    case 'service_status_changed':
      return 'bg-amber-900/60 text-amber-300'
    case 'login':
      return 'bg-slate-700 text-slate-300'
    default:
      return 'bg-slate-700 text-slate-400'
  }
}

// ─── CSV Export ───────────────────────────────────────────────────────────────
function exportCSV(logs) {
  const headers = ['Timestamp', 'Admin ID', 'Organization', 'Action', 'Details']
  const rows = logs.map(log => {
    const details = parseDetails(log.details)
    return [
      fmtTimestamp(log.created_at),
      log.admin_user_id || '',
      log.organizations?.name || '',
      humanAction(log.action),
      JSON.stringify(details).replace(/"/g, '""'),
    ].map(v => `"${v}"`)
  })
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `activity-log-${new Date().toISOString().split('T')[0]}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// ─── Filter Pill ──────────────────────────────────────────────────────────────
function Pill({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
        active
          ? 'bg-blue-600 text-white'
          : 'bg-slate-700 text-slate-400 hover:bg-slate-600 hover:text-slate-200'
      }`}
    >
      {children}
    </button>
  )
}

// ─── Expandable Row ───────────────────────────────────────────────────────────
function LogRow({ log }) {
  const [expanded, setExpanded] = useState(false)
  const details = parseDetails(log.details)
  const summary = summariseDetails(log.action, details)

  return (
    <>
      <tr
        onClick={() => setExpanded(v => !v)}
        className="hover:bg-slate-700/50 transition-colors cursor-pointer"
      >
        <td className="px-4 py-3 text-slate-400 text-xs whitespace-nowrap">
          {fmtTimestamp(log.created_at)}
        </td>
        <td className="px-4 py-3 text-slate-300 text-xs font-mono">
          {log.admin_user_id
            ? <span title={log.admin_user_id}>{log.admin_user_id.slice(0, 8)}…</span>
            : '—'}
        </td>
        <td className="px-4 py-3 text-slate-200 text-sm">
          {log.organizations?.name || <span className="text-slate-500">—</span>}
        </td>
        <td className="px-4 py-3">
          <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${actionToBadge(log.action)}`}>
            {humanAction(log.action)}
          </span>
        </td>
        <td className="px-4 py-3 text-slate-400 text-sm">
          <div className="flex items-center gap-2">
            <span>{summary}</span>
            <svg
              className={`w-3 h-3 text-slate-500 flex-shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
              fill="none" viewBox="0 0 24 24" stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </td>
      </tr>
      {expanded && (
        <tr className="bg-slate-900/60">
          <td colSpan={5} className="px-4 pb-3 pt-0">
            <pre className="bg-slate-900 text-green-400 text-xs p-3 rounded-lg overflow-x-auto whitespace-pre-wrap break-all">
              {JSON.stringify(details, null, 2)}
            </pre>
          </td>
        </tr>
      )}
    </>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────
const ACTION_FILTERS = [
  { value: 'all',                    label: 'All' },
  { value: 'plan_changed',           label: 'Plan Changes' },
  { value: 'service_status_changed', label: 'Status Changes' },
  { value: 'login',                  label: 'Logins' },
]

export default function ActivityLog() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionFilter, setActionFilter] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    async function load() {
      setLoading(true)
      setError('')
      const { data, error: err } = await supabase
        .from('admin_activity_log')
        .select('*, organizations(name)')
        .order('created_at', { ascending: false })
        .limit(200)
      if (err) {
        setError(err.message)
      } else {
        setLogs(data || [])
      }
      setLoading(false)
    }
    load()
  }, [])

  const filtered = useMemo(() => {
    let result = logs
    if (actionFilter !== 'all') {
      result = result.filter(l => l.action === actionFilter)
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      result = result.filter(l =>
        (l.organizations?.name || '').toLowerCase().includes(q)
      )
    }
    return result
  }, [logs, actionFilter, search])

  return (
    <div className="min-h-screen bg-slate-900">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-100">Activity Log</h1>
            <p className="text-sm text-slate-400 mt-1">
              Last 200 actions across all organizations
            </p>
          </div>
          <button
            onClick={() => exportCSV(filtered)}
            disabled={filtered.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-100 text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export CSV
          </button>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          {/* Search */}
          <div className="relative flex-1 max-w-xs">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by organization…"
              className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Action filter pills */}
          <div className="flex items-center gap-2 flex-wrap">
            {ACTION_FILTERS.map(f => (
              <Pill
                key={f.value}
                active={actionFilter === f.value}
                onClick={() => setActionFilter(f.value)}
              >
                {f.label}
              </Pill>
            ))}
          </div>

          {/* Result count */}
          {!loading && (
            <span className="text-xs text-slate-500 whitespace-nowrap ml-auto">
              {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
            </span>
          )}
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
                onClick={() => window.location.reload()}
                className="text-xs text-slate-400 underline hover:text-slate-200"
              >
                Reload page
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700">
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider whitespace-nowrap">Timestamp</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider whitespace-nowrap">Admin</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Organization</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Action</th>
                    <th className="text-left px-4 py-3 text-xs text-slate-400 uppercase tracking-wider">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-16 text-center text-slate-500">
                        {search || actionFilter !== 'all'
                          ? 'No matching entries found.'
                          : 'No activity logged yet.'}
                      </td>
                    </tr>
                  ) : (
                    filtered.map(log => <LogRow key={log.id} log={log} />)
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer count */}
        {!loading && !error && filtered.length > 0 && (
          <p className="text-xs text-slate-500 text-center pb-4">
            Showing {filtered.length} of up to 200 most recent entries
          </p>
        )}
      </div>
    </div>
  )
}
