import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowLeft, ArrowUp } from 'lucide-react';

type BrowserNavigation = EventTarget & { readonly canGoBack: boolean };

function browserNavigation() {
  return (window as Window & { navigation?: BrowserNavigation }).navigation;
}

function hasPreviousSitePage() {
  return browserNavigation()?.canGoBack ?? (
    window.history.length > 1 && document.referrer.startsWith(`${window.location.origin}/`)
  );
}

const button = 'pointer-events-auto inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-blue-200 bg-white px-3.5 text-sm font-bold text-blue-800 shadow-md hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:text-slate-500 disabled:hover:bg-white';

export function PageControls({ fallbackHref, aboveLauncher = false, inlineOnMobile = false, children }: {
  fallbackHref?: string;
  aboveLauncher?: boolean;
  inlineOnMobile?: boolean;
  children?: ReactNode;
}) {
  const [showTop, setShowTop] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);

  useEffect(() => {
    const navigation = browserNavigation();
    const updateScroll = () => setShowTop(window.scrollY > 0);
    const updateHistory = () => setCanGoBack(hasPreviousSitePage());
    updateScroll();
    updateHistory();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('pageshow', updateHistory);
    window.addEventListener('popstate', updateHistory);
    navigation?.addEventListener('currententrychange', updateHistory);
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('pageshow', updateHistory);
      window.removeEventListener('popstate', updateHistory);
      navigation?.removeEventListener('currententrychange', updateHistory);
    };
  }, []);

  const goBack = () => {
    if (hasPreviousSitePage()) window.history.back();
    else if (fallbackHref) window.location.assign(fallbackHref);
  };

  const goToTop = () => {
    const focusTarget = document.getElementById('site-home-link') ?? document.getElementById('site-page-start');
    focusTarget?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  };

  const bottom = aboveLauncher
    ? 'bottom-[calc(max(1rem,env(safe-area-inset-bottom))+4.25rem)]'
    : 'bottom-[max(1rem,env(safe-area-inset-bottom))]';

  const position = inlineOnMobile ? 'max-lg:mx-5 max-lg:mb-8 lg:fixed' : 'fixed';
  return (
    <div className={`pointer-events-none right-4 z-40 flex flex-col items-end gap-2 ${position} ${bottom}`}>
      {children}
      <div className="flex items-center gap-2" role="group" aria-label="Page controls">
        <button type="button" aria-label="Back to previous page" disabled={!canGoBack && !fallbackHref} onClick={goBack} className={button}>
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </button>
        <button type="button" hidden={!showTop} aria-label="Back to top" onClick={goToTop} className={button}>
          <ArrowUp size={16} aria-hidden="true" /> Top
        </button>
      </div>
    </div>
  );
}
