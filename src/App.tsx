import {NavLink, Navigate, Route, Routes, useLocation} from 'react-router-dom'
import {LayoutDashboard, Users, FileText, BriefcaseBusiness, LogOut} from 'lucide-react'
import {getToken, logout} from './api'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Customers from './pages/Customers'
import Quotations from './pages/Quotations'
import Jobs from './pages/Jobs'
import Job360 from './pages/Job360'

function Shell(){
 const loc=useLocation(); if(!getToken() && loc.pathname!='/login') return <Navigate to="/login" replace/>
 if(loc.pathname==='/login') return <Login/>
 const links=[['/','Dashboard',LayoutDashboard],['/customers','Customers',Users],['/quotations','Quotations',FileText],['/jobs','Jobs',BriefcaseBusiness]] as const
 return <div className="app"><aside><div className="brand"><b>OSE</b><span>Logistics ERP</span></div>{links.map(([to,label,Icon])=><NavLink key={to} to={to} end={to==='/'}><Icon size={18}/>{label}</NavLink>)}<button className="logout" onClick={()=>{logout();location.href='/login'}}><LogOut size={18}/>Logout</button></aside><main><header><h1>Logistics_managment</h1><span className="badge">V1.0.0-alpha.6</span></header><div className="content"><Routes><Route path="/" element={<Dashboard/>}/><Route path="/customers" element={<Customers/>}/><Route path="/quotations" element={<Quotations/>}/><Route path="/jobs" element={<Jobs/>}/><Route path="/jobs/:id" element={<Job360/>}/></Routes></div></main></div>
}
export default function App(){return <Routes><Route path="*" element={<Shell/>}/></Routes>}
