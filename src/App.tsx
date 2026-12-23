import {ReactElement, useCallback, useEffect, useState} from 'react'
import {NavLink, Navigate, Route, Routes, useLocation} from 'react-router-dom'
import {BarChart3, BriefcaseBusiness, Coins, HandCoins, Percent, Container, Database, FileText, KeyRound, LayoutDashboard, LockKeyhole, LogOut, Settings as SettingsIcon, ShieldCheck, Users} from 'lucide-react'
import {api, getStoredUser, getToken, signOut, storeUser} from './api'
import {SessionContext} from './auth'
import {LangProvider, LangSwitch, t, tk} from './i18n'
import ChangePassword from './pages/ChangePassword'
import TwoFactor from './pages/TwoFactor'
import Customers from './pages/Customers'
import Dashboard from './pages/Dashboard'
import ExchangeRates from './pages/ExchangeRates'
import VatRates from './pages/VatRates'
import ForgotPassword from './pages/ForgotPassword'
import Job360 from './pages/job360/Job360'
import Jobs from './pages/Jobs'
import Login from './pages/Login'
import MasterData from './pages/MasterData'
import Operations from './pages/Operations'
import Quotations from './pages/Quotations'
import ResetPassword from './pages/ResetPassword'
import Ledger from './pages/Ledger'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import UsersPage from './pages/Users'
import type {User} from './types'

const LINKS = [
  ['/', tk('Dashboard'), LayoutDashboard],
  ['/customers', tk('Customers'), Users],
  ['/quotations', tk('Quotations'), FileText],
  ['/jobs', tk('Jobs'), BriefcaseBusiness],
  ['/operations', tk('Operations'), Container],
  ['/exchange-rates', tk('Exchange rates'), Coins],
  ['/vat', tk('VAT'), Percent],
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
  const canViewMaster = !!user?.permissions?.includes('masterdata.view')
  const canEditSettings = !!user?.permissions?.includes('settings.edit')
  const canViewLedger = !!user?.permissions?.includes('ledger.view')
  const canViewReports = !!user?.permissions?.includes('report.view')
  const gated = (allowed: boolean, page: ReactElement) => !user?.permissions ? <p>{t('Loading...')}</p> : allowed ? page : <Navigate to="/" replace/>
  return <SessionContext.Provider value={session}>
    <div className="app">
      <aside>
        <div className="brand"><b>OSE</b><span>Logistics ERP</span></div>
        {!user?.must_change_password && <>
          {LINKS.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/'}><Icon size={18}/>{t(label)}</NavLink>)}
          {canViewLedger && <NavLink to="/ledger"><HandCoins size={18}/>{t('Receivables & payables')}</NavLink>}
          {canViewReports && <NavLink to="/reports"><BarChart3 size={18}/>{t('Reports')}</NavLink>}
          {canViewMaster && <NavLink to="/master-data"><Database size={18}/>{t('Master data')}</NavLink>}
          {canManageUsers && <NavLink to="/users"><ShieldCheck size={18}/>{t('Users')}</NavLink>}
          {canEditSettings && <NavLink to="/settings"><SettingsIcon size={18}/>{t('Settings')}</NavLink>}
          <NavLink to="/account/password"><KeyRound size={18}/>{t('Change password')}</NavLink>
          <NavLink to="/account/two-factor"><LockKeyhole size={18}/>{t('Two-factor sign-in')}</NavLink>
        </>}
        <button className="logout" onClick={() => void signOut()}><LogOut size={18}/>{t('Logout')}</button>
      </aside>
      <main>
        <header>
          <h1>{user?.company?.name || 'Logistics ERP'}</h1>
          <span className="badge">V{__APP_VERSION__}</span>
          {user && <span className="who" title={user.email}>{user.full_name} · {user.role}</span>}
          <LangSwitch/>
        </header>
        <div className="content">
          {user?.must_change_password ? <ChangePassword required/> : <Routes>
            <Route path="/" element={<Dashboard/>}/>
            <Route path="/customers" element={<Customers/>}/>
            <Route path="/quotations" element={<Quotations/>}/>
            <Route path="/jobs" element={<Jobs/>}/>
            <Route path="/jobs/:id" element={<Job360/>}/>
            <Route path="/operations" element={<Operations/>}/>
            <Route path="/exchange-rates" element={<ExchangeRates/>}/>
            <Route path="/vat" element={<VatRates/>}/>
            <Route path="/ledger" element={gated(canViewLedger, <Ledger/>)}/>
            <Route path="/reports" element={gated(canViewReports, <Reports/>)}/>
            <Route path="/users" element={gated(canManageUsers, <UsersPage/>)}/>
            <Route path="/master-data" element={gated(canViewMaster, <MasterData/>)}/>
            <Route path="/settings" element={gated(canEditSettings, <Settings/>)}/>
            <Route path="/account/password" element={<ChangePassword/>}/>
            <Route path="/account/two-factor" element={<TwoFactor/>}/>
          </Routes>}
        </div>
      </main>
    </div>
  </SessionContext.Provider>
}

export default function App() {
  return <LangProvider><Routes><Route path="*" element={<Shell/>}/></Routes></LangProvider>
}
