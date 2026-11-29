import { mkdir, copyFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

// Publish only the fictional presentation on the static marketing host.
const root = fileURLToPath(new URL('../apps/trace/presentation/', import.meta.url))
const outDir = fileURLToPath(new URL('../dist/trace/demo/', import.meta.url))
await build({ configFile: false, root, base: '/trace/demo/', publicDir: false,
  plugins: [react(), tailwind()], build: { outDir, emptyOutDir: true } })
for (const screen of ['walkthrough', 'compare', 'decision', 'playbook']) {
  const path = resolve(outDir, screen)
  await mkdir(path, { recursive: true })
  await copyFile(resolve(outDir, 'index.html'), resolve(path, 'index.html'))
}
