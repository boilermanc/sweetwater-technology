import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, Copy } from 'lucide-react';
import { SweetwaterLogo } from '../components/SweetwaterLogo';
import { portalClient } from './client';
import { createTraceWorkspace, renewTraceInvitation } from './trace-workspaces';
import type { TraceTarget, TraceWorkspaceLookup, TraceWorkspaceResult } from './trace-workspaces';
import { containsEmoji, emojiMessage } from '../../apps/trace/text-policy.ts';
import './trace-workspaces.css';

const invitationTiming = 'Expired invitations renew for seven days. Active invitations keep their original expiration date.';

export default function TraceWorkspaces({ onBack, renewal }: { onBack: () => void; renewal?: TraceTarget }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<(TraceWorkspaceResult & TraceWorkspaceLookup) | null>(null);
  const [copyStatus, setCopyStatus] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const errorNotice = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    (result ? resultHeading : heading).current?.focus();
  }, [result]);
  useEffect(() => {
    if (error) errorNotice.current?.focus();
  }, [error]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const companyName = renewal?.companyName ?? String(fields.get('companyName') ?? '').trim();
    const ownerEmail = String(fields.get('ownerEmail') ?? '').trim().toLowerCase();
    const credits = fields.get('credits') === '5' ? 5 : 1;
    if (!renewal && containsEmoji(companyName)) {
      setError(emojiMessage);
      return;
    }
    if (!companyName) {
      setError('Enter the company name.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const session = await portalClient?.auth.getSession();
      const accessToken = session?.data.session?.access_token;
      if (session?.error || !accessToken) {
        setError('Sign in to the Sweetwater portal again to continue.');
        return;
      }
      const confirmed = renewal
        ? await renewTraceInvitation(renewal, ownerEmail, accessToken)
        : await createTraceWorkspace({ companyName, ownerEmail, credits }, accessToken);
      setResult({ ...confirmed, companyName, ownerEmail });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Trace could not confirm the workspace. Try again with the same details.');
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.workspaceUrl);
      setCopyStatus('Link copied.');
    } catch {
      linkInput.current?.focus();
      linkInput.current?.select();
      setCopyStatus('Select and copy the link from the field.');
    }
  }

  return (
    <div className="sw-portal">
      <header className="portal-public-header trace-workspace-header">
        <a href="/" aria-label="Sweetwater Technology home"><SweetwaterLogo /></a>
        <button type="button" className="secondary" onClick={onBack} disabled={busy}><ArrowLeft size={16} aria-hidden="true" /> Back to dashboard</button>
      </header>
      <main className="workspace-main trace-workspaces">
        <header className="workspace-heading">
          <h1 ref={heading} tabIndex={-1}>{renewal ? 'Renew Trace invitation' : 'Create Trace workspace'}</h1>
        </header>
        {result ? (
          <section className="editor-panel" aria-labelledby="trace-workspace-result-title">
            <div className="trace-workspace-result">
              <h2 id="trace-workspace-result-title" ref={resultHeading} tabIndex={-1}>
                {renewal ? 'Invitation link ready' : result.created ? 'Workspace created' : 'Workspace already exists'}
              </h2>
              <p><strong>{result.companyName}</strong><br />Owner · {result.ownerEmail}</p>
              <small className="trace-workspace-id">Workspace ID {result.workspaceUrl.split('/').at(-1)}</small>
              {!result.created && <p>Workflow credits are unchanged.</p>}
              <p>Send the private link to this owner. Trace hasn’t emailed them. {result.created ? 'This invitation expires in seven days.' : invitationTiming}</p>
              <label className="form-field">
                Private workspace link
                <input ref={linkInput} readOnly value={result.workspaceUrl} onFocus={event => event.target.select()} />
              </label>
              <button type="button" className="secondary" onClick={() => void copyLink()}>
                <Copy size={16} aria-hidden="true" /> Copy link
              </button>
              <p role="status">{copyStatus}</p>
            </div>
            {!renewal && <div className="editor-actions">
              <button type="button" className="secondary" onClick={() => { setResult(null); setCopyStatus(''); }}>Create another workspace</button>
            </div>}
          </section>
        ) : (
          <form className="editor-panel" onSubmit={submit}>
            <div className="editor-fields">
              <label className="form-field full">
                Company name
                <input name="companyName" defaultValue={renewal?.companyName} readOnly={!!renewal} pattern={'.*\\S.*'} title="Enter a company name." maxLength={160} required disabled={busy} />
              </label>
              <label className="form-field full">
                Owner email
                <input name="ownerEmail" type="email" pattern={'.+@.+\\..+'} title="Enter a full email address, such as name@example.com." maxLength={254} required disabled={busy} />
              </label>
              {renewal && <small className="trace-workspace-id full" id="trace-target">Workspace ID {renewal.workspaceId}</small>}
              {renewal ? <p className="full">Enter the original owner’s email to get the link. {invitationTiming} Credits stay the same.</p> : <label className="form-field full">
                Workflow credits
                <select name="credits" defaultValue="1" disabled={busy}>
                  <option value="1">1 workflow</option>
                  <option value="5">5 workflows</option>
                </select>
              </label>}
              {error ? <p className="notice full" role="alert" ref={errorNotice} tabIndex={-1}>{error}</p> : null}
            </div>
            <div className="editor-actions">
              <button type="submit" className="primary" aria-describedby={renewal && 'trace-target'} disabled={busy}>
                {renewal ? (busy ? 'Renewing…' : 'Renew invitation') : (busy ? 'Creating workspace…' : 'Create workspace')}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
