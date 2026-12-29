import { CrowesNestSetup } from './CrowesNestSetup';
import { ReadinessChecklist } from './ReadinessChecklist';
import { TryAiGuide } from './TryAiGuide';
import { useState, type FormEvent } from 'react';
import { ArrowRight, BookOpen, Bot, ClipboardCheck, Download, FileArchive, Github, Mail, Monitor, ScanLine, Send, Workflow, type LucideIcon } from 'lucide-react';
import { ABOUT_PAGE_SKILL, CONTINUUM_PAPER, CROWES_NEST, GROK_GOAL_GUIDE, READINESS_CHECKLIST, RESOURCES_DESCRIPTION, TRY_AI_GUIDE, type Resource } from '../resources';
import { pageHref, SITE_PAGES } from '../siteNavigation';

const WEBHOOK_URL = 'https://n8n.sproutify.app/webhook/4a7ce38b-f497-424f-9936-f636f5b68514';

const sectionHeading = 'text-3xl font-black tracking-tight text-slate-900 sm:text-4xl';
const textLink = 'inline-flex min-h-11 items-center gap-2 rounded font-semibold text-blue-700 underline underline-offset-4 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-4';
const iconTile = 'grid size-11 shrink-0 place-items-center rounded-xl text-blue-700';
const resourcePath = (resource: Resource) => pageHref(`${SITE_PAGES.resources.path}/${resource.slug}`);

