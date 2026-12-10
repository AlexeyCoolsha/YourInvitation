import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ mode }) => ({
  root,
  base: './',
  publicDir: false,
  envDir: false,
  envPrefix: [],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      'template-runtime': fileURLToPath(new URL(
        mode === 'published' ? './src/app/published.jsx' : './src/app/preview.jsx', import.meta.url,
      )),
    },
  },
  define: mode === 'published' ? {} : {
    __TEMPLATE_EDITOR_ORIGIN__: JSON.stringify(process.env.TEMPLATE_EDITOR_ORIGIN ?? null),
  },
  plugins: [
    react(),
    {
      name: 'template-cover',
      apply: 'build',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'cover.svg',
          source: readFileSync(new URL('./src/shared/assets/cover.svg', import.meta.url)),
        })
      },
    },
  ],
  server: { fs: { strict: true, allow: [root] } },
  build: {
    outDir: mode === 'published' ? 'dist-published' : 'dist-preview',
    sourcemap: false,
  },
}))
