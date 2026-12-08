import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const projectRoot = process.cwd();
const outputDirectory = path.join(projectRoot, 'dist');
const serverEntry = path.join(projectRoot, 'node_modules', '.tmp', 'sweetwater-prerender', 'entry-server.js');
const template = await readFile(path.join(outputDirectory, 'index.html'), 'utf8');
const { legacyResourceRedirects, prerenderRoutes, render, sitemapEntries } = await import(pathToFileURL(serverEntry).href);

for (const route of prerenderRoutes) {
  const { appHtml, headHtml } = render(route);
  const html = template
    .replace('<!--app-head-->', headHtml)
    .replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);
  const routeDirectory = route === '/'
    ? outputDirectory
    : path.join(outputDirectory, ...route.slice(1).split('/'));

  await mkdir(routeDirectory, { recursive: true });
  await writeFile(path.join(routeDirectory, 'index.html'), html);
  if (route === '/404') {
    await writeFile(path.join(outputDirectory, '404.html'), html);
  }
}

// Give local previews the same destinations as Apache's legacy redirects.
for (const [from, to] of Object.entries(legacyResourceRedirects)) {
  const routeDirectory = path.join(outputDirectory, from.slice(1));
  await mkdir(routeDirectory, { recursive: true });
  await writeFile(path.join(routeDirectory, 'index.html'), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="robots" content="noindex">
  <meta http-equiv="refresh" content="0;url=${to}">
  <title>Page moved | Sweetwater Technology</title>
</head>
<body><main><h1>This page has moved</h1><a href="${to}">Continue to the new page</a></main></body>
</html>
`);
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries.map((entry) => `  <url>
    <loc>${entry.url}</loc>${entry.lastmod ? `
    <lastmod>${entry.lastmod}</lastmod>` : ''}
    <priority>${entry.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;
await writeFile(path.join(outputDirectory, 'sitemap.xml'), sitemap);

console.log(`Prerendered ${prerenderRoutes.length} routes: ${prerenderRoutes.join(', ')}`);
