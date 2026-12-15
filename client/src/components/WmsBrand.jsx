import { Link } from 'react-router-dom'
import Logo from './Logo'

/** Institutional identity shared by public, account and staff screens. */
export default function WmsBrand({ to = '/dashboard', title = 'Works Management System', compact = false }) {
  return <Link to={to} className={`wms-brand${compact ? ' wms-brand-compact' : ''}`}>
    <Logo size={52}/>
    <span className="wms-brand-copy"><span className="wms-brand-name">HMWSSB</span>
      <span className="wms-brand-authority">Hyderabad Metropolitan Water Supply &amp; Sewerage Board</span>
      <span className="wms-brand-product">{title}</span>
    </span>
  </Link>
}
