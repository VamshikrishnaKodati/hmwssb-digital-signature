import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import api from '../utils/api'
import '../styles/practice-contracts.css'
import { procurementLabel } from '../utils/procurementPresentation'

const formatTime = value => new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST'

export default function PracticeContracts() {
  const { id } = useParams()
  const { user } = useAuth()
  const engineer = user?.Designation === 'SiteEngineer'
  const base = engineer ? '/lab/assignments' : '/lab/tenders'
  const [data, setData] = useState(null)
  const [engineers, setEngineers] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reference, setReference] = useState('')
  const [engineerId, setEngineerId] = useState('')
  const [message, setMessage] = useState('')
  const load = useCallback(async () => {
    const { data: result } = await api.get(id ? `${base}/${id}` : base)
    setData(result)
    if (id && result.timeline.some(s => s.action === 'assign-engineer' && s.available)) {
      const response = await api.get('/lab/engineers')
      setEngineers(response.data)
    }
  }, [base, id])
  useEffect(() => {
    setData(null); setError(''); setMessage(''); setReference(''); setEngineerId('')
    load().catch(e => setError(e.response?.data?.error || 'Could not load contracts'))
  }, [load])
  const act = async (event, action) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('')
    try {
      await api.post(`/lab/tenders/${id}/actions/${action}`, { reference, ...(action === 'assign-engineer' ? { engineerId: Number(engineerId) } : {}) })
      setReference(''); setEngineerId(''); await load(); setMessage('Stage recorded. The timeline has been refreshed.')
    } catch (e) { setError(e.response?.data?.error || 'The action could not be recorded. Refresh before retrying.') }
    finally { setBusy(false) }
  }
  const download = async stage => {
    setError('')
    try {
      const response = await api.get(`${base}/${id}/contracts/${stage}/pdf`, { responseType: 'blob' })
      const url = URL.createObjectURL(response.data)
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = `UNOFFICIAL-LAB-${stage}.pdf`; anchor.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch { setError('This document is unavailable or access is no longer authorized.') }
  }
  return <section className="practice-contracts" aria-label="Contract workspace">
    <aside className="practice-notice">Demonstration environment · Non-binding records</aside>
    <nav className="mb-5 flex flex-wrap gap-5" aria-label="Workspace links"><Link to="/procurement-lab">Public tenders</Link><Link to="/procurement-lab/contractor">Contractor workspace</Link>{user?.Designation === 'TenderOfficer' && <Link to="/procurement-lab/operations">Publication and evaluation</Link>}</nav>
    <header><div><p className="practice-eyebrow">Procurement</p><h1>{id ? 'Contract to commencement' : 'Contracts'}</h1><p>Every issued stage is recorded before the next action becomes available.</p></div><button type="button" disabled={busy} onClick={() => { setError(''); load().catch(e => setError(e.response?.data?.error || 'Refresh failed')) }}>Refresh</button></header>
    {id && <Link to="/procurement-lab/contracts">Back to contracts</Link>}
    {error && <p role="alert" className="practice-error">{error}</p>}
    {message && <p role="status" className="practice-success">{message}</p>}
    {!data && !error && <p role="status">Loading authorized records…</p>}
    {data && !id && <section aria-label="Authorized contracts" className="practice-records">{data.length === 0 ? <p>No contracts are available in your authorized records.</p> : data.map(record => <Link key={record.id} to={`/procurement-lab/contracts/${record.id}`}><span>{record.reference}</span><strong>{procurementLabel(record.title)}</strong><small>{record.status}</small></Link>)}</section>}
    {data && id && <>
      <section className="practice-work"><p>{data.reference}</p><h2>{procurementLabel(data.title)}</h2><p>Work order issuance alone does not authorize physical work. Agreement execution and assignment must precede commencement by the assigned Site Engineer.</p></section>
      <ol className="practice-timeline" aria-label="Mandatory contract sequence">{data.timeline.map((stage, index) => <li key={stage.key} className={`practice-stage practice-${stage.state}`} aria-current={stage.state === 'current' ? 'step' : undefined}>
        <span className="practice-number" aria-hidden="true">{index + 1}</span><div className="practice-stage-body"><div className="practice-stage-title"><h2>{stage.label}</h2><span className="practice-state">{stage.state}</span></div>
        {stage.event ? <><p>Reference: <strong>{stage.event.reference}</strong></p><p>Recorded by staff #{stage.event.actorId} · {formatTime(stage.event.at)}</p><button type="button" onClick={() => download(stage.key)}>Download record</button></> : <>
          <p>{stage.reason || (stage.key === 'L1' ? stage.prerequisite : `Prerequisite complete: ${stage.prerequisite}`)}</p>
          {stage.action && <form onSubmit={e => act(e, stage.action)}>
            {stage.available && <><label htmlFor={`ref-${stage.key}`}>Document reference<input id={`ref-${stage.key}`} value={reference} onChange={e => setReference(e.target.value)} required maxLength={200} disabled={busy}/></label>
              {stage.action === 'assign-engineer' && <div className="practice-engineer-field"><label htmlFor="practice-engineer">Site Engineer</label><select id="practice-engineer" value={engineerId} onChange={e => setEngineerId(e.target.value)} required disabled={busy}><option value="">Select authorized engineer</option>{engineers.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select></div>}</>}
            <button type="submit" disabled={!stage.available || busy} aria-describedby={`reason-${stage.key}`}>{busy && stage.available ? 'Recording…' : stage.label}</button><small id={`reason-${stage.key}`}>{stage.reason || 'The server validates current permissions and all preceding stages.'}</small>
          </form>}
        </>}</div>
      </li>)}</ol>
    </>}
  </section>
}
