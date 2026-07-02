import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(undefined) // undefined = loading
  const [loading, setLoading] = useState(true)

  async function checkAndLoadAdmin(authUser) {
    if (!authUser) { setAdmin(null); setLoading(false); return }
    const { data } = await supabase
      .from('super_admins')
      .select('id, name, email, is_active')
      .eq('user_id', authUser.id)
      .eq('is_active', true)
      .single()
    if (data) {
      setAdmin({ ...authUser, adminName: data.name })
    } else {
      await supabase.auth.signOut()
      setAdmin(null)
    }
    setLoading(false)
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => checkAndLoadAdmin(data.session?.user ?? null))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      checkAndLoadAdmin(session?.user ?? null)
    })
    return () => subscription.unsubscribe()
  }, [])

  async function signOut() { await supabase.auth.signOut() }

  return (
    <AuthContext.Provider value={{ admin, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be inside AuthProvider')
  return ctx
}
