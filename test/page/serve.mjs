// A minimal static server for one build: node serve.mjs <dir> <port>
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'

const [root, port] = process.argv.slice(2)
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.pdf': 'application/pdf' }

createServer(async (request, response) => {
  let path = new URL(request.url, 'http://localhost').pathname
  if (path.endsWith('/')) path += 'index.html'
  try {
    const body = await readFile(join(root, path))
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' })
    response.end(body)
  } catch {
    response.writeHead(404, { 'content-type': types['.html'] })
    response.end(await readFile(join(root, '404.html')).catch(() => ''))
  }
}).listen(Number(port))
