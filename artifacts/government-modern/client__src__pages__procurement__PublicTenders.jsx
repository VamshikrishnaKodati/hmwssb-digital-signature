import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { labRequest, labDownload, labTime } from '../../utils/labApi'
import { BidSubmission } from './ContractorWorkspace'
import { procurementLabel } from '../../utils/procurementPresentation'

export default function PublicTenders() {
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState(null), [error, setError] = useState('')
  const [search, setSearch] = useState(params.get('search') || ''), [state, setState] = useState(params.get('state') || '')
  useEffect(() => { let current = true; setData(null); setError(''); labRequest(`/public/tenders?${params}`).then(value => { if (current) setData(value) }).catch(e => { if (current) setError(e.message) }); return () => { current = false } }, [params])
  return <><div className="lab-heading"><div><p className="lab-kicker">Published tenders</p><h1>Tender notices</h1><p>Review the scope, schedule and published documents before preparing an offer.</p></div><Link className="lab-button" to="/procurement-lab/register">Contractor registration</Link></div>
    <form className="lab-filter" onSubmit={e => { e.preventDefault(); setParams({ search, state, page: '1' }) }}><label htmlFor="tender-search">Search title or reference<input id="tender-search" value={search} onChange={e => setSearch(e.target.value)} maxLength={200}/></label><div className="lab-field"><label htmlFor="tender-state">Submission window</label><select id="tender-state" value={state} onChange={e => setState(e.target.value)}><option value="">All windows</option><option value="open">Open</option><option value="upcoming">Upcoming</option><option value="closed">Closed</option></select></div><button type="submit">Search tenders</button></form>
    {error && <p className="lab-error" role="alert">{error}</p>}{!data && !error && <p role="status">Loading published notices…</p>}
    {data && <><p className="lab-muted">{data.total} published {data.total === 1 ? 'notice' : 'notices'}</p><section aria-label="Published tenders" className="lab-notices">{data.items.length === 0 ? <div className="lab-panel">No published tenders match this search.</div> : data.items.map(t => <article key={t.publicId} className="lab-notice"><div><p className="lab-kicker">{t.reference} · {procurementLabel(t.organization)}</p><h2><Link to={`/procurement-lab/tenders/${t.publicId}`}>{procurementLabel(t.title)}</Link></h2><p>{t.category}</p></div><div><span className={`lab-status lab-status-${t.state}`}>{t.state}</span><p>Submission closes<br/><strong>{labTime(t.submissionClosesAt)}</strong></p><Link to={`/procurement-lab/tenders/${t.publicId}`}>View tender and documents</Link></div></article>)}</section><div className="lab-pagination"><button disabled={data.page <= 1} onClick={() => setParams({ search, state, page: String(data.page - 1) })}>Previous page</button><span>Page {data.page}</span><button disabled={data.page * data.pageSize >= data.total} onClick={() => setParams({ search, state, page: String(data.page + 1) })}>Next page</button></div></>}
  </>
}

export function PublicTenderDetail() {
  const { id } = useParams()
  const [data, setData] = useState(null), [error, setError] = useState(''), [refresh, setRefresh] = useState(0)
  useEffect(() => { let current = true; setData(null); setError(''); labRequest(`/public/tenders/${id}`).then(value => { if (current) setData(value) }).catch(e => { if (current) setError(e.message) }); return () => { current = false } }, [id, refresh])
  return <><Link to="/procurement-lab">Back to tenders</Link>{error && <p className="lab-error" role="alert">{error}</p>}{!data && !error && <p role="status">Loading published version…</p>}{data && <>
    <div className="lab-heading"><div><p className="lab-kicker">{data.reference} · Published version {data.publishedVersion}</p><h1>{procurementLabel(data.title)}</h1><p>{procurementLabel(data.organization)} · {data.category}</p></div><button onClick={() => setRefresh(n => n + 1)}>Refresh tender</button></div>
    <div className="lab-detail-grid"><section className="lab-panel"><h2>Scope and eligibility</h2><p>{data.scope}</p><h3>Eligibility</h3><p>{data.eligibility}</p><h3>Earnest money</h3><p>{data.emd}</p></section><section className="lab-panel"><h2>Schedule · India time</h2><dl><dt>Submission opens</dt><dd>{labTime(data.submissionOpensAt)}</dd><dt>Submission closes</dt><dd>{labTime(data.submissionClosesAt)}</dd><dt>Technical opening from</dt><dd>{labTime(data.technicalOpensAt)}</dd><dt>Financial opening from</dt><dd>{labTime(data.financialOpensAt)}</dd></dl><p><span className={`lab-status lab-status-${data.state}`}>{data.state}</span></p><p className="lab-muted">Acceptance is checked against database time after transaction locks. Starting a request before closing does not reserve a place.</p></section></div>
    {(procurementLabel(data.title) !== data.title || procurementLabel(data.organization) !== data.organization) && <details className="lab-panel"><summary>Published record details</summary><dl><dt>Original publication title</dt><dd>{data.title}</dd><dt>Original organization label</dt><dd>{data.organization}</dd></dl><p className="lab-muted">The original notice and downloaded documents remain the issued record.</p></details>}
    <section className="lab-panel"><h2>Published documents</h2><ul className="lab-document-list">{data.documents.map(d => <li key={d.id}><button onClick={() => labDownload(`/public/tenders/${id}/documents/${d.id}`,`UNOFFICIAL-LAB-${d.kind}.${d.kind === 'NIT' ? 'pdf' : 'xlsx'}`).catch(e => setError(e.message))}>Download {d.kind}</button><small>SHA-256: {d.sha256}</small></li>)}</ul></section>
    <BidSubmission key={id} tender={data}/>
  </>}</>
}
