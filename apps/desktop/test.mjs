import { spawn } from 'node:child_process';
import { build } from 'esbuild';

await build({
  entryPoints: ['test/component.test.tsx'],
  outfile: 'dist/component.test.cjs',
  platform: 'node',
  packages: 'external',
  external: ['./documents.cjs'],
  bundle: true,
  jsx: 'automatic',
});
const tests = spawn(process.execPath, [
  '--test', '--test-isolation=none', 'test/documents.test.cjs', 'test/runtime.test.cjs', 'dist/component.test.cjs',
], { stdio: 'inherit' });
tests.on('exit', (code, signal) => { process.exitCode = signal ? 1 : code ?? 1; });
