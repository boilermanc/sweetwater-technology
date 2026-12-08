import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const dist = path.resolve('dist');
const safetyMarker = '<!-- sweetwater-staging-safety -->';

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
assert(htmlFiles.length > 0, 'No rendered staging HTML found.');
for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  assert(html.includes(safetyMarker), `${path.relative(dist, file)}: staging marker missing`);
  assert(/name="robots" content="noindex, nofollow, noarchive, nosnippet"/.test(html), `${path.relative(dist, file)}: noindex metadata missing`);
  assert(/Content-Security-Policy" content="connect-src 'self'"/.test(html), `${path.relative(dist, file)}: outbound connection policy missing`);
}

assert.equal(await readFile(path.join(dist, 'robots.txt'), 'utf8'), 'User-agent: *\nDisallow: /\n');
const sitemap = await readFile(path.join(dist, 'sitemap.xml'), 'utf8');
assert(!sitemap.includes('<loc>'), 'Staging sitemap must not advertise any routes.');
const htaccess = await readFile(path.join(dist, '.htaccess'), 'utf8');
assert(htaccess.includes('X-Robots-Tag "noindex, nofollow, noarchive, nosnippet"'), 'Apache noindex header missing.');
assert(htaccess.includes('Cache-Control "no-store"'), 'Apache no-store header missing.');

console.log(`PASS staging safety audit (${htmlFiles.length} HTML files)`);
