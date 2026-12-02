import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

const args = process.argv.slice(2);
const targetArg = args[0] ?? 'dist';
const baseIndex = args.indexOf('--base');
const portIndex = args.indexOf('--port');
const rawBase = baseIndex >= 0 ? (args[baseIndex + 1] ?? '/') : (process.env.BASE_PATH ?? '/');
const base = rawBase === '/' ? '/' : `/${rawBase.replace(/^\/+|\/+$/g, '')}/`;
const port = Number(portIndex >= 0 ? (args[portIndex + 1] ?? 4321) : 4321);
const root = path.resolve(targetArg);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.map': 'application/json; charset=utf-8'
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? '127.0.0.1'}`);
    let pathname = decodeURIComponent(url.pathname);
    if (base !== '/') {
      if (pathname === base.slice(0, -1)) {
        response.writeHead(308, { Location: `${base}${url.search}` });
        response.end();
        return;
      }
      if (!pathname.startsWith(base)) {
        sendText(response, 404, 'Not found');
        return;
      }
      pathname = pathname.slice(base.length - 1);
    }
    if (!pathname.startsWith('/')) pathname = `/${pathname}`;

    let filePath = path.resolve(root, `.${pathname}`);
    if (!filePath.startsWith(root)) {
      sendText(response, 403, 'Forbidden');
      return;
    }

    let info = await safeStat(filePath);
    if (info?.isDirectory()) {
      if (!pathname.endsWith('/')) {
        response.writeHead(301, { Location: `${base}${pathname.slice(1)}/${url.search}` });
        response.end();
        return;
      }
      filePath = path.join(filePath, 'index.html');
      info = await safeStat(filePath);
    }
    if (!info?.isFile()) {
      const notFound = path.join(root, '404.html');
      const notFoundInfo = await safeStat(notFound);
      if (notFoundInfo?.isFile()) {
        sendFile(request, response, notFound, notFoundInfo, 404);
      } else {
        sendText(response, 404, 'Not found');
      }
      return;
    }
    sendFile(request, response, filePath, info, 200);
  } catch (error) {
    console.error(error);
    sendText(response, 500, 'Internal server error');
  }
});

server.listen(port, '127.0.0.1', () => {
  const label = base === '/' ? `http://127.0.0.1:${port}/` : `http://127.0.0.1:${port}${base}`;
  console.log(`Serving ${root} at ${label}`);
});

function sendFile(request, response, filePath, info, status) {
  const ext = path.extname(filePath).toLowerCase();
  const immutable =
    filePath.includes(`${path.sep}_astro${path.sep}`) ||
    filePath.includes(`${path.sep}pagefind${path.sep}`);
  response.writeHead(status, {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  createReadStream(filePath).pipe(response);
}

function sendText(response, status, text) {
  response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end(text);
}

async function safeStat(filePath) {
  try {
    return await stat(filePath);
  } catch {
    return undefined;
  }
}
