import {useEffect, useState} from 'react'
import {NavLink, Navigate, Route, Routes, useLocation} from 'react-router-dom'
import {BriefcaseBusiness, FileText, LayoutDashboard, LogOut, Users} from 'lucide-react'
import {api, getStoredUser, getToken, logout, storeUser} from './api'
import Customers from './pages/Customers'
import Dashboard from './pages/Dashboard'
import Job360 from './pages/job360/Job360'
import Jobs from './pages/Jobs'
import Login from './pages/Login'
import Quotations from './pages/Quotations'
import type {User} from './types'

const LINKS = [
  ['/', 'Dashboard', LayoutDashboard],
  ['/customers', 'Customers', Users],
  ['/quotations', 'Quotations', FileText],
  ['/jobs', 'Jobs', BriefcaseBusiness],
] as const

/** Signed-in user and company: shown from the login cache at once, then refreshed from the API. */
function useCurrentUser() {
  const [user, setUser] = useState<User | null>(getStoredUser)
  const token = getToken()
  useEffect(() => {
    if (!token) return
    let alive = true
    api<User>('/auth/me').then(u => { if (alive) { storeUser(u); setUser(u) } }).catch(() => { /* 401 handled in api() */ })
    return () => { alive = false }
  }, [token])
  return user
}

function Shell() {
  const loc = useLocation()
  const user = useCurrentUser()
  if (!getToken() && loc.pathname !== '/login') return <Navigate to="/login" replace/>
  if (loc.pathname === '/login') return <Login/>
  return <div className="app">
    <aside>
      <div className="brand"><b>OSE</b><span>Logistics ERP</span></div>
      {LINKS.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/'}><Icon size={18}/>{label}</NavLink>)}
      <button className="logout" onClick={() => { logout(); location.href = '/login' }}><LogOut size={18}/>Logout</button>
    </aside>
    <main>
      <header>
        <h1>{user?.company?.name || 'Logistics ERP'}</h1>
        <span className="badge">V{__APP_VERSION__}</span>
        {user && <span className="who" title={user.email}>{user.full_name} · {user.role}</span>}
      </header>
      <div className="content">
        <Routes>
          <Route path="/" element={<Dashboard/>}/>
          <Route path="/customers" element={<Customers/>}/>
          <Route path="/quotations" element={<Quotations/>}/>
          <Route path="/jobs" element={<Jobs/>}/>
          <Route path="/jobs/:id" element={<Job360/>}/>
        </Routes>
      </div>
    </main>
  </div>
}

export default function App() {
  return <Routes><Route path="*" element={<Shell/>}/></Routes>
}
