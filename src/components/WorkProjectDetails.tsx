import { ArrowRight, ExternalLink, X } from 'lucide-react';
import { useId, useRef } from 'react';
import type { WorkProjectCategory, WorkProjectStatus } from '../workGallery';

type ProjectLink = { href: string; label: string };
type ProjectLabels = { category: WorkProjectCategory; status: WorkProjectStatus };

export function WorkProjectLabels({ category, status }: ProjectLabels) {
  return (
    <p className="mt-1 text-sm font-semibold text-blue-800">
      <span className="text-slate-600">{category}</span>{' '}
      <span aria-hidden="true">·</span>{` ${status}`}
    </p>
  );
}

export function WorkProjectDetails({ title, problem, solution, category, status, links = [] }: ProjectLabels & {
  title: string;
  problem: string;
  solution: string;
  links?: ProjectLink[];
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const inProgress = status === 'In Process';

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Learn more about ${title}`}
        onClick={event => {
          event.currentTarget.focus({ preventScroll: true });
          dialog.current?.showModal();
        }}
        className="mt-3 inline-flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded font-semibold text-blue-700 underline underline-offset-4 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        Learn more <ArrowRight size={17} aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClick={event => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="work-project-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto overscroll-contain rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl backdrop:bg-slate-950/50"
      >
        <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
          <div>
            <h2 id={titleId} className="text-2xl font-black tracking-tight sm:text-3xl">{title}</h2>
            <WorkProjectLabels category={category} status={status} />
          </div>
          <button
            type="button"
            aria-label="Close project details"
            onClick={() => dialog.current?.close()}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="p-5 sm:p-7">
          <dl className="space-y-4 leading-7">
            <div>
              <dt className="font-bold">The problem</dt>
              <dd className="mt-1 text-slate-700">{problem}</dd>
            </div>
            <div>
              <dt className="font-bold">{inProgress ? 'What we’re building' : 'What we built'}</dt>
              <dd className="mt-1 text-slate-700">{solution}</dd>
            </div>
          </dl>
          {links.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-200 pt-3">
              {links.map(({ href, label }) => {
                const external = href.startsWith('https://');
                const Icon = external ? ExternalLink : ArrowRight;
                return (
                  <li key={href}>
                    <a
                      href={href}
                      target={external ? '_blank' : undefined}
                      rel={external ? 'noopener noreferrer' : undefined}
                      className="inline-flex min-h-11 items-center gap-2 rounded font-semibold text-blue-700 underline underline-offset-4 hover:text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                      {label} <Icon size={16} aria-hidden="true" />
                      {external && <span className="sr-only"> (opens in a new tab)</span>}
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </dialog>
    </>
  );
}
