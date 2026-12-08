import { cp, mkdir, readFile, realpath, rm, stat, lstat, writeFile } from 'node:fs/promises';
import { resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const [projectName, slug] = process.argv.slice(2);
if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(projectName || '') || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug || '')) {
  throw new Error('Usage: npm run templates:publish -- WeddingInvite wedding-invite');
}
const client = fileURLToPath(new URL('../', import.meta.url));
const projects = await realpath(resolve(client, 'src/templates'));
const source = await realpath(resolve(projects, projectName, 'dist'));
if (relative(projects, source) !== `${projectName}${sep}dist`) throw new Error('Build must belong to this standalone project.');
if (!(await stat(resolve(source, 'index.html'))).isFile()) throw new Error('Run npm run build inside the invitation project first.');
const publicTemplates = resolve(client, 'public/templates');
await mkdir(publicTemplates, { recursive: true });
const publicRoot = await realpath(publicTemplates);
const destination = resolve(publicRoot, slug);
if (relative(publicRoot, destination) !== slug) throw new Error('Unsafe publication target.');
const marker = '.standalone-project.json';
let exists = false;
try { await lstat(destination); exists = true; } catch (error) { if (error.code !== 'ENOENT') throw error; }
if (exists) {
  if ((await lstat(destination)).isSymbolicLink()) throw new Error('Refusing to overwrite a symbolic link.');
  const previous = JSON.parse(await readFile(resolve(destination, marker), 'utf8'));
  if (previous.project !== projectName || previous.slug !== slug) throw new Error('Refusing to overwrite an unmanaged folder.');
  console.log(`Verified generated publication target: ${destination}`);
  await rm(destination, { recursive: true });
}
await cp(source, destination, { recursive: true });
await writeFile(resolve(destination, marker), JSON.stringify({ project: projectName, slug }, null, 2));
console.log(`Published existing standalone build to ${destination}\nCatalog URL: /templates/${slug}/`);
