import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { join } from 'node:path'
import type { ClientData, Session, Study, Summary, Workspace } from '../model.ts'
import { bad, changeStudy, createStudy, missing, RequestError } from './actions.ts'
import { conflict, type Store } from './store.ts'
import { addStaffPilotCredits, lookupStaffPilot, pilotRequest, provisionStaffPilot, type PilotAuth } from './pilot.ts'
import type { GenerateInterview } from './interview.ts'

const token = () => randomBytes(32).toString('base64url')
function send(res: ServerResponse, status: number, value: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(value))
}
async function body(req: IncomingMessage, maxBytes = 1500000) {
  if (req.headers['content-type'] !== 'application/json') bad('Expected a JSON request.')
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > maxBytes) throw new RequestError(413, 'The file is too large.')
    chunks.push(chunk)
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString())
    if (!value || typeof value !== 'object' || Array.isArray(value)) bad('Invalid request.')
    return value
  } catch {
    return bad('Invalid JSON request.')
  }
}
function summary(study: Study): Summary {
  return {
    id: study.id,
    clientId: study.clientId,
    name: study.name,
    goal: study.goal,
    status: study.status,
    steps: study.current.steps
      .filter((s) => !s.branchFrom)
      .slice(0, 3)
      .map((s) => s.name),
    branch: study.current.steps.find((s) => s.branchFrom)?.condition ?? '',
  }
}
function view(data: ClientData, study: Study, session: Session) {
  const isStaff = session.role === 'facilitator'
  const evidence = study.evidence
    .filter(
      (e) =>
        isStaff ||
        [study.current, study.proposed].some((m) => m?.steps.some((s) => s.evidenceIds.includes(e.id))),
    )
    .map((e) =>
      isStaff
        ? { ...e, bytes: undefined }
        : { id: e.id, clientId: e.clientId, studyId: e.studyId, title: e.title, kind: e.kind },
    )
  return {
    clientName: data.client.name,
    revision: data.revision,
    study: {
      ...study,
      people: isStaff ? study.people : '',
      tools: isStaff ? study.tools : '',
      exceptions: isStaff ? study.exceptions : '',
      evidence,
    },
  }
}
interface StaffPilots {
  allowedOrigin: string
  workspaceOrigin: string
  workspaceKey: string
  verifyStaff(token: string): Promise<boolean>
}
export function makeServer(
  store: Store,
  dist: string,
  pilotAuth?: PilotAuth,
  generateInterview?: GenerateInterview,
  staffPilots?: StaffPilots,
) {
  const sessions = new Map<string, Session>()
  const facilitators = { Clint: token(), Sheree: token() }
  for (const [name, access] of Object.entries(facilitators)) {
    sessions.set(access, { role: 'facilitator', name })
  }
  const reviewers = new Map<string, string>()
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    )
    try {
      const path = (req.url ?? '/').split('?')[0]
      if (!path.startsWith('/api/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') missing()
        const asset = /^\/assets\/([\w.-]+\.(js|css|woff2))$/.exec(path)
        const route =
          /^\/(?:studies(?:\/new|\/[\w-]+\/[\w-]+\/(?:setup|evidence|map|plan))?|demo(?:\/(?:walkthrough|compare|decision|playbook|map))?|pilot\/[\w-]+)?\/?$/
        if (!asset && !route.test(path)) missing()
        const file = asset ? join(dist, 'assets', asset[1]) : join(dist, 'index.html')
        const content = await readFile(file).catch(() => missing())
        const types: Record<string, string> = { js: 'text/javascript', css: 'text/css', woff2: 'font/woff2' }
        res.writeHead(200, { 'Content-Type': asset ? types[asset[2]] : 'text/html; charset=utf-8' })
        res.end(req.method === 'HEAD' ? undefined : content)
        return
      }
      const pilotOverview = path === '/api/staff/pilots/overview'
      if (pilotOverview || path === '/api/staff/pilots' || path === '/api/staff/pilots/lookup' || path === '/api/staff/pilots/credits') {
        if (!staffPilots) missing()
        res.setHeader('Vary', 'Origin')
        if (req.headers.origin !== staffPilots.allowedOrigin)
          throw new RequestError(403, 'Use the Sweetwater staff portal to manage Trace workspaces.')
        res.setHeader('Access-Control-Allow-Origin', staffPilots.allowedOrigin)
        if (req.method === 'OPTIONS') {
          res.setHeader('Access-Control-Allow-Methods', pilotOverview ? 'GET' : 'POST')
          res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
          res.writeHead(204)
          return res.end()
        }
        if (req.method !== (pilotOverview ? 'GET' : 'POST')) missing()
        const bearer = req.headers.authorization?.match(/^Bearer ([\w.-]+)$/)?.[1]
        if (!bearer) throw new RequestError(401, 'Sign in to the Sweetwater staff portal.')
        if (!(await staffPilots.verifyStaff(bearer)))
          throw new RequestError(403, 'Only active Sweetwater staff can manage Trace workspaces.')
        if (pilotOverview) {
          const params = new URLSearchParams((req.url ?? '').split('?')[1])
          const rawPage = params.get('page') ?? '0'
          if (!/^\d{1,3}$/.test(rawPage)) bad('Invalid Trace pilot page.')
          const page = Number(rawPage)
          const pageSize = 5
          const rows = await store.listPilotOverview(page * pageSize, pageSize + 1)
          return send(res, 200, { pilots: rows.slice(0, pageSize), hasMore: rows.length > pageSize })
        }
        const input = await body(req, 4096)
        if (path === '/api/staff/pilots/lookup') return send(res, 200, await lookupStaffPilot(store, input))
        if (path === '/api/staff/pilots/credits') return send(res, 200, await addStaffPilotCredits(store, input))
        const { id, created } = await provisionStaffPilot(store, input, staffPilots.workspaceKey)
        const workspaceUrl = new URL('/pilot/' + encodeURIComponent(id), staffPilots.workspaceOrigin).href
        return send(res, created ? 201 : 200, { workspaceUrl, created })
      }
      if (path.startsWith('/api/pilot/')) {
        if (!pilotAuth) missing()
        const bearer = req.headers.authorization?.match(/^Bearer ([\w.-]+)$/)?.[1] ?? ''
        const result = await pilotRequest(
          store,
          pilotAuth,
          path,
          req.method ?? '',
          bearer,
          req.method === 'POST' ? await body(req) : {},
          generateInterview,
        )
        return send(res, 200, result)
      }
      const key = req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]+)$/)?.[1]
      const session = key && sessions.get(key)
      if (!session)
        throw new RequestError(
          401,
          'Open your facilitator launcher or your reviewer invitation to enter Trace.',
        )
      if (path === '/api/workspace' && req.method === 'GET') {
        const ids = session.role === 'reviewer' ? [session.clientId!] : await store.listIds()
        const result: Workspace = { session, clients: [], studies: [] }
        for (const id of ids) {
          const data = await store.read(id)
          if (!data || data.pilot) continue
          result.clients.push({ id, name: data.client.name })
          result.studies.push(...data.studies.filter((study) => study.clientId === id).map(summary))
        }
        return send(res, 200, result)
      }
      const match =
        /^\/api\/clients\/([\w-]+)\/(studies|review)(?:\/([\w-]+)(?:\/(?:actions\/([a-zA-Z]+)|files\/([\w-]+)))?)?$/.exec(
          path,
        )
      if (!match) missing()
      const [, clientId, resource, studyId, action, fileId] = match
      if (session.role === 'reviewer' && session.clientId !== clientId) missing()
      const data = await store.read(clientId)
      if (!data || data.pilot) missing()
      if (resource === 'review') {
        if (studyId || session.role !== 'facilitator' || req.method !== 'POST') missing()
        let access = reviewers.get(clientId)
        if (!access) {
          access = token()
          reviewers.set(clientId, access)
          sessions.set(access, { role: 'reviewer', name: data.client.reviewer, clientId })
        }
        return send(res, 200, { access, reviewer: data.client.reviewer })
      }
      if (!studyId) {
        if (session.role !== 'facilitator' || req.method !== 'POST') missing()
        const id = createStudy(data, await body(req))
        await store.save(data, data.revision)
        return send(res, 201, { id })
      }
      const study = data.studies.find((s) => s.id === studyId && s.clientId === clientId)
      if (!study) missing()
      if (fileId) {
        if (req.method !== 'GET' || session.role !== 'facilitator') missing()
        const file = study.evidence.find(
          (e) => e.id === fileId && e.clientId === clientId && e.studyId === studyId,
        )
        if (!file?.bytes) missing()
        res.writeHead(200, {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': 'attachment',
        })
        return res.end(Buffer.from(file.bytes, 'base64'))
      }
      if (!action && req.method === 'GET') return send(res, 200, view(data, study, session))
      if (!action || req.method !== 'POST') missing()
      if (session.role === 'reviewer' && !['approve', 'comment'].includes(action)) missing()
      const input = await body(req)
      if (input.revision !== data.revision) conflict()
      changeStudy(study, session, action, input)
      await store.save(data, data.revision)
      data.revision++
      send(res, 200, view(data, study, session))
    } catch (error) {
      const known = error instanceof RequestError
      send(res, known ? error.status : 500, {
        error: known ? error.message : 'Trace could not complete this request.',
      })
    }
  })
  return { server, facilitators }
}
