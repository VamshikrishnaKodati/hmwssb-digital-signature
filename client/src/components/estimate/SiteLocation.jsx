import { useState } from 'react'

const buttonClass = 'rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium'
const fieldClass = 'mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5'

export function SiteLocationFields({ value, onChange }) {
  const [coordinates, setCoordinates] = useState(null)
  const [error, setError] = useState('')
  const latitude = coordinates?.latitude ?? value?.latitude ?? ''
  const longitude = coordinates?.longitude ?? value?.longitude ?? ''

  function confirmPin() {
    const lat = Number(latitude)
    const lon = Number(longitude)
    if (String(latitude).trim() === '' || String(longitude).trim() === ''
        || !Number.isFinite(lat) || !Number.isFinite(lon)
        || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      setError('Enter latitude from −90 to 90 and longitude from −180 to 180.')
      return
    }
    onChange({ ...value, latitude: lat, longitude: lon })
    setCoordinates(null)
    setError('')
  }

  return (
    <details className="mt-3 rounded-lg border border-slate-200 p-3 text-sm">
      <summary className="cursor-pointer font-medium">Work-site location (optional){value?.latitude != null ? ' · Pin confirmed' : ''}</summary>
      <label className="mt-3 block">
        Landmark note
        <textarea className={fieldClass} rows={2} maxLength={500}
          placeholder="Example: Start at the junction beside the school; continue east to the next junction."
          value={value?.landmark ?? ''}
          onChange={event => onChange({ ...value, landmark: event.target.value })} />
      </label>
      <div className="my-2 grid grid-cols-2 gap-3">
        <label>Latitude
          <input className={fieldClass} inputMode="decimal" value={latitude}
            onChange={event => { setCoordinates({ latitude: event.target.value, longitude }); setError('') }} />
        </label>
        <label>Longitude
          <input className={fieldClass} inputMode="decimal" value={longitude}
            onChange={event => { setCoordinates({ latitude, longitude: event.target.value }); setError('') }} />
        </label>
      </div>
      {error && <p role="alert" className="mb-2 text-xs text-red-700">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} onClick={confirmPin}>Confirm site pin</button>
        {value?.latitude != null && (
          <button type="button" className={buttonClass} onClick={() => {
            onChange({ landmark: value.landmark ?? '' })
            setCoordinates(null)
            setError('')
          }}>Remove pin</button>
        )}
        {coordinates && <span className="text-xs text-slate-600">Confirm the coordinates to include this pin when you save.</span>}
      </div>
      <SiteLocationSummary value={value?.latitude == null ? null : { latitude: value.latitude, longitude: value.longitude }} />
    </details>
  )
}

export function SiteLocationSummary({ value }) {
  const [shownPin, setShownPin] = useState(null)
  const { latitude, longitude, landmark } = value ?? {}
  const hasPin = Number.isFinite(latitude) && Number.isFinite(longitude)
  if (!hasPin && !landmark) return null

  const pin = hasPin ? `${latitude},${longitude}` : null
  const bbox = hasPin ? [
    Math.max(-180, longitude - 0.006), Math.max(-90, latitude - 0.004),
    Math.min(180, longitude + 0.006), Math.min(90, latitude + 0.004),
  ].join(',') : null

  return (
    <section aria-label="Work-site location" className="mt-3 rounded-lg border border-slate-200 p-3 text-sm">
      <p className="font-medium">Work-site location</p>
      {landmark && <p className="mt-1 break-words whitespace-pre-wrap">{landmark}</p>}
      {hasPin && (
        <>
          <p className="mt-1 text-slate-600">{latitude}, {longitude}</p>
          {shownPin === pin ? (
            <iframe title="Work-site pin on OpenStreetMap" className="mt-2 h-56 w-full rounded-md border border-slate-200"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${encodeURIComponent(pin)}`} />
          ) : (
            <button type="button" className={`mt-2 ${buttonClass}`} onClick={() => setShownPin(pin)}>
              Show map on OpenStreetMap
            </button>
          )}
        </>
      )}
    </section>
  )
}
