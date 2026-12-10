import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, Copy } from 'lucide-react';
import { SweetwaterLogo } from '../components/SweetwaterLogo';
import { portalClient } from './client';
import { createTraceWorkspace } from './trace-workspaces';
import type { TraceWorkspaceResult } from './trace-workspaces';
import './trace-workspaces.css';

export default function TraceWorkspaces({ onBack }: { onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<TraceWorkspaceResult | null>(null);
  const [copyStatus, setCopyStatus] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const linkInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (result ? resultHeading : heading).current?.focus();
  }, [result]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const companyName = String(fields.get('companyName') ?? '').trim();
    const ownerEmail = String(fields.get('ownerEmail') ?? '').trim();
    const credits = fields.get('credits') === '5' ? 5 : 1;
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
      setResult(await createTraceWorkspace({ companyName, ownerEmail, credits }, accessToken));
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
        <button type="button" className="secondary" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> Back to workspace</button>
      </header>
      <main className="workspace-main trace-workspaces">
        <header className="workspace-heading">
          <h1 ref={heading} tabIndex={-1}>Create Trace workspace</h1>
        </header>
        {result ? (
          <section className="editor-panel" aria-labelledby="trace-workspace-result-title">
            <div className="trace-workspace-result">
              <h2 id="trace-workspace-result-title" ref={resultHeading} tabIndex={-1}>
                {result.created ? 'Workspace created' : 'Workspace already exists'}
              </h2>
              {result.created ? null : <p>The original credit grant still applies.</p>}
              <p>Share this link with the owner. They’ll request their own sign-in code.</p>
              <label className="form-field">
                Private workspace link
                <input ref={linkInput} readOnly value={result.workspaceUrl} />
              </label>
              <button type="button" className="secondary" onClick={() => void copyLink()}>
                <Copy size={16} aria-hidden="true" /> Copy link
              </button>
              <p role="status">{copyStatus}</p>
            </div>
            <div className="editor-actions">
              <button type="button" className="secondary" onClick={() => { setResult(null); setCopyStatus(''); }}>Create another workspace</button>
            </div>
          </section>
        ) : (
          <form className="editor-panel" onSubmit={submit}>
            <div className="editor-fields">
              <label className="form-field full">
                Company name
                <input name="companyName" maxLength={160} required disabled={busy} />
              </label>
              <label className="form-field full">
                Owner email
                <input name="ownerEmail" type="email" maxLength={254} required disabled={busy} />
              </label>
              <label className="form-field full">
                Workflow credits
                <select name="credits" defaultValue="1" disabled={busy}>
                  <option value="1">1 workflow</option>
                  <option value="5">5 workflows</option>
                </select>
              </label>
              {error ? <p className="notice full" role="alert">{error}</p> : null}
            </div>
            <div className="editor-actions">
              <button type="submit" className="primary" disabled={busy}>{busy ? 'Creating workspace…' : 'Create workspace'}</button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
