import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { fmt } from './utils'

// Presentation only: authoritative stages, counts and destinations are supplied.
export default function EstimatePipeline({ stages, title, viewLink, current, theme = 'default' }) {
  return (
    <section className="enterprise-approval" aria-labelledby="pipeline-heading">
      <div className="enterprise-approval-heading">
        <h2 id="pipeline-heading">{title}</h2>
        {viewLink && <Link to={viewLink} className="enterprise-view-link">View all <ArrowRight size={14} aria-hidden="true" /></Link>}
      </div>
      <div className="enterprise-pipeline-scroll">
        <ol className="enterprise-pipeline" style={{ '--pipeline-stages': stages.length }}>
          {stages.map(stage => {
            const ownRole = stage.key === current
            const occupied = stage.count > 0
            return (
              <li key={stage.key} data-own-role={ownRole || undefined} data-occupied={occupied || undefined}>
                <Link to={stage.to} title={`${stage.label} \u2014 ${fmt(stage.count)} estimates`}
                  aria-label={`${stage.label} \u2014 ${fmt(stage.count)} estimates`}
                  className={`workflow-stage-card enterprise-stage${ownRole ? ' current-stage-card' : ''}`}>
                  <span className="enterprise-stage-node" aria-hidden="true"><stage.icon size={16} /></span>
                  <span className="workflow-stage-label">{stage.label}</span>
                  <span className="workflow-stage-subtitle">{stage.sub}</span>
                  <span className="workflow-stage-count">{fmt(stage.count)}</span>
                  <span className="enterprise-stage-state">{ownRole ? 'Your role' : occupied ? 'Items in stage' : ''}</span>
                </Link>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
