import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const routes = [
  ['/examples/', path.join(root, 'examples')],
  ['/dist/esm/', path.join(root, 'dist', 'esm')],
  ['/dist/browser/', path.join(root, 'dist', 'browser')],
];
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://127.0.0.1').pathname);
  } catch {
    response.writeHead(400).end('Bad Request');
    return;
  }
  if (pathname === '/') pathname = '/examples/template-editor.html';

  const route = routes.find(([prefix]) => pathname.startsWith(prefix));
  if (!route) {
    response.writeHead(404).end('Not Found');
    return;
  }
  const [prefix, directory] = route;
  const relativePath = pathname.slice(prefix.length);
  const filePath = path.resolve(directory, relativePath);
  if (!filePath.startsWith(`${directory}${path.sep}`)) {
    response.writeHead(403).end('Forbidden');
    return;
  }

  fs.readFile(filePath, (error, contents) => {
    if (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500).end(error.code === 'ENOENT' ? 'Not Found' : 'Internal Server Error');
      return;
    }
    const contentType = mimeTypes[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
    response.writeHead(200, { 'Content-Type': contentType });
    response.end(contents);
  });
});

const port = Number(process.env.PORT) || 4174;
server.listen(port, '127.0.0.1', () => {
  console.log(`Template editor: http://127.0.0.1:${port}/`);
});
