import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { fmt } from './utils'

// Manager-only presentation of the existing stage configuration and destinations.
// "Your role" identifies the viewer; counts identify where their estimates sit.
export default function ManagerApprovalPipeline({ stages, title, viewLink, current }) {
  return (
    <section className="manager-approval" aria-labelledby="pipeline-heading">
      <div className="manager-approval-heading">
        <div>
          <h2 id="pipeline-heading">{title}</h2>
          <p>Where your estimates are across the approval chain</p>
        </div>
        <Link to={viewLink} className="manager-view-link">View all <ArrowRight size={14} aria-hidden="true" /></Link>
      </div>
      <ol className="manager-approval-flow">
        {stages.map(stage => {
          const ownRole = stage.key === current
          const postApproval = stage.key === 'Approved'
          const pending = stage.count > 0 && !postApproval
          return (
            <li key={stage.key} data-stage={stage.key} data-pending={pending || undefined} data-own-role={ownRole || undefined}>
              <Link
                to={stage.to}
                className={`workflow-stage-card manager-approval-stage${ownRole ? ' current-stage-card' : ''}`}
                aria-label={`${stage.label} — ${fmt(stage.count)} estimates`}
                aria-describedby={`manager-stage-${stage.key}`}
                title={postApproval ? 'Approved and subsequent work stages' : `${stage.label} — ${fmt(stage.count)} estimates`}
              >
                <span className="manager-stage-node" aria-hidden="true"><stage.icon size={16} /></span>
                <span className="manager-stage-label">{stage.label}</span>
                <span className="manager-stage-description">{postApproval ? 'Approval complete' : stage.sub}</span>
                <span className="manager-stage-count">{fmt(stage.count)}<small>estimates</small></span>
                <span id={`manager-stage-${stage.key}`} className="manager-stage-state">
                  {ownRole ? 'Your role' : pending ? 'Pending work' : postApproval ? 'Later stages included' : 'No pending work'}
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
