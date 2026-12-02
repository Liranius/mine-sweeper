const fs = require('fs');
const http = require('http');
const path = require('path');
const serveStatic = require('serve-static');
const { baseHref } = require('../angular.json').projects['mine-sweeper'].architect.build.options;

async function startPreview(port) {
  const directory = path.resolve(__dirname, '../dist/mine-sweeper');
  await fs.promises.access(path.join(directory, 'index.html'));
  const serve = serveStatic(directory);
  const server = http.createServer((request, response) => {
    const [pathname] = request.url.split('?', 1);
    if (pathname === baseHref.slice(0, -1)) {
      response.writeHead(308, { Location: baseHref + request.url.slice(pathname.length) });
      response.end();
      return;
    }
    if (!pathname.startsWith(baseHref)) {
      response.writeHead(404);
      response.end();
      return;
    }
    request.originalUrl = request.url;
    request.url = request.url.slice(baseHref.length - 1);
    serve(request, response, (error) => {
      response.writeHead(error ? error.statusCode || 500 : 404);
      response.end();
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

module.exports = { startPreview };

if (require.main === module) {
  startPreview(Number(process.argv[2] ?? 4173))
    .then((server) => console.log(`http://127.0.0.1:${server.address().port}${baseHref}`))
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
