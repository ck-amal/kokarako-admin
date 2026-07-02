import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

// ─── Shared helpers ──────────────────────────────────────────────────────────

function PlanBadge({ plan }) {
  const colors = {
    free: 'bg-slate-600 text-slate-300',
    basic: 'bg-blue-900 text-blue-300',
    pro: 'bg-purple-900 text-purple-300',
    enterprise: 'bg-yellow-900 text-yellow-300',
  }
  return (
    <span
      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${colors[plan] || colors.free}`}
    >
      {plan}
    </span>
  )
}

function StatusDot({ status }) {
  const colors = {
    active: 'bg-green-500',
    suspended: 'bg-red-500',
    cancelled: 'bg-slate-500',
  }
  return (
    <span
      className={`inline-block h-2 w-2 rounded-full ${colors[status] || 'bg-slate-500'}`}
    />
  )
}

// ─── Utility ─────────────────────────────────────────────────────────────────

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} minute${mins > 1 ? 's' : ''} ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days > 1 ? 's' : ''} ago`
}

function formatAction(action) {
  const map = {
    plan_changed: 'Plan changed',
    service_status_changed: 'Service status changed',
    login: 'Admin login',
  }
  return map[action] || action
}

function formatNum(n) {
  return (n ?? 0).toLocaleString('en-IN')
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function SummaryCard({ label, value, colorClass, icon }) {
  return (
    <div className="bg-slate-800 rounded-xl p-5 border border-slate-700 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-slate-400 text-sm">{label}</span>
        <span className={`text-xl ${colorClass}`}>{icon}</span>
      </div>
      <span className="text-2xl font-bold text-slate-100">{formatNum(value)}</span>
    </div>
  )
}

const PLAN_ORDER = ['free', 'basic', 'pro', 'enterprise']

const PLAN_BAR_COLORS = {
  free: 'bg-slate-500',
  basic: 'bg-blue-600',
  pro: 'bg-purple-600',
  enterprise: 'bg-yellow-500',
}

function PlanDistribution({ planCounts, totalOrgs }) {
  return (
    <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
      <h2 className="text-base font-semibold text-slate-100 mb-4">Plan Distribution</h2>
      <div className="flex flex-col gap-3">
        {PLAN_ORDER.map((plan) => {
          const count = planCounts[plan] ?? 0
          const pct = totalOrgs > 0 ? Math.round((count / totalOrgs) * 100) : 0
          return (
            <div key={plan} className="flex items-center gap-3">
              <span className="w-20 text-xs text-slate-400 capitalize">{plan}</span>
              <div className="flex-1 bg-slate-700 rounded-full h-2.5 overflow-hidden">
                <div
                  className={`h-2.5 rounded-full ${PLAN_BAR_COLORS[plan]}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="w-32 text-xs text-slate-400 text-right">
                {count} org{count !== 1 ? 's' : ''} ({pct}%)
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function RecentActivity({ logs }) {
  return (
    <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
      <h2 className="text-base font-semibold text-slate-100 mb-4">Recent Admin Activity</h2>
      {logs.length === 0 ? (
        <p className="text-slate-500 text-sm">No recent activity.</p>
      ) : (
        <ul className="divide-y divide-slate-700">
          {logs.map((log) => (
            <li key={log.id} className="py-3 flex flex-col gap-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-100 text-sm font-medium">
                  {formatAction(log.action)}
                </span>
                <span className="text-slate-500 text-xs whitespace-nowrap">
                  {timeAgo(log.created_at)}
                </span>
              </div>
              {log.organizations?.name && (
                <span className="text-slate-400 text-xs">{log.organizations.name}</span>
              )}
              {log.details && (
                <span className="text-slate-500 text-xs truncate max-w-prose">
                  {typeof log.details === 'string'
                    ? log.details
                    : JSON.stringify(log.details)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function NewThisMonth({ orgs }) {
  const navigate = useNavigate()
  return (
    <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
      <div className="flex items-center gap-3 mb-4">
        <h2 className="text-base font-semibold text-slate-100">New This Month</h2>
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-900 text-blue-300">
          {orgs.length}
        </span>
      </div>
      {orgs.length === 0 ? (
        <p className="text-slate-500 text-sm">No new organizations this month.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700">
                {['Name', 'Created', 'Plan', 'Users', 'Farms'].map((h) => (
                  <th
                    key={h}
                    className="pb-2 text-left text-xs font-medium text-slate-400 pr-4 last:pr-0"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {orgs.map((org) => (
                <tr
                  key={org.id}
                  className="hover:bg-slate-700/40 cursor-pointer transition-colors"
                  onClick={() => navigate(`/organizations/${org.id}`)}
                >
                  <td className="py-2.5 pr-4 font-medium text-slate-100">{org.name}</td>
                  <td className="py-2.5 pr-4 text-slate-400">
                    {new Date(org.created_at).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </td>
                  <td className="py-2.5 pr-4">
                    <PlanBadge plan={org.subscription_plan} />
                  </td>
                  <td className="py-2.5 pr-4 text-slate-300">{org.user_count ?? 0}</td>
                  <td className="py-2.5 text-slate-300">{org.farm_count ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Dashboard() {
  const [orgs, setOrgs] = useState([])
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    async function fetchData() {
      setLoading(true)
      setError(null)

      const [orgsRes, logsRes] = await Promise.all([
        supabase.rpc('admin_get_organizations'),
        supabase
          .from('admin_activity_log')
          .select('*, organizations(name)')
          .order('created_at', { ascending: false })
          .limit(10),
      ])

      if (orgsRes.error) {
        setError(orgsRes.error.message)
      } else {
        setOrgs(orgsRes.data ?? [])
      }

      if (!logsRes.error) {
        setLogs(logsRes.data ?? [])
      }

      setLoading(false)
    }

    fetchData()
  }, [])

  // ── Computed stats ────────────────────────────────────────────────────────

  const totalOrgs = orgs.length
  const activeOrgs = orgs.filter((o) => o.service_status === 'active').length
  const suspendedOrgs = orgs.filter((o) => o.service_status === 'suspended').length
  const totalUsers = orgs.reduce((sum, o) => sum + (o.user_count ?? 0), 0)
  const totalFarms = orgs.reduce((sum, o) => sum + (o.farm_count ?? 0), 0)
  const totalLiveChicks = orgs.reduce((sum, o) => sum + (o.live_chicks ?? 0), 0)

  const planCounts = orgs.reduce(
    (acc, o) => {
      const plan = o.subscription_plan || 'free'
      acc[plan] = (acc[plan] ?? 0) + 1
      return acc
    },
    { free: 0, basic: 0, pro: 0, enterprise: 0 },
  )

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  const newThisMonth = orgs.filter((o) => new Date(o.created_at) > thirtyDaysAgo)

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <span className="text-slate-400 text-sm animate-pulse">Loading dashboard…</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="bg-red-900/40 border border-red-700 rounded-xl p-6 text-red-300 max-w-md text-sm">
          <p className="font-semibold mb-1">Failed to load dashboard</p>
          <p>{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-900 p-6 space-y-6">
      {/* Page title */}
      <h1 className="text-2xl font-bold text-slate-100">Dashboard</h1>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <SummaryCard
          label="Total Orgs"
          value={totalOrgs}
          colorClass="text-slate-400"
          icon="🏢"
        />
        <SummaryCard
          label="Active Orgs"
          value={activeOrgs}
          colorClass="text-green-400"
          icon="✅"
        />
        <SummaryCard
          label="Suspended"
          value={suspendedOrgs}
          colorClass="text-red-400"
          icon="🚫"
        />
        <SummaryCard
          label="Total Users"
          value={totalUsers}
          colorClass="text-blue-400"
          icon="👤"
        />
        <SummaryCard
          label="Total Farms"
          value={totalFarms}
          colorClass="text-amber-400"
          icon="🌾"
        />
        <SummaryCard
          label="Live Chicks"
          value={totalLiveChicks}
          colorClass="text-green-400"
          icon="🐣"
        />
      </div>

      {/* Plan distribution */}
      <PlanDistribution planCounts={planCounts} totalOrgs={totalOrgs} />

      {/* Recent activity + New this month side by side on large screens */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <RecentActivity logs={logs} />
        <NewThisMonth orgs={newThisMonth} />
      </div>
    </div>
  )
}
