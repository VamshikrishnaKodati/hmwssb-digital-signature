const csrfKey = 'procurement-lab-csrf'
export function rememberLabCsrf(value) {
  if (value) sessionStorage.setItem(csrfKey, value)
  else sessionStorage.removeItem(csrfKey)
}
export async function labRequest(path, { method = 'GET', body, staff = false, headers = {} } = {}) {
  const raw = body instanceof Blob
  const response = await fetch(`/api${path}`, {
    method, credentials: 'same-origin',
    headers: { ...(raw ? { 'Content-Type': body.type } : { 'Content-Type': 'application/json' }), ...(staff ? { Authorization: `Bearer ${localStorage.getItem('token') || ''}` } : { 'X-Lab-CSRF': sessionStorage.getItem(csrfKey) || '' }), ...headers },
    ...(body === undefined ? {} : { body: raw ? body : JSON.stringify(body) }),
  })
  const result = await response.json()
  if (!response.ok) throw Object.assign(new Error(result.error?.message || 'Practice request failed'), { status: response.status })
  return result.data
}
export async function labDownload(path, filename, staff = false) {
  const response = await fetch(`/api${path}`, { credentials: 'same-origin', headers: staff ? { Authorization: `Bearer ${localStorage.getItem('token') || ''}` } : {} })
  if (!response.ok) { const json = await response.json(); throw new Error(json.error?.message || 'Document unavailable') }
  const url = URL.createObjectURL(await response.blob())
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export const labTime = value => value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST' : 'Not recorded'
