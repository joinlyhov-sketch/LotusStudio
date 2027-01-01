import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { chmod, cp, copyFile, mkdir, mkdtemp, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { downloadArtifact } from '@electron/get';
import extract from '@electron-internal/extract-zip';

const portablePython = {
  'linux-x64': ['x86_64-unknown-linux-gnu', 'ff74eb4cbfedf13968cb04545b4626bbcd1c05bf976f7dbaa625cb5143ef44b7'],
  'linux-arm64': ['aarch64-unknown-linux-gnu', '6ba18019c976442543df14609e3c8d32943a85dff417900cea3fc9290a61748d'],
  'win32-x64': ['x86_64-pc-windows-msvc', '8eeb270d51cc9cd544cb6c314719f170b251859b61016ec7915494d016ef5932'],
  'win32-arm64': ['aarch64-pc-windows-msvc', '5c4f730b340221d5513ca9f6490d85e987b7ea295287534bd03a5b4712e0b6db'],
  'darwin-x64': ['x86_64-apple-darwin', 'f42a1c210e73a27dcbecb5bafc0ef6733b5d9f2606c73fc714ecef3e3428cfc0'],
  'darwin-arm64': ['aarch64-apple-darwin', 'd48c41b0e03bb060c3a87e18b00e4b1947671fb0286fa6c9066e1637f40c82c8'],
};
const releaseDate = '20261215';
const pythonVersion = '3.13.18';
const require = createRequire(import.meta.url);
const desktop = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(desktop, '../..');
const platform = process.argv[2] ?? process.platform;
const arch = process.argv[3] ?? process.arch;
const portable = portablePython[platform + '-' + arch];
if (!portable) throw new Error('Choose linux, win32 or darwin and x64 or arm64.');

function run(command, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve() : reject(new Error(command + ' failed with exit code ' + code)));
  });
}

async function digest(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

async function downloadPython(directory) {
  const [target, expected] = portable;
  const name = `cpython-${pythonVersion}+${releaseDate}-${target}-install_only_stripped.tar.gz`;
  const artifact = path.join(directory, name);
  if (await digest(artifact).catch(() => '') === expected) return artifact;
  const staging = artifact + '.' + randomUUID() + '.tmp';
  const url = `https://github.com/astral-sh/python-build-standalone/releases/download/${releaseDate}/${encodeURIComponent(name)}`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(180000) });
    if (!response.ok || !response.body) throw new Error('Python download failed: ' + response.status);
    await pipeline(Readable.fromWeb(response.body), createWriteStream(staging, { flags: 'wx' }));
    if (await digest(staging) !== expected) throw new Error('The downloaded Python archive failed its checksum.');
    await rename(staging, artifact);
    return artifact;
  } finally {
    await unlink(staging).catch(() => {});
  }
}

const label = { win32: 'windows', linux: 'linux', darwin: 'macos' }[platform];
const builds = path.join(root, 'build', 'releases');
const downloads = path.join(root, 'build', 'runtime-downloads');
await mkdir(builds, { recursive: true });
await mkdir(downloads, { recursive: true });
const version = require('electron/package.json').version;

const [electronArchive, pythonArchive] = await Promise.all([
  downloadArtifact({
    version, artifactName: 'electron', platform, arch, checksums: require('electron/checksums.json'),
  }),
  downloadPython(downloads),
]);

const folder = await mkdtemp(path.join(builds, label + '-'));
const release = path.join(folder, 'LotusStudio');
await extract(electronArchive, { dir: release });
let resources = path.join(release, 'resources');
if (platform === 'darwin') {
  await rename(path.join(release, 'Electron.app'), path.join(release, 'Lotus Studio.app'));
  resources = path.join(release, 'Lotus Studio.app', 'Contents', 'Resources');
} else if (platform === 'win32') {
  await rename(path.join(release, 'electron.exe'), path.join(release, 'Lotus Studio.exe'));
} else {
  await rename(path.join(release, 'electron'), path.join(release, 'lotus-studio-bin'));
}

