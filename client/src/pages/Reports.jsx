import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDownToLine, ArrowRight, BarChart3, BookOpen, FileDown, RefreshCw, Search } from 'lucide-react'
import api from '../utils/api'
import toast from 'react-hot-toast'
import { downloadExport } from '../utils/download'
import useCurrentUser from '../utils/useCurrentUser'
import { hasPermission } from '../utils/permissions'
import AnalyticsChart, { TrendChart } from '../components/reports/AnalyticsChart'
import '../styles/reports-analytics.css'

const REPORTS = [
  ['estimate-register', 'Estimate Register', 'Every estimate in your authorized selection'],
  ['pending', 'Pending Estimates', 'Estimates awaiting financial approval across the six approval desks'],
  ['approved', 'Approved Estimates', 'Current final-approved estimates and downstream works'],
  ['tender', 'Tender Report', 'Tender records, dates and recorded values'],
  ['agency', 'Agency Report', 'Assigned agencies and agreement details'],
  ['work-progress', 'Work Progress Report', 'Recorded physical progress and inspection details'],
  ['billing', 'Billing Report', 'RA and final bills with their recorded amounts'],
  ['estimate-movement', 'Estimate Movement', 'Recorded workflow actions, versions and movements'],
]
const TABS = [{ key: 'analytics', label: 'Analytics', icon: BarChart3 }, { key: 'library', label: 'Report Library', icon: BookOpen }, { key: 'documents', label: 'Document Exports', icon: FileDown }]
const FILTER_KEYS = ['financialYear', 'dateFrom', 'dateTo', 'dateBasis', 'regionId', 'zoneId', 'divisionId', 'circleId', 'wardId', 'status']
const money = value => value == null ? 'Unavailable' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value))
const count = value => value == null ? 'Unavailable' : Number(value).toLocaleString('en-IN')
const elapsed = minutes => minutes == null ? 'Unavailable' : minutes < 60 ? `${Number(minutes).toFixed(1)} min` : minutes < 1440 ? `${(minutes / 60).toFixed(1)} hr` : `${(minutes / 1440).toFixed(1)} days`
const errorText = error => error.response?.data?.error || 'Unable to load this selection. Please retry.'
const queryString = values => new URLSearchParams(Object.entries(values).filter(([, value]) => value !== '' && value != null)).toString()
const csvCell = value => `"${String(value ?? '').replace(/^\s*[=+@-]/, "'$&").replace(/"/g, '""')}"`
const display = (key, value) => value == null ? '—' : /amount|total|cost|value|payment/i.test(key) && /^-?\d+(\.\d+)?$/.test(String(value)) ? money(value) : typeof value === 'object' ? JSON.stringify(value) : typeof value === 'boolean' ? value ? 'Yes' : 'No' : String(value)

function RecordTable({ rows }) {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState({ key: '', descending: false })
  const [page, setPage] = useState(1)
  const columns = rows.length ? Object.keys(rows[0]).filter(key => !/password|hash|certificate/i.test(key) && key !== 'ApprovalAgeState') : []
  const filtered = rows.filter(row => columns.some(key => String(row[key] ?? '').toLowerCase().includes(search.toLowerCase())))
  if (sort.key) filtered.sort((a, b) => {
    const left = a[sort.key], right = b[sort.key]
    const result = left == null ? 1 : right == null ? -1 : /^-?\d+(\.\d+)?$/.test(String(left)) && /^-?\d+(\.\d+)?$/.test(String(right)) ? Number(left) - Number(right) : String(left).localeCompare(String(right))
    return sort.descending ? -result : result
  })
  const totalPages = Math.max(1, Math.ceil(filtered.length / 10))
  const currentPage = Math.min(page, totalPages)
  return rows.length ? <>
    <label className="ra-record-search">Search records<input type="search" value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} placeholder="Search report records" /></label>
    {columns.length > 8 && <p className="ra-note">Scroll horizontally within the table to view all columns.</p>}
    <div className="ra-table-scroll ra-record-scroll" role="region" aria-label="Report records" tabIndex={0}><table className="ra-record-table"><thead><tr>{columns.map(key => <th key={key} scope="col" aria-sort={sort.key === key ? sort.descending ? 'descending' : 'ascending' : 'none'}><button onClick={() => setSort({ key, descending: sort.key === key && !sort.descending })}>{key.replace(/([a-z])([A-Z])/g, '$1 $2')}<span aria-hidden="true"> {sort.key === key ? sort.descending ? '↓' : '↑' : '↕'}</span></button></th>)}</tr></thead><tbody>{filtered.slice((currentPage - 1) * 10, currentPage * 10).map((row, index) => <tr key={index}>{columns.map(key => <td key={key}><span className={/name|description|remarks|report|details|reason/i.test(key) ? 'ra-cell-text' : undefined}>{key === 'EstimateNo' && row.EstimateID ? <Link to={`/estimates/${row.EstimateID}`}>{row[key]}</Link> : key === 'ApprovalAgeMinutes' ? row.ApprovalAgeState === 'not-applicable' ? 'Not applicable' : elapsed(row[key]) : display(key, row[key])}</span></td>)}</tr>)}</tbody></table></div>
    {!filtered.length && <p className="ra-empty">No matching records</p>}
    <div className="ra-pagination"><button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous page</button><span>Page {currentPage} of {totalPages} · {filtered.length} records</span><button disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>Next page</button></div>
  </> : <p className="ra-empty">No records match this selection</p>
}

