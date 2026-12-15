import { practiceUI } from '../utils/deployment'
import { useState, useEffect, Suspense } from 'react'
import { Link } from 'react-router-dom'
import api from '../utils/api'
import RoleDashboardRouter from './dashboards/RoleDashboardRouter'
import { roleLabel } from '../config/navConfig'

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  useEffect(() => { load() }, [])

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/dashboard/stats')
      setData(res.data)
    } catch (err) {
      setData(null)
      setError(err.response?.data?.error || err.message || 'Failed to load dashboard')
    }
    setLoading(false)
  }

  if (loading) return <div className="ec-loader"><div className="ec-spinner" /></div>
  if (!data) return (
    <div className="ec-loader flex flex-col items-center gap-3 text-sm text-[#475569]">
      <span>{error || 'Failed to load dashboard'}</span>
      <button type="button" onClick={load}
        className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-medium hover:opacity-90 transition-opacity">
        Retry
      </button>
    </div>
  )

  return (
    <Suspense fallback={<div className="ec-loader"><div className="ec-spinner" /></div>}>
      {data.role !== 'Manager' && (
        <header className="enterprise-dashboard-heading">
          <p>HMWSSB · Works administration</p>
          <h1>{roleLabel(data.role)} workspace</h1>
          <p>{user.Name}</p>
        </header>
      )}
      {practiceUI && ['TenderOfficer', 'DirectorOfAdministration', 'SiteEngineer'].includes(data.role) && (
        <div className="procurement-shortcut mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#CBD5E1] bg-white p-4">
          <div><p className="font-medium">Procurement</p><p className="text-sm text-[#475569]">Tender notices, bid evaluation, contracts and work commencement.</p><p className="mt-2 flex flex-wrap gap-4 text-sm"><Link className="underline" to="/procurement-lab">Public tenders</Link><Link className="underline" to="/procurement-lab/contractor">Contractor workspace</Link>{data.role === 'TenderOfficer' && <Link className="underline" to="/procurement-lab/operations">Publication and evaluation</Link>}</p></div>
          <Link to="/procurement-lab/contracts" className="inline-flex min-h-11 items-center rounded-md bg-[#142D48] px-4 py-2 text-sm font-medium text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#246F72]">Open procurement</Link>
        </div>
      )}
      <RoleDashboardRouter role={data.role} props={{ ...data, user }} />
    </Suspense>
  )
}
