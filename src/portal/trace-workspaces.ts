import type { StaffPilotOverview } from '../../apps/trace/pilot-model';

const traceOrigin = 'https://trace.sweetwater.technology';
const workspacePrefix = traceOrigin + '/pilot/';
const uuidPattern = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

export type TraceWorkspaceLookup = { companyName: string; ownerEmail: string };
export type TraceWorkspaceInput = TraceWorkspaceLookup & { credits: 1 | 5 };
export type TraceWorkspaceResult = { workspaceUrl: string; created: boolean };
export type TraceWorkspaceSummary = TraceWorkspaceLookup & { workspaceId: string; credits: number };
export type TraceTarget = Pick<StaffPilotOverview, 'workspaceId' | 'companyName'>;
export type TraceTask =
  | { action: 'create' }
  | { action: 'renew'; target: TraceTarget }
  | { action: 'credits'; target?: TraceTarget };
export type TraceCreditCount = 1 | 5 | 10;
export type TraceCreditGrant = Pick<TraceWorkspaceSummary, 'workspaceId' | 'ownerEmail'> & {
  credits: TraceCreditCount;
  grantId: string;
};

const workspaceError = 'Trace could not confirm the workspace. Try again with the same details.';
const grantError = 'Trace could not confirm the credit grant. Confirm the same grant again to retry safely.';

async function requestTrace(
  path: string,
  input: object | null,
  accessToken: string,
  retryMessage: string,
): Promise<Record<string, unknown> | null> {
  const response = await fetch(traceOrigin + '/api/staff/pilots' + path, {
    ...(input ? {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    } : { method: 'GET', headers: { Authorization: 'Bearer ' + accessToken } }),
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  }).catch(() => { throw new Error(retryMessage); });
  if (response.status === 401) throw new Error('Sign in to the Sweetwater portal again to continue.');
  if (response.status === 403) throw new Error('This portal session does not have permission to manage Trace workspaces.');

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = response.status < 500 && typeof result?.error === 'string' ? result.error : retryMessage;
    throw new Error(detail);
  }
  return result;
}

export async function createTraceWorkspace(input: TraceWorkspaceInput, accessToken: string): Promise<TraceWorkspaceResult> {
  const result = await requestTrace('', input, accessToken, workspaceError);
  if (typeof result?.workspaceUrl !== 'string' || typeof result.created !== 'boolean' ||
      !result.workspaceUrl.startsWith(workspacePrefix) || !uuidPattern.test(result.workspaceUrl.slice(workspacePrefix.length))) {
    throw new Error(workspaceError);
  }
  return { workspaceUrl: result.workspaceUrl, created: result.created };
}

export async function renewTraceInvitation(target: TraceTarget, ownerEmail: string, accessToken: string): Promise<TraceWorkspaceResult> {
  const result = await requestTrace('', {
    renewWorkspaceId: target.workspaceId,
    companyName: target.companyName,
    ownerEmail,
  }, accessToken, workspaceError);
  if (result?.created !== false || result.workspaceUrl !== workspacePrefix + target.workspaceId) {
    throw new Error('Trace could not confirm the invitation for this workspace. Refresh the dashboard and try again.');
  }
  return { workspaceUrl: result.workspaceUrl, created: false };
}

function workspaceSummary(result: Record<string, unknown> | null, retryMessage: string): TraceWorkspaceSummary {
  const { workspaceId, companyName, ownerEmail, credits } = result ?? {};
  if (typeof workspaceId !== 'string' || !uuidPattern.test(workspaceId) ||
      typeof companyName !== 'string' || typeof ownerEmail !== 'string' ||
      typeof credits !== 'number' || !Number.isSafeInteger(credits) || credits < 0) {
    throw new Error(retryMessage);
  }
  return { workspaceId, companyName, ownerEmail, credits };
}

export async function findTraceWorkspace(input: TraceWorkspaceLookup, accessToken: string, expectedId?: string): Promise<TraceWorkspaceSummary> {
  const lookup = { ...input, workspaceId: expectedId };
  const result = workspaceSummary(await requestTrace('/lookup', lookup, accessToken, workspaceError), workspaceError);
  if ((expectedId && result.workspaceId !== expectedId) || result.ownerEmail !== input.ownerEmail.trim().toLowerCase()) {
    throw new Error('That owner email does not match the selected workspace. Check the address and try again.');
  }
  return result;
}

export async function addTraceCredits(input: TraceCreditGrant, accessToken: string) {
  const result = await requestTrace('/credits', input, accessToken, grantError);
  const summary = workspaceSummary(result, grantError);
  if (summary.workspaceId !== input.workspaceId || summary.ownerEmail !== input.ownerEmail ||
      typeof result?.added !== 'boolean') throw new Error(grantError);
  return { ...summary, added: result.added };
}

export type TracePilotPage = { pilots: StaffPilotOverview[]; hasMore: boolean };

export async function tracePilotOverview(page: number, accessToken: string): Promise<TracePilotPage> {
  const unavailable = 'Trace pilots could not be loaded. Try refreshing.';
  const result = await requestTrace('/overview?page=' + page, null, accessToken, unavailable);
  if (typeof result?.hasMore !== 'boolean' || !Array.isArray(result.pilots)) throw new Error(unavailable);
  const pilots: StaffPilotOverview[] = result.pilots.map((record: Record<string, unknown> | null) => {
    const { workspaceId, companyName, credits, status } = record ?? {};
    if (typeof workspaceId !== 'string' || !uuidPattern.test(workspaceId) || typeof companyName !== 'string' ||
        typeof credits !== 'number' || !Number.isSafeInteger(credits) || credits < 0 ||
        (status !== 'invited' && status !== 'invite-expired' && status !== 'signed-in' && status !== 'workflow-started')) {
      throw new Error(unavailable);
    }
    return { workspaceId, companyName, credits, status };
  });
  return { pilots, hasMore: result.hasMore };
}
