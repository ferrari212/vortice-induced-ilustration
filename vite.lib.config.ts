import { defineConfig } from 'vite'

// The library as one JavaScript file. Websites load it from this address, so /lib/v1/ must stay compatible:
// a breaking change goes to /lib/v2/, next to v1
export default defineConfig({
  build: {
    target: 'es2022',
    outDir: 'dist/lib/v1',
    emptyOutDir: false,
    copyPublicDir: false,
    sourcemap: true,
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: () => 'vortex-flow.js' },
  },
})
