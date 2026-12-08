import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';
import { getPageSeo, PRERENDER_ROUTES, renderHead } from './seo';
import { NEWS_ARTICLES } from './news';
import { SERVICES, WORK_PROFILES } from './marketing';
import { CONTINUUM_PAPER, RESOURCES } from './resources';
import { pageHref, SITE_PAGES } from './siteNavigation';

export const prerenderRoutes = PRERENDER_ROUTES;
export const legacyResourceRedirects = {
  '/headwaters': pageHref(SITE_PAGES.resources.path),
  '/headwaters/continuum': pageHref(CONTINUUM_PAPER.path),
  '/continuum': pageHref(CONTINUUM_PAPER.path),
};
export const sitemapEntries = [
  { path: '/', priority: '1.0' },
  { path: '/book', priority: '0.8' },
  { path: '/terms', priority: '0.3', lastmod: '2026-10-18' },
  { path: '/privacy', priority: '0.3', lastmod: '2026-10-18' },
  { path: '/about', priority: '0.8' },
  { path: '/ai-lab', priority: '0.8' },
  { path: '/trace', priority: '0.8' },
  { path: '/services', priority: '0.9' },
  ...SERVICES.map((service) => ({ path: `/services/${service.slug}`, priority: '0.9' })),
  { path: '/work', priority: '0.8' },
  ...WORK_PROFILES.map((profile) => ({ path: `/work/${profile.slug}`, priority: '0.8' })),
  { path: '/news', priority: '0.8' },
  { path: '/resources', priority: '0.8' },
  { path: CONTINUUM_PAPER.path, priority: '0.7' },
  { path: '/ai-visibility-checker', priority: '0.8' },
  ...RESOURCES.map((resource) => ({ path: `/resources/${resource.slug}`, priority: '0.7' })),
  ...NEWS_ARTICLES.map((article) => ({
    path: `/news/${article.slug}`,
    lastmod: article.updatedAt.slice(0, 10),
    priority: '0.7',
  })),
].map((entry) => ({ ...entry, url: getPageSeo(entry.path).canonical }));

export const render = (path: string) => ({
  appHtml: renderToString(
    <StrictMode>
      <App path={path} />
    </StrictMode>,
  ),
  headHtml: renderHead(getPageSeo(path)),
});