function ResourceCard({ title, description, href, action, icon: Icon, note, repository, download }: {
  title: string;
  description: string;
  href: string;
  action: string;
  icon: LucideIcon;
  note?: string;
  repository?: string;
  download?: boolean;
}) {
  const ActionIcon = download ? Download : ArrowRight;
  return (
    <article className="flex flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex items-center gap-3">
        <span className={`${iconTile} bg-blue-50`}><Icon size={21} aria-hidden="true" /></span>
        <h3 className="text-xl font-black tracking-tight text-slate-900 sm:text-2xl">{title}</h3>
      </div>
      <p className="mt-4 leading-7 text-slate-700">{description}</p>
      {note && <p className="mt-2 text-sm leading-6 text-slate-600">{note}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-x-6 pt-3">
        <a href={href} download={download} className={textLink}>{action} <ActionIcon size={17} className="shrink-0" aria-hidden="true" /></a>
        {repository && (
          <a href={repository} target="_blank" rel="noopener noreferrer" className={textLink}>
            <Github size={17} className="shrink-0" aria-hidden="true" /> View on GitHub<span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
      </div>
    </article>
  );
}

export function ResourcesIndex() {
  return (
    <main className="relative z-10 min-h-screen px-5 pb-24 pt-32 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="max-w-4xl">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-blue-600">{SITE_PAGES.resources.label}</p>
          <h1 className="mt-4 text-4xl font-black tracking-tight text-slate-900 sm:text-6xl">Tools and guides for your next step</h1>
          <p className="mt-6 max-w-3xl text-lg leading-relaxed text-slate-600 sm:text-xl">{RESOURCES_DESCRIPTION}</p>
        </header>

        <section className="mt-10 rounded-3xl border border-blue-200 bg-blue-50 p-5 shadow-sm sm:p-7" aria-labelledby="resource-guide-heading">
          <div className="flex items-center gap-3">
            <span className={`${iconTile} bg-white`}><BookOpen size={21} aria-hidden="true" /></span>
            <h2 id="resource-guide-heading" className={sectionHeading}>{TRY_AI_GUIDE.title}</h2>
          </div>
          <p className="mt-4 max-w-3xl leading-7 text-slate-700">{TRY_AI_GUIDE.description}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1">
            <a href={resourcePath(TRY_AI_GUIDE)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-blue-700 px-5 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4">
              Read the free guide <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a href="/downloads/try-ai-this-week.pdf" download className={textLink}>
              <Download size={17} aria-hidden="true" /> Download the printable PDF
            </a>
          </div>
        </section>

        <section className="mt-6 rounded-3xl border border-blue-200 bg-white p-5 shadow-sm sm:p-7" aria-labelledby="resource-checklist-heading">
          <div className="flex items-center gap-3">
            <span className={`${iconTile} bg-blue-50`}><ClipboardCheck size={21} aria-hidden="true" /></span>
            <h2 id="resource-checklist-heading" className={sectionHeading}>{READINESS_CHECKLIST.title}</h2>
          </div>
          <p className="mt-4 max-w-3xl leading-7 text-slate-700">{READINESS_CHECKLIST.description}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1">
            <a href={resourcePath(READINESS_CHECKLIST)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-blue-700 px-5 font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4">
              Take the checklist <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a href={`${resourcePath(READINESS_CHECKLIST)}#get-checklist`} className={textLink}>
              <Mail size={17} aria-hidden="true" /> Get the free PDF
            </a>
          </div>
        </section>

        <section className="mt-12" aria-labelledby="resource-website-heading">
          <h2 id="resource-website-heading" className={sectionHeading}>Improve your website</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <ResourceCard
              title="AI Visibility Checker"
              description="See whether AI assistants name your business or link to your website when they answer three questions a potential customer might ask."
              href="/ai-visibility-checker/"
              action="Open the AI Visibility Checker"
              icon={ScanLine}
              note="One free check per email. The report appears on screen."
            />
            <ResourceCard
              title={ABOUT_PAGE_SKILL.title}
              description={ABOUT_PAGE_SKILL.description}
              href={resourcePath(ABOUT_PAGE_SKILL)}
              action="Get the About Page skill"
              icon={FileArchive}
              note="Enter your name and email to download the ZIP."
            />
          </div>
        </section>

        <section className="mt-12" aria-labelledby="resource-projects-heading">
          <h2 id="resource-projects-heading" className={sectionHeading}>Projects and ideas</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <ResourceCard
              title={GROK_GOAL_GUIDE.title}
              description={GROK_GOAL_GUIDE.description}
              href={GROK_GOAL_GUIDE.file}
              action="Download the Grok Bot guide (PDF)"
              icon={BookOpen}
              download
            />
            <ResourceCard
              title={CONTINUUM_PAPER.title}
              description={CONTINUUM_PAPER.summary}
              href={pageHref(CONTINUUM_PAPER.path)}
              action="Read the Continuum thesis"
              icon={BookOpen}
            />
            <ResourceCard
              title={CROWES_NEST.title}
              description={CROWES_NEST.description}
              href={resourcePath(CROWES_NEST)}
              action="See the demo and setup"
              icon={Monitor}
              note="Requires Windows 11 and a compatible ESP32 touchscreen."
              repository={CROWES_NEST.repository}
            />
            <ResourceCard
              title={SITE_PAGES.trace.label}
              description="Compare two ways of doing the same job side by side, see where the steps differ, and decide which parts are worth automating."
              href={pageHref(SITE_PAGES.trace.path)}
              action="Explore Sweetwater Trace"
              icon={Workflow}
              note="Watch the free example. Team workspaces are by invitation."
            />
          </div>
        </section>
      </div>
    </main>
  );
}

function OpenSourceResource({ resource }: { resource: Resource }) {
  if (resource.slug === 'codex-cyd-dashboard') return <CrowesNestSetup resource={resource} />;
  return <main className="relative z-10 mx-auto min-h-screen max-w-5xl px-4 pb-24 pt-32 sm:px-6">
    <p className="text-xs font-bold uppercase tracking-[0.3em] text-blue-600">{resource.kind}</p>
    <h1 className="mt-4 text-4xl font-black tracking-tight text-slate-900 sm:text-6xl">{resource.title}</h1>
    <p className="mt-6 max-w-3xl text-lg leading-8 text-slate-600">{resource.description}</p>
    <video controls playsInline preload="metadata" poster={resource.poster} aria-label={`${resource.title} demonstration`} className="mt-9 aspect-video w-full rounded-3xl border border-slate-200 bg-slate-50 shadow-lg"><source src={resource.video} type="video/mp4" />Your browser does not support this video. <a href={resource.video}>Download the demo</a>.</video>
    <p className="mt-3 text-sm text-slate-500">26-second demo with music. Fictional sample chats illustrate the dashboard.</p>
    <div className="mt-10 rounded-3xl border border-white bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-7 shadow-sm sm:p-9">
      <h2 className="text-2xl font-black text-slate-900">Your chats, at a glance</h2>
      <ul className="mt-5 list-disc space-y-3 pl-6 leading-7 text-slate-600">{resource.highlights?.map((highlight) => <li key={highlight}>{highlight}</li>)}</ul>
      <p className="mt-6 leading-7 text-slate-600">Designed for Windows 11 and the ESP32-2432S028R with an ILI9341 display and XPT2046 touch controller. Uses a local USB helper; no OpenAI API key is required. This unofficial project uses an undocumented Codex desktop interface, so app updates may affect compatibility.</p>
      <a href={resource.repository} target="_blank" rel="noopener noreferrer" className="mt-7 inline-flex min-h-12 items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-bold text-white hover:bg-blue-700"><Github size={20} aria-hidden="true" /> Get the project on GitHub<span className="sr-only"> (opens in a new tab)</span></a>
    </div>
  </main>;
}

export function ResourceDetail({ resource }: { resource: Resource }) {
  if (resource.slug === READINESS_CHECKLIST.slug) return <ReadinessChecklist />;
  if (resource.article) return <TryAiGuide />;
  return resource.repository ? <OpenSourceResource resource={resource} /> : <DownloadResourceDetail resource={resource} />;
}

function DownloadResourceDetail({ resource }: { resource: Resource }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [input, setInput] = useState('');
  const [stage, setStage] = useState<'name' | 'email'>('name');
  const [website, setWebsite] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const source = typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('src') || '';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (website) return;
    const clean = input.trim();
    if (!clean) return;
    if (stage === 'name') {
      setName(clean);
      setInput('');
      setStage('email');
      return;
    }
    setEmail(clean);
    setSending(true);
    setError('');
    try {
      const response = await fetch(WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: clean,
          subject: `Resource download: ${resource.title}`,
          message: `Requested ${resource.title} (${resource.slug}).${source ? ` Source: ${source}.` : ''}`,
        }),
      });
      if (!response.ok) throw new Error('Unable to save your details right now. Please try again.');
      window.location.assign(`/resources/${resource.slug}/download`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save your details right now. Please try again.');
      setSending(false);
    }
  }

  return <main className="relative z-10 mx-auto min-h-screen max-w-5xl px-4 pb-24 pt-32 sm:px-6">
    <div className="grid gap-10 lg:grid-cols-[1fr_0.85fr] lg:items-start">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-blue-600">Free {resource.kind}</p>
        <h1 className="mt-4 text-4xl font-black tracking-tight text-slate-900 sm:text-6xl">{resource.title}</h1>
        <p className="mt-6 text-lg leading-8 text-slate-600">{resource.description}</p>
        <h2 className="mt-10 text-2xl font-black text-slate-900">What the skill helps you do</h2>
        <ul className="mt-4 list-disc space-y-3 pl-6 leading-7 text-slate-600">
          <li>A fact gathering framework for the company, its offerings, audience, team, and proof.</li>
          <li>Guidance for a clear page structure that adapts to the business.</li>
          <li>Implementation checks for readable HTML, links, metadata, and accessibility.</li>
          <li>Practical prompts to gather the right details before writing.</li>
        </ul>
        <p className="mt-7 leading-7 text-slate-600">The skill uses confirmed facts and avoids invented claims. It does not promise search rankings or AI citations.</p>
      </div>
      <form onSubmit={submit} className="overflow-hidden rounded-3xl border border-[#25365f] bg-[#0c1322] shadow-xl">
        <div className="flex items-center gap-3 border-b border-[#25365f] bg-[#111d35] px-6 py-5 text-white"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600"><Bot size={22} aria-hidden="true" /></span><div><h2 className="font-black">Sage</h2><p className="text-xs text-[#aebfe8]">Your resource guide</p></div></div>
        <div aria-live="polite" className="min-h-64 space-y-4 p-6 text-sm leading-6">
          <p className="max-w-[90%] rounded-2xl rounded-tl-sm border border-[#25365f] bg-[#172541] px-4 py-3 text-white">Hi, I’m Sage. I can get you the {resource.title}. What should I call you?</p>
          {name && <><p className="ml-auto max-w-[90%] rounded-2xl rounded-tr-sm bg-blue-600 px-4 py-3 text-white">{name}</p><p className="max-w-[90%] rounded-2xl rounded-tl-sm border border-[#25365f] bg-[#172541] px-4 py-3 text-white">Nice to meet you, {name.split(/\s+/)[0]}. What email should I use for this resource?</p></>}
          {email && <p className="ml-auto max-w-[90%] rounded-2xl rounded-tr-sm bg-blue-600 px-4 py-3 text-white">{email}</p>}
          {sending && <p className="text-[#aebfe8]">Getting your download ready…</p>}
        </div>
        <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true"><label htmlFor="resource-website">Website</label><input id="resource-website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} /></div>
        <div className="border-t border-[#25365f] p-4">
          <label htmlFor="resource-input" className="sr-only">{stage === 'name' ? 'Your name' : 'Your email'}</label>
          <div className="flex gap-2"><input id="resource-input" name={stage} type={stage === 'email' ? 'email' : 'text'} autoComplete={stage} required maxLength={stage === 'email' ? 254 : 120} value={input} onChange={(event) => setInput(event.target.value)} placeholder={stage === 'name' ? 'Your name' : 'Your email'} className="min-w-0 flex-1 rounded-xl border border-[#365080] bg-[#15213b] px-4 py-3 text-white placeholder:text-[#8fa4d9] focus:border-blue-500 focus:outline-none" /><button disabled={sending || !input.trim()} aria-label="Send to Sage" className="grid h-12 w-12 place-items-center rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"><Send size={18} aria-hidden="true" /></button></div>
          {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-300">{error}</p>}
          <p className="mt-3 text-xs leading-5 text-[#9cafda]">We’ll use these details to follow up about this resource. This does not subscribe you to a mailing list.</p>
        </div>
      </form>
    </div>
  </main>;
}

export function ResourceDownload({ resource }: { resource: Resource }) {
  if (resource.article) return <TryAiGuide />;
  if (resource.repository) return <OpenSourceResource resource={resource} />;
  return <main className="relative z-10 mx-auto min-h-screen max-w-3xl px-4 pb-24 pt-32 sm:px-6">
    <p className="text-xs font-bold uppercase tracking-[0.3em] text-blue-600">Your resource</p>
    <h1 className="mt-4 text-4xl font-black tracking-tight text-slate-900 sm:text-6xl">{resource.title}</h1>
    <p className="mt-6 text-lg leading-8 text-slate-600">Thanks for your interest. The ZIP includes the Codex <code>SKILL.md</code> and its companion reference prompts. Extract the folder, then install the skill in your Codex skills directory to use it across projects.</p>
    <a href={resource.file} download className="mt-9 inline-flex min-h-12 items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-bold text-white hover:bg-blue-700"><Download size={18} aria-hidden="true" /> Download ZIP</a>
    <p className="mt-8 text-sm text-slate-600"><a href="/resources" className="font-bold text-blue-600 hover:text-blue-700">Browse more resources</a></p>
  </main>;
}
