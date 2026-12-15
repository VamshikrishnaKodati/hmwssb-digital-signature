import { practiceUI } from '../../utils/deployment'
import { Link, NavLink, Routes, Route } from 'react-router-dom'
import PublicTenders, { PublicTenderDetail } from './PublicTenders'
import ContractorWorkspace, { ContractorSignIn, ContractorRegister, VerifyPracticeEmail } from './ContractorWorkspace'
import WmsBrand from '../../components/WmsBrand'
import ProcurementGuide from './ProcurementGuide'
import '../../styles/procurement-portal.css'

export default function ProcurementPortal() {
  if (!practiceUI) return <main className="lab-portal"><h1>The procurement portal is unavailable on this WMS service</h1><Link to="/login">Staff sign-in</Link></main>
  return <div className="lab-portal">
    <a className="lab-skip" href="#lab-content">Skip to content</a>
    <div className="lab-utility"><span>Waterworks · Procurement services</span><span>All schedules in India Standard Time (IST)</span></div>
    <header className="lab-top"><WmsBrand to="/procurement-lab" title="WMS Procurement Portal"/><p className="lab-masthead-note">Tender notices<br/><strong>Contractor services</strong></p></header>
    <nav className="lab-navigation" aria-label="Procurement navigation"><NavLink end to="/procurement-lab">Tenders</NavLink><NavLink to="/procurement-lab/contractor">Contractor workspace</NavLink><NavLink to="/procurement-lab/guide">How to participate</NavLink><Link to="/procurement-lab/contracts">Staff workspace</Link></nav>
    <div className="lab-banner">Demonstration environment · Non-binding records · No official submissions or payments</div>
    <main id="lab-content" className="lab-content lab-layout" tabIndex={-1}><div className="lab-primary"><Routes>
      <Route index element={<PublicTenders/>}/>
      <Route path="tenders/:id" element={<PublicTenderDetail/>}/>
      <Route path="sign-in" element={<ContractorSignIn/>}/>
      <Route path="register" element={<ContractorRegister/>}/>
      <Route path="verify" element={<VerifyPracticeEmail/>}/>
      <Route path="contractor/*" element={<ContractorWorkspace/>}/>
      <Route path="guide" element={<ProcurementGuide/>}/>
      <Route path="*" element={<><h1>Page not found</h1><Link to="/procurement-lab">Browse tenders</Link></>}/>
    </Routes></div><aside className="lab-services" aria-label="Contractor services">
      <section className="lab-service-panel"><h2>Contractor services</h2><Link to="/procurement-lab/register">Register your company <span aria-hidden="true">→</span></Link><Link to="/procurement-lab/sign-in">Contractor sign-in <span aria-hidden="true">→</span></Link><Link to="/procurement-lab/contractor">My registration and bids <span aria-hidden="true">→</span></Link></section>
      <section className="lab-service-panel"><h2>Before you submit</h2><ol><li>Check the notice, eligibility and schedule.</li><li>Complete registration and document review.</li><li>Prepare technical and financial documents separately.</li><li>Submit before closing and retain your receipt.</li></ol><Link to="/procurement-lab/guide">Read the participation guide <span aria-hidden="true">→</span></Link></section>
      <p className="lab-service-note">Financial bids stay sealed until the authorized opening stage. Registration approval does not establish tender-specific qualification.</p>
    </aside></main>
    <footer><strong>HMWSSB · WMS Procurement Portal</strong><p>Tender notices, contractor participation and works administration</p><nav aria-label="Footer services"><Link to="/procurement-lab">Browse tenders</Link><Link to="/procurement-lab/guide">Participation guide</Link><Link to="/login">Staff sign-in</Link></nav><small>Demonstration environment · Non-binding records · India Standard Time (IST)</small></footer>
  </div>
}