function Metric({ label, value, detail, onClick, tone }) {
  return <button className={`ra-metric ${tone || ''}`} onClick={onClick} disabled={!onClick}>
    <span>{label}</span><strong>{value}</strong><small>{detail}</small>{onClick && <ArrowRight aria-hidden="true" size={16} />}
  </button>
}

function ModulePanel({ title, data, reportKey, onOpen }) {
  if (!data) return null
  return <section className="ra-panel ra-module"><header><h2>{title}</h2><p>{data.state === 'unavailable' ? 'Access or evidence required' : 'Recorded operational data'}</p></header>
    {data.state === 'unavailable' ? <p className="ra-empty">{data.reason?.startsWith('Requires') ? 'Your current permissions do not include this analytics module' : data.reason}</p> : data.state === 'empty' ? <p className="ra-empty">No recorded data for this selection</p> : <>
      {data.distribution && <dl className="ra-module-values">{data.distribution.map(row => <div key={row.label}><dt>{row.label?.replace(/_/g, ' ') || 'Unspecified'}</dt><dd>{count(row.count)} records{row.amount != null && ` · ${money(row.amount)}`}{row.net != null && ` · ${money(row.net)} net`}</dd></div>)}</dl>}
      {data.rows && <div className="ra-table-scroll"><table><thead><tr><th>Agency</th><th>Works</th><th>Agreement value</th><th>Completed</th><th>Delayed</th></tr></thead><tbody>{data.rows.map(row => <tr key={row.label}><th>{row.label}</th><td>{row.count}</td><td>{money(row.agreementValue)}</td><td>{row.completed}</td><td>{row.delayed}</td></tr>)}</tbody></table></div>}
      {data.processing?.sampleCount != null && <p className="ra-note">{data.processingBasis || 'Publication to award'}: {elapsed(data.processing.meanMinutes)} · {data.processing.sampleCount} valid samples</p>}
      {data.missingPublicationDates > 0 && <p className="ra-note">{data.missingPublicationDates} tenders have no recorded publication timestamp</p>}
      {data.values && <p className="ra-note">Recorded tender value: {money(data.values.estimatedValue)}</p>}
      {data.comparison && <p className="ra-note">Matched tender-to-agreement values: {money(data.comparison.estimatedValue)} / {money(data.comparison.agreementValue)} · {data.comparison.coverage} matched tenders</p>}
      {data.latest && <RecordTable rows={data.latest} />}
      {data.history && <details><summary>Dated progress history</summary><RecordTable rows={data.history} /></details>}
      {data.measurements && <dl className="ra-module-values">{data.measurements.map(row => <div key={row.label}><dt>Measurement: {row.label}</dt><dd>{count(row.count)}</dd></div>)}</dl>}
      {data.coverage && <p className="ra-note">Dated progress coverage: {data.coverage.datedWorks}/{data.coverage.works} works. No portfolio completion percentage is inferred.</p>}
      {data.bottlenecks && <dl className="ra-module-values">{data.bottlenecks.map(row => <div key={row.label}><dt>Bill queue: {row.label}</dt><dd>{count(row.count)}</dd></div>)}</dl>}
      {data.types && <p className="ra-note">{data.types.map(row => `${row.label}: ${row.count}`).join(' · ')}</p>}
      {Array.isArray(data.processing) && <details><summary>Recorded bill processing intervals</summary><RecordTable rows={data.processing} /></details>}
      {data.payments && <><h3>Recorded payments</h3><RecordTable rows={data.payments.map(row => ({ Date: row.date, Count: row.count, PaymentAmount: row.amount }))} /><p className="ra-note">Cheques issued: {data.cheque?.count || 0} · {money(data.cheque?.amount)}. Issuance is not confirmed payment.</p><p className="ra-note">Outstanding: {money(data.outstanding?.amount)} · {data.outstanding?.covered || 0} of {data.outstanding?.bills || 0} bills have approved amounts</p></>}
    </>}
    {data.note && data.state !== 'unavailable' && <p className="ra-note">{data.note}</p>}
    {data.currentSla && <p className="ra-note">Current SLA: {data.currentSla.tracked}/{data.currentSla.cases} tracked · {data.currentSla.overdue} overdue · {data.currentSla.recordedWarnings} recorded warnings</p>}
    {reportKey && data.state !== 'unavailable' && <button className="ra-text-button" onClick={() => onOpen(reportKey)}>Open related report <ArrowRight size={16} aria-hidden="true" /></button>}
  </section>
}

