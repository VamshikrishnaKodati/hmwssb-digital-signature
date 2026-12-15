import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { labRequest, labDownload, labTime, rememberLabCsrf } from '../../utils/labApi'
import { procurementLabel } from '../../utils/procurementPresentation'

function useContractor() {
  const [account, setAccount] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState('')
  useEffect(() => { let current = true; labRequest('/contractor/me').then(value => { if (current) setAccount(value) }).catch(e => { if (current && e.status !== 401) setError(e.message) }).finally(() => { if (current) setLoading(false) }); return () => { current = false } }, [])
  return { account, setAccount, loading, error }
}
const messageOf = e => e.message || 'Request could not be completed'

export function ContractorSignIn() {
  const [params] = useSearchParams(), navigate = useNavigate()
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('')
    const fields = new FormData(e.currentTarget)
    try { const login = await labRequest('/contractor/login', { method: 'POST', body: { email: fields.get('email'), password: fields.get('password') } }); rememberLabCsrf(login.csrfToken); const next = params.get('next'); navigate(next?.startsWith('/procurement-lab/') && !next.startsWith('//') ? next : '/procurement-lab/contractor') }
    catch (e) { setError(messageOf(e)) } finally { setBusy(false) }
  }
  return <section className="lab-panel"><p className="lab-kicker">Contractor account</p><h1>Contractor sign-in</h1><p>Staff accounts use the separate <Link to="/login">staff sign-in</Link>.</p>{error && <p className="lab-error" role="alert">{error}</p>}<form className="lab-form" onSubmit={submit}><label htmlFor="contractor-email">Email address<input id="contractor-email" name="email" type="email" autoComplete="username" required/></label><label htmlFor="contractor-password">Password<input id="contractor-password" name="password" type="password" autoComplete="current-password" required maxLength={128}/></label><button disabled={busy}>{busy ? 'Signing in…' : 'Sign in as contractor'}</button></form><p><Link to="/procurement-lab/register">Register your company</Link></p></section>
}

export function ContractorRegister() {
  const [organizations, setOrganizations] = useState([]), [error, setError] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { labRequest('/public/organizations').then(setOrganizations).catch(e => setError(messageOf(e))) }, [])
  async function submit(e) {
    e.preventDefault(); const form = e.currentTarget, values = new FormData(form); setError(''); setMessage(''); setBusy(true)
    try { const result = await labRequest('/contractor/register', { method: 'POST', body: { email: values.get('email'), password: values.get('password'), companyName: values.get('companyName'), organizationId: Number(values.get('organizationId')), syntheticOnly: values.get('syntheticOnly') === 'on' } }); setMessage(result.message); form.reset() }
    catch (e) { setError(messageOf(e)) } finally { setBusy(false) }
  }
  return <section className="lab-panel"><p className="lab-kicker">Contractor registration</p><h1>Register your company</h1><p>Use a test email address ending in .test or .example. Verification links are available in the local mailbox. Registration approval is separate from tender qualification.</p>{error && <p role="alert" className="lab-error">{error}</p>}{message && <p role="status" className="lab-success">{message}</p>}<form className="lab-form" onSubmit={submit}><label htmlFor="company-name">Company name<input id="company-name" name="companyName" required maxLength={150}/></label><label htmlFor="registration-email">Email address<input id="registration-email" name="email" type="email" required maxLength={200}/></label><label htmlFor="registration-password">Password · at least 12 characters<input id="registration-password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label><div className="lab-field"><label htmlFor="practice-organization">Organization</label><select id="practice-organization" name="organizationId" required><option value="">Select organization</option>{organizations.map(o => <option key={o.id} value={o.id}>{procurementLabel(o.name)}</option>)}</select></div><label className="lab-checkbox"><input name="syntheticOnly" type="checkbox" required/>I confirm that the company details and uploaded documents are test data for this demonstration environment.</label><button disabled={busy || !organizations.length}>{busy ? 'Registering…' : 'Create account'}</button></form><p><Link to="/procurement-lab/sign-in">Already registered? Sign in</Link></p></section>
}

