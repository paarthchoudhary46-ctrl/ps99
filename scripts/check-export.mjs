import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import assert from 'node:assert/strict';

function pages(dir) {
  return readdirSync(dir, {withFileTypes:true}).flatMap(entry => {
    const p = join(dir,entry.name);
    return entry.isDirectory() ? pages(p) : entry.name==='index.html' ? [p] : [];
  });
}

const files = pages('out');
const urls = [...readFileSync('out/sitemap.xml','utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]));
assert(urls.length && files.length);
assert.equal(new Set(urls.map(u=>u.pathname)).size,urls.length,'Repeated sitemap URL');
const missing = new Set();
function check(path) {
  if (!path.startsWith('/') || path.startsWith('//')) return;
  const file = join('out',decodeURIComponent(new URL(path,'https://example.org').pathname));
  if (!existsSync(file) && !existsSync(join(file,'index.html'))) missing.add(path);
}
for (const url of urls) check(url.pathname);
for (const file of files) {
  const html = readFileSync(file,'utf8');
  assert(!html.includes('| PS99 Values | PS99 Values'),relative('out',file));
  for (const [,path] of html.matchAll(/<(?:a|img|link|script)\b[^>]*?\s(?:href|src)="([^"]+)"/g)) check(path);
}
assert.deepEqual([...missing],[],'Broken internal links or missing assets');
console.log('Checked',files.length,'pages and',urls.length,'sitemap entries');
