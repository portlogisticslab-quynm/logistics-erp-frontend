import {FormEvent, useEffect, useState} from 'react'
import {api} from '../api'
import {useCan} from '../auth'
import {errorMessage} from '../format'
import type {Customer} from '../types'

export default function Customers(){
  const [rows,setRows]=useState<Customer[]>([])
  const [code,setCode]=useState('')
  const [name,setName]=useState('')
  const [email,setEmail]=useState('')
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const canEdit = useCan()('customer.edit')

  async function load(){
    try{
      setLoading(true)
      const data = await api<Customer[]>('/customers')
      setRows(Array.isArray(data) ? data : [])
      setError('')
    }catch(err){
      setError(errorMessage(err, 'Unable to load customers'))
    }finally{
      setLoading(false)
    }
  }

  useEffect(()=>{
    void load()
  },[])

  async function submit(e:FormEvent){
    e.preventDefault()
    try{
      await api('/customers',{
        method:'POST',
        body:JSON.stringify({code,name,email:email||null})
      })
      setCode('')
      setName('')
      setEmail('')
      await load()
    }catch(err){
      setError(errorMessage(err, 'Unable to create customer'))
    }
  }

  return <>
    <div className="pageTitle">
      <div>
        <h2>Customers</h2>
        <p>Single Source of Truth for customer master data.</p>
      </div>
    </div>

    {error && <div className="error">{error}</div>}

    {canEdit && <form className="inlineForm" onSubmit={submit}>
      <input placeholder="Code" value={code} onChange={e=>setCode(e.target.value)} required/>
      <input placeholder="Customer name" value={name} onChange={e=>setName(e.target.value)} required/>
      <input placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)}/>
      <button>Add customer</button>
    </form>}

    <div className="table">
      <div className="tr th"><span>Code</span><span>Name</span><span>Email</span></div>
      {loading && <div className="tr"><span>Loading...</span><span></span><span></span></div>}
      {!loading && rows.length===0 && <div className="tr"><span>No customers</span><span></span><span></span></div>}
      {rows.map(r=><div className="tr" key={r.id}><span>{r.code}</span><span>{r.name}</span><span>{r.email||'—'}</span></div>)}
    </div>
  </>
}
