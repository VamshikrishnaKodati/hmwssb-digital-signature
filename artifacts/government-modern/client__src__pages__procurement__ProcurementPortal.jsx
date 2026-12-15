import { Link, NavLink, Routes, Route } from 'react-router-dom'
import PublicTenders, { PublicTenderDetail } from './PublicTenders'
import ContractorWorkspace, { ContractorSignIn, ContractorRegister, VerifyPracticeEmail } from './ContractorWorkspace'
import '../../styles/procurement-portal.css'

export default function ProcurementPortal() {
  if (import.meta.env.VITE_PROCUREMENT_LAB_ENABLED !== 'true') return <main className="lab-portal"><h1>The procurement portal is unavailable on this WMS service</h1><Link to="/login">Staff sign-in</Link></main>
  return <div className="lab-portal">
    <a className="lab-skip" href="#lab-content">Skip to content</a>
    <header className="lab-top"><Link to="/procurement-lab" className="lab-brand">WMS Procurement Portal<span>Tender notices and contractor services</span></Link><nav aria-label="Procurement navigation"><NavLink end to="/procurement-lab">Tenders</NavLink><NavLink to="/procurement-lab/contractor">Contractor workspace</NavLink><Link to="/procurement-lab/contracts">Staff workspace</Link></nav></header>
    <div className="lab-banner">Demonstration environment · Non-binding records · No official submissions or payments</div>
    <main id="lab-content" className="lab-content" tabIndex={-1}><Routes>
      <Route index element={<PublicTenders/>}/>
      <Route path="tenders/:id" element={<PublicTenderDetail/>}/>
      <Route path="sign-in" element={<ContractorSignIn/>}/>
      <Route path="register" element={<ContractorRegister/>}/>
      <Route path="verify" element={<VerifyPracticeEmail/>}/>
      <Route path="contractor/*" element={<ContractorWorkspace/>}/>
      <Route path="*" element={<><h1>Page not found</h1><Link to="/procurement-lab">Browse tenders</Link></>}/>
    </Routes></main>
    <footer>WMS Procurement Portal · India Standard Time (IST)</footer>
  </div>
}