export function VerifyPracticeEmail() {
  const [params] = useSearchParams(), [message, setMessage] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  async function verify() { setBusy(true); setError(''); try { setMessage((await labRequest('/contractor/verify-email', { method: 'POST', body: { token: params.get('token') } })).message) } catch (e) { setError(messageOf(e)) } finally { setBusy(false) } }
  return <section className="lab-panel"><h1>Verify email address</h1><p>Confirm your email using the one-use verification link.</p>{error && <p role="alert" className="lab-error">{error}</p>}{message ? <><p role="status" className="lab-success">{message}</p><Link to="/procurement-lab/sign-in">Sign in as contractor</Link></> : <button onClick={verify} disabled={busy || !params.get('token')}>{busy ? 'Verifying…' : 'Verify email'}</button>}</section>
}

export function UploadDocument({ category, onUploaded }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  async function upload(e) { e.preventDefault(); const form = e.currentTarget, file = new FormData(form).get('file'); setBusy(true); setError(''); try { if (!file?.size || file.size > 5242880) throw new Error('Select a PDF, PNG or JPEG up to 5 MB'); await labRequest(`/contractor/documents?category=${category}`, { method: 'POST', body: file }); form.reset(); await onUploaded() } catch (e) { setError(messageOf(e)) } finally { setBusy(false) } }
  return <form className="lab-form" onSubmit={upload}><label htmlFor={`file-${category}`}>{category} document · maximum 5 MB<input id={`file-${category}`} name="file" type="file" accept="application/pdf,image/png,image/jpeg" required/></label><button className="secondary" disabled={busy}>{busy ? 'Uploading…' : `Upload ${category.toLowerCase()} document`}</button>{error && <p role="alert" className="lab-error">{error}</p>}</form>
}

