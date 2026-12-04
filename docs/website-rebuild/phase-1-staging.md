# Website 2.0 — Phase One staging and inventory

Status date: December 3, 2026

This document records the production baseline, current site inventory, safe local staging workflow, and the remaining approval needed for a persistent remote preview. Phase One does not change production content, DNS, production data, or the production deployment workflow.

## Baseline and repository

- Repository: `https://github.com/boilermanc/sweetwater-technology`
- Production/default branch: `main`
- Inspected production commit: `cf3fb18ad9782f986f4bbe156e346b67a2a758bf`
- Latest inspected production deployment: GitHub Actions run `47218401959`, successful on December 3, 2026
- Rebuild branch: local `website-rebuild`, created directly from `origin/main` at the production commit above
- Remote branch status: not published. A push is an external action and remains paused until explicit approval.
- Existing unrelated work preserved: untracked `output/` directory

Phase One changes are limited to the local `website-rebuild` branch. The production deployment, DNS, database, credentials, and configuration are outside the scope of this setup.

## Technology stack

- React 19 and React DOM
- TypeScript 5.9
- Vite 7
- Tailwind CSS 4 through the Vite plugin
- Framer Motion and Lucide React
- Static prerendering through `src/entry-server.tsx` and `scripts/prerender.mjs`
- Apache static hosting rules in `public/.htaccess`
- Node 24 in GitHub Actions
- Supabase JavaScript client for the private portal and related tools
- A separate Trace prototype under `apps/trace`

The normal production build compiles TypeScript, builds the browser bundle, builds an SSR entry, prerenders route HTML, writes a production sitemap, and copies the legacy Trace demo redirect pages.

## Hosting and deployment

Production is hosted by IONOS and deployed by `.github/workflows/deploy.yml`.

1. A push to `main`, or a manual workflow dispatch, checks out the selected commit.
2. GitHub Actions installs dependencies with `npm ci` and Node 24.
3. It runs Trace tests/build, the main build, lint, all Node tests, and the HTML audit.
4. It uploads `dist/` through SFTP to the production IONOS document root.
5. It verifies `https://sweetwater.technology/build-info.txt` and audits live HTML.

Important risk: manually dispatching the production workflow from any branch still uploads to the production IONOS path. Never dispatch `deploy.yml` from `website-rebuild`.

No GitHub Pages site, deployment environment, or existing preview platform was found. The authenticated GitHub account could read workflow runs but could not read repository Actions variables or secret names. The workflow itself identifies the required production settings without exposing their values.

## Current route inventory

The production build prerenders 38 application routes. Routes listed with a trailing `:slug` are generated from source data.

### Primary and supporting pages

- `/` — homepage
- `/about`
- `/services`
- `/services/custom-web-applications`
- `/services/ai-workflow-automation`
- `/services/mobile-app-development`
- `/work`
- `/work/rekkrd`
- `/work/lanewise`
- `/work/atl-urban-farms`
- `/portfolio` — standalone, `noindex`
- `/news`
- `/resources`
- `/ai-lab`
- `/ai-visibility-checker`
- `/trace`
- `/headwaters`
- `/headwaters/continuum`
- `/book`
- `/book/manage` — private-link management, `noindex`
- `/portal` — private team portal, `noindex`
- `/terms`
- `/privacy`
- `/404`

### Campaign and internal-support pages

- `/card`
- `/card/test`
- `/card/email-preview`
- `/ai-help`
- `/app-idea`

These pages include campaign tracking, Sage interactions, test/preview content, or focused entry experiences. Their purpose and indexing status must be reviewed before changing navigation or routes.

### Resources

- `/resources/try-ai-this-week`
- `/resources/codex-cyd-dashboard`
- `/resources/about-page-codex-skill`
- `/resources/about-page-codex-skill/download`

### News articles

- `/news/sweetwater-trace-what-to-automate-first`
- `/news/clint-crowe-featured-in-chatgpt-for-pros`
- `/news/openai-team-visits-sweetwater-urban-farms`
- `/news/rekkrd-launches-on-apple-app-store`
- `/news/sweetwater-technology-launches-lanewise`

### Existing project catalog

The reusable portfolio catalog in `src/constants.tsx` contains 12 projects: Rekkrd, Once Upon a Drawing, Rejoice, Sproutify Home, Sproutify School, Alison., Sproutify Farm, Shane's Retirement Fund, Sproutify Micro, ATL Urban Farms, LaneWise, and SpectIQ.

This is distinct from the three long-form `/work/*` profiles. Website 2.0 must preserve the catalog while reconciling the additional projects named in the brief.

## Components, content, and assets

- Main routing and page composition: `src/App.tsx`
- Reusable header/footer/hero/home sections: `src/components/`
- Main portfolio data: `src/constants.tsx`
- Service and long-form work profiles: `src/marketing.ts`
- News: `src/news.ts`
- Resources: `src/resources.ts`
- SEO, structured data, prerender route list: `src/seo.ts`
- Static images, video, captions, downloads, QR codes, crawler files: `public/`
- Existing operations and product documentation: `docs/`
- n8n workflow exports and build inputs: `n8n/`
- Private Trace prototype: `apps/trace/`

## Production-backed integrations

The current site is not only a marketing site. It includes production-backed flows that a staging build must isolate:

- n8n contact/inquiry webhook and Trellis inquiry queue
- AI Lab interest form through the contact flow
- n8n booking availability, creation, management, reminders, email, and calendar workflows
- Cloudflare Turnstile
- Supabase/Trellis portal authentication and portal records
- SignalScout through the authenticated portal
- AI Visibility Checker endpoint and optional email delivery
- Sage/card chat and card-scan webhooks
- Resource download/contact webhook
- Google Calendar/Meet, Resend, Slack, and model providers behind server-side workflows

