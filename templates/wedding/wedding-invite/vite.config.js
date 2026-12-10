import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const pathFromPackage = (path) => fileURLToPath(new URL(path, import.meta.url));
const root = pathFromPackage('.');

function packageAssets() {
  const files = {
    'cover.webp': 'wedding-invite-preview.webp',
    'licenses/Forum-LICENSE.txt': 'fonts/Forum-LICENSE.txt',
  };
  return {
    name: 'wedding-invite-assets',
    apply: 'build',
    generateBundle() {
      for (const [fileName, source] of Object.entries(files)) {
        this.emitFile({
          type: 'asset', fileName,
          source: readFileSync(pathFromPackage(`./src/shared/assets/${source}`)),
        });
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const published = mode === 'published';
  return {
    root,
    base: './',
    publicDir: false,
    envDir: false,
    envPrefix: [],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@invite': pathFromPackage('./src'),
        'template-runtime': pathFromPackage(published ? './src/app/published.jsx' : './src/app/preview.jsx'),
      },
    },
    define: published ? {} : {
      __TEMPLATE_EDITOR_ORIGIN__: JSON.stringify(process.env.TEMPLATE_EDITOR_ORIGIN ?? null),
    },
    plugins: [react(), packageAssets()],
    server: { fs: { strict: true, allow: [root] } },
    build: { outDir: published ? 'dist-published' : 'dist-preview', sourcemap: false },
    preview: { host: '127.0.0.1' },
  };
});
