import { ArrowRight } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { AI_LAB_CAPACITY, AI_LAB_END, AI_LAB_NAME, AI_LAB_START, getAiLabCountdown } from '../aiLabContent';

function subscribe(onChange: () => void) {
  const interval = window.setInterval(onChange, 1_000);
  return () => window.clearInterval(interval);
}

const getSnapshot = () => Math.floor(Date.now() / 60_000) * 60_000;
const getServerSnapshot = () => null;

export function JanuaryLabBanner({ href, label }: { href: string; label: string }) {
  const now = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (now !== null && now >= AI_LAB_END) return null;
  const countdown = now !== null && now < AI_LAB_START ? getAiLabCountdown(now) : null;

  return <section aria-label="January founding cohort" className="relative z-10 border-b border-[#ebdabc] bg-[#fff6e4]">
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 sm:px-8">
      <div>
        <h2 className="font-bold text-slate-900">{AI_LAB_NAME}</h2>
        <p className="mt-1 text-sm text-slate-700">Space for {AI_LAB_CAPACITY}</p>
        {countdown && <p className="mt-1 text-sm text-slate-700">
          Until the first workshop{' '}
          <span role="timer" className="font-bold tabular-nums text-blue-800">
            <span aria-hidden="true">{countdown.days}d {countdown.hours}h {countdown.minutes}m</span>
            <span className="sr-only">{countdown.days} days, {countdown.hours} hours, {countdown.minutes} minutes</span>
          </span>
        </p>}
      </div>
      <a href={href} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700">
        {label} <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
      </a>
    </div>
  </section>;
}
