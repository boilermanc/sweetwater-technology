import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { SweetwaterLogo } from './SweetwaterLogo';
import { pageHref, SITE_PAGES } from '../siteNavigation';

const NAV_LINKS: { path: string; label: string; relatedPaths?: string[] }[] = [
  SITE_PAGES.home,
  { ...SITE_PAGES.services, relatedPaths: ['/ai-lab'] },
  { ...SITE_PAGES.work, relatedPaths: ['/trace'] },
  { ...SITE_PAGES.resources, relatedPaths: ['/ai-visibility-checker'] },
  { ...SITE_PAGES.about, relatedPaths: [SITE_PAGES.news.path] },
];

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 lg:focus-visible:outline-current';

function belongsTo(path: string, section: string) {
  return path === section || (section !== '/' && path.startsWith(`${section}/`));
}

export function Header({ currentPath, darkOverHero = false, sticky = false }: {
  currentPath: string;
  darkOverHero?: boolean;
  sticky?: boolean;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [overHero, setOverHero] = useState(darkOverHero);
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!darkOverHero) return;
    const hero = document.getElementById('top');
    if (!hero) return;
    const update = () => setOverHero(hero.getBoundingClientRect().bottom > (header.current?.offsetHeight ?? 72));
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [darkOverHero]);

  const dark = darkOverHero && overHero;
  const bookingCurrent = belongsTo(currentPath, SITE_PAGES.booking.path);

  return (
    <motion.header
      ref={header}
      initial={darkOverHero && !reducedMotion ? { y: -100 } : false}
      animate={{ y: 0 }}
      onBlur={event => {
        if (mobileOpen && !event.currentTarget.contains(event.relatedTarget)) setMobileOpen(false);
      }}
      onKeyDown={event => {
        if (!mobileOpen || event.key !== 'Escape' || !menuButton.current?.getClientRects().length) return;
        event.preventDefault();
        setMobileOpen(false);
        menuButton.current.focus();
      }}
      className={`${sticky ? 'sticky' : 'fixed inset-x-0'} top-0 z-50 border-b backdrop-blur-xl ${dark ? 'border-slate-800 bg-slate-950' : 'border-slate-200/70 bg-white/95'}`}
    >
      <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <a id="site-home-link" href="/" aria-label="Sweetwater Technology home" className={`shrink-0 rounded ${focusRing} ${dark ? 'text-white' : 'text-slate-900'}`}>
          <SweetwaterLogo animated reversed={dark} markClassName="h-9 w-9 sm:h-10 sm:w-10" />
        </a>

        <button
          ref={menuButton}
          type="button"
          aria-expanded={mobileOpen}
          aria-controls="primary-navigation"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMobileOpen(!mobileOpen)}
          className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold lg:hidden ${focusRing} ${dark ? 'text-white' : 'text-slate-900'}`}
        >
          {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          Menu
        </button>

        <nav
          id="primary-navigation"
          aria-label="Main navigation"
          className={`${mobileOpen ? 'flex' : 'hidden'} absolute inset-x-0 top-full max-h-[calc(100dvh-4.5rem)] flex-col gap-3 overflow-y-auto border-b border-slate-200 bg-white px-4 py-4 shadow-lg sm:px-6 lg:static lg:flex lg:max-h-none lg:flex-1 lg:flex-row lg:items-center lg:justify-between lg:overflow-visible lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
        >
          <ul className="flex flex-col gap-1 lg:mx-auto lg:flex-row lg:items-center lg:gap-3 xl:gap-5">
            {NAV_LINKS.map(({ path, label, relatedPaths }) => {
              const active = belongsTo(currentPath, path) || relatedPaths?.some(section => belongsTo(currentPath, section));
              const color = active
                ? `bg-blue-50 font-bold text-blue-800 underline decoration-2 underline-offset-8 lg:bg-transparent ${dark ? 'lg:text-blue-200' : 'lg:text-blue-800'}`
                : `font-semibold text-slate-700 hover:bg-slate-50 lg:hover:bg-transparent ${dark ? 'lg:text-slate-100 lg:hover:text-blue-200' : 'lg:hover:text-blue-800'}`;
              return (
                <li key={path}>
                  <a
                    href={pageHref(path)}
                    aria-current={currentPath === path ? 'page' : active ? 'location' : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`flex min-h-11 items-center rounded-lg px-3 text-base whitespace-nowrap lg:px-1 lg:text-sm ${focusRing} ${color}`}
                  >
                    {label}
                  </a>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-200 pt-3 lg:shrink-0 lg:flex-nowrap lg:border-0 lg:pt-0 xl:gap-x-4">
            <a
              href={SITE_PAGES.portal.path}
              onClick={() => setMobileOpen(false)}
              className={`inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold whitespace-nowrap text-slate-600 hover:underline lg:px-1 ${focusRing} ${dark ? 'lg:text-slate-200' : ''}`}
            >
              {SITE_PAGES.portal.label}
            </a>
            <a
              href={pageHref(SITE_PAGES.booking.path)}
              aria-current={currentPath === SITE_PAGES.booking.path ? 'page' : bookingCurrent ? 'location' : undefined}
              onClick={() => setMobileOpen(false)}
              className={`inline-flex min-h-11 items-center rounded-full bg-blue-700 px-4 text-sm font-bold whitespace-nowrap text-white hover:bg-blue-800 ${focusRing} ${bookingCurrent ? 'underline decoration-2 underline-offset-4' : ''}`}
            >
              {SITE_PAGES.booking.label}
            </a>
          </div>
        </nav>
      </div>
    </motion.header>
  );
}
