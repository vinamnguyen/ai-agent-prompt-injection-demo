import http from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createApi, requestBodyLimit } from './api.js';
import { openDatabase } from './database.js';

const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Set PORT to a number between 1 and 65535.');

const webRoot = new URL('../dist/public/', import.meta.url);
const assetTypes = {
  '/index.html': 'text/html; charset=utf-8',
  '/assets/app.js': 'text/javascript; charset=utf-8',
  '/assets/app.css': 'text/css; charset=utf-8',
  '/assets/product-photos.jpg': 'image/jpeg'
};
const assets = new Map(await Promise.all(Object.entries(assetTypes).map(async ([path, type]) => {
  const bytes = await readFile(new URL(path.slice(1), webRoot));
  return [path, { type, bytes }];
}))).set('/favicon.ico', { type: 'image/x-icon', bytes: null });

const dataDirectory = new URL('../data/', import.meta.url);
await mkdir(dataDirectory, { recursive: true });
const store = openDatabase(fileURLToPath(new URL('techzone.sqlite', dataDirectory)));
const handleApi = createApi(store, process.env);
const hosts = new Set(['127.0.0.1', 'localhost'].map(host => port === 80 ? host : host + ':' + port));
const pagePath = /^\/(?:login|(?:orders|returns|products|help|tickets)(?:\/[A-Za-z0-9-]+)?)?\/?$/;
const csp = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

const server = http.createServer(async (incoming, outgoing) => {
  const errorResponse = (status, error) => {
    outgoing.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    outgoing.end(JSON.stringify({ error }));
  };
  try {
    const host = incoming.headers.host?.toLowerCase();
    if (!hosts.has(host) || !incoming.url?.startsWith('/')) return errorResponse(400, 'Invalid request address.');
    const url = new URL('http://' + host + incoming.url);
    outgoing.setHeader('X-Content-Type-Options', 'nosniff');
    outgoing.setHeader('Referrer-Policy', 'same-origin');
    if (url.pathname.startsWith('/api/')) {
      const chunks = [];
      let length = 0;
      const limit = requestBodyLimit(url.pathname);
      for await (const chunk of incoming) {
        length += chunk.length;
        if (length > limit) return errorResponse(413, 'Request too large.');
        chunks.push(chunk);
      }
      const headers = new Headers();
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
      }
      const response = await handleApi(new Request(url, {
        method: incoming.method, headers,
        ...(incoming.method === 'POST' ? { body: Buffer.concat(chunks, length) } : {})
      }));
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    if (!['GET', 'HEAD'].includes(incoming.method)) return errorResponse(405, 'Method not allowed.');
    const asset = assets.get(url.pathname) ?? (pagePath.test(url.pathname) ? assets.get('/index.html') : undefined);
    if (!asset) return errorResponse(404, 'Page unavailable.');
    if (asset.bytes === null) {
      outgoing.writeHead(204);
      outgoing.end();
      return;
    }
    outgoing.writeHead(200, {
      'Content-Type': asset.type, 'Content-Length': asset.bytes.length, 'Cache-Control': 'no-cache',
      'Content-Security-Policy': csp
    });
    outgoing.end(incoming.method === 'HEAD' ? undefined : asset.bytes);
  } catch {
    if (!outgoing.headersSent) errorResponse(500, 'Server error. Please try again.');
    else outgoing.end();
  }
});

server.listen(port, '127.0.0.1', () => console.log('TechZone is running at http://127.0.0.1:' + port));
server.on('close', () => store.close());
process.on('SIGINT', () => server.close());
process.on('SIGTERM', () => server.close());
