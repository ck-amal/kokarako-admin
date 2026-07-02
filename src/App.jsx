import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import Sidebar from './components/Sidebar'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Organizations from './pages/Organizations'
import OrgDetail from './pages/OrgDetail'
import Plans from './pages/Plans'
import ActivityLog from './pages/ActivityLog'

function ProtectedRoute({ children }) {
  const { admin, loading } = useAuth()
  const location = useLocation()
  if (loading) return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center">
      <div className="h-8 w-8 rounded-full border-4 border-blue-500 border-t-transparent animate-spin" />
    </div>
  )
  if (!admin) return <Navigate to="/login" state={{ from: location }} replace />
  return children
}

function AdminLayout({ children }) {
  return (
    <div className="flex min-h-screen bg-slate-900">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <main className="flex-1 p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}

function P({ children }) {
  return <ProtectedRoute><AdminLayout>{children}</AdminLayout></ProtectedRoute>
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<P><Dashboard /></P>} />
        <Route path="/organizations" element={<P><Organizations /></P>} />
        <Route path="/organizations/:id" element={<P><OrgDetail /></P>} />
        <Route path="/plans" element={<P><Plans /></P>} />
        <Route path="/activity"  element={<P><ActivityLog /></P>} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
