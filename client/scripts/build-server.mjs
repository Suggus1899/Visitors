import { build } from 'vite';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

await build({
  root,
  configFile: false,
  publicDir: false,
  ssr: {
    noExternal: true,
    target: 'node',
  },
  build: {
    ssr: resolve(root, 'server/index.ts'),
    outDir: root,
    emptyOutDir: false,
    target: 'node22',
    minify: false,
    rollupOptions: {
      external: [/^node:/],
      output: {
        format: 'esm',
        entryFileNames: 'server.js',
      },
    },
  },
});
