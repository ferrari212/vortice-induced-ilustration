import { resolve } from 'node:path'
import { configDefaults, defineConfig } from 'vitest/config'

// The website: the landing page and the examples. The library file itself is built by vite.lib.config.ts
export default defineConfig({
  // Relative addresses, so that the site works in any folder, such as /vortice-induced-ilustration/
  base: './',
  // Unknown addresses give a 404, as on GitHub Pages, and not the landing page
  appType: 'mpa',
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    rolldownOptions: {
      input: [
        'index.html',
        'examples/karman-trails/index.html',
        'examples/karman-streamlines/index.html',
        'examples/creeping-flow-pillars/index.html',
      ].map((page) => resolve(import.meta.dirname, page)),
    },
  },
  test: {
    include: ['tests/**/*.test.ts', 'examples/**/*.test.ts'],
    exclude: [...configDefaults.exclude, 'tests/e2e/**'],
  },
})
