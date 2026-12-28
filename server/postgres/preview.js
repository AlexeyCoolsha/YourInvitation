import { createReadStream, lstatSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'

const types = new Map(Object.entries({
  html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', txt: 'text/plain',
  svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg', ico: 'image/x-icon',
  png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
  mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4',
  mp4: 'video/mp4', webm: 'video/webm',
}))

async function locate(registry, url) {
  const match = /^\/preview\/([a-z0-9-]+)\/([\w.+-]+)\/(.*)$/.exec(url.split('?', 1)[0])
  if (!match) return
  const [, id, version, resource] = match
  const file = resource || 'index.html'
  const type = types.get(extname(file).slice(1))
  if (!type || !file.split('/').every(part => /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(part) && !part.endsWith('.'))) return
  const release = await registry.previewRelease(id, version)
  if (!release || !(file === 'index.html' || file === release.cover ||
    file.startsWith('assets/') || file.startsWith('licenses/'))) return

  let path = release.root
  const parts = [...release.directory.split('/'), ...file.split('/')]
  for (const [i, part] of parts.entries()) {
    path = join(path, part)
    const stat = lstatSync(path, { throwIfNoEntry: false })
    if (!stat || stat.isSymbolicLink()) return
    if (i === parts.length - 1) {
      if (stat.isFile() && stat.nlink === 1) return { path, type, size: stat.size }
    } else if (!stat.isDirectory()) return
  }
}

export function createPreviewServer(registry) {
  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    let asset
    try {
      asset = await locate(registry, req.url)
    } catch (error) {
      console.error(error)
      return res.writeHead(500).end()
    }
    if (!asset) return res.writeHead(404).end()
    res.writeHead(200, {
      'Content-Type': asset.type, 'Content-Length': asset.size,
      'Cache-Control': 'no-cache',
    })
    if (req.method === 'HEAD') return res.end()
    const stream = createReadStream(asset.path)
    stream.on('error', () => res.destroy())
    res.on('close', () => stream.destroy())
    stream.pipe(res)
  })
}