const application = path.join(resources, 'app');
const workspace = path.join(resources, 'workspace');
const python = path.join(resources, 'python');
await mkdir(path.join(application, 'dist'), { recursive: true });
await mkdir(path.join(workspace, 'workers', 'blender'), { recursive: true });
await mkdir(path.join(workspace, 'assets'), { recursive: true });
await mkdir(python, { recursive: true });
await run('tar', ['-xzf', pythonArchive, '--strip-components', '1', '-C', python], folder);

for (const file of ['main.cjs', 'preload.cjs', 'documents.cjs', 'library.cjs', 'jobs.cjs', 'runtime.cjs']) {
  await copyFile(path.join(desktop, file), path.join(application, file));
}
for (const file of ['index.html', 'editor.js', 'editor.css', 'portrait-worker.js']) {
  await copyFile(path.join(desktop, 'dist', file), path.join(application, 'dist', file));
}
await writeFile(path.join(application, 'package.json'), JSON.stringify({
  name: 'lotus-studio-desktop', productName: 'Lotus Studio', version: require('./package.json').version, main: 'main.cjs',
}));
await cp(path.join(root, 'studio'), path.join(workspace, 'studio'), {
  recursive: true, filter: source => path.basename(source) !== '__pycache__',
});
await cp(path.join(root, 'examples'), path.join(workspace, 'examples'), { recursive: true });
await cp(path.join(root, 'assets', 'fonts'), path.join(workspace, 'assets', 'fonts'), { recursive: true });
await cp(path.join(root, 'assets', 'samples'), path.join(workspace, 'assets', 'samples'), { recursive: true });
await copyFile(path.join(root, 'workers', 'blender', 'render.py'), path.join(workspace, 'workers', 'blender', 'render.py'));
// Local build paths and source-only documents don't travel with the archive.
const requirements = await readFile(path.join(root, 'requirements.md'), 'utf8');
await writeFile(path.join(release, 'requirements.md'), requirements.split('## Build from source')[0]
  .replace(/\[([^\]]+)\]\(build\/releases\/[^)]+\)/g, '$1')
  .replace(/The table links to packages generated in this workspace\..*\n/, '\n'));
await mkdir(path.join(release, 'docs'));
for (const file of ['LICENSE', 'NOTICE.md']) {
  await copyFile(path.join(root, 'assets', 'models', 'blazeface', file), path.join(release, 'docs', file));
}
await copyFile(path.join(root, 'docs', 'LINUX.md'), path.join(release, 'docs', 'LINUX.md'));

await copyFile(path.join(root, 'docs', 'CARTOON_VIDEO.md'), path.join(release, 'docs', 'CARTOON_VIDEO.md'));

const launch = platform === 'win32' ? 'Lotus Studio.exe'
  : platform === 'darwin' ? 'Lotus Studio.app' : 'lotus-studio';
await writeFile(path.join(release, 'START HERE.txt'), [
  'Lotus Studio', '', 'Extract the entire archive before opening the app.',
  'Open ' + launch + ' in the extracted LotusStudio folder.',
  'Python and the Khmer font are included. Open Settings and choose Tool setup for Blender and FFmpeg.',
  'When moving a story to another PC, copy the project JSON and its media folder together.',
  'Choose New story, Golden village, then story and video skills. See docs/CARTOON_VIDEO.md for actor pictures.',
  'See requirements.md for platform details and download links.', '',
].join('\n'), 'utf8');

if (platform === 'linux') {
  await copyFile(path.join(desktop, 'launch-linux.sh'), path.join(release, launch));
  await chmod(path.join(release, launch), 0o755);
}

const name = 'LotusStudio-' + label + '-' + arch + (platform === 'linux' ? '.tar.gz' : '.zip');
if (platform === 'linux') await run('tar', ['-czf', name, 'LotusStudio'], folder);
else if (process.platform === 'win32') await run('tar', ['-acf', name, 'LotusStudio'], folder);
else await run('zip', ['-q', '-y', '-r', name, 'LotusStudio'], folder);

console.log(path.join(folder, name));
