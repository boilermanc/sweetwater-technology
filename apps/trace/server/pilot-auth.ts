import { createClient } from '@supabase/supabase-js'
import { randomBytes, randomInt } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { RequestError } from './actions.ts'
import type { PilotAuth } from './pilot.ts'

const trellis = 'https://horvjqqifgrzxesuxtfm.supabase.co'
const denied = () =>
  new RequestError(401, 'Your sign-in expired or the code was invalid. Request a new code.')

function verificationError(status?: number) {
  // The workspace ends its session on 401. Preserve it through a provider outage.
  if (status === 429) return new RequestError(429, 'Too many sign-in requests. Wait a minute and try again.')
  if (status === 400 || status === 401 || status === 403 || status === 422) return denied()
  return new RequestError(503, 'Trace could not verify your sign-in. Try again shortly.')
}

export function trellisPilotAuth(key: string, transport: typeof fetch = fetch): PilotAuth {
  // Each verification gets a fresh client: verifyOtp must never share session state among customers.
  const client = () =>
    createClient(trellis, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: (url, init) => transport(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(15000) }),
      },
    })
  return {
    async sendCode(email) {
      // Trace membership is checked before delivery. This works with public signup disabled on the shared hub.
      const db = client()
      const created = await db.auth.admin.createUser({ email })
      if (created.error && !['email_exists', 'user_already_exists'].includes(created.error.code ?? ''))
        throw new RequestError(503, 'Sign-in is temporarily unavailable.')
      // Trellis selects the Trace email template using this allowlisted redirect.
      // Sign-in still uses the code entered in the original workspace.
      const { error } = await db.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false, emailRedirectTo: 'https://trace.sweetwater.technology/' },
      })
      if (error)
        throw new RequestError(
          error.status === 429 ? 429 : 503,
          'Could not send a code. Wait a minute before trying again.',
        )
    },
    async verify(email, token) {
      const { data, error } = await client().auth.verifyOtp({ email, token, type: 'email' })
      if (error) throw verificationError(error.status)
      if (!data.session) throw denied()
      return data.session.access_token
    },
    async identify(token) {
      const { data, error } = await client().auth.getUser(token)
      if (error) throw verificationError(error.status)
      if (!data.user?.email_confirmed_at || !data.user.email) throw denied()
      return { uid: data.user.id, email: data.user.email.toLowerCase() }
    },
  }
}
// Offline demos only. Codes go into the operator's temporary directory, never the HTTP response.
export function localPilotAuth(directory: string): PilotAuth {
  const codes = new Map<string, { value: string; until: number; tries: number }>()
  const sessions = new Map<string, { email: string; until: number }>()
  return {
    async sendCode(email) {
      const value = String(randomInt(100000, 1000000))
      codes.set(email, { value, until: Date.now() + 600000, tries: 0 })
      await writeFile(join(directory, 'Latest pilot code.txt'), email + '\n' + value + '\n', { mode: 0o600 })
    },
    async verify(email, code) {
      const record = codes.get(email)
      if (!record || record.until < Date.now() || ++record.tries > 5 || record.value !== code) throw denied()
      codes.delete(email)
      const token = randomBytes(32).toString('base64url')
      sessions.set(token, { email, until: Date.now() + 3600000 })
      return token
    },
    async identify(token) {
      const session = sessions.get(token)
      if (!session || session.until < Date.now()) throw denied()
      return { uid: 'local:' + session.email, email: session.email }
    },
  }
}
