import { useId } from 'react'

export function ChartTable({ rows, onSelect, valueKey = 'count' }) {
  const hasAge = rows.some(row => 'oldestMinutes' in row)
  return <details className="ra-chart-table"><summary>View data table</summary><div className="ra-table-scroll"><table><thead><tr><th scope="col">Category</th><th scope="col">Records</th>{hasAge && <><th scope="col">Oldest age (hours)</th><th scope="col">Age coverage</th></>}</tr></thead><tbody>{rows.map(row => <tr key={row.label}><th scope="row">{onSelect ? <button onClick={() => onSelect(row.label)}>{row.label}</button> : row.label}</th><td>{row[valueKey]}</td>{hasAge && <><td>{row.oldestMinutes == null ? 'Unavailable' : (row.oldestMinutes / 60).toFixed(1)}</td><td>{row.ageCoverage}/{row.count}</td></>}</tr>)}</tbody></table></div></details>
}

const statusTone = label => ['Signed','FinalApproved','Completed','Normal'].includes(label) ? 'ra-success' : ['Reverted','Warning'].includes(label) ? 'ra-warning' : label === 'Overdue' ? 'ra-danger' : ['Unavailable','Draft'].includes(label) ? 'ra-muted' : ''

export default function AnalyticsChart({ title, description, rows = [], onSelect, tone = 'accent' }) {
  const id = useId()
  const max = Math.max(1, ...rows.map(row => Number(row.count)))
  return <section className="ra-panel" aria-labelledby={id}>
    <header><h2 id={id}>{title}</h2>{description && <p>{description}</p>}</header>
    {!rows.length || rows.every(row => Number(row.count) === 0) ? <p className="ra-empty">No records in this selection</p> : <div className="ra-bars" aria-label={title}>{rows.map(row => <button key={row.label} type="button" className={`ra-bar-row ra-${tone} ${statusTone(row.label)}`} disabled={!onSelect} onClick={() => onSelect?.(row.label)} title={`${row.label}: ${row.count} records${row.oldestMinutes != null ? ' · oldest ' + (row.oldestMinutes / 60).toFixed(1) + ' hours' : ''}`} aria-label={`${row.label}: ${row.count} records${onSelect ? '. Open records' : ''}`}>
      <span className="ra-bar-label">{row.label.replace(/_/g, ' ')}</span><span className="ra-bar-track" aria-hidden="true"><span style={{ width: `${Number(row.count) / max * 100}%` }} /></span><strong>{row.count}</strong>
    </button>)}</div>}
    <ChartTable rows={rows} onSelect={onSelect} />
  </section>
}

export function TrendChart({ title, description, rows = [], series = [{ key: 'count', label: 'Estimates' }], onSelect }) {
  const id = useId()
  const max = Math.max(1, ...rows.flatMap(row => series.map(s => Number(row[s.key] || 0))))
  const x = index => 40 + index * (600 / Math.max(1, rows.length - 1))
  const y = value => 190 - Number(value || 0) / max * 150
  return <section className="ra-panel ra-trend" aria-labelledby={id}>
    <header><h2 id={id}>{title}</h2><p>{description}</p></header>
    {!rows.length ? <p className="ra-empty">No recorded activity in this selection</p> : <>
      <div className="ra-legend">{series.map((s, i) => <span key={s.key}><i className={`ra-series-${i}`} />{s.label}</span>)}</div>
      <svg viewBox="0 0 680 230" role="img" aria-label={`${title}. ${rows.length} recorded months. Exact values and keyboard controls are in the table below`}>
        {[0, 1, 2, 3].map(i => <g key={i}><line x1="40" x2="650" y1={40 + i * 50} y2={40 + i * 50} className="ra-grid-line" /><text x="30" y={44 + i * 50} textAnchor="end">{Math.round(max * (1 - i / 3))}</text></g>)}
        {series.map((s, i) => <g key={s.key} className={`ra-series-${i}`}>
          <polyline points={rows.map((row, index) => `${x(index)},${y(row[s.key])}`).join(' ')} fill="none" strokeWidth="2.5" strokeDasharray={i ? '6 4' : undefined} />
          {rows.map((row, index) => <g key={row.label}><circle cx={x(index)} cy={y(row[s.key])} r="5"><title>{row.label}: {row[s.key] || 0} {s.label.toLowerCase()}</title></circle>{i === 0 && (rows.length < 13 || index % Math.ceil(rows.length / 10) === 0) && <text x={x(index)} y="216" textAnchor="middle">{row.label}</text>}</g>)}
        </g>)}
      </svg>
      <div className="ra-trend-controls" aria-label={`${title} drill-down`}>{rows.map(row => <button key={row.label} onClick={() => onSelect?.(row.label, series[0].key)}>{row.label}<strong>{row[series[0].key] || 0}</strong></button>)}</div>
    </>}
    <details className="ra-chart-table"><summary>View data table</summary><div className="ra-table-scroll"><table><thead><tr><th scope="col">Month</th>{series.map(s => <th key={s.key} scope="col">{s.label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.label}><th scope="row">{row.label}</th>{series.map(s => <td key={s.key}>{onSelect ? <button onClick={() => onSelect(row.label, s.key)}>{row[s.key] || 0}</button> : row[s.key] || 0}</td>)}</tr>)}</tbody></table></div></details>
  </section>
}
