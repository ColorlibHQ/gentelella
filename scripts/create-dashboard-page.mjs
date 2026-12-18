import process from 'node:process';
import { URL } from 'node:url';
// Run from the source project. Generated routes use the original index entry,
// so the host build resolves assets even under a nested deployment prefix.
import { readFile, writeFile } from 'node:fs/promises';
const [slug, resource = 'orders', source = 'local'] = process.argv.slice(2);
if (!/^[a-z][a-z0-9-]{0,47}$/.test(slug || '') || !['orders','tasks','members'].includes(resource)
    || !['http','local'].includes(source) || process.argv.length > 5) {
  throw new Error('Usage: node scripts/create-dashboard-page.mjs <lowercase-slug> [orders|tasks|members] [local|http]');
}
const title = slug.replaceAll('-', ' ').replace(/\b[a-z]/g, c => c.toUpperCase());
const key = 'page-' + slug;
const registry = new URL('../public/native-ui/tools/registered.js',import.meta.url);
const menu = new URL('../src/v4/shell-render.js',import.meta.url);
const previous = await readFile(registry,'utf8');
const original = await readFile(menu,'utf8');
const prefix = 'export const registered = ';
if (!previous.startsWith(prefix)) throw new Error('Unrecognized page registry.');
const pages = JSON.parse(previous.slice(prefix.length).trim().replace(/;$/, ''));
if (Object.hasOwn(pages,key) || original.includes(key+"'") || original.includes(key+'"')) throw new Error('Page already exists.');
pages[key] = { title, resource, source };

// Reuse the API adapters menu entry as the template for the new link.
const anchor = "      { key: 'tool-api-adapters', href: 'index.html?tool=api-adapters', text: 'API adapters', icon: 'code' }";
if (original.split(anchor).length !== 2) throw new Error('Expected one API adapters navigation entry.');
const item = anchor.replaceAll('api-adapters',key).replaceAll('API adapters',title);
const result = original.replace(anchor, item + ",\n" + anchor);
await writeFile(registry,prefix+JSON.stringify(pages,null,2)+';\n');
try {
  await writeFile(menu,result);
} catch (error) {
  await writeFile(registry,previous);
  throw error;
}
process.stdout.write('Registered production/index.html?tool=' + key + '\n');
