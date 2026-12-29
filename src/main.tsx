import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { getPageSeo } from './seo.ts'

const pageSeo = getPageSeo(window.location.pathname)
document.title = pageSeo.title
const description = document.querySelector<HTMLMetaElement>('meta[name="description"]')
if (description) {
  description.content = pageSeo.description
}

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <App />
  </StrictMode>
)

function hydratePage() {
  // Cloudflare's email decoder can leave adjacent text nodes in a single
  // label. Merge those fragments while retaining React's comment boundaries.
  root.normalize()
  hydrateRoot(root, app)
}

if (!root.hasChildNodes()) {
  createRoot(root).render(app)
} else if (document.readyState !== 'complete' && root.querySelector('[data-cfemail], a[href^="/cdn-cgi/l/email-protection"]')) {
  // The deferred decoder may run after this module but before DOMContentLoaded.
  document.addEventListener('DOMContentLoaded', hydratePage, { once: true })
} else {
  hydratePage()
}
