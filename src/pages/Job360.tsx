import {FormEvent, useEffect, useState} from 'react'
import {useParams} from 'react-router-dom'
import {api, downloadApi, uploadApi} from '../api'

type Tab='overview'|'operations'|'documents'|'finance'|'timeline'

const money=(v:any)=>Number(v||0).toLocaleString(undefined,{maximumFractionDigits:2})
const dt=(v:any)=>v?new Date(v).toLocaleString():'—'
const active=(x:any)=>x.status!=='VOID'

export default function Job360(){
  const {id}=useParams()
  const [d,setD]=useState<any>(null)
  const [tab,setTab]=useState<Tab>('overview')
  const [busy,setBusy]=useState('')
  const [loading,setLoading]=useState(true)
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')

  async function load(){
    try{ setLoading(true); setError(''); setD(await api(`/jobs/${id}/360`)) }
    catch(e:any){ setError(e?.message||'Unable to load Job 360') }
    finally{ setLoading(false) }
  }
  useEffect(()=>{void load()},[id])

  function notice(msg:string){ setMessage(msg); setError(''); window.setTimeout(()=>setMessage(''),3500) }
  async function run(key:string, fn:()=>Promise<any>, success:string){
    try{ setBusy(key); setError(''); setMessage(''); await fn(); await load(); notice(success); return true }
    catch(e:any){ setError(e?.message||'Operation failed'); return false }
    finally{ setBusy('') }
  }
  function formJson(e:FormEvent<HTMLFormElement>){ return Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string,any> }
  function optional(v:any){ return v===''?null:v }

  async function add(kind:string,e:FormEvent<HTMLFormElement>){
    e.preventDefault(); const form=e.currentTarget; const x=formJson(e)
    let path=''; let body:any={}
    if(kind==='shipment'){path='shipments';body={shipment_number:x.shipment_number,carrier:optional(x.carrier),etd:optional(x.etd),eta:optional(x.eta)}}
    if(kind==='booking'){path='bookings';body={booking_number:x.booking_number,carrier:optional(x.carrier),cutoff_date:optional(x.cutoff_date)}}
    if(kind==='cargo'){path='cargos';body={commodity:x.commodity,description:optional(x.description),packages:Number(x.packages||0),package_type:optional(x.package_type),gross_weight:Number(x.gross_weight||0),volume:Number(x.volume||0),dangerous_goods:x.dangerous_goods==='on'}}
    if(kind==='container'){path='containers';body={container_number:x.container_number,seal_number:optional(x.seal_number),container_type:x.container_type||'40HC'}}
    if(kind==='bill'){path='bills';body={bl_type:x.bl_type,bl_number:x.bl_number,shipper:optional(x.shipper),consignee:optional(x.consignee)}}
    if(kind==='milestone'){path='milestones';body={event_code:x.event_code,location:optional(x.location),planned_at:optional(x.planned_at),actual_at:optional(x.actual_at),status:x.status||'PLANNED',notes:optional(x.notes)}}
    if(kind==='revenue'){path='revenue-items';body={charge_code:x.charge_code,description:optional(x.description),amount:Number(x.amount),currency:x.currency}}
    if(kind==='cost'){path='cost-items';body={charge_code:x.charge_code,supplier:optional(x.supplier),description:optional(x.description),amount:Number(x.amount),currency:x.currency}}
    if(kind==='invoice'){path='invoices';body={invoice_number:x.invoice_number,amount:Number(x.amount),currency:x.currency,due_date:optional(x.due_date)}}
    const ok=await run(kind,()=>api(`/jobs/${id}/${path}`,{method:'POST',body:JSON.stringify(body)}),`${kind[0].toUpperCase()+kind.slice(1)} saved successfully.`)
    if(ok) form.reset()
  }

  async function editShipment(s:any){
    const carrier=prompt('Carrier',s.carrier||''); if(carrier===null)return
    const status=prompt('Status',s.status||'BOOKED'); if(status===null)return
    await run(`edit-shipment-${s.id}`,()=>api(`/jobs/${id}/shipments/${s.id}`,{method:'PATCH',body:JSON.stringify({carrier,status})}),'Shipment updated.')
  }
  async function editRevenue(x:any){
    const description=prompt('Description',x.description||''); if(description===null)return
    const amount=prompt('Amount',String(x.amount)); if(amount===null)return
    await run(`edit-rev-${x.id}`,()=>api(`/jobs/${id}/revenue-items/${x.id}`,{method:'PATCH',body:JSON.stringify({description,amount:Number(amount)})}),'Revenue updated.')
  }
  async function editCost(x:any){
    const supplier=prompt('Supplier',x.supplier||''); if(supplier===null)return
    const amount=prompt('Amount',String(x.amount)); if(amount===null)return
    await run(`edit-cost-${x.id}`,()=>api(`/jobs/${id}/cost-items/${x.id}`,{method:'PATCH',body:JSON.stringify({supplier,amount:Number(amount)})}),'Cost updated.')
  }
  async function editSimple(kind:string,x:any,fields:Record<string,string>){
    const body:any={}
    for(const [key,label] of Object.entries(fields)){
      const value=prompt(label,String(x[key]??'')); if(value===null)return; body[key]=value
    }
    await run(`edit-${kind}-${x.id}`,()=>api(`/jobs/${id}/${kind}/${x.id}`,{method:'PATCH',body:JSON.stringify(body)}),'Record updated.')
  }
  async function remove(kind:string,x:any,label:string){
    if(!confirm(`Delete ${label}? This is intended for incorrect/test data.`))return
    await run(`delete-${kind}-${x.id}`,()=>api(`/jobs/${id}/${kind}/${x.id}`,{method:'DELETE'}),`${label} deleted.`)
  }
  async function voidItem(kind:string,x:any,label:string){
    if(!confirm(`Void ${label}? The record will remain in the audit trail but be excluded from totals.`))return
    await run(`void-${kind}-${x.id}`,()=>api(`/jobs/${id}/${kind}/${x.id}/void`,{method:'POST'}),`${label} voided.`)
  }
  async function cleanup(){
    if(!confirm('Find exact duplicate Revenue/Cost rows and VOID all copies except the first?'))return
    try{
      setBusy('cleanup'); const r=await api(`/jobs/${id}/cleanup-duplicates`,{method:'POST'}); await load()
      notice(`Cleanup complete: ${r.revenue_voided} duplicate revenue and ${r.cost_voided} duplicate cost rows voided.`)
    }catch(e:any){setError(e?.message||'Cleanup failed')}finally{setBusy('')}
  }
  async function pay(inv:any){
    const due=Number(inv.amount)-Number(inv.paid); const amount=prompt('Payment amount',String(due)); if(!amount)return
    await run(`payment-${inv.id}`,()=>api(`/jobs/${id}/invoices/${inv.id}/payments`,{method:'POST',body:JSON.stringify({amount:Number(amount),reference:'Manual receipt'})}),'Payment recorded.')
  }
  async function uploadDoc(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); const form=e.currentTarget; const fd=new FormData(form)
    const file=fd.get('file') as File; if(!file?.name){setError('Select a file first.');return}
    const ok=await run('document',()=>uploadApi(`/jobs/${id}/documents/upload`,fd),'Document uploaded successfully.'); if(ok) form.reset()
  }

  if(loading&&!d)return <p>Loading Job 360...</p>
  if(!d)return <div className="error">{error||'Job not found.'}</div>
  const f=d.financials
  const activeRevenue=d.revenue_items.filter(active), activeCost=d.cost_items.filter(active)

  return <>
    <div className="jobHero">
      <div><span className="eyebrow">JOB 360 · ALPHA.6</span><h2>{d.job.job_number}</h2><p>{d.customer.code} · {d.customer.name} · {d.job.origin} → {d.job.destination}</p></div>
      <div className="health"><span>Mode <b>{d.job.mode}</b></span><span>Operational <b>{d.job.operational_status}</b></span><span>Docs <b>{d.job.documentation_status}</b></span><span>Financial <b>{d.job.financial_status}</b></span></div>
    </div>
    {message&&<div className="success">{message}</div>}{error&&<div className="error pageAlert">{error}</div>}

    <div className="cards jobKpis">
      <div className="card"><span>Actual Revenue</span><strong>${money(f.actual_revenue)}</strong><small>Expected ${money(f.expected_revenue)}</small></div>
      <div className="card"><span>Actual Cost</span><strong>${money(f.actual_cost)}</strong><small>Expected ${money(f.expected_cost)}</small></div>
      <div className="card"><span>Gross Profit</span><strong>${money(f.gross_profit)}</strong><small>Expected ${money(f.expected_profit)}</small></div>
      <div className="card"><span>Margin</span><strong>{Number(f.profit_margin_pct).toFixed(2)}%</strong><small>AR ${money(f.outstanding_ar)}</small></div>
    </div>

    <div className="jobTabs">
      {([['overview','Overview'],['operations','Operations'],['documents','Documents'],['finance','Finance'],['timeline','Timeline']] as [Tab,string][]).map(([k,label])=><button key={k} className={tab===k?'active':''} onClick={()=>setTab(k)}>{label}</button>)}
    </div>

    {tab==='overview'&&<div className="overviewGrid">
      <section><h3>Job information</h3><div className="detailGrid"><b>Customer</b><span>{d.customer.name}</span><b>Mode</b><span>{d.job.mode}</span><b>Incoterms</b><span>{d.job.incoterms||'—'}</span><b>Currency</b><span>{d.job.currency}</span><b>Quotation</b><span>{d.quotation?.quote_number||'—'}</span><b>Closing</b><span>{d.job.closing_status}</span></div></section>
      <section><h3>Job completeness</h3><div className="countGrid"><span><b>{d.shipments.filter(active).length}</b> Shipments</span><span><b>{d.bookings.length}</b> Bookings</span><span><b>{d.cargos.filter(active).length}</b> Cargo</span><span><b>{d.containers.length}</b> Containers</span><span><b>{d.bills.length}</b> B/L</span><span><b>{d.documents.length}</b> Documents</span><span><b>{d.milestones.length}</b> Milestones</span><span><b>{d.invoices.filter(active).length}</b> Invoices</span></div></section>
    </div>}

    {tab==='operations'&&<>
      <section><h3>Shipments</h3><form className="inlineForm" onSubmit={e=>void add('shipment',e)}><input name="shipment_number" placeholder="Shipment no." required/><input name="carrier" placeholder="Carrier"/><input name="etd" type="date"/><input name="eta" type="date"/><button disabled={!!busy}>{busy==='shipment'?'Saving...':'Add shipment'}</button></form>
        <div className="recordList">{d.shipments.map((s:any)=><div className={`record ${s.status==='VOID'?'voided':''}`} key={s.id}><div><b>{s.shipment_number}</b><small>{s.carrier||'No carrier'} · ETD {s.etd||'—'} · ETA {s.eta||'—'} · {s.status}</small></div><div className="rowActions"><button className="secondary" onClick={()=>void editShipment(s)}>Edit</button>{s.status!=='VOID'&&<button className="warn" onClick={()=>void voidItem('shipments',s,'shipment')}>Void</button>}<button className="danger" onClick={()=>void remove('shipments',s,'shipment')}>Delete</button></div></div>)}</div>
      </section>
      <div className="two">
        <section><h3>Booking</h3><form className="stack" onSubmit={e=>void add('booking',e)}><input name="booking_number" placeholder="Booking no." required/><input name="carrier" placeholder="Carrier"/><label>Cut-off<input name="cutoff_date" type="date"/></label><button disabled={!!busy}>Add booking</button></form>{d.bookings.map((x:any)=><div className="compactRow" key={x.id}><span><b>{x.booking_number}</b><small>{x.carrier||'—'} · Cut-off {x.cutoff_date||'—'} · {x.status}</small></span><span className="rowActions"><button className="secondary" onClick={()=>void editSimple('bookings',x,{carrier:'Carrier',status:'Status'})}>Edit</button><button className="danger" onClick={()=>void remove('bookings',x,'booking')}>Delete</button></span></div>)}</section>
        <section><h3>HBL / MBL</h3><form className="stack" onSubmit={e=>void add('bill',e)}><select name="bl_type"><option>HBL</option><option>MBL</option><option>HAWB</option><option>MAWB</option></select><input name="bl_number" placeholder="B/L number" required/><input name="shipper" placeholder="Shipper"/><input name="consignee" placeholder="Consignee"/><button disabled={!!busy}>Add B/L</button></form>{d.bills.map((x:any)=><div className="compactRow" key={x.id}><span><b>{x.bl_type} · {x.bl_number}</b><small>{x.shipper||'—'} → {x.consignee||'—'} · {x.status}</small></span><span className="rowActions"><button className="secondary" onClick={()=>void editSimple('bills',x,{shipper:'Shipper',consignee:'Consignee',status:'Status'})}>Edit</button><button className="danger" onClick={()=>void remove('bills',x,'B/L')}>Delete</button></span></div>)}</section>
      </div>
      <div className="two">
        <section><h3>Cargo</h3><form className="stack" onSubmit={e=>void add('cargo',e)}><input name="commodity" placeholder="Commodity" required/><input name="description" placeholder="Description"/><div className="formRow"><input name="packages" type="number" step="0.01" placeholder="Packages"/><input name="package_type" placeholder="Package type"/></div><div className="formRow"><input name="gross_weight" type="number" step="0.001" placeholder="Gross weight kg"/><input name="volume" type="number" step="0.001" placeholder="Volume m³"/></div><label className="check"><input name="dangerous_goods" type="checkbox"/> Dangerous goods</label><button disabled={!!busy}>Add cargo</button></form>{d.cargos.map((x:any)=><div className={`compactRow ${x.status==='VOID'?'voided':''}`} key={x.id}><span><b>{x.commodity}</b><small>{x.packages} {x.package_type||'pkg'} · {x.gross_weight} kg · {x.volume} m³{x.dangerous_goods?' · DG':''}</small></span><span className="rowActions"><button className="secondary" onClick={()=>void editSimple('cargos',x,{commodity:'Commodity',gross_weight:'Gross weight',volume:'Volume'})}>Edit</button><button className="danger" onClick={()=>void remove('cargos',x,'cargo')}>Delete</button></span></div>)}</section>
        <section><h3>Containers</h3><form className="stack" onSubmit={e=>void add('container',e)}><input name="container_number" placeholder="Container no." required/><input name="seal_number" placeholder="Seal no."/><select name="container_type" defaultValue="40HC"><option>20GP</option><option>40GP</option><option>40HC</option><option>20RF</option><option>40RF</option><option>OT</option><option>FR</option><option>Tank</option></select><button disabled={!!busy}>Add container</button></form>{d.containers.map((x:any)=><div className="compactRow" key={x.id}><span><b>{x.container_number}</b><small>{x.container_type} · Seal {x.seal_number||'—'} · {x.status}</small></span><span className="rowActions"><button className="secondary" onClick={()=>void editSimple('containers',x,{seal_number:'Seal number',container_type:'Container type',status:'Status'})}>Edit</button><button className="danger" onClick={()=>void remove('containers',x,'container')}>Delete</button></span></div>)}</section>
      </div>
      <section><h3>Milestones</h3><form className="gridForm milestoneForm" onSubmit={e=>void add('milestone',e)}><select name="event_code"><option>BOOKING_CONFIRMED</option><option>PICKUP</option><option>GATE_IN</option><option>LOADED</option><option>DEPARTURE</option><option>TRANSSHIPMENT</option><option>ARRIVAL</option><option>CUSTOMS_CLEARANCE</option><option>DELIVERED</option><option>POD_RECEIVED</option></select><input name="location" placeholder="Location"/><input name="planned_at" type="datetime-local"/><input name="actual_at" type="datetime-local"/><select name="status"><option>PLANNED</option><option>COMPLETED</option><option>DELAYED</option></select><input name="notes" placeholder="Notes"/><button disabled={!!busy}>Add milestone</button></form><div className="recordList">{d.milestones.map((x:any)=><div className="record" key={x.id}><div><b>{x.event_code}</b><small>{x.location||'—'} · Planned {dt(x.planned_at)} · Actual {dt(x.actual_at)} · {x.status}</small></div><div className="rowActions"><button className="secondary" onClick={()=>void editSimple('milestones',x,{location:'Location',status:'Status',notes:'Notes'})}>Edit</button><button className="danger" onClick={()=>void remove('milestones',x,'milestone')}>Delete</button></div></div>)}</div></section>
    </>}

    {tab==='documents'&&<section><div className="sectionHead"><div><h3>Documents</h3><p>Local alpha storage. Production can move to S3-compatible object storage later.</p></div></div><form className="inlineForm" onSubmit={e=>void uploadDoc(e)}><select name="document_type"><option>BOOKING</option><option>HBL</option><option>MBL</option><option>INVOICE</option><option>PACKING_LIST</option><option>CUSTOMS</option><option>POD</option><option>OTHER</option></select><input name="notes" placeholder="Notes"/><input name="file" type="file" required/><button disabled={!!busy}>{busy==='document'?'Uploading...':'Upload document'}</button></form><div className="recordList">{d.documents.map((x:any)=><div className="record" key={x.id}><div><b>{x.document_type} · {x.file_name}</b><small>{Math.ceil(Number(x.file_size||0)/1024)} KB · {x.status} · {x.notes||''}</small></div><div className="rowActions"><button className="secondary" onClick={()=>void downloadApi(`/jobs/${id}/documents/${x.id}/download`,x.file_name)}>Download</button><button className="secondary" onClick={()=>void editSimple('documents',x,{document_type:'Document type',status:'Status',notes:'Notes'})}>Edit</button><button className="danger" onClick={()=>void remove('documents',x,'document')}>Delete</button></div></div>)}</div></section>}

    {tab==='finance'&&<>
      <div className="financeToolbar"><div><b>Financial controls</b><span>Exact duplicates can be auto-voided without changing the first valid row.</span></div><button className="warn" disabled={!!busy} onClick={()=>void cleanup()}>{busy==='cleanup'?'Cleaning...':'Clean exact duplicates'}</button></div>
      <div className="two">
        <section><h3>Revenue</h3><form className="stack" onSubmit={e=>void add('revenue',e)}><input name="charge_code" placeholder="Charge code" required/><input name="description" placeholder="Description"/><input name="amount" type="number" step="0.01" placeholder="Amount" required/><input name="currency" defaultValue={d.job.currency}/><button disabled={!!busy}>Add revenue</button></form>{d.revenue_items.map((x:any)=><div className={`compactRow ${x.status==='VOID'?'voided':''}`} key={x.id}><span><b>{x.charge_code}: {money(x.amount)} {x.currency}</b><small>{x.description||'—'} · {x.status}</small></span><span className="rowActions"><button className="secondary" onClick={()=>void editRevenue(x)}>Edit</button>{x.status!=='VOID'&&<button className="warn" onClick={()=>void voidItem('revenue-items',x,'revenue item')}>Void</button>}<button className="danger" onClick={()=>void remove('revenue-items',x,'revenue item')}>Delete</button></span></div>)}</section>
        <section><h3>Cost</h3><form className="stack" onSubmit={e=>void add('cost',e)}><input name="charge_code" placeholder="Charge code" required/><input name="supplier" placeholder="Supplier"/><input name="description" placeholder="Description"/><input name="amount" type="number" step="0.01" placeholder="Amount" required/><input name="currency" defaultValue={d.job.currency}/><button disabled={!!busy}>Add cost</button></form>{d.cost_items.map((x:any)=><div className={`compactRow ${x.status==='VOID'?'voided':''}`} key={x.id}><span><b>{x.charge_code}: {money(x.amount)} {x.currency}</b><small>{x.supplier||'—'} · {x.status}</small></span><span className="rowActions"><button className="secondary" onClick={()=>void editCost(x)}>Edit</button>{x.status!=='VOID'&&<button className="warn" onClick={()=>void voidItem('cost-items',x,'cost item')}>Void</button>}<button className="danger" onClick={()=>void remove('cost-items',x,'cost item')}>Delete</button></span></div>)}</section>
      </div>
      <section><h3>Invoices & Payments</h3><form className="inlineForm" onSubmit={e=>void add('invoice',e)}><input name="invoice_number" placeholder="Invoice no." required/><input name="amount" type="number" step="0.01" placeholder="Amount" required/><input name="currency" defaultValue={d.job.currency}/><input name="due_date" type="date"/><button disabled={!!busy}>Issue invoice</button></form><div className="table invoiceTable"><div className="tr th"><span>Invoice</span><span>Amount</span><span>Paid</span><span>Status</span><span>Actions</span></div>{d.invoices.map((i:any)=><div className={`tr ${i.status==='VOID'?'voided':''}`} key={i.id}><span>{i.invoice_number}</span><span>{money(i.amount)} {i.currency}</span><span>{money(i.paid)}</span><span>{i.status}</span><span className="rowActions">{i.status!=='VOID'&&Number(i.paid)<Number(i.amount)&&<button onClick={()=>void pay(i)}>Record payment</button>}{i.status!=='VOID'&&Number(i.paid)===0&&<button className="warn" onClick={()=>void voidItem('invoices',i,'invoice')}>Void</button>}{Number(i.paid)===0&&<button className="danger" onClick={()=>void remove('invoices',i,'invoice')}>Delete</button>}</span></div>)}</div></section>
      <div className="cards financeSummary"><div className="card"><span>Active Revenue lines</span><strong>{activeRevenue.length}</strong></div><div className="card"><span>Active Cost lines</span><strong>{activeCost.length}</strong></div><div className="card"><span>Invoiced</span><strong>${money(f.invoiced)}</strong></div><div className="card"><span>Outstanding AR</span><strong>${money(f.outstanding_ar)}</strong></div></div>
    </>}

    {tab==='timeline'&&<div className="two timelineCols"><section><h3>Operational milestones</h3><div className="timeline">{d.milestones.length===0&&<p className="muted">No milestones yet.</p>}{d.milestones.map((x:any)=><div className="timelineItem" key={x.id}><span className="dot"></span><div><b>{x.event_code}</b><p>{x.location||'No location'} · {x.status}</p><small>Planned {dt(x.planned_at)} · Actual {dt(x.actual_at)}</small></div></div>)}</div></section><section><h3>Audit activity</h3><div className="timeline">{d.timeline.length===0&&<p className="muted">No audit activity yet.</p>}{d.timeline.map((x:any)=><div className="timelineItem" key={x.id}><span className="dot auditDot"></span><div><b>{x.action} · {x.entity_type}</b><p>Record #{x.entity_id}</p><small>{dt(x.created_at)}</small></div></div>)}</div></section></div>}
  </>
}
