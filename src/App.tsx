import React, { lazy, Suspense, useState, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { JanuaryLabBanner } from './components/JanuaryLabBanner';
import { AI_LAB_INTEREST_LABEL } from './aiLabContent';
import { FloatingAiGuide } from './components/FloatingAiGuide';
import { PageControls } from './components/PageControls';
import { HomeSections } from './components/HomeSections';
import { Contact } from './components/Contact';
import { AnimatedBackground } from './components/AnimatedBackground';
import type { AppProject } from './types';
import { Footer } from './components/Footer';
import { CopyrightYear } from './components/CopyrightYear';
import { Book } from './pages/Book';
import { ManageBooking } from './pages/ManageBooking';
import { LegalPage } from './pages/LegalPage';
import { NewsDetail, NewsIndex, NotFound } from './components/News';
import { findNewsArticle } from './news';
import { normalizePath } from './seo';
import { ServiceDetail, ServicesIndex, WorkDetail, WorkIndex } from './components/MarketingPages';
import { findService, findWorkProfile } from './marketing';
import { ContinuumPage } from './components/ContinuumPage';
import { CardLanding } from './pages/CardLanding';
import { CardTestPage } from './pages/CardTestPage';
import { SageEmailPreview } from './pages/SageEmailPreview';
import { ResourcesIndex, ResourceDetail, ResourceDownload } from './pages/Resources';
import { CONTINUUM_PAPER, findResource, READINESS_CHECKLIST } from './resources';
import { AiVisibility } from './pages/AiVisibility';
import { About } from './pages/About';
import { AiLab } from './pages/AiLab';
import { Trace } from './pages/Trace';
import { Portfolio } from './pages/Portfolio';
import { SweetwaterLogo } from './components/SweetwaterLogo';
import { getBackFallback } from './siteNavigation';

const Portal = lazy(() => import('./portal/Portal'));
const AppDetail = lazy(() => import('./components/AppDetail').then((module) => ({ default: module.AppDetail })));
const RekkrdDetail = lazy(() => import('./components/cards/RekkrdDetail').then((module) => ({ default: module.RekkrdDetail })));

const standalonePages: Partial<Record<string, { content: React.ReactNode; hasSageLauncher?: boolean }>> = {
  '/portal': {
    content: <Suspense fallback={<main className="min-h-screen grid place-items-center text-slate-600" role="status">Loading workspace…</main>}><Portal /></Suspense>,
  },
  '/card/test': { content: <CardTestPage /> },
  '/card/email-preview': { content: <SageEmailPreview /> },
  '/ai-help': { content: <CardLanding aiHelp />, hasSageLauncher: true },
  '/app-idea': { content: <CardLanding appIdea />, hasSageLauncher: true },
  '/card': { content: <CardLanding />, hasSageLauncher: true },
};

interface AppProps {
  path?: string;
}

const App: React.FC<AppProps> = ({ path }) => {
  const [selectedApp, setSelectedApp] = useState<AppProject | null>(null);
  const currentPath = normalizePath(path ?? (typeof window === 'undefined' ? '/' : window.location.pathname));
  const newsArticle = currentPath.startsWith('/news/')
    ? findNewsArticle(currentPath.slice('/news/'.length))
    : undefined;
  const service = currentPath.startsWith('/services/')
    ? findService(currentPath.slice('/services/'.length))
    : undefined;
  const workProfile = currentPath.startsWith('/work/')
    ? findWorkProfile(currentPath.slice('/work/'.length))
    : undefined;
  const resourceSlug = currentPath.startsWith('/resources/')
    ? currentPath.slice('/resources/'.length)
    : '';
  const resource = findResource(resourceSlug);

  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedApp(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  useEffect(() => {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    // A history traversal restores the reader’s last position, even if the URL has a fragment.
    if (navigation?.type === 'back_forward') return;
    const frame = requestAnimationFrame(() => {
      const anchor = window.location.hash.slice(1);
      if (anchor) document.getElementById(anchor)?.scrollIntoView();
    });
    return () => cancelAnimationFrame(frame);
  }, [currentPath]);

  const standalonePage = standalonePages[currentPath];
  const inlineControls = currentPath === '/trace' || resource?.slug === READINESS_CHECKLIST.slug;
  const pageControls = (
    <PageControls fallbackHref={getBackFallback(currentPath)} aboveLauncher={standalonePage?.hasSageLauncher} inlineOnMobile={inlineControls}>
      {(currentPath === '/' || resource?.article) && <FloatingAiGuide compact={currentPath === '/'} />}
    </PageControls>
  );

  if (standalonePage) {
    return (
      <div id="site-page-start" tabIndex={-1} className="focus:outline-none">
        {standalonePage.content}
        {pageControls}
      </div>
    );
  }

  const showJanuaryBanner = currentPath === '/' || currentPath === '/ai-lab';

  return (
    <div id="site-page-start" tabIndex={-1} className="relative min-h-screen selection:bg-blue-100 selection:text-blue-800 transition-colors duration-700 focus:outline-none">
      <AnimatedBackground texture="flow" />

      {currentPath !== '/portfolio' && <Header currentPath={currentPath} darkOverHero={currentPath === '/'} sticky={showJanuaryBanner} />}
      {showJanuaryBanner && <JanuaryLabBanner href={currentPath === '/' ? '/ai-lab/' : '#interest'} label={currentPath === '/' ? 'See cohort details' : AI_LAB_INTEREST_LABEL} />}

      {currentPath === '/' ? (
        <main className="relative z-10">
          <Hero />
          <HomeSections />
          <Contact />
        </main>
      ) : currentPath === '/terms' || currentPath === '/privacy' ? (
        <LegalPage kind={currentPath === '/terms' ? 'terms' : 'privacy'} />
      ) : currentPath === '/book/manage' ? (
        <ManageBooking />
      ) : currentPath === '/book' ? (
        <Book />
      ) : currentPath === '/portfolio' ? (
        <Portfolio onSelectApp={setSelectedApp} />
      ) : currentPath === '/about' ? (
        <About />
      ) : currentPath === '/ai-lab' ? (
        <AiLab />
      ) : currentPath === '/trace' ? (
        <Trace />
      ) : currentPath === CONTINUUM_PAPER.path ? (
        <ContinuumPage />
      ) : currentPath === '/services' ? (
        <ServicesIndex />
      ) : service ? (
        <ServiceDetail service={service} />
      ) : currentPath === '/work' ? (
        <WorkIndex />
      ) : workProfile ? (
        <WorkDetail profile={workProfile} />
      ) : currentPath === '/news' ? (
        <NewsIndex />
      ) : currentPath === '/ai-visibility-checker' ? (
        <AiVisibility />
      ) : currentPath === '/resources' ? (
        <ResourcesIndex />
      ) : resource && currentPath.endsWith('/download') ? (
        <ResourceDownload resource={resource} />
      ) : resource ? (
        <ResourceDetail resource={resource} />
      ) : newsArticle ? (
        <NewsDetail article={newsArticle} />
      ) : (
        <NotFound />
      )}

      {inlineControls && pageControls}

      {currentPath === '/portfolio' ? (
        <footer className="relative z-10 border-t border-slate-100 bg-white/50 px-4 py-8 sm:px-6 sm:py-12">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 md:flex-row">
            <SweetwaterLogo markClassName="h-8 w-8" />
            <p className="text-center text-xs text-slate-500 sm:text-sm">© <CopyrightYear /> Sweetwater Technology. All rights reserved.</p>
          </div>
        </footer>
      ) : <Footer description={currentPath === '/' ? 'Technology that fits your work and your life.' : undefined} />}

      {!inlineControls && pageControls}

      <Suspense fallback={null}>
        <AnimatePresence>
          {selectedApp && (
            selectedApp.id === 'rekkrd' ? (
              <RekkrdDetail app={selectedApp} onClose={() => setSelectedApp(null)} />
            ) : (
              <AppDetail app={selectedApp} onClose={() => setSelectedApp(null)} />
            )
          )}
        </AnimatePresence>
      </Suspense>
    </div>
  );
};

export default App;