export default function Reports() {
  const currentUser = useCurrentUser({ requireFresh: true })
  const canExport = hasPermission(currentUser, 'estimate.view')
  const visibleTabs = TABS.filter(item => item.key !== 'documents' || canExport)
  const [params, setParams] = useSearchParams()
  const tab = TABS.some(t => t.key === params.get('tab')) ? params.get('tab') : 'analytics'
  const [filters, setFilters] = useState(() => Object.fromEntries(FILTER_KEYS.map(key => [key, params.get(key) || (key === 'dateBasis' ? 'created' : '')])))
  const applied = useMemo(() => Object.fromEntries(FILTER_KEYS.map(key => [key, params.get(key) || (key === 'dateBasis' ? 'created' : '')])), [params])
  const appliedQuery = queryString(applied)
  const [options, setOptions] = useState({})
  const [summary, setSummary] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [reportKey, setReportKey] = useState('estimate-register')
  const [reportSearch, setReportSearch] = useState('')
  const [reportRows, setReportRows] = useState([])
  const [drill, setDrill] = useState(null)
  const [recordPage, setRecordPage] = useState(1)
  const [records, setRecords] = useState(null)
  const [recordError, setRecordError] = useState('')
  const [exporting, setExporting] = useState('')
  const [estimateSearch, setEstimateSearch] = useState('')
  const [estimates, setEstimates] = useState([])
  const [selectedEstimate, setSelectedEstimate] = useState(null)
  const [searchBusy, setSearchBusy] = useState(false)
  const [documentError, setDocumentError] = useState('')
  const drillRef = useRef(null)

  useEffect(() => {
    let live = true
    api.get('/reports/options').then(res => { if (live) setOptions(res.data) }).catch(() => {})
    return () => { live = false }
  }, [reload])

  useEffect(() => {
    if (tab === 'documents') return
    let live = true
    setBusy(true); setError(''); setSummary(null); setReportRows([])
    const endpoint = tab === 'analytics' ? '/reports/analytics' : `/reports/${reportKey}`
    api.get(`${endpoint}?${appliedQuery}`).then(res => {
      if (!live) return
      if (tab === 'analytics') setSummary(res.data); else setReportRows(res.data)
    }).catch(err => { if (live) setError(errorText(err)) }).finally(() => { if (live) setBusy(false) })
    return () => { live = false }
  }, [tab, appliedQuery, reportKey, reload])

  useEffect(() => {
    if (!drill || tab !== 'analytics') return
    let live = true
    setRecords(null); setRecordError('')
    api.get(`/reports/analytics/records?${queryString({ ...applied, ...drill, page: recordPage })}`)
      .then(res => { if (live) setRecords(res.data) })
      .catch(err => { if (live) setRecordError(errorText(err)) })
    return () => { live = false }
  }, [drill, recordPage, appliedQuery, tab, reload])

  const chooseTab = key => { const next = new URLSearchParams(params); next.set('tab', key); setParams(next); setDrill(null) }
  const openRecords = (metric, bucket = '') => { setRecordPage(1); setDrill({ metric, bucket }); requestAnimationFrame(() => drillRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' })) }
  const openReport = key => { setReportKey(key); chooseTab('library') }
  const apply = event => {
    event.preventDefault()
    if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) { toast.error('From date must not be after to date'); return }
    const next = new URLSearchParams(params)
    for (const key of FILTER_KEYS) filters[key] ? next.set(key, filters[key]) : next.delete(key)
    setParams(next); setRecordPage(1); setDrill(null); setSelectedEstimate(null); setEstimates([])
  }
  const reset = () => { const clean = Object.fromEntries(FILTER_KEYS.map(key => [key, key === 'dateBasis' ? 'created' : ''])); setFilters(clean); setParams({ tab }); setDrill(null); setSelectedEstimate(null); setEstimates([]) }
  const reportCsv = () => {
    if (!reportRows.length) return
    const fields = Object.keys(reportRows[0]).filter(key => !/password|hash|certificate/i.test(key))
    const text = '\uFEFF' + [fields.map(csvCell).join(','), ...reportRows.map(row => fields.map(key => csvCell(row[key])).join(','))].join('\r\n')
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = `${reportKey}.csv`; link.click(); URL.revokeObjectURL(url)
  }
  const searchEstimates = async event => {
    event?.preventDefault(); if (!canExport) return
    setSearchBusy(true); setDocumentError(''); setSelectedEstimate(null); setEstimates([])
    try { const res = await api.get(`/exports/estimates?${queryString({ search: estimateSearch, ...applied })}`); setEstimates(res.data) }
    catch (err) { setDocumentError(errorText(err)) }
    finally { setSearchBusy(false) }
  }
  const exportDocument = async format => {
    if (!canExport || !selectedEstimate) return
    setExporting(format); setDocumentError('')
    try { const filename = await downloadExport(`/exports/${selectedEstimate.EstimateID}/${format}`, `estimate-${selectedEstimate.EstimateID}.${format === 'pdf' ? 'pdf' : 'xlsx'}`); toast.success(`${filename} downloaded`) }
    catch (err) { setDocumentError(errorText(err)) }
    finally { setExporting('') }
  }
  const k = summary?.kpis
  const activeReport = REPORTS.find(row => row[0] === reportKey)

  return <div className="reports-workspace">
    <header className="ra-page-heading"><div><p className="ra-eyebrow">HMWSSB · Works intelligence</p><h1>Reports & Analytics</h1><p>Follow estimates, approval queues and recorded work outcomes</p></div><button className="ra-button ra-secondary" onClick={() => tab === 'documents' ? searchEstimates() : setReload(value => value + 1)} aria-label="Refresh reports"><RefreshCw size={16} aria-hidden="true" />Refresh</button></header>
    <div className="ra-tabs" role="tablist" aria-label="Reports workspace" onKeyDown={event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
      event.preventDefault(); const current = visibleTabs.findIndex(item => item.key === tab); const next = event.key === 'Home' ? 0 : event.key === 'End' ? visibleTabs.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : visibleTabs.length - 1)) % visibleTabs.length
      chooseTab(visibleTabs[next].key); document.getElementById(`ra-tab-${visibleTabs[next].key}`)?.focus()
    }}>{visibleTabs.map(item => <button key={item.key} id={`ra-tab-${item.key}`} role="tab" aria-selected={tab === item.key} aria-controls={`ra-panel-${item.key}`} tabIndex={tab === item.key ? 0 : -1} onClick={() => chooseTab(item.key)}><item.icon size={16} aria-hidden="true" />{item.label}</button>)}</div>

    <form className="ra-filters" onSubmit={apply} aria-label="Authorized report filters">
      <div className="ra-filter-intro"><strong>Selection</strong><span>Within your authorized records</span></div>
      <div className="ra-filter-fields">
        <label>Financial year<select value={filters.financialYear} onChange={e => setFilters({ ...filters, financialYear: e.target.value })}><option value="">All years</option>{(options.financialYears || []).map(fy => <option key={fy}>{fy}</option>)}</select></label>
        <label>Date basis<select value={filters.dateBasis} onChange={e => setFilters({ ...filters, dateBasis: e.target.value })}><option value="created">Estimate created</option><option value="submitted">Recorded submission</option><option value="approved">Recorded final approval</option></select></label>
        <label>From date<input type="date" value={filters.dateFrom} onChange={e => setFilters({ ...filters, dateFrom: e.target.value })} /></label>
        <label>To date<input type="date" value={filters.dateTo} onChange={e => setFilters({ ...filters, dateTo: e.target.value })} /></label>
        <label>Estimate status<select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}><option value="">All statuses</option>{(options.statuses || []).map(status => <option key={status} value={status}>{status.replace(/_/g, ' ')}</option>)}</select></label>
        {['region', 'zone', 'division', 'circle', 'ward'].map(level => <label key={level}>{level === 'region' ? 'Corporation' : level[0].toUpperCase() + level.slice(1)}<select value={filters[level+'Id']} onChange={e => setFilters({ ...filters, [level+'Id']: e.target.value })}><option value="">All authorized</option>{(options[level+'s'] || []).map(node => <option key={node.id} value={node.id}>{node.name}</option>)}</select></label>)}
      </div><div className="ra-filter-actions"><button className="ra-button" type="submit">Apply selection</button><button className="ra-text-button" type="button" onClick={reset}>Reset</button><span>Dates include the full local day · India time</span></div>
    </form>

    <section role="tabpanel" id={`ra-panel-${tab}`} aria-labelledby={`ra-tab-${tab}`} tabIndex={0} className="ra-tab-panel" aria-busy={busy && tab !== 'documents'}>
      {error && tab !== 'documents' && <div role="alert" className="ra-error">{error}<button onClick={() => setReload(value => value + 1)}>Retry</button></div>}
      {busy && tab !== 'documents' && <p role="status" className="ra-loading">Loading authorized records…</p>}
      {tab === 'analytics' && summary && <>
        <div className="ra-selection-line"><span>{applied.financialYear || 'All financial years'} · {applied.dateBasis === 'created' ? 'Creation-date cohort' : applied.dateBasis === 'submitted' ? 'Submission-date cohort' : 'Final-approval-date cohort'}</span><time dateTime={summary.asOf}>Updated {new Date(summary.asOf).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST</time></div>
        <div className="ra-metrics">
          <Metric label="Total estimates" value={count(k.total)} detail="Distinct estimates in this selection" onClick={() => openRecords('total')} />
          <Metric label="Pending approvals" value={count(k.pending)} detail="Across the six financial approval desks" onClick={() => openRecords('pending')} />
          <Metric label="Historically approved" value={count(k.historicallyApproved)} detail={`${count(k.currentlyApproved)} currently in approved lifecycle states`} onClick={() => openRecords('historical-approved')} />
          <Metric label="Total estimate value" value={k.total && !k.valueCoverage ? 'Unavailable' : money(k.totalValue)} detail={`${k.valueCoverage} of ${k.total} estimates have a saved abstract`} />
          <Metric label="Verified approved value" value={k.historicallyApproved ? money(k.verifiedApprovedValue) : money(0)} detail={`${k.approvedValueCoverage} of ${k.historicallyApproved} final-approval snapshots verified`} />
          <Metric label="Overdue approvals" value={count(k.overdue)} detail={`${summary.coverage.slaTracked} of ${k.pending} current cases have reliable SLA timers`} onClick={() => openRecords('overdue')} tone={k.overdue ? 'ra-danger' : ''} />
        </div>
        <div className="ra-coverage"><button onClick={() => openRecords('reverted')}>{k.reverted} currently reverted</button><span>Ageing coverage: {summary.coverage.aged}/{summary.coverage.pending}</span><span>SLA coverage: {summary.coverage.slaTracked}/{summary.coverage.pending}</span></div>
        <div className="ra-chart-grid"><TrendChart title="Monthly estimate creation" description="Recorded creation months · select a month to inspect its estimates" rows={summary.monthly} onSelect={bucket => openRecords('month', bucket)} /><AnalyticsChart title="Estimate status distribution" description="Each estimate is counted once in its current state" rows={summary.statuses} onSelect={bucket => openRecords('status', bucket)} /></div>
        <div className="ra-chart-grid ra-even"><TrendChart title="Submissions and final approvals" description="Distinct estimates per recorded event month" rows={summary.movements} series={[{ key: 'submissions', label: 'Submissions' }, { key: 'approvals', label: 'Final approvals' }]} onSelect={(bucket, series) => openRecords(series === 'submissions' ? 'submission-month' : 'approval-month', bucket)} /><AnalyticsChart title="Approval bottlenecks" description="Current approval desks · largest queues first" rows={[...summary.bottlenecks].sort((a, b) => b.count - a.count)} onSelect={bucket => openRecords('bottleneck', bucket)} /></div>
        <div className="ra-chart-grid ra-even"><AnalyticsChart title="Current approval ageing" description="Calendar time since a matching current receipt" rows={summary.ageing} onSelect={bucket => openRecords('ageing', bucket)} /><AnalyticsChart title="Current approval SLA" description="Stale or resolved timers are excluded from tracked coverage" rows={summary.sla} onSelect={bucket => openRecords('sla', bucket)} /></div>
        {summary.priorityCases?.length > 0 && <section className="ra-panel"><header><h2>Priority approval cases</h2><p>Up to ten current cases · reliable overdue timers first, then longest known age</p></header><RecordTable rows={summary.priorityCases} /></section>}
        <section className="ra-panel"><header><h2>Approval processing time</h2><p>Completed, identifiable approval episodes · actor IDs do not imply historical roles</p></header><div className="ra-duration-summary"><div><span>Mean elapsed time</span><strong>{elapsed(summary.processing.meanMinutes)}</strong></div><div><span>Median elapsed time</span><strong>{elapsed(summary.processing.medianMinutes)}</strong></div><div><span>Completed samples</span><strong>{summary.processing.sampleCount}</strong></div></div><p className="ra-note">{summary.processing.unmatchedActions} unpaired actions excluded. Historical SLA compliance is unavailable because historical episode targets were not saved.</p><details><summary>Processing samples by actor</summary><RecordTable rows={summary.processing.byUser.map(row => ({ Actor: `User ${row.userId}`, Samples: row.sampleCount, Mean: elapsed(row.meanMinutes), Median: elapsed(row.medianMinutes) }))} /></details></section>
        <section ref={drillRef} className="ra-panel ra-drill" aria-label="Analytics record drill-down"><header><h2>{drill ? 'Selected records' : 'Explore the records behind a figure'}</h2><p>{drill ? `${drill.metric.replace(/-/g, ' ')}${drill.bucket ? ' · ' + drill.bucket : ''}` : 'Select a KPI, month, status or approval category to open its matching records'}</p></header>{drill && <>{recordError ? <p role="alert" className="ra-error">{recordError}</p> : !records ? <p role="status">Loading matching records…</p> : <><div className="ra-record-toolbar"><span>{records.total} matching estimates</span><button className="ra-button ra-secondary" disabled={!records.total || Boolean(exporting)} onClick={async () => { setExporting('records'); try { await downloadExport(`/reports/analytics/records?${queryString({ ...applied, ...drill, format: 'csv' })}`, 'analytics-records.csv') } catch (err) { toast.error(errorText(err)) } finally { setExporting('') } }}><ArrowDownToLine size={16} aria-hidden="true" />Export matching CSV</button></div><RecordTable rows={records.rows} /><div className="ra-pagination"><button disabled={recordPage === 1} onClick={() => setRecordPage(value => value - 1)}>Previous records</button><span>Page {recordPage} of {Math.max(1, Math.ceil(records.total / records.pageSize))}</span><button disabled={recordPage * records.pageSize >= records.total} onClick={() => setRecordPage(value => value + 1)}>Next records</button></div></>}</>}</section>
        <div className="ra-section-heading"><h2>Delivery and financial outcomes</h2><p>Modules follow your existing permissions and recorded evidence</p></div>
        <div className="ra-chart-grid ra-even"><ModulePanel title="Tender lifecycle" data={summary.modules.tender} reportKey="tender" onOpen={openReport} /><ModulePanel title="Agency agreements" data={summary.modules.agency} reportKey="agency" onOpen={openReport} /><ModulePanel title="Physical work progress" data={summary.modules.progress} reportKey="work-progress" onOpen={openReport} /><ModulePanel title="Billing performance" data={summary.modules.billing} reportKey="billing" onOpen={openReport} /><ModulePanel title="Finance and recorded payments" data={summary.modules.finance} onOpen={openReport} /></div>
        <details className="ra-panel ra-definitions"><summary>Metric definitions and limitations</summary><p>Pending covers Submitted through ED Approved. Current approved lifecycle states are separate from estimates with a recorded historical final approval. Approved value uses matching saved version snapshots, not today’s estimate value.</p><p>Financial years are April–March. Date filters intersect the estimate cohort using the selected date basis. The event trend additionally restricts recorded event dates. Amounts are aggregated in PostgreSQL; missing evidence is shown as unavailable or as partial coverage.</p><p>Ageing requires a matching current owner, receipt and version. Processing durations exclude ambiguous episodes. Cheque issuance does not confirm payment. No portfolio physical completion percentage or historical SLA compliance is inferred.</p></details>
      </>}
      {tab === 'library' && <div className="ra-library"><aside aria-label="Report library"><label className="ra-search"><Search size={16} aria-hidden="true" /><input aria-label="Search report library" placeholder="Find a report" value={reportSearch} onChange={e => setReportSearch(e.target.value)} /></label>{REPORTS.filter(row => row[1].toLowerCase().includes(reportSearch.toLowerCase())).map(([key, title, description]) => <button key={key} aria-pressed={reportKey === key} onClick={() => setReportKey(key)}><strong>{title}</strong><span>{description}</span></button>)}</aside><section className="ra-panel"><header><h2>{activeReport[1]}</h2><p>{activeReport[2]}</p></header><div className="ra-record-toolbar"><span>{busy ? 'Loading…' : `${reportRows.length} authorized records`}</span><button className="ra-button ra-secondary" disabled={!reportRows.length || busy} onClick={reportCsv}><ArrowDownToLine size={16} aria-hidden="true" />Export CSV</button></div>{!busy && !error && <RecordTable rows={reportRows} />}</section></div>}
      {tab === 'documents' && (canExport ? <section className="ra-panel ra-documents"><header><h2>Export estimate documents</h2><p>Search authorized estimates by number or work name, then choose a document</p></header><form className="ra-document-search" onSubmit={searchEstimates}><label>Estimate number or work name<input value={estimateSearch} onChange={e => setEstimateSearch(e.target.value)} placeholder="Search estimates" /></label><button className="ra-button" type="submit" disabled={searchBusy}>{searchBusy ? 'Searching…' : 'Search estimates'}</button></form>{documentError && <p role="alert" className="ra-error">{documentError}</p>}<ul className="ra-estimate-results" aria-label="Authorized estimate results">{estimates.map(estimate => <li key={estimate.EstimateID}><button aria-pressed={selectedEstimate?.EstimateID === estimate.EstimateID} onClick={() => setSelectedEstimate(estimate)}><strong>{estimate.EstimateNo || `Estimate ${estimate.EstimateID}`}</strong><span>{estimate.NameOfWork}</span><small>{estimate.Status.replace(/_/g, ' ')} · {estimate.FinancialYear || 'Financial year unavailable'}</small></button></li>)}</ul>{!searchBusy && !estimates.length && <p className="ra-note">Search returns up to 25 authorized estimates within the current selection</p>}{selectedEstimate && <div className="ra-export-selection"><h3>{selectedEstimate.EstimateNo}</h3><p>{selectedEstimate.NameOfWork}</p><p className="ra-note">{selectedEstimate.Status.replace(/_/g, ' ')}</p><div>{['pdf', 'excel'].map(format => <button key={format} className="ra-button" disabled={Boolean(exporting)} onClick={() => exportDocument(format)}><FileDown size={16} aria-hidden="true" />{exporting === format ? 'Preparing document…' : `Download Complete ${format === 'pdf' ? 'PDF' : 'Excel'}`}</button>)}</div></div>}</section> : <p className="ra-empty">Your current permissions do not include estimate document exports</p>)}
    </section>
  </div>
}
