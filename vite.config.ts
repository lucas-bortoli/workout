import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'
import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

// Change the service-worker cache whenever the built entry point changes.
function versionServiceWorker() {
  return {
    name: 'version-service-worker',
    async writeBundle() {
      const html = await readFile(resolve('dist/index.html'))
      const assets = (await readdir(resolve('dist/assets')))
        .sort()
        .map((name) => `./assets/${name}`)
      const path = resolve('dist/sw.js')
      const worker = await readFile(path, 'utf8')
      const hash = createHash('sha256').update(html).update(JSON.stringify(assets)).update(worker)
      for (const name of [
        'manifest.webmanifest',
        'icon.svg',
        'icon-192.png',
        'icon-512.png',
        'apple-touch-icon.png',
      ]) {
        hash.update(await readFile(resolve('dist', name)))
      }
      const id = hash.digest('hex').slice(0, 16)
      await writeFile(
        path,
        worker.replace('__BUILD_ID__', id).replace("'__PRECACHE_ASSETS__'", JSON.stringify(assets)),
      )
    },
  }
}

export default defineConfig({
  base: './',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [react(), tailwindcss(), versionServiceWorker()],
})
