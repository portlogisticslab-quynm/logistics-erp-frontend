import {useCallback, useEffect, useState} from 'react'
import {NavLink, Navigate, Route, Routes, useLocation} from 'react-router-dom'
import {BriefcaseBusiness, FileText, KeyRound, LayoutDashboard, LogOut, ShieldCheck, Users} from 'lucide-react'
import {api, getStoredUser, getToken, signOut, storeUser} from './api'
import {SessionContext} from './auth'
import ChangePassword from './pages/ChangePassword'
import Customers from './pages/Customers'
import Dashboard from './pages/Dashboard'
import ForgotPassword from './pages/ForgotPassword'
import Job360 from './pages/job360/Job360'
import Jobs from './pages/Jobs'
import Login from './pages/Login'
import Quotations from './pages/Quotations'
import ResetPassword from './pages/ResetPassword'
import UsersPage from './pages/Users'
import type {User} from './types'

const LINKS = [
  ['/', 'Dashboard', LayoutDashboard],
  ['/customers', 'Customers', Users],
  ['/quotations', 'Quotations', FileText],
  ['/jobs', 'Jobs', BriefcaseBusiness],
] as const

/** Signed-in user and company: shown from the login cache at once, then refreshed from the API. */
function useCurrentUser() {
  const [user, setUserState] = useState<User | null>(getStoredUser)
  const setUser = useCallback((u: User) => { storeUser(u); setUserState(u) }, [])
  const token = getToken()
  useEffect(() => {
    if (!token) return
    let alive = true
    api<User>('/auth/me').then(u => { if (alive) setUser(u) }).catch(() => { /* 401 handled in api() */ })
    return () => { alive = false }
  }, [token, setUser])
  return {user, setUser}
}

function Shell() {
  const loc = useLocation()
  const session = useCurrentUser()
  const {user} = session
  // Pages reachable without signing in.
  if (loc.pathname === '/login') return <Login/>
  if (loc.pathname === '/forgot-password') return <ForgotPassword/>
  if (loc.pathname === '/reset-password') return <ResetPassword/>
  if (!getToken()) return <Navigate to="/login" replace/>
  const canManageUsers = !!user?.permissions?.includes('user.manage')
  return <SessionContext.Provider value={session}>
    <div className="app">
      <aside>
        <div className="brand"><b>OSE</b><span>Logistics ERP</span></div>
        {!user?.must_change_password && <>
          {LINKS.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/'}><Icon size={18}/>{label}</NavLink>)}
          {canManageUsers && <NavLink to="/users"><ShieldCheck size={18}/>Users</NavLink>}
          <NavLink to="/account/password"><KeyRound size={18}/>Change password</NavLink>
        </>}
        <button className="logout" onClick={() => void signOut()}><LogOut size={18}/>Logout</button>
      </aside>
      <main>
        <header>
          <h1>{user?.company?.name || 'Logistics ERP'}</h1>
          <span className="badge">V{__APP_VERSION__}</span>
          {user && <span className="who" title={user.email}>{user.full_name} · {user.role}</span>}
        </header>
        <div className="content">
          {user?.must_change_password ? <ChangePassword required/> : <Routes>
            <Route path="/" element={<Dashboard/>}/>
            <Route path="/customers" element={<Customers/>}/>
            <Route path="/quotations" element={<Quotations/>}/>
            <Route path="/jobs" element={<Jobs/>}/>
            <Route path="/jobs/:id" element={<Job360/>}/>
            <Route path="/users" element={!user?.permissions ? <p>Loading...</p> : canManageUsers ? <UsersPage/> : <Navigate to="/" replace/>}/>
            <Route path="/account/password" element={<ChangePassword/>}/>
          </Routes>}
        </div>
      </main>
    </div>
  </SessionContext.Provider>
}

export default function App() {
  return <Routes><Route path="*" element={<Shell/>}/></Routes>
}
