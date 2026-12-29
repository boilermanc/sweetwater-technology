import type { Resource } from './resources';

export const SITE_PAGES = {
  home: { path: '/', label: 'Home' },
  services: { path: '/services', label: 'How We Help' },
  work: { path: '/work', label: 'Our Work' },
  about: { path: '/about', label: 'About Us' },
  resources: { path: '/resources', label: 'Free Resources' },
  trace: { path: '/trace', label: 'Sweetwater Trace' },
  booking: { path: '/book', label: 'Book a Free Call' },
  portal: { path: '/portal', label: 'Client Login' },
  news: { path: '/news', label: 'News' },
};

export function pageHref(path: string) {
  return path === '/' ? path : `${path}/`;
}

export function resourcePath(resource: Resource) {
  return pageHref(`${SITE_PAGES.resources.path}/${resource.slug}`);
}

const backFallbacks: Partial<Record<string, string>> = {
  '/ai-lab': SITE_PAGES.services.path,
  [SITE_PAGES.trace.path]: SITE_PAGES.resources.path,
  '/portfolio': SITE_PAGES.work.path,
  '/news': SITE_PAGES.about.path,
  '/ai-visibility-checker': SITE_PAGES.resources.path,
  '/card/email-preview': '/card/test',
};

const sectionPaths = [
  SITE_PAGES.services.path, SITE_PAGES.work.path, SITE_PAGES.resources.path,
  SITE_PAGES.news.path, SITE_PAGES.booking.path, '/card',
];

export function getBackFallback(path: string) {
  if (path === SITE_PAGES.home.path) return undefined;
  const section = `/${path.split('/')[1]}`;
  const parent = path !== section && sectionPaths.includes(section) ? section : SITE_PAGES.home.path;
  return pageHref(backFallbacks[path] ?? parent);
}
