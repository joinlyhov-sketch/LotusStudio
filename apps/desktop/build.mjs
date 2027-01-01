import { copyFile } from 'node:fs/promises';
import { build } from 'esbuild';

await build({
  entryPoints: { editor: 'src/index.tsx', 'portrait-worker': 'src/portrait-worker.ts' },
  outdir: 'dist',
  loader: { '.bin': 'binary' },
  bundle: true,
  minify: true,
  external: ['lotus://studio/NotoSansKhmer-Regular.ttf'],
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
});
await copyFile('index.html', 'dist/index.html');
