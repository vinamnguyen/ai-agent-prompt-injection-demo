import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const output = new URL('../dist/public/', import.meta.url);
const [page, script, css, image] = await Promise.all([
  readFile(new URL('index.html', output), 'utf8'),
  readFile(new URL('assets/app.js', output), 'utf8'),
  readFile(new URL('assets/app.css', output), 'utf8'),
  readFile(new URL('assets/product-photos.jpg', output))
]);
assert.match(page, /src="\/assets\/app\.js"/);
assert.match(page, /href="\/assets\/app\.css"/);
assert.match(script, /Sign in to TechZone/);
assert.match(script, /\/api\/bootstrap/);
assert.match(css, /\/assets\/product-photos\.jpg/);
assert.deepEqual([...image.subarray(0, 2)], [0xff, 0xd8]);
console.log('Validated the React entry point, bundles, and product photography.');
