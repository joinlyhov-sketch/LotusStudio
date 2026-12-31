const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createRuntime } = require('../runtime.cjs');

test('Setup finds packaged Windows Python and records a selected FFmpeg tool with spaces', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'lotus-setup-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const resources = path.join(directory, 'app files');
  const configFile = path.join(directory, 'settings', 'tools.json');
  const python = path.join(resources, 'python', 'python.exe');
  const ffmpeg = path.join(directory, 'Video Tools', 'ffmpeg.exe');
  const ffprobe = path.join(path.dirname(ffmpeg), 'ffprobe.exe');
  const expected = new Map([
    [python, 'Python 3.13.18'],
    [ffmpeg, 'ffmpeg version 8.1'],
    [ffprobe, 'ffprobe version 8.1'],
  ]);
  async function run(command, args) {
    if (command.file === ffmpeg && args.includes('-filters')) return ' ... subtitles desc\n ... drawtext desc\n';
    if (command.file === ffmpeg && args.includes('-encoders')) return ' V..... libx264 desc\n';
    return expected.get(command.file) ?? '';
  }
  const options = { platform: 'win32', resources, configFile, env: {}, run };
  const desktop = createRuntime(options);
  assert.equal((await desktop.resolve('python')).file, python);
  assert.equal((await desktop.resolve('blender')), null);
  assert.equal(await desktop.configure('ffmpeg', path.join(directory, 'unrecognized.exe')), false);
  assert.equal(await desktop.configure('ffmpeg', ffmpeg), true);
  const reopened = createRuntime(options);
  const tools = await reopened.check();
  assert.deepEqual(tools.find(item => item.tool === 'ffmpeg').missing, ['aac']);
  assert.equal((await reopened.resolve('ffprobe')).file, ffprobe);
  assert.equal((await reopened.mediaEnvironment()).LOTUS_FFMPEG, ffmpeg);
  assert.equal(JSON.parse(await fs.readFile(configFile, 'utf8')).ffmpeg, ffmpeg);
});
