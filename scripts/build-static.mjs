import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const npm = (...args) => execFileSync(process.execPath, [process.env.npm_execpath,...args], {
  stdio: 'inherit',
  env: { ...process.env, VITE_STATIC_ONLY: 'true', VITE_TEMPLATE_CATALOG: 'legacy' },
})
npm('run','build:client')
const wedding = 'templates/wedding/wedding-invite'
npm('--prefix',wedding,'run','build:preview')
mkdirSync('client/dist/templates',{recursive:true})
cpSync(wedding + '/dist-preview','client/dist/templates/wedding-invite',{recursive:true})
