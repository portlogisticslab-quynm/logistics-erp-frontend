import {FormEvent, useState} from 'react'
import {api,setToken} from '../api'
export default function Login(){
 const [email,setEmail]=useState('admin@ose.vn'),[password,setPassword]=useState('Admin@123'),[error,setError]=useState('')
 async function submit(e:FormEvent){e.preventDefault();setError('');try{const r=await api('/auth/login',{method:'POST',body:JSON.stringify({email,password})});setToken(r.access_token);localStorage.setItem('user',JSON.stringify(r.user));location.href='/'}catch(err:any){setError(err.message)}}
 return <div className="login"><form onSubmit={submit}><div className="logoBox">OSE</div><h2>Logistics Management ERP</h2><p>Job-centric vertical slice</p>{error&&<div className="error">{error}</div>}<label>Email<input value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)}/></label><button>Sign in</button><small>Demo: admin@ose.vn / Admin@123</small></form></div>
}
