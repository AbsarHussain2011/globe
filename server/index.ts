import http from 'node:http';
import { config } from './config.js';
import { HttpError, send } from './lib/respond.js';
import { handleApi } from './routes.js';
import { serveStatic } from './static.js';

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res, url);
    send(res, 405, { error: 'method not allowed' });
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 502;
    const message = err instanceof Error ? err.message : String(err);
    if (status >= 500) console.error('[error]', req.method, req.url, message);
    if (!res.headersSent) send(res, status, { error: message });
    else res.end();
  }
});

server.listen(config.port, config.host, () => {
  console.log(`GlobeOver listening on http://${config.host}:${config.port}`);
  console.log(`  Jenus (Gemini): ${config.geminiKey ? 'enabled' : 'disabled (set GEMINI_API_KEY)'} | NASA key: ${config.nasaKey === 'DEMO_KEY' ? 'DEMO_KEY' : 'custom'}`);
});

// Railway sends SIGTERM on redeploy: finish in-flight requests, then exit.
process.on('SIGTERM', () => server.close(() => process.exit(0)));
process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e));
