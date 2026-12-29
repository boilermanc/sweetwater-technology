import { ArrowUpRight, Mail } from 'lucide-react';
import { AI_LAB_NAME } from '../aiLabContent';
import { CONTINUUM_PAPER, RESOURCES } from '../resources';
import { SERVICE_PATHS } from '../servicesContent';
import { pageHref, SITE_PAGES } from '../siteNavigation';
import { CopyrightYear } from './CopyrightYear';
import { SweetwaterLogo } from './SweetwaterLogo';

const servicesHref = pageHref(SITE_PAGES.services.path);
const workHref = pageHref(SITE_PAGES.work.path);
const resourcesHref = pageHref(SITE_PAGES.resources.path);
const aboutHref = pageHref(SITE_PAGES.about.path);

const groups = [
  {
    page: SITE_PAGES.services,
    links: [
      ...SERVICE_PATHS.map(({ id, label }) => ({ label, href: `${servicesHref}#${id}` })),
      { label: 'One-on-one coaching', href: '/ai-lab/#executive-coaching' },
      { label: AI_LAB_NAME, href: '/ai-lab/' },
    ],
  },
  {
    page: SITE_PAGES.work,
    links: [
      { label: 'Project gallery', href: `${workHref}#work-projects-heading` },
    ],
  },
  {
    page: SITE_PAGES.resources,
    links: [
      ...RESOURCES.map(({ slug, title }) => ({ label: title, href: `${resourcesHref}${slug}/` })),
      { label: 'Download the free AI guide', href: '/downloads/try-ai-this-week.pdf' },
      { label: 'AI Visibility Checker', href: '/ai-visibility-checker/' },
      { label: CONTINUUM_PAPER.title, href: pageHref(CONTINUUM_PAPER.path) },
      { label: SITE_PAGES.trace.label, href: pageHref(SITE_PAGES.trace.path) },
    ],
  },
  {
    page: SITE_PAGES.about,
    links: [
      { label: 'Our farm story', href: `${aboutHref}#farm-story-title` },
      { label: 'Meet Clint and Sheree', href: `${aboutHref}#founders-about-title` },
      { label: SITE_PAGES.news.label, href: pageHref(SITE_PAGES.news.path) },
    ],
  },
];

const footerLink = 'inline-flex min-h-9 items-center rounded hover:text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 md:min-h-7';

export function Footer({ description }: { description?: string }) {
  return <footer id="site-footer" className="relative z-10 border-t border-blue-100 bg-slate-50 px-5 pb-6 pt-8 sm:px-8">
    <div className="mx-auto max-w-6xl">
      <div className="grid gap-6 lg:grid-cols-[1fr_2.5fr]">
        <div>
          <a href="/" aria-label="Sweetwater Technology home" className="inline-block rounded-lg focus-visible:outline-2 focus-visible:outline-blue-600"><SweetwaterLogo markClassName="h-10 w-10" /></a>
          <p className="mt-2 max-w-xs leading-6 text-slate-600">{description ?? <>Less busywork. Better follow-through.<br />Software built around your business.</>}</p>
          <a href={pageHref(SITE_PAGES.booking.path)} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-blue-600 px-5 py-2 font-bold text-white hover:bg-blue-700">{SITE_PAGES.booking.label} <ArrowUpRight size={17} aria-hidden="true" /></a>
          <div className="mt-1 flex flex-col items-start text-sm font-semibold text-blue-700">
            <a href="/#contact-form" className={footerLink}>Contact us</a>
            <a href="mailto:team@sweetwater.technology" className={`${footerLink} gap-2 break-all`}><Mail size={17} className="shrink-0" aria-hidden="true" />team@sweetwater.technology</a>
            <a href="https://www.linkedin.com/company/sweetwatertechnology" className={`${footerLink} underline underline-offset-4`}>Sweetwater Technology on LinkedIn</a>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-x-5 gap-y-4 md:grid-cols-4 lg:gap-x-6">
          {groups.map(({ page, links }) => (
            <nav key={page.path} aria-label={`Footer ${page.label}`}>
              <h2 className="text-sm font-extrabold text-slate-900"><a className={footerLink} href={pageHref(page.path)}>{page.label}</a></h2>
              <ul className="text-sm text-slate-600">
                {links.map(({ label, href }) => <li key={href}><a className={footerLink} href={href}>{label}</a></li>)}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-1 border-t border-slate-200 pt-2 text-xs text-slate-500 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
        <p>© <CopyrightYear /> Sweetwater Technology LP. All rights reserved.</p>
        <nav aria-label="Footer utilities" className="flex flex-wrap gap-x-4">
          <a href={SITE_PAGES.home.path} className={footerLink}>{SITE_PAGES.home.label}</a>
          <a href={SITE_PAGES.portal.path} className={footerLink}>{SITE_PAGES.portal.label}</a>
          <a href="/terms" className={footerLink}>Terms</a>
          <a href="/privacy" className={footerLink}>Privacy</a>
        </nav>
      </div>
    </div>
  </footer>;
}
