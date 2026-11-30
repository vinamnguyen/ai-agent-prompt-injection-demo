import { build } from 'esbuild';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const output = new URL('../dist/public/', import.meta.url);
const assets = new URL('assets/', output);
await mkdir(assets, { recursive: true });
await build({
  entryPoints: [fileURLToPath(new URL('../frontend/app.jsx', import.meta.url))],
  outdir: fileURLToPath(assets),
  bundle: true,
  format: 'esm',
  target: 'es2022',
  jsx: 'automatic',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  tsconfigRaw: {},
  plugins: [{
    name: 'local-source-resolution',
    setup(builder) {
      builder.onResolve({ filter: /.*/ }, ({ path, importer }) => {
        if (path === '/assets/product-photos.jpg') return { path, external: true };
        const file = isAbsolute(path) ? path : path.startsWith('.')
          ? resolve(dirname(importer), path) : createRequire(importer).resolve(path);
        return { path: file, namespace: 'local-source' };
      });
      builder.onLoad({ filter: /.*/, namespace: 'local-source' }, async ({ path }) => ({
        contents: await readFile(path, 'utf8'),
        loader: extname(path).slice(1)
      }));
    }
  }]
});
await Promise.all([
  copyFile(new URL('../frontend/index.html', import.meta.url), new URL('index.html', output)),
  copyFile(new URL('../frontend/assets/product-photos.jpg', import.meta.url), new URL('product-photos.jpg', assets))
]);
console.log('Built the TechZone React frontend.');
