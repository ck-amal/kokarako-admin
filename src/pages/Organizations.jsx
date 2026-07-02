import { useEffect, useState, useMemo } from 'react'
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

// ─── Constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE = 20

const PLAN_OPTIONS = ['all', 'free', 'basic', 'pro', 'enterprise']
const STATUS_OPTIONS = ['all', 'active', 'suspended', 'cancelled']

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'most_farms', label: 'Most farms' },
  { value: 'most_users', label: 'Most users' },
  { value: 'most_chicks', label: 'Most live chicks' },
]

// ─── Filter pill ─────────────────────────────────────────────────────────────

function Pill({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1 rounded-full text-xs font-medium capitalize transition-colors ${
        active
          ? 'bg-blue-600 text-white'
          : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
      }`}
    >
      {children}
    </button>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Organizations() {
  const navigate = useNavigate()

  // ── Data state ────────────────────────────────────────────────────────────
  const [orgs, setOrgs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // ── Filter / sort state ───────────────────────────────────────────────────
  const [search, setSearch] = useState('')
  const [planFilter, setPlanFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortBy, setSortBy] = useState('newest')
  const [page, setPage] = useState(1)

  // ── Fetch ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    async function fetchOrgs() {
      setLoading(true)
      setError(null)
      const { data, error: err } = await supabase.rpc('admin_get_organizations')
      if (err) {
        setError(err.message)
      } else {
        setOrgs(data ?? [])
      }
      setLoading(false)
    }
    fetchOrgs()
  }, [])

  // Reset to page 1 whenever filters change
  useEffect(() => {
    setPage(1)
  }, [search, planFilter, statusFilter, sortBy])

  // ── Derived data ─────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let result = [...orgs]

    // Search
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(
        (o) =>
          o.name?.toLowerCase().includes(q) ||
          o.business_name?.toLowerCase().includes(q),
      )
    }

    // Plan filter
    if (planFilter !== 'all') {
      result = result.filter((o) => o.subscription_plan === planFilter)
    }

    // Status filter
    if (statusFilter !== 'all') {
      result = result.filter((o) => o.service_status === statusFilter)
    }

    // Sort
    result.sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return new Date(b.created_at) - new Date(a.created_at)
        case 'oldest':
          return new Date(a.created_at) - new Date(b.created_at)
        case 'most_farms':
          return (b.farm_count ?? 0) - (a.farm_count ?? 0)
        case 'most_users':
          return (b.user_count ?? 0) - (a.user_count ?? 0)
        case 'most_chicks':
          return (b.live_chicks ?? 0) - (a.live_chicks ?? 0)
        default:
          return 0
      }
    })

    return result
  }, [orgs, search, planFilter, statusFilter, sortBy])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageStart = (safePage - 1) * PAGE_SIZE
  const pageEnd = Math.min(pageStart + PAGE_SIZE, filtered.length)
  const pageItems = filtered.slice(pageStart, pageEnd)

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-slate-900 p-6 space-y-5">
      {/* Page title */}
      <h1 className="text-2xl font-bold text-slate-100">Organizations</h1>

      {/* Filter bar */}
      <div className="bg-slate-800 rounded-xl p-4 border border-slate-700 space-y-4">
        {/* Search */}
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by organization or business name…"
          className="w-full bg-slate-700 border border-slate-600 rounded-lg px-4 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
        />

        {/* Plan pills + Status pills + Sort in one row on md+ */}
        <div className="flex flex-wrap items-center gap-4">
          {/* Plan pills */}
          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="text-xs text-slate-500 mr-1">Plan:</span>
            {PLAN_OPTIONS.map((p) => (
              <Pill key={p} active={planFilter === p} onClick={() => setPlanFilter(p)}>
                {p === 'all' ? 'All' : p}
              </Pill>
            ))}
          </div>

          {/* Status pills */}
          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="text-xs text-slate-500 mr-1">Status:</span>
            {STATUS_OPTIONS.map((s) => (
              <Pill key={s} active={statusFilter === s} onClick={() => setStatusFilter(s)}>
                {s === 'all' ? 'All' : s}
              </Pill>
            ))}
          </div>

          {/* Sort */}
          <div className="flex items-center gap-2 ml-auto">
            <span className="text-xs text-slate-500">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-slate-700 border border-slate-600 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Loading / error */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <span className="text-slate-400 text-sm animate-pulse">Loading organizations…</span>
        </div>
      )}

      {error && (
        <div className="bg-red-900/40 border border-red-700 rounded-xl p-5 text-red-300 text-sm">
          <p className="font-semibold mb-1">Failed to load organizations</p>
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && (
        <>
          {/* Table */}
          <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-700/50 border-b border-slate-700">
                  <tr>
                    {[
                      'Organization',
                      'Users',
                      'Farms',
                      'Active Batches',
                      'Live Chicks',
                      'Plan',
                      'Status',
                      'Action',
                    ].map((h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wide whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/50">
                  {pageItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-10 text-center text-slate-500 text-sm"
                      >
                        No organizations match your filters.
                      </td>
                    </tr>
                  ) : (
                    pageItems.map((org) => (
                      <tr
                        key={org.id}
                        className="hover:bg-slate-700/50 cursor-pointer transition-colors"
                        onClick={() => navigate(`/organizations/${org.id}`)}
                      >
                        {/* Organization */}
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-100 leading-tight">
                            {org.name}
                          </p>
                          {org.business_name && (
                            <p className="text-xs text-slate-400 mt-0.5">
                              {org.business_name}
                            </p>
                          )}
                        </td>

                        {/* Users */}
                        <td className="px-4 py-3 text-slate-300 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <svg
                              className="h-3.5 w-3.5 text-slate-500"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={2}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6 5.87v-2a4 4 0 00-2-3.46M15 7a4 4 0 11-8 0 4 4 0 018 0zm6 3a3 3 0 11-6 0 3 3 0 016 0zM3 10a3 3 0 116 0 3 3 0 01-6 0z"
                              />
                            </svg>
                            {org.user_count ?? 0}
                          </span>
                        </td>

                        {/* Farms */}
                        <td className="px-4 py-3 text-slate-300">{org.farm_count ?? 0}</td>

                        {/* Active Batches */}
                        <td className="px-4 py-3 text-slate-300">
                          {org.active_batch_count ?? 0}
                        </td>

                        {/* Live Chicks */}
                        <td className="px-4 py-3 text-slate-300 whitespace-nowrap">
                          {(org.live_chicks ?? 0).toLocaleString('en-IN')}
                        </td>

                        {/* Plan */}
                        <td className="px-4 py-3">
                          <PlanBadge plan={org.subscription_plan} />
                        </td>

                        {/* Status */}
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1.5">
                            <StatusDot status={org.service_status} />
                            <span className="capitalize text-slate-300 text-xs">
                              {org.service_status}
                            </span>
                          </span>
                        </td>

                        {/* Action */}
                        <td
                          className="px-4 py-3"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/organizations/${org.id}`)
                          }}
                        >
                          <button className="text-blue-400 hover:text-blue-300 text-xs font-medium transition-colors">
                            View
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between gap-4 px-1">
            <span className="text-slate-400 text-sm">
              {filtered.length === 0
                ? 'No organizations found'
                : `Showing ${pageStart + 1}–${pageEnd} of ${filtered.length} organization${filtered.length !== 1 ? 's' : ''}`}
            </span>

            <div className="flex items-center gap-2">
              <button
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-700 text-slate-300 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                ← Prev
              </button>
              <span className="text-slate-400 text-xs">
                {safePage} / {totalPages}
              </span>
              <button
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-700 text-slate-300 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next →
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
