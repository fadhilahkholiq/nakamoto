import fs from 'node:fs';
import path from 'node:path';
import type { Connect, Plugin } from 'vite';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function normalizeAdSenseClient(rawValue: string | undefined): {
  clientId: string;
  pubId: string;
} {
  const cleaned = String(rawValue || '').trim();
  if (!cleaned) {
    return { clientId: '', pubId: '' };
  }
  const pubMatch = cleaned.match(/^(?:ca-)?(pub-\d+)$/i);
  if (pubMatch) {
    const pubId = pubMatch[1].toLowerCase();
    return { clientId: `ca-${pubId}`, pubId };
  }
  const digitsMatch = cleaned.match(/^(\d{10,24})$/);
  if (digitsMatch) {
    const pubId = `pub-${digitsMatch[1]}`;
    return { clientId: `ca-${pubId}`, pubId };
  }
  return { clientId: '', pubId: '' };
}

function adsensePlugin(): Plugin {
  const resolveAdsClient = (mode: string, root: string) => {
    const env = loadEnv(mode, root, 'VITE_');
    return normalizeAdSenseClient(process.env.VITE_ADSENSE_CLIENT || env.VITE_ADSENSE_CLIENT);
  };

  const createAdsTxtMiddleware =
    (mode: string, root: string): Connect.NextHandleFunction =>
    (req, res, next) => {
      if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD')) {
        return next();
      }
      const pathname = decodeURIComponent(req.url.split('?')[0] || '/');
      if (pathname !== '/ads.txt') {
        return next();
      }
      const { pubId } = resolveAdsClient(mode, root);
      if (!pubId) {
        return next();
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      if (req.method === 'HEAD') {
        res.end();
      } else {
        res.end(`google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`);
      }
    };

  return {
    name: 'nakamoto-adsense-env',
    configureServer(server) {
      server.middlewares.use(createAdsTxtMiddleware(server.config.mode, server.config.root));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createAdsTxtMiddleware('production', server.config.root));
    },
    transformIndexHtml(html, ctx) {
      // Only inject in dev server; production dist/*.html is handled by scripts/prerender_seo.mjs.
      if (!ctx.server) {
        return html;
      }
      const { clientId } = resolveAdsClient(ctx.server.config.mode, ctx.server.config.root);
      if (!clientId) {
        return html;
      }
      return {
        html,
        tags: [
          {
            tag: 'meta',
            attrs: { name: 'google-adsense-account', content: clientId },
            injectTo: 'head',
          },
          {
            tag: 'script',
            attrs: {
              async: true,
              src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`,
              crossorigin: 'anonymous',
            },
            injectTo: 'head',
          },
        ],
      };
    },
  };
}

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
  plugins: [react(), adsensePlugin(), prerenderedPreviewPlugin()],
});
