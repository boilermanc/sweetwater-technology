import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import type { ClientData } from '../model.ts'
import type { StaffPilotOverview, StaffPilotStatus } from '../pilot-model.ts'
import { fixtures } from './fixtures.ts'
import { RequestError } from './actions.ts'

type PilotOverviewProjection = {
  id: string
  name: string
  credits: number
  ownerId: string | null
  expires: number
  firstStudy: string | null
}

function pilotOverview(row: PilotOverviewProjection, now: number): StaffPilotOverview {
  let status: StaffPilotStatus
  if (row.firstStudy) status = 'workflow-started'
  else if (row.ownerId) status = 'signed-in'
  else status = row.expires > now ? 'invited' : 'invite-expired'
  return { workspaceId: row.id, companyName: row.name, credits: row.credits, status }
}

export interface Store {
  insert(data: ClientData): Promise<boolean>
  findPilotsByOwner(email: string): Promise<{ id: string; name: string }[]>
  listPilotOverview(offset: number, limit: number): Promise<StaffPilotOverview[]>
  listIds(): Promise<string[]>
  read(clientId: string): Promise<ClientData | undefined>
  save(data: ClientData, expected: number): Promise<void>
}
export function conflict(): never {
  throw new RequestError(409, 'Another edit was saved. Reload this study before saving again.')
}

// One server owns the offline store. Queue the entire compare-and-replace operation.
export function fileStore(directory: string): Store {
  mkdirSync(directory, { recursive: true })
  const path = join(directory, 'fictional-studies.json')
  if (!existsSync(path)) writeFileSync(path, JSON.stringify(fixtures()), { flag: 'wx', mode: 0o600 })
  const read = async () => JSON.parse(await readFile(path, 'utf8')) as ClientData[]
  let pendingWrite = Promise.resolve()
  function update(change: (rows: ClientData[]) => void) {
    const write = pendingWrite.then(async () => {
      const rows = await read()
      change(rows)
      await writeFile(path + '.new', JSON.stringify(rows), { mode: 0o600 })
      await rename(path + '.new', path)
    })
    pendingWrite = write.catch(() => {})
    return write
  }
  return {
    insert(data) {
      let created = false
      return update((rows) => {
        if (rows.some((row) => row.client.id === data.client.id)) return
        rows.push(data)
        created = true
      }).then(() => created)
    },
    async findPilotsByOwner(email) {
      return (await read())
        .filter((row) => row.pilot?.owner.email === email)
        .map(({ client: { id, name } }) => ({ id, name }))
    },
    async listPilotOverview(offset, limit) {
      const now = Date.now()
      return (await read())
        .flatMap(({ client, pilot }) => pilot ? [{
          id: client.id,
          name: client.name,
          credits: pilot.credits,
          ownerId: pilot.owner.uid ?? null,
          expires: pilot.owner.expires,
          firstStudy: pilot.studies[0]?.id ?? null,
        }] : [])
        .sort((a, b) => b.expires - a.expires || a.id.localeCompare(b.id))
        .slice(offset, offset + limit)
        .map((row) => pilotOverview(row, now))
    },
    async listIds() {
      return (await read()).map((row) => row.client.id)
    },
    async read(id) {
      return (await read()).find((row) => row.client.id === id)
    },
    save(data, expected) {
      return update((rows) => {
        const index = rows.findIndex((row) => row.client.id === data.client.id)
        if (rows[index]?.revision !== expected) conflict()
        rows[index] = { ...data, revision: expected + 1 }
      })
    },
  }
}

// Switchboard binds both repositories to the Trellis hub. Only the server imports this module.
export function trellisStore(secret: string, transport: typeof fetch = fetch) {
  if (!secret) throw new Error('Set the server-only TRACE_TRELLIS_KEY to use the Trellis database.')
  const db = createClient('https://horvjqqifgrzxesuxtfm.supabase.co', secret, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => transport(input, { ...init, redirect: 'error' }) },
  })
  const table = () => db.from('sw_trace_clients')
  const store: Store & { seedFictionalClients(): Promise<void> } = {
    async insert({ client, studies, pilot }) {
      const { data, error } = await table()
        .upsert([{ id: client.id, payload: { client, studies, pilot } }], {
          onConflict: 'id',
          ignoreDuplicates: true,
        })
        .select('id')
      if (error) throw error
      return !!data?.length
    },
    async findPilotsByOwner(email) {
      const { data, error } = await table()
        .select('id,name:payload->client->>name')
        .eq('payload->pilot->owner->>email', email)
      if (error) throw error
      return (data ?? []) as { id: string; name: string }[]
    },
    async listPilotOverview(offset, limit) {
      // Select presence and counts only. No owner or workflow details reach the portal.
      const { data, error } = await table()
        .select([
          'id',
          'name:payload->client->>name',
          'credits:payload->pilot->credits',
          'ownerId:payload->pilot->owner->>uid',
          'expires:payload->pilot->owner->expires',
          'firstStudy:payload->pilot->studies->0->>id',
        ].join(','))
        .not('payload->pilot->owner->>email', 'is', null)
        .order('payload->pilot->owner->expires', { ascending: false })
        .order('id')
        .range(offset, offset + limit - 1)
      if (error) throw error
      const now = Date.now()
      return ((data ?? []) as unknown as PilotOverviewProjection[]).map((row) => pilotOverview(row, now))
    },
    async listIds() {
      const { data, error } = await table().select('id')
      if (error) throw error
      return (data ?? []).map((row) => row.id as string)
    },
    async read(id) {
      const { data, error } = await table().select('payload,revision').eq('id', id).maybeSingle()
      if (error) throw error
      return data ? ({ ...data.payload, revision: data.revision } as ClientData) : undefined
    },
    async save(data, expected) {
      const { data: saved, error } = await table()
        .update({
          payload: { client: data.client, studies: data.studies, pilot: data.pilot },
          revision: expected + 1,
        })
        .eq('id', data.client.id)
        .eq('revision', expected)
        .select('id')
      if (error) throw error
      if (!saved?.length) conflict()
    },
    async seedFictionalClients() {
      const rows = fixtures().map(({ client, studies }) => ({ id: client.id, payload: { client, studies } }))
      const { error } = await table().upsert(rows, { onConflict: 'id', ignoreDuplicates: true })
      if (error) throw error
    },
  }
  return store
}
