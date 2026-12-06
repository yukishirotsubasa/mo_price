/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

const projectRoot = __dirname;

function serveWorkspaceStatic() {
  return {
    name: 'serve-workspace-static',
    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: () => void) => {
        const url = req.url?.split('?')[0] ?? '';
        if (!/^\/(config|releaseJs|sheet|views|translations)\//.test(url)) {
          next();
          return;
        }

        const filePath = path.normalize(path.join(projectRoot, url));
        if (!filePath.startsWith(projectRoot) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
          next();
          return;
        }

        if (filePath.endsWith('.js')) res.setHeader('Content-Type', 'text/javascript');
        else if (filePath.endsWith('.json')) res.setHeader('Content-Type', 'application/json');
        else if (filePath.endsWith('.png')) res.setHeader('Content-Type', 'image/png');
        else if (filePath.endsWith('.gif')) res.setHeader('Content-Type', 'image/gif');
        fs.createReadStream(filePath).pipe(res);
      });
    },
  };
}

export default defineConfig({
  root: 'react-src',
  base: './',
  plugins: [react(), serveWorkspaceStatic()],
  build: {
    outDir: '../react',
    emptyOutDir: true,
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
  },
});
