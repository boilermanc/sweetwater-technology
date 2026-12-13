import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronRight, ClipboardList, LogOut, Plus, Radar } from 'lucide-react';
import { SweetwaterLogo } from '../components/SweetwaterLogo';
import { portalClient } from './client';
import { newEngagement } from './model';
import type { Engagement } from './model';
import type { Answers } from './guided-model';
import GuidedWorkspace from './GuidedWorkspace';
import TracePilotOverview from './TracePilotOverview';
import type { TraceTask } from './trace-workspaces';
import './guided.css';
import './staff-dashboard.css';

type SavedClient = Engagement & { discovery_answers?: Answers };
type SavedDiscoveryProps = {
  clients: SavedClient[];
  onClients: () => void;
  onTrace: (task: TraceTask) => void;
  onRecords: (item?: Engagement) => void;
  onScout: () => void;
  onSignOut: () => void;
  onChanged: (client: Engagement) => void;
  onRefreshed: (clients: SavedClient[]) => void;
};

export default function SavedDiscovery({ clients, onClients, onTrace, onRecords, onScout, onSignOut, onChanged, onRefreshed }: SavedDiscoveryProps) {
  const [selected, setSelected] = useState<SavedClient | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  const activeRefresh = useRef<AbortController | null>(null);

  const cancelRefresh = useCallback(() => {
    const request = activeRefresh.current;
    activeRefresh.current = null;
    request?.abort();
  }, []);

  const refresh = useCallback(async () => {
    cancelRefresh();
    const request = new AbortController();
    activeRefresh.current = request;
    setLoading(true);
    setError('');
    try {
      const result = await portalClient!.from('sw_portal_engagements').select('*')
        .order('updated_at', { ascending: false }).abortSignal(request.signal);
      if (request.signal.aborted) return;
      if (result.error) throw result.error;
      onRefreshed(result.data as SavedClient[]);
    } catch {
      if (!request.signal.aborted) setError('Could not refresh engagements. Check your connection and try again.');
    } finally {
      if (activeRefresh.current === request) {
        activeRefresh.current = null;
        setLoading(false);
      }
    }
  }, [cancelRefresh, onRefreshed]);

  useEffect(() => {
    void refresh();
    return cancelRefresh;
  }, [refresh, cancelRefresh]);

  async function saveAnswers(answers: Answers) {
    if (!answers.client?.trim()) throw new Error('Add the client’s name before saving.');
    if (answers.client.trim().length > 500) throw new Error('Keep the client name under 500 characters.');
    if (new TextEncoder().encode(JSON.stringify(answers)).length > 90000) throw new Error('These notes are too long. Shorten them before saving.');
    const changes = { client: answers.client.trim(), discovery_answers: answers };
    const result = selected
      ? await portalClient!.from('sw_portal_engagements').update(changes).eq('id', selected.id).eq('updated_at', selected.updated_at).select().maybeSingle()
      : await portalClient!.from('sw_portal_engagements').insert({ ...newEngagement(), ...changes, id: draftId!, workflow: answers.goal || 'Guided discovery' }).select().single();
    if (result.error || !result.data) throw new Error('Save could not be confirmed. Someone may have edited this client, or your connection or access changed. Your answers are still here. Copy any unsaved notes, then return to Saved clients and reopen the latest version.');
    cancelRefresh();
    setLoading(false);
    setSelected(result.data as SavedClient);
    onChanged(result.data as SavedClient);
  }
  if (draftId) return <GuidedWorkspace key={draftId} initialAnswers={selected?.discovery_answers && Object.keys(selected.discovery_answers).length ? selected.discovery_answers : selected ? { client: selected.client } : {}} onSave={saveAnswers} onRecords={() => { setDraftId(null); setSelected(null); void refresh(); }} />;

  const today = new Date().toLocaleDateString('en-CA');
  const active = clients.filter(item => item.stage !== 'Closed');
  const due = active.filter(item => item.due_date && item.due_date <= today)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const phrase = query.trim().toLowerCase();
  const saved = clients.filter(item => [item.client, item.workflow, item.discovery_answers?.goal]
    .some(value => value?.toLowerCase().includes(phrase)));

  return (
    <div className="guided">
      <header className="guide-header staff-brand-bar">
        <a href="/" aria-label="Sweetwater Technology home"><SweetwaterLogo /></a>
        <button onClick={onSignOut}><LogOut size={16} aria-hidden="true" /> Sign out</button>
      </header>
      <main className="staff-dashboard">
        <header className="staff-heading">
          <div><h1>Staff dashboard</h1><p>{active.length} active {active.length === 1 ? 'engagement' : 'engagements'}</p></div>
          <button className="guide-primary" onClick={() => { setSelected(null); setDraftId(crypto.randomUUID()); }}>
            <Plus size={18} aria-hidden="true" /> Start discovery
          </button>
        </header>
        <div className="staff-work">
          <section className="staff-panel" aria-labelledby="staff-due-title">
            <header className="staff-panel-heading">
              <h2 id="staff-due-title">Due follow-ups{due.length ? ' (' + due.length + ')' : ''}</h2>
              {due.length > 5 && <button onClick={() => onRecords()}>See engagement records</button>}
            </header>
            {due.length ? (
              <ul className="staff-list">{due.slice(0, 5).map(item => (
                <li key={item.id}>
                  <button onClick={() => onRecords(item)}>
                    <span className="staff-row-copy">
                      <strong>{item.client}</strong>
                      <span>{[item.next_step || item.workflow, item.owner].filter(Boolean).join(' · ')}</span>
                    </span>
                    <time dateTime={item.due_date}>{item.due_date === today ? 'Today' : new Date(item.due_date + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time>
                  </button>
                </li>
              ))}</ul>
            ) : <p className="staff-empty">No follow-ups due today or earlier.</p>}
          </section>
          <TracePilotOverview onTrace={onTrace} />
        </div>
        <section className="staff-tools" aria-label="Staff tools">
          <article className="staff-card">
            <ClipboardList size={22} aria-hidden="true" />
            <h2>Client delivery</h2>
            <p>Manage engagement records and client access.</p>
            <div className="staff-card-actions">
              <button onClick={() => onRecords()}>Engagement records <ArrowRight size={15} aria-hidden="true" /></button>
              <button onClick={onClients}>Client access <ArrowRight size={15} aria-hidden="true" /></button>
            </div>
          </article>
          <article className="staff-card">
            <Radar size={22} aria-hidden="true" />
            <h2>Prospecting</h2>
            <p>Review the shared prospect queue.</p>
            <div className="staff-card-actions">
              <button onClick={onScout}>SignalScout <ArrowRight size={15} aria-hidden="true" /></button>
            </div>
          </article>
        </section>
        <section className="staff-panel" aria-labelledby="staff-saved-title">
          <header className="staff-panel-heading">
            <h2 id="staff-saved-title">Saved discovery</h2>
            <button onClick={() => void refresh()} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
          </header>
          <label className="staff-search">
            Search clients and workflows
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} />
          </label>
          {error && <p className="staff-empty" role="alert">{error}</p>}
          {saved.length ? (
            <ul className="staff-list">{saved.map(item => (
              <li key={item.id}>
                <button onClick={() => { setSelected(item); setDraftId(item.id); }} aria-label={'Resume discovery for ' + item.client}>
                  <span className="staff-row-copy"><strong>{item.client}</strong><span>{item.discovery_answers?.goal || item.workflow}</span></span>
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              </li>
            ))}</ul>
          ) : <p className="staff-empty">{phrase ? 'No matching discoveries.' : 'No saved discoveries yet.'}</p>}
        </section>
      </main>
    </div>
  );
}
