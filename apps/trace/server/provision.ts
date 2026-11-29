import { provision } from './pilot.ts'
import { trellisStore } from './store.ts'

// The explicit grant UUID makes it safe to rerun the same package allocation.
const [workspaceId, name, email, count, grantId] = process.argv.slice(2)
if (!grantId) throw new Error('Usage: provision.ts WORKSPACE_UUID "Business name" OWNER_EMAIL 1|5 GRANT_UUID')
await provision(
  trellisStore(process.env.TRACE_TRELLIS_KEY ?? ''),
  workspaceId,
  name,
  email,
  Number(count),
  grantId,
)
console.log(
  'Workspace ready. Share its private sign-in address with the owner: https://trace.sweetwater.technology/pilot/' +
    workspaceId,
)
