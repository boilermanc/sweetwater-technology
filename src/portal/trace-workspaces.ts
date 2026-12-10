const traceOrigin = 'https://trace.sweetwater.technology';
const workspacePrefix = `${traceOrigin}/pilot/`;
const workspaceIdPattern = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

export type TraceWorkspaceInput = {
  companyName: string;
  ownerEmail: string;
  credits: 1 | 5;
};

export type TraceWorkspaceResult = { workspaceUrl: string; created: boolean };

export async function createTraceWorkspace(input: TraceWorkspaceInput, accessToken: string): Promise<TraceWorkspaceResult> {
  const retryMessage = 'Trace could not confirm the workspace. Try again with the same details.';
  const response = await fetch(`${traceOrigin}/api/staff/pilots`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  }).catch(() => { throw new Error(retryMessage); });
  if (response.status === 401) throw new Error('Sign in to the Sweetwater portal again to continue.');
  if (response.status === 403) throw new Error('This portal session does not have permission to create a Trace workspace.');

  const result: Partial<TraceWorkspaceResult> & { error?: string } | null = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = response.status < 500 && typeof result?.error === 'string' ? result.error : retryMessage;
    throw new Error(detail);
  }
  if (typeof result?.workspaceUrl !== 'string' || typeof result.created !== 'boolean' ||
      !result.workspaceUrl.startsWith(workspacePrefix) || !workspaceIdPattern.test(result.workspaceUrl.slice(workspacePrefix.length))) {
    throw new Error(retryMessage);
  }
  return { workspaceUrl: result.workspaceUrl, created: result.created };
}
