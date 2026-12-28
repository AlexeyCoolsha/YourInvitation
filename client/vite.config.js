import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { fileURLToPath } from 'url'
import path from 'path'
import { apiHost, getApiPort } from '../scripts/api-config.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Resolve the legacy static directory before the SPA fallback.
function legacyInvitation(server) {
  server.middlewares.use((req, res, next) => {
    const route = '/templates/wedding-invite/'
    if (req.url.split('?', 1)[0] === route) {
      req.url = route + 'index.html' + req.url.slice(route.length)
    }
    next()
  })
}

export default defineConfig(({ command }) => ({
  plugins: [react(), {
    name: 'legacy-invitation',
    configureServer: legacyInvitation,
    configurePreviewServer: legacyInvitation,
  }],
  optimizeDeps: { entries: ['index.html'] },
  ...(command === 'serve' && {
    server: {
      host: apiHost,
      proxy: {
        '^/api(?:/|\\?|$)': {
          target: `http://${apiHost}:${getApiPort()}`,
          changeOrigin: false, // Keep the browser-facing Host for the API origin check.
        },
      },
    },
  }),
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'), // Теперь `@/` всегда указывает на папку `src`
      '@s': path.resolve(__dirname, './src/shared'), // Теперь `@s` всегда указывает на папку `src/shared`
      '@sa': path.resolve(__dirname, './src/shared/api'), // Теперь `@sa/` всегда указывает на папку `src/shared/api`
      '@sas': path.resolve(__dirname, './src/shared/assets'), // Теперь `@sa/` всегда указывает на папку `src/shared/assets`
      '@su': path.resolve(__dirname, './src/shared/ui'), // Теперь `@su/` всегда указывает на папку `src/shared/ui`
    },
  },
}))
