import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {extname, resolve, sep} from 'node:path';
import {Readable} from 'node:stream';
import admin from '../api/admin.js';
import auth from '../api/auth.js';
import cms from '../api/cms.js';
import newsletter from '../api/newsletter.js';
import site from '../api/site.js';

const port = Number(process.env.PORT || 3000);
const hostname = '127.0.0.1';
const origin = `http://${hostname}:${port}`;
const publicPath = resolve('public');
const routes = new Map([
  ['/', site], ['/admin', admin], ['/admin/', admin], ['/api/admin', admin],
  ['/api/site', site], ['/api/auth', auth], ['/api/cms', cms], ['/api/newsletter', newsletter]
]);
const mime = {
  '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain'
};

createServer(async (incoming, outgoing) => {
  try {
    const url = new URL(incoming.url, origin);
    const method = incoming.method;
    const route = routes.get(url.pathname);
    if (route) {
      const body = ['GET', 'HEAD'].includes(method) ? undefined : Readable.toWeb(incoming);
      const request = new Request(url, {method, headers: incoming.headers, body, duplex: 'half'});
      const response = await route.fetch(request);
      for (const [name, value] of response.headers) {
        if (name !== 'set-cookie') outgoing.setHeader(name, value);
      }
      const cookies = response.headers.getSetCookie();
      if (cookies.length) outgoing.setHeader('Set-Cookie', cookies);
      outgoing.statusCode = response.status;
      if (response.body && method !== 'HEAD') return Readable.fromWeb(response.body).pipe(outgoing);
      return outgoing.end();
    }
    const file = resolve(publicPath, '.' + decodeURIComponent(url.pathname));
    const type = mime[extname(file)];
    if (['GET', 'HEAD'].includes(method) && file.startsWith(publicPath + sep) && type && (await stat(file).catch(() => null))?.isFile()) {
      outgoing.setHeader('Content-Type', type);
      if (method === 'HEAD') return outgoing.end();
      return createReadStream(file).pipe(outgoing);
    }
    outgoing.statusCode = 404;
    outgoing.end('Not found.');
  } catch (error) {
    console.error(error);
    outgoing.statusCode = 500;
    outgoing.end('Server error.');
  }
}).listen(port, hostname, () => console.log(origin));
