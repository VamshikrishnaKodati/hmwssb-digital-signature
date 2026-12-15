import { useEffect, useState } from 'react'
import api from './api'

// Share simultaneous shell/page checks without caching an authorization result.
let profileRequest
function requestProfile() {
  if (!profileRequest) profileRequest = api.get('/auth/profile').finally(() => { profileRequest = null })
  return profileRequest
}

// Returns the current user, refreshed from GET /auth/profile so permission
// grants/revokes made through Role & Permission Management take effect in the
// UI without a fresh login. Falls back to the login-time localStorage snapshot
// while the refresh is in flight or if it fails.
// requireFresh is used by permission gates: undefined = loading, null = failed.
// These gates never trust a locally stored permission snapshot.
export default function useCurrentUser({ requireFresh = false } = {}) {
  const [user, setUser] = useState(() => requireFresh ? undefined : JSON.parse(localStorage.getItem('user') || '{}'))

  useEffect(() => {
    let live = true
    const refresh = () => {
      if (requireFresh && live) setUser(undefined)
      requestProfile()
        .then(res => { if (live) setUser(res.data) })
        .catch(() => { if (live && requireFresh) setUser(null) })
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => { live = false; window.removeEventListener('focus', refresh) }
  }, [requireFresh])

  return user
}
