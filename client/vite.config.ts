import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import basicSsl from '@vitejs/plugin-basic-ssl';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { handleRequest } from './server/handler';

function logmasterDevBffPlugin(): Plugin {
  return {
    name: 'logmaster-dev-bff',
    configureServer(server) {
      process.env.APP_URL ||= 'https://127.0.0.1:5173';
      server.middlewares.use(async (req, res, next) => {
        try {
          const handled = await handleRequest(req, res, async pathName => {
            const html = await readFile(path.join(server.config.root, 'index.html'), 'utf8');
            return server.transformIndexHtml(pathName, html);
          });
          if (!handled) next();
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

export default defineConfig(({ command }) => ({
  appType: 'mpa',
  plugins: [
    vue(),
    ...(command === 'serve' ? [basicSsl(), logmasterDevBffPlugin()] : []),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    manifest: true,
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
}));