Some browser endpoints are hard-coded production URLs. Disabling only repository variables is therefore insufficient. The staging build also blocks all browser `connect-src` destinations except its own origin.

## Supabase routing finding

Switchboard currently reports that this repository is not associated with a registered Supabase connection. This conflicts with older repository documentation that says Sweetwater has a read-only Trellis binding.

No remote Supabase inspection or write was attempted. Before any future portal, SignalScout, AI Visibility, booking-claim, or Trellis work, associate this repository with the intended read-only `sproutify-trellis` connection through Switchboard and confirm that migration authority remains in the Trellis repository.

## Safe staging workflow established locally

The local preview is available at `http://127.0.0.1:4173/` while `npm run preview:staging` is running. Binding to `127.0.0.1` prevents other devices from reaching it.

Commands:

```bash
npm ci
npm run build:staging
npm run audit:staging
npm run preview:staging
```

Staging safeguards:

- `.env.staging` leaves contact, AI Lab interest, booking, AI Visibility email, and portal authentication disabled.
- Every generated HTML file receives `noindex, nofollow, noarchive, nosnippet` metadata.
- Every generated HTML file receives a Content Security Policy of `connect-src 'self'`, blocking browser requests to production Supabase, n8n, booking, Sage, and audit endpoints.
- `robots.txt` disallows all crawling.
- `sitemap.xml` is replaced with an empty sitemap so local preview fallback behavior cannot expose the production sitemap.
- Staging Apache output adds `X-Robots-Tag`, `Cache-Control: no-store`, and retains the existing real-404 rules.
- `staging-info.txt` identifies the artifact as staging.
- `.github/workflows/staging.yml` validates `website-rebuild` and uploads a 14-day build artifact only. It contains no deployment step or production secret references.

The production build path is unchanged.

## Verification performed

- TypeScript main build: passed
- Trace TypeScript build: passed
- Trace Vite build: passed
- Main staging client and SSR builds: passed
- Trace tests: 10 passed
- Repository tests: 80 passed
- Production HTML audit: 28 sitemap routes passed; robots and 404 behavior passed
- Prerender: 38 application routes generated
- Staging preparation: 44 HTML files protected
- Staging safety audit: passed
- Loopback HTTP checks: homepage, Services, Work, About, Portal, robots, and staging marker returned HTTP 200
- Staging sitemap: HTTP 200 with zero advertised URLs
- Production recheck: `https://sweetwater.technology/build-info.txt` still served commit `cf3fb18`; the homepage returned HTTP 200 without the staging marker

Lint did not produce a trustworthy repository result in this Codex runtime. The runtime lacks `npm`, so dependencies were installed with pnpm without the committed npm lock resolution. That selected `eslint-plugin-react-hooks` 7.1.1 instead of the locked 7.0.1 and reported eight pre-existing rule violations in production files. The latest inspected GitHub `main` deployment completed its locked `npm ci` lint successfully. CI must rerun lint with `npm ci` when the branch is published.

The production build retains its existing warning that the main JavaScript chunk exceeds 500 kB after minification.

## Recommended persistent remote staging

Use a dedicated password-protected IONOS subdomain and document root, for example `staging.sweetwater.technology`, because the production site already uses IONOS/Apache and root-relative asset URLs.

Requirements before activation:

1. Create a separate IONOS document root; never reuse or nest inside the production document root.
2. Protect it with IONOS/Apache Basic Authentication before uploading the site.
3. Add a staging-only GitHub environment with a distinct `IONOS_SWEETWATER_STAGING_PATH` secret and, if practical, required reviewer approval.
4. Deploy only the safe `dist/` artifact produced by `build:staging`; do not pass production frontend variables or the portal publishable key.
5. Keep the production workflow restricted to `main` and never give the staging workflow a fallback path search that could select `/httpdocs`.
6. Verify authentication, `X-Robots-Tag`, `robots.txt`, empty sitemap, real 404s, and blocked production-backed actions from the final staging origin.
7. If an interactive integration test is later required, create a separate backend/test data path and an exact Turnstile hostname. Do not point staging at production workflows merely to make forms appear live.

GitHub Pages is not recommended: it is not configured, offers no practical access restriction here, and the site's root-relative URLs do not naturally fit a project subpath.

## Updating and eventual release

1. Make Website 2.0 changes only on `website-rebuild`.
2. Run the locked project workflow and staging audit.
3. Review the protected remote preview page by page.
4. Obtain explicit approval for the completed site and production deployment.
5. Merge the approved branch to `main`; that merge triggers the existing production IONOS workflow.
6. Confirm `build-info.txt`, live HTML, forms, navigation, redirects, mobile behavior, accessibility, and analytics.

Rollback should redeploy the last known-good production commit through the existing workflow. Database records and external workflows must not be deleted or rolled back as part of a frontend rollback unless separately reviewed and approved.

## Decisions and blockers

- Approval required: publish `website-rebuild` to GitHub.
- Approval and hosting access required: create the protected IONOS staging document root/subdomain and its GitHub environment secret.
- Decision required: who should receive the staging username/password and where it will be stored outside Git.
- Configuration repair required before Supabase work: restore the repository's intended read-only Switchboard association.
- The Dot case-study document is reserved for Phase Two content work; no case-study claims or client details were changed in Phase One.
