import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function prerenderedPreviewPlugin(): Plugin {
  return {
    name: 'susunan-prerendered-preview',
    configurePreviewServer(server) {
      const distDir = path.resolve(server.config.root, server.config.build.outDir);
      server.middlewares.use((req, res, next) => {
        if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD')) {
          return next();
        }
        const pathname = decodeURIComponent(req.url.split('?')[0] || '/');
        if (pathname === '/' || pathname.includes('.')) {
          return next();
        }
        const cleanSegment = pathname.replace(/^\/+|\/+$/g, '');
        const candidateHtml = path.resolve(distDir, cleanSegment, 'index.html');
        if (candidateHtml.startsWith(distDir + path.sep) && fs.existsSync(candidateHtml)) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          if (req.method === 'HEAD') {
            res.end();
          } else {
            fs.createReadStream(candidateHtml).pipe(res);
          }
          return;
        }
        return next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), prerenderedPreviewPlugin()],
});
