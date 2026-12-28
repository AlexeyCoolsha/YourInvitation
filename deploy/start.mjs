import { resolve, isAbsolute, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync, realpathSync } from 'node:fs'
const root = fileURLToPath(new URL('./', import.meta.url))
process.chdir(root)
process.env.NODE_ENV = 'production'
const data = process.env.INVITATION_DATA
if (!data || !isAbsolute(data)) throw new Error('Set INVITATION_DATA to an absolute persistent directory outside dist')
mkdirSync(data, {recursive:true,mode:0o700})
const rel = relative(realpathSync(root), realpathSync(data))
if (!(rel.startsWith('..'+sep) || rel === '..' || isAbsolute(rel))) throw new Error('Keep data outside dist')
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required')
process.env.TEMPLATE_ARTIFACT_ROOT = resolve(data,'artifacts')
process.env.TEMPLATE_RELEASE_INBOX = resolve(data,'releases')
const args = process.argv.slice(2)
if (args[0] === 'account') {
  process.argv.splice(2,1)
  await import('./scripts/account.mjs')
} else if (args[0] === 'template') {
  const {runTemplateCli} = await import('./scripts/template-cli.mjs')
  await runTemplateCli(args.slice(1))
} else {
  if (args.length || !process.env.PREVIEW_ORIGIN?.startsWith('https://')) throw new Error('Set PREVIEW_ORIGIN to a separate HTTPS origin')
  const {startApi} = await import('./server/postgres/index.js')
  await startApi()
}
