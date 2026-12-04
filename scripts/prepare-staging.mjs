import { access, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const dist = path.resolve('dist');
const safetyMarker = '<!-- sweetwater-staging-safety -->';
const safetyHead = `${safetyMarker}
    <meta name="robots" content="noindex, nofollow, noarchive, nosnippet" />
    <meta name="referrer" content="no-referrer" />
    <meta http-equiv="Content-Security-Policy" content="connect-src 'self'" />`;

async function filesUnder(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await filesUnder(target));
    else files.push(target);
  }
  return files;
}

const htmlFiles = (await filesUnder(dist)).filter((file) => file.endsWith('.html'));
if (!htmlFiles.length) throw new Error('No rendered HTML files found in dist.');

for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  if (!/<head(?:\s[^>]*)?>/i.test(html)) throw new Error(`Missing <head> in ${file}`);
  const staged = html.includes(safetyMarker)
    ? html
    : html.replace(/<head(?:\s[^>]*)?>/i, (head) => `${head}\n    ${safetyHead}`);
  await writeFile(file, staged);
}

await writeFile(path.join(dist, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
await writeFile(path.join(dist, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n');

const htaccessPath = path.join(dist, '.htaccess');
await access(htaccessPath);
const htaccess = await readFile(htaccessPath, 'utf8');
const stagingHeaders = `# Staging-only crawler and cache controls.
<IfModule mod_headers.c>
  Header always set X-Robots-Tag "noindex, nofollow, noarchive, nosnippet"
  Header always set Cache-Control "no-store"
</IfModule>

`;
if (!htaccess.startsWith('# Staging-only crawler')) {
  await writeFile(htaccessPath, stagingHeaders + htaccess);
}

await writeFile(path.join(dist, 'staging-info.txt'), 'environment=staging\noutbound_browser_connections=blocked\n');
console.log(`Prepared ${htmlFiles.length} HTML files for a non-indexed, outbound-blocked staging preview.`);
