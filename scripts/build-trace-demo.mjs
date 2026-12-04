import { mkdir, copyFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

// Keep old public demo URLs usable on static previews as well as Apache.
const redirect = fileURLToPath(new URL('../apps/trace/presentation/index.html', import.meta.url))
const outDir = fileURLToPath(new URL('../dist/trace/demo/', import.meta.url))
for (const screen of ['', 'walkthrough', 'compare', 'decision', 'playbook', 'map']) {
  const path = resolve(outDir, screen)
  await mkdir(path, { recursive: true })
  await copyFile(redirect, resolve(path, 'index.html'))
}
