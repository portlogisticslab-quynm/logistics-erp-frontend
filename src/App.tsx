import {NavLink, Navigate, Route, Routes, useLocation} from 'react-router-dom'
import {BriefcaseBusiness, FileText, LayoutDashboard, LogOut, Users} from 'lucide-react'
import {getToken, logout} from './api'
import Customers from './pages/Customers'
import Dashboard from './pages/Dashboard'
import Job360 from './pages/job360/Job360'
import Jobs from './pages/Jobs'
import Login from './pages/Login'
import Quotations from './pages/Quotations'

const LINKS = [
  ['/', 'Dashboard', LayoutDashboard],
  ['/customers', 'Customers', Users],
  ['/quotations', 'Quotations', FileText],
  ['/jobs', 'Jobs', BriefcaseBusiness],
] as const

function Shell() {
  const loc = useLocation()
  if (!getToken() && loc.pathname !== '/login') return <Navigate to="/login" replace/>
  if (loc.pathname === '/login') return <Login/>
  return <div className="app">
    <aside>
      <div className="brand"><b>OSE</b><span>Logistics ERP</span></div>
      {LINKS.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/'}><Icon size={18}/>{label}</NavLink>)}
      <button className="logout" onClick={() => { logout(); location.href = '/login' }}><LogOut size={18}/>Logout</button>
    </aside>
    <main>
      <header><h1>Logistics_managment</h1><span className="badge">V{__APP_VERSION__}</span></header>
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