function Receipt({ value }) {
  function download() { const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = `UNOFFICIAL-receipt-${value.receiptId}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000) }
  return <div className="lab-panel" aria-label="Bid receipt"><h2>Bid submission receipt</h2><dl><dt>Receipt</dt><dd>{value.receiptId}</dd><dt>Submission</dt><dd>{value.submissionId}</dd><dt>Publication version</dt><dd>{value.publicationVersion}</dd><dt>Accepted at</dt><dd>{labTime(value.acceptedAt)}</dd></dl><p>Your receipt includes the accepted publication version, timestamp and document hashes. This acknowledgement is non-binding.</p><button onClick={download}>Download receipt</button></div>
}

export default function ContractorWorkspace() {
  const { account, setAccount, loading, error: initialError } = useContractor()
  const [documents, setDocuments] = useState([]), [reviews, setReviews] = useState([]), [bids, setBids] = useState([]), [error, setError] = useState(''), [busy, setBusy] = useState(false), [receipt, setReceipt] = useState(null)
  const navigate = useNavigate()
  async function refresh() { const [registration, docs, ownBids] = await Promise.all([labRequest('/contractor/registration'), labRequest('/contractor/documents'), labRequest('/contractor/bids')]); setAccount(registration.account); setReviews(registration.reviews); setDocuments(docs); setBids(ownBids) }
  useEffect(() => { if (account?.accountId) refresh().catch(e => setError(messageOf(e))) }, [account?.accountId])
  async function act(operation) { setBusy(true); setError(''); try { await operation(); await refresh() } catch (e) { setError(messageOf(e)) } finally { setBusy(false) } }
  if (loading) return <p role="status">Loading your account…</p>
  if (!account) return <section className="lab-panel"><h1>Contractor workspace</h1>{initialError && <p role="alert" className="lab-error">{initialError}</p>}<p>Manage your company registration, supporting documents, submissions and receipts.</p><Link className="lab-button" to="/procurement-lab/sign-in">Contractor sign-in</Link> <Link to="/procurement-lab/register">Register company</Link></section>
  const editable = ['Draft', 'ChangesRequested'].includes(account.decision)
  return <><div className="lab-heading"><div><p className="lab-kicker">{account.email}</p><h1>{procurementLabel(account.companyName)}</h1><p><span className={`lab-status lab-status-${account.decision}`}>{account.decision}</span> · Email {account.emailVerified ? 'verified' : 'unverified'}</p></div><button className="secondary" onClick={async () => { try { await labRequest('/contractor/logout', { method: 'POST', body: {} }); rememberLabCsrf(null); navigate('/procurement-lab/sign-in') } catch (e) { setError(messageOf(e)) } }}>Sign out contractor</button></div>
    {error && <p role="alert" className="lab-error">{error}</p>}{!sessionStorage.getItem('procurement-lab-csrf') && <p className="lab-error">Sign in again in this tab before making changes. <Link to="/procurement-lab/sign-in">Contractor sign-in</Link></p>}
    <section className="lab-panel"><h2>Registration review</h2>{!account.emailVerified && <p>Open the verification link from the local operator mailbox before submitting registration.</p>}{editable && <><form className="lab-form" onSubmit={e => { e.preventDefault(); const name = new FormData(e.currentTarget).get('companyName'); act(() => labRequest('/contractor/profile', { method: 'PUT', body: { companyName: name, expectedVersion: account.version } })) }}><label htmlFor="correct-company">Company name<input id="correct-company" name="companyName" defaultValue={account.companyName} required maxLength={150}/></label><button disabled={busy} className="secondary">Save company correction</button></form><hr/><UploadDocument category="Registration" onUploaded={refresh}/><div className="lab-actions"><button disabled={busy || !account.emailVerified || !documents.some(d => d.Category === 'Registration')} onClick={() => act(() => labRequest('/contractor/registration/submit', { method: 'POST', body: { expectedVersion: account.version } }))}>Submit registration for review</button></div></>}{account.decision === 'Submitted' && <p>Awaiting the authorized Tender Officer. Registration evidence is locked during review.</p>}{reviews.map((r, i) => <article key={i}><h3>{r.Decision} · version {r.Version}</h3><p>{r.Remarks}</p><small>Reviewer #{r.ReviewerID} · {labTime(r.CreatedAt)}</small></article>)}</section>
    <section className="lab-panel"><h2>My documents</h2><ul className="lab-document-list">{documents.map(d => <li key={d.DocumentID}><button className="secondary" onClick={() => labDownload(`/contractor/documents/${d.DocumentID}`,`synthetic-${d.Category}.${d.MediaType === 'application/pdf' ? 'pdf' : d.MediaType === 'image/png' ? 'png' : 'jpg'}`).catch(e => setError(messageOf(e)))}>{d.Category} · {d.Size} bytes</button><small>SHA-256: {d.Sha256}</small></li>)}</ul><p className="lab-muted">Accepted formats: PDF, PNG and JPEG, up to 5 MB. Files are checked for format and size.</p></section>
    <section className="lab-panel"><h2>My bids</h2>{!bids.length ? <p>No accepted bids. <Link to="/procurement-lab">Browse published tenders</Link></p> : bids.map(b => <article key={b.submissionId}><h3>{procurementLabel(b.title)}</h3><p>Accepted {labTime(b.acceptedAt)} · version {b.publicationVersion}</p><div className="lab-actions"><Link to={`/procurement-lab/tenders/${b.publicationId}`}>View tender</Link><button className="secondary" onClick={() => labRequest(`/contractor/bids/${b.submissionId}/receipt`).then(setReceipt).catch(e => setError(messageOf(e)))}>View receipt</button></div></article>)}</section>{receipt && <Receipt value={receipt}/>}
  </>
}

export function BidSubmission({ tender }) {
  const { account, loading, error: initialError } = useContractor(), location = useLocation()
  const [documents, setDocuments] = useState([]), [selected, setSelected] = useState([]), [amount, setAmount] = useState(''), [acknowledged, setAcknowledged] = useState(false), [receipt, setReceipt] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const keyRef = useRef(null), digestRef = useRef(null)
  async function refresh() {
    const [docs, bids] = await Promise.all([labRequest('/contractor/documents'), labRequest('/contractor/bids')]); setDocuments(docs)
    const prior = bids.find(b => b.publicationId === tender.publicId); if (prior) setReceipt(await labRequest(`/contractor/bids/${prior.submissionId}/receipt`))
  }
  useEffect(() => { if (account?.accountId) refresh().catch(e => setError(messageOf(e))) }, [account?.accountId, tender.publicId])
  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true)
    const ids = category => documents.filter(d => d.Category === category && selected.includes(d.DocumentID)).map(d => d.DocumentID).sort()
    const body = { publicationVersion: tender.publishedVersion, technicalDocumentIds: ids('Technical'), financialDocumentIds: ids('Financial'), declarationDocumentIds: ids('Declaration'), emdDeclaration: { mode: 'SIMULATED', acknowledged }, financialOffer: { currency: 'INR', amount }, acknowledgedPublication: acknowledged }
    const digest = JSON.stringify(body), storageKey = `practice-bid-key:${account.accountId}:${tender.publicId}`
    const stored = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
    if (digestRef.current !== digest) { keyRef.current = stored?.digest === digest ? stored.key : crypto.randomUUID(); digestRef.current = digest; sessionStorage.setItem(storageKey, JSON.stringify({ digest, key: keyRef.current })) }
    try { setReceipt(await labRequest(`/contractor/tenders/${tender.publicId}/bids`, { method: 'POST', body, headers: { 'Idempotency-Key': keyRef.current } })); sessionStorage.removeItem(storageKey) }
    catch (e) { setError(messageOf(e)) } finally { setBusy(false) }
  }
  if (loading) return <p role="status">Checking your contractor registration…</p>
  if (!account) return <section className="lab-panel"><h2>Prepare an offer</h2>{initialError && <p role="alert" className="lab-error">{initialError}</p>}<p>A verified email address and approved contractor registration are required.</p><Link className="lab-button" to={`/procurement-lab/sign-in?next=${encodeURIComponent(location.pathname)}`}>Sign in to prepare a bid</Link></section>
  if (receipt) return <Receipt value={receipt}/>
  const approved = account.emailVerified && account.decision === 'Approved'
  return <section className="lab-panel"><h2>Prepare a two-envelope offer</h2>{error && <p role="alert" className="lab-error">{error}</p>}{!approved ? <p>Registration status: {account.decision}. <Link to="/procurement-lab/contractor">Complete registration and obtain review</Link> before bidding.</p> : tender.state !== 'open' ? <p>This submission window is {tender.state}. New offers cannot be submitted.</p> : <>
    <p>Technical and financial contents remain sealed until the authorized opening stages. Only your owned documents can be submitted. One accepted bid per company and tender.</p><p className="lab-muted">Keep pricing and quoted rates in the financial envelope. Anything placed in a technical file becomes visible to authorized technical evaluators when that envelope is opened.</p><div className="lab-detail-grid"><div><h3>Technical envelope</h3><UploadDocument category="Technical" onUploaded={refresh}/></div><div><h3>Financial envelope</h3><UploadDocument category="Financial" onUploaded={refresh}/></div></div>
    <form className="lab-form lab-form-wide" onSubmit={submit}><fieldset><legend>Select owned envelope documents</legend>{documents.filter(d => ['Technical', 'Financial', 'Declaration'].includes(d.Category)).map((d, i) => <label className="lab-checkbox" key={d.DocumentID}><input type="checkbox" checked={selected.includes(d.DocumentID)} onChange={e => setSelected(current => e.target.checked ? [...current, d.DocumentID] : current.filter(id => id !== d.DocumentID))}/>{d.Category} document {i + 1} · SHA-256 {d.Sha256.slice(0, 12)}</label>)}</fieldset><label htmlFor="financial-offer">Financial offer · INR<input id="financial-offer" value={amount} onChange={e => setAmount(e.target.value)} inputMode="decimal" pattern="[0-9]{1,12}(\.[0-9]{1,2})?" required placeholder="Amount with up to two decimals"/></label><label className="lab-checkbox"><input type="checkbox" checked={acknowledged} onChange={e => setAcknowledged(e.target.checked)} required/>I reviewed published version {tender.publishedVersion}, selected the correct envelopes and acknowledge simulated EMD only, with no real payment.</label><button disabled={busy || !acknowledged || !documents.some(d => d.Category === 'Technical' && selected.includes(d.DocumentID)) || !documents.some(d => d.Category === 'Financial' && selected.includes(d.DocumentID))}>{busy ? 'Validating and submitting…' : 'Submit sealed bid'}</button><small>Submissions must meet the published deadline and registration requirements. Keep the receipt for your records.</small></form>
  </>}</section>
}
