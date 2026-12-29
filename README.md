# Sweetwater Technology

Portfolio and marketing site for Sweetwater Technology, built with React, TypeScript, Vite, Tailwind CSS, and Framer Motion.

Production builds prerender the homepage, newsroom, and every published news article to crawler-readable static HTML. Route metadata, JSON-LD, and `sitemap.xml` use the directory URLs served by Apache, including trailing slashes.

## Local development

The private [Trace discovery prototype](apps/trace/README.md) has its own application, server, and build for `trace.sweetwater.technology`. Its database is Sproutify Trellis. Run `npm run dev:trace` for an offline fictional-data preview.

```bash
npm install
npm run dev
```

The development server runs at `http://localhost:4003`.

## Validation

```bash
npm run lint
npm run build
```

After the build, run `node scripts/hydration-browser.mjs` with Playwright and Chromium available. If Playwright is installed outside the project, set `PLAYWRIGHT_MODULE` to its module entry file. The check uses a local preview and blocks external requests. It verifies that React keeps the prerendered page when Cloudflare restores email links, visitors open explicit `index.html` URLs or card referral links, and the year changes after a build.

The draft workflow video, poster, and English captions are retained in `public/media/workflow-walkthrough.*` for later review. Keep the caption timings aligned if the video is revised.

The homepage countdown banner and the January cohort link under Learn open the AI Lab overview at `/ai-lab/`. The AI Lab page links to its own signup section and owns signup validation, delivery, and the email fallback.

Portfolio content lives in `src/constants.tsx`. Product-specific card designs live in `src/components/cards/`, while the reusable project detail dialog is in `src/components/AppDetail.tsx`.

The standalone `/portfolio` landing page shares that full project catalog and detail dialogs. It is designed for direct links from other sites, with no main-site navigation link. It is prerendered with social sharing metadata, marked `noindex, follow`, and omitted from the sitemap. Edit its introduction and contact call to action in `src/pages/Portfolio.tsx`.

Verified news articles live in `src/news.ts`. Adding an article there creates its `/news/:slug` page, route-specific metadata, `NewsArticle` and breadcrumb structured data, and dated sitemap entry during `npm run build`.

Service and product-profile content lives in `src/marketing.ts`. Those entries generate `/services/:slug` and `/work/:slug` routes with Service, FAQ, SoftwareApplication, and breadcrumb structured data where applicable.

Home, services, and work reuse `src/components/ServiceContactForm.tsx`. Production delivery uses the existing inquiry queue with server-verified Turnstile and notifications only to Clint. See [contact delivery](docs/contact-delivery.md) for activation, testing, and recovery, and [homepage review](docs/homepage-review.md) for the earlier release history.

Website 2.0 staging, inventory, risks, and release notes are tracked in [the Phase One plan](docs/website-rebuild/phase-1-staging.md).

# QR codes

Print and campaign QR codes are stored in `public/qr` as both scalable SVG and high-resolution PNG files.

Generate another tracked QR code with:

```sh
npm run qr -- <name> <full-url>
```

For example:

```sh
npm run qr -- box-02 https://sweetwater.technology/card?b=2
npm run qr -- substack https://sweetwater.technology/card?src=substack
```

### Studio overview video

The video's closing QR uses the existing YouTube entry experience with a dedicated
campaign batch. Keep the QR and clickable description link distinct:

| Placement | Destination |
| --- | --- |
| Closing QR | `https://sweetwater.technology/card?src=youtube&b=studio-overview-qr` |
| Video description / pinned link | `https://sweetwater.technology/card?src=youtube&b=studio-overview-link` |

The QR assets are `public/qr/studio-overview.svg` and `.png`. Regenerate them with:

```sh
npm run qr -- studio-overview 'https://sweetwater.technology/card?src=youtube&b=studio-overview-qr'
```

`src=youtube` selects the YouTube landing copy and Sage welcome. The existing
`card-scan` request includes `source: youtube` and the exact `batch` value;
Sage requests retain these fields as the visitor selects an interest and enters
contact details. The checked-in scan workflow includes Source and Batch in its
notification. No new analytics fields or workflow deployment are needed for this
campaign convention.

These events count landing-page visits, including repeat loads; they are not
unique viewers or proof that a lead came from a camera scan rather than a shared
copy of the QR URL. Actual downstream reporting depends on the deployed n8n
workflow. Keep this video ID specific to this film when creating future campaigns.

Sage offers a free 20-minute call once visitors finish its introductory questions
or provide their details in its direct-contact path. The invitation links to `/book/`.

For local landing-page review, append `&test=1` to either destination. This skips
the scan webhook, but Sage still calls its webhook with `testMode: true`; automated
tests must intercept external requests to avoid sending messages or notifications.
Never include `test=1` in the published QR or description link.

## Private client workspace

Use Client Login in the header or /portal. Access is restricted to the two approved Sweetwater team accounts with email sign-in and authenticator verification. Guided discovery saves to Trellis. See [portal setup](docs/portal-setup.md).
