import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, lstatSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inspectTemplatePackage } from '../server/src/template-package.mjs'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const source = 'templates/wedding/wedding-invite'
const npm = (...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], { stdio: 'inherit' })
const target = resolve('dist')
if (existsSync(target) && (lstatSync(target).isSymbolicLink() ||
    !existsSync(join(target, '.invitation-build')) || ['.env', 'storage'].some(p => existsSync(join(target, p))))) {
  throw new Error('Move existing dist and any persistent data to a safe location first')
}
npm('--prefix', source, 'ci')
npm('--prefix', source, 'run', 'build')
npm('run', 'build:client')
const temp = mkdtempSync(resolve('.dist-build-'))
const out = join(temp, 'dist')
function copy(from, to = from) {
  cpSync(from, join(out, to), { recursive: true, filter(path) {
    if (lstatSync(path).isSymbolicLink()) throw new Error('Unexpected symlink: ' + path)
    return !/(?:^|[/\\])(?:node_modules|\.env(?:\..*)?|.*\.test\.[cm]?js|release-fixture\.mjs)$/.test(path)
  } })
}
try {
  copy('client/dist', 'client/public')
  copy(source + '/dist-preview', 'client/public/templates/wedding-invite')
  for (const path of ['server/src', 'server/migrations', 'server/package.json', 'server/package-lock.json',
    'scripts/api-config.mjs', 'scripts/account.mjs', 'scripts/template-cli.mjs', 'scaffolds/template/manifest.schema.json']) copy(path)
  copy('deploy/start.mjs', 'start.mjs')
  copy('deploy/Caddyfile.example', 'Caddyfile.example')
  copy('docs/DEPLOY.md', 'README.md')
  for (const path of ['manifest.json','schema.json','defaults.json','dist-preview','dist-published']) {
    copy(source + '/' + path, 'wedding/' + path)
  }
  const wedding = join(out, 'wedding')
  const { checksum } = inspectTemplatePackage(wedding, { requireArtifacts: true, requireChecksum: false })
  writeFileSync(join(wedding, 'checksum.txt'), checksum + '\n')
  for (const path of ['client/public/index.html','client/public/templates/wedding-invite/index.html']) {
    if (!readFileSync(join(out,path),'utf8').includes('<script')) throw new Error(path)
  }
  execFileSync(process.execPath, [resolve('deploy/check-dist.mjs'), out, join(temp,'test-data')], {stdio:'inherit'})
  writeFileSync(join(out, '.invitation-build'), 'your-invitation\n')
  if (existsSync(target)) renameSync(target, join(temp, 'previous'))
  try { renameSync(out, target) } catch (error) {
    if (existsSync(join(temp,'previous'))) renameSync(join(temp,'previous'), target)
    throw error
  }
  rmSync(join(temp,'previous'), {recursive:true,force:true})
} finally {
  if (!existsSync(join(temp,'previous'))) rmSync(temp,{recursive:true,force:true})
}
