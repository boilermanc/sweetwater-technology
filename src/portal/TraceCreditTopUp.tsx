import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, Coins } from 'lucide-react';
import { SweetwaterLogo } from '../components/SweetwaterLogo';
import { portalClient } from './client';
import { addTraceCredits, findTraceWorkspace } from './trace-workspaces';
import type { TraceCreditCount, TraceWorkspaceSummary } from './trace-workspaces';
import './trace-workspaces.css';

type PendingGrant = { grantId: string; credits: TraceCreditCount };

function grantKey(workspaceId: string) {
  return 'trace-credit-grant:' + workspaceId;
}

function pendingGrant(workspaceId: string): PendingGrant | null {
  const saved = sessionStorage.getItem(grantKey(workspaceId));
  return saved ? JSON.parse(saved) as PendingGrant : null;
}

async function staffToken() {
  const session = await portalClient?.auth.getSession();
  const token = session?.data.session?.access_token;
  if (session?.error || !token) throw new Error('Sign in to the Sweetwater portal again to continue.');
  return token;
}

export default function TraceCreditTopUp({ onBack }: { onBack: () => void }) {
  const [workspace, setWorkspace] = useState<TraceWorkspaceSummary | null>(null);
  const [credits, setCredits] = useState<TraceCreditCount>(10);
  const [pending, setPending] = useState<PendingGrant | null>(null);
  const [receipt, setReceipt] = useState<{ balance: number; grant: number; added: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const workspaceHeading = useRef<HTMLHeadingElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const submitting = useRef(false);

  useEffect(() => {
    (receipt ? resultHeading : workspace ? workspaceHeading : heading).current?.focus();
  }, [receipt, workspace]);

  async function findWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const fields = new FormData(event.currentTarget);
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const target = await findTraceWorkspace({
        companyName: String(fields.get('companyName') ?? '').trim(),
        ownerEmail: String(fields.get('ownerEmail') ?? '').trim(),
      }, await staffToken());
      const saved = pendingGrant(target.workspaceId);
      setCredits(saved?.credits ?? 10);
      setPending(saved);
      setWorkspace(target);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The workspace could not be found.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function confirmGrant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspace || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const token = await staffToken();
      const grant = pendingGrant(workspace.workspaceId) ?? { grantId: crypto.randomUUID(), credits };
      // Retain the same grant when the server commits but the browser misses the response.
      sessionStorage.setItem(grantKey(workspace.workspaceId), JSON.stringify(grant));
      setPending(grant);
      setCredits(grant.credits);
      const result = await addTraceCredits({
        ...grant,
        workspaceId: workspace.workspaceId,
        ownerEmail: workspace.ownerEmail,
      }, token);
      sessionStorage.removeItem(grantKey(workspace.workspaceId));
      setPending(null);
      setReceipt({ balance: result.credits, grant: grant.credits, added: result.added });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The credit grant could not be confirmed.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function reset() {
    setWorkspace(null);
    setReceipt(null);
    setPending(null);
    setError('');
  }

  return (
    <div className="sw-portal">
      <header className="portal-public-header trace-workspace-header">
        <a href="/" aria-label="Sweetwater Technology home"><SweetwaterLogo /></a>
        <button type="button" className="secondary" onClick={onBack} disabled={busy}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to dashboard
        </button>
      </header>
      <main className="workspace-main trace-workspaces">
        <header className="workspace-heading"><h1 ref={heading} tabIndex={-1}>Add Trace credits</h1></header>
        {receipt && workspace ? (
          <section className="editor-panel trace-workspace-result" aria-labelledby="trace-credits-receipt">
            <h2 id="trace-credits-receipt" ref={resultHeading} tabIndex={-1}>
              {receipt.added ? 'Workflow credits added' : 'Credit grant confirmed'}
            </h2>
            <p>{workspace.companyName} received {receipt.grant} workflow {receipt.grant === 1 ? 'credit' : 'credits'}.</p>
            <p><strong>{receipt.balance}</strong> available now.</p>
            <button type="button" className="secondary" onClick={reset}>Find another workspace</button>
          </section>
        ) : workspace ? (
          <form className="editor-panel" onSubmit={confirmGrant}>
            <div className="editor-fields">
              <div className="form-field full trace-credit-target">
                <h2 ref={workspaceHeading} tabIndex={-1}>{workspace.companyName}</h2>
                <p>{workspace.ownerEmail}</p>
                <p><strong>{workspace.credits}</strong> available at lookup.</p>
                {pending && <p role="status">A grant is awaiting confirmation. Retry the same grant to check its result.</p>}
              </div>
              <label className="form-field full">
                Credits to add
                <select value={credits} onChange={event => setCredits(Number(event.target.value) as TraceCreditCount)} disabled={busy || Boolean(pending)}>
                  <option value={1}>1 credit</option>
                  <option value={5}>5 credits</option>
                  <option value={10}>10 credits</option>
                </select>
              </label>
              {error && <p className="notice full" role="alert">{error}</p>}
            </div>
            <div className="editor-actions">
              <button type="button" className="secondary" onClick={reset} disabled={busy}>Find a different workspace</button>
              <button type="submit" className="primary" disabled={busy}>
                <Coins size={16} aria-hidden="true" />
                {busy ? 'Confirming grant…' : pending ? 'Confirm the same grant' : 'Add ' + credits + (credits === 1 ? ' credit' : ' credits')}
              </button>
            </div>
          </form>
        ) : (
          <form className="editor-panel" onSubmit={findWorkspace}>
            <div className="editor-fields">
              <label className="form-field full">Company name<input name="companyName" maxLength={160} required disabled={busy} /></label>
              <label className="form-field full">Owner email<input name="ownerEmail" type="email" maxLength={254} required disabled={busy} /></label>
              {error && <p className="notice full" role="alert">{error}</p>}
            </div>
            <div className="editor-actions">
              <button type="submit" className="primary" disabled={busy}>{busy ? 'Finding workspace…' : 'Find workspace'}</button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
