import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { portalClient } from './client';
import { tracePilotOverview } from './trace-workspaces';
import type { TracePilotPage, TraceTask } from './trace-workspaces';
import type { StaffPilotStatus } from '../../apps/trace/pilot-model';
import './trace-workspaces.css';

const statusLabels: Record<StaffPilotStatus, string> = {
  invited: 'Invited',
  'invite-expired': 'Invite expired',
  'signed-in': 'Signed in',
  'workflow-started': 'Workflow started',
};

type Props = { onTrace: (task: TraceTask) => void };

export default function TracePilotOverview({ onTrace }: Props) {
  const [request, setRequest] = useState({ page: 0 });
  const [result, setResult] = useState<{ request: { page: number }; data: TracePilotPage } | null>(null);
  const [error, setError] = useState<{ request: { page: number }; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const session = await portalClient?.auth.getSession();
        const token = session?.data.session?.access_token;
        if (session?.error || !token) throw new Error('Sign in again to see Trace pilots.');
        const data = await tracePilotOverview(request.page, token);
        if (active) setResult({ request, data });
      } catch (failure) {
        if (active) setError({
          request,
          message: failure instanceof Error ? failure.message : 'Trace pilots could not be loaded.',
        });
      }
    }
    void load();
    return () => { active = false; };
  }, [request]);

  const data = result?.request === request ? result.data : null;
  const errorMessage = error?.request === request ? error.message : '';
  const loading = !data && !errorMessage;

  return (
    <section className="staff-panel" aria-labelledby="staff-trace-title">
      <header className="staff-panel-heading">
        <h2 id="staff-trace-title">Trace pilots</h2>
        <button onClick={() => setRequest({ page: request.page })} disabled={loading}>Refresh pilots</button>
      </header>
      {loading && <p className="staff-empty" role="status">Loading Trace pilots…</p>}
      {errorMessage && <p className="staff-empty" role="alert">{errorMessage}</p>}
      {data && (
        data.pilots.length ? (
          <table className="staff-pilots">
            <thead><tr><th scope="col">Company</th><th scope="col">Status</th><th scope="col">Credits left</th></tr></thead>
            <tbody>{data.pilots.map(pilot => (
              <tr key={pilot.workspaceId}>
                <th scope="row">
                  {pilot.companyName}
                  <small className="trace-workspace-id">Workspace ID {pilot.workspaceId}</small>
                  <div className="staff-card-actions">
                    {pilot.status === 'invite-expired' && (
                      <button aria-label={'Renew invitation for ' + pilot.companyName + ', workspace ' + pilot.workspaceId} onClick={() => onTrace({ action: 'renew', target: pilot })}>Renew invitation</button>
                    )}
                    <button aria-label={'Add credits for ' + pilot.companyName + ', workspace ' + pilot.workspaceId} onClick={() => onTrace({ action: 'credits', target: pilot })}>Add credits</button>
                  </div>
                </th>
                <td><span className={'staff-pilot-status ' + pilot.status}>{statusLabels[pilot.status]}</span></td>
                <td className={pilot.credits === 0 ? 'no-credits' : undefined}>{pilot.credits}</td>
              </tr>
            ))}</tbody>
          </table>
        ) : <p className="staff-empty">No Trace pilots on this page.</p>
      )}
      <div className="staff-pilot-actions">
        <div className="staff-card-actions">
          <button onClick={() => onTrace({ action: 'create' })}>Create workspace <ArrowRight size={15} aria-hidden="true" /></button>
          <button onClick={() => onTrace({ action: 'credits' })}>Add credits by email <ArrowRight size={15} aria-hidden="true" /></button>
        </div>
        {(request.page > 0 || data?.hasMore) && (
          <nav className="staff-card-actions" aria-label="Trace pilot pages">
            <button onClick={() => setRequest({ page: request.page - 1 })} disabled={request.page === 0 || loading}>Previous</button>
            <button onClick={() => setRequest({ page: request.page + 1 })} disabled={!data?.hasMore || loading}>Next</button>
          </nav>
        )}
      </div>
    </section>
  );
}
