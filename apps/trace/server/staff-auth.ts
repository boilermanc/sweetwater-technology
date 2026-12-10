import { createClient } from '@supabase/supabase-js'
import { RequestError } from './actions.ts'

const trellis = 'https://horvjqqifgrzxesuxtfm.supabase.co'

export function trellisStaffVerifier(key: string, transport: typeof fetch = fetch) {
  const options = {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (url: Parameters<typeof fetch>[0], init?: RequestInit) =>
        transport(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(15000) }),
    },
  }
  const admin = createClient(trellis, key, options)
  const unavailable = () => new RequestError(503, 'Staff access could not be verified. Try again shortly.')

  return async (token: string): Promise<boolean> => {
    const { data: { user }, error } = await admin.auth.getUser(token)
    if (error) {
      if (error.status === 400 || error.status === 401 || error.status === 403) return false
      throw unavailable()
    }
    if (user?.role !== 'authenticated' || !user.email_confirmed_at) return false

    // Apply the same active membership and assurance policy as the Sweetwater portal.
    const caller = createClient(trellis, key, {
      ...options,
      global: { ...options.global, headers: { Authorization: 'Bearer ' + token } },
    })
    const { data, error: accessError } = await caller.rpc('sw_signalscout_can_access')
    if (accessError) {
      if (accessError.code === '42501' || accessError.code === 'PGRST301') return false
      throw unavailable()
    }
    return data === true
  }
}
