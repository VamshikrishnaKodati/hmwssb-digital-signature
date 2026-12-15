import { Navigate } from 'react-router-dom'
import useCurrentUser from '../utils/useCurrentUser'
import { hasPermission } from '../utils/permissions'

export default function ReportPermissionGate({ children }) {
  const user = useCurrentUser({ requireFresh: true })
  if (user === undefined) return <p role="status" className="p-6 text-sm">Checking report access…</p>
  if (!hasPermission(user, 'reports.view')) return <Navigate to="/dashboard" replace />
  return children
}
