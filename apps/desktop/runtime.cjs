const { execFile } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

const DOWNLOADS = Object.freeze({
  python: 'https://www.python.org/downloads/',
  blender: 'https://www.blender.org/download/',
  ffmpeg: 'https://ffmpeg.org/download.html',
  ffprobe: 'https://ffmpeg.org/download.html',
});
const TOOL_NAMES = Object.keys(DOWNLOADS);
const VERSIONS = {
  python: /^Python (\d+)\.(\d+)(?:\.\d+)?/m,
  blender: /^Blender (\d+)\.(\d+)(?:\.\d+)?/m,
  ffmpeg: /^ffmpeg version \S+/m,
  ffprobe: /^ffprobe version \S+/m,
};

function ask(command, args) {
  return new Promise(resolve => {
    execFile(command.file, [...command.args, ...args], {
      timeout: 4500, maxBuffer: 1024 * 1024, windowsHide: true,
    }, (error, stdout, stderr) => resolve(error ? '' : stdout + '\n' + stderr));
  });
}

function createRuntime({ resources, configFile, env = process.env, platform = process.platform, run = ask }) {
  let settings;
  const resolved = new Map();

  async function load() {
    if (!settings) {
      try {
        const data = JSON.parse(await fs.readFile(configFile, 'utf8'));
        settings = Object.fromEntries(TOOL_NAMES.flatMap(tool =>
          typeof data?.[tool] === 'string' && path.isAbsolute(data[tool]) ? [[tool, data[tool]]] : []));
      } catch {
        settings = {};
      }
    }
    return settings;
  }

  async function candidates(tool) {
    const saved = await load();
    const windows = platform === 'win32';
    const name = tool + (windows ? '.exe' : '');
    const supplied = env['LOTUS_' + tool.toUpperCase()];
    const python = windows ? 'python.exe' : 'bin/python3';
    const items = [
      saved[tool],
      supplied,
      tool === 'python' && resources ? path.join(resources, 'python', python) : null,
      tool === 'ffprobe' && saved.ffmpeg ? path.join(path.dirname(saved.ffmpeg), name) : null,
      tool === 'blender' && platform === 'darwin' ? '/Applications/Blender.app/Contents/MacOS/Blender' : null,
      tool === 'blender' && windows && env.ProgramFiles ? await windowsBlender(env.ProgramFiles) : null,
      ...(platform === 'darwin' ? ['/opt/homebrew/bin', '/usr/local/bin'].map(dir => path.join(dir, tool === 'python' ? 'python3' : tool)) : []),
      ...(tool === 'python' ? (windows ? [{ file: 'py.exe', args: ['-3'] }, 'python.exe'] : ['python3', 'python']) : [name]),
    ];
    return [...new Map(items.filter(Boolean).map(item => {
      const command = typeof item === 'string' ? { file: item, args: [] } : item;
      return [command.file, command];
    })).values()];
  }

  async function version(tool, command) {
    const output = await run(command, [tool.startsWith('ff') ? '-version' : '--version']);
    const match = VERSIONS[tool].exec(output);
    if (!match) return null;
    if (tool === 'python' && (Number(match[1]) !== 3 || Number(match[2]) < 10)) return null;
    if (tool === 'blender' && (Number(match[1]) < 4 || (match[1] === '4' && Number(match[2]) < 5))) return null;
    return match[0].trim().slice(0, 110);
  }

  async function resolve(tool) {
    if (!Object.hasOwn(DOWNLOADS, tool)) return null;
    if (!resolved.has(tool)) {
      const pending = (async () => {
        for (const command of await candidates(tool)) {
          const found = await version(tool, command);
          if (found) return { ...command, version: found };
        }
        return null;
      })();
      resolved.set(tool, pending);
      if (!await pending && resolved.get(tool) === pending) resolved.delete(tool);
      return pending;
    }
    return resolved.get(tool);
  }

  async function check() {
    resolved.clear();
    return Promise.all(TOOL_NAMES.map(async tool => {
      const command = await resolve(tool);
      if (!command) return { tool, status: 'missing' };
      if (tool !== 'ffmpeg') return { tool, status: 'ready', version: command.version };
      const [filters, codecs] = await Promise.all([
        run(command, ['-hide_banner', '-filters']), run(command, ['-hide_banner', '-encoders']),
      ]);
      const features = [[filters, 'subtitles'], [filters, 'drawtext'], [codecs, 'libx264'], [codecs, 'aac']];
      const missing = features.filter(([output, name]) => !new RegExp('^\\s*\\S+\\s+' + name + '\\s', 'm').test(output))
        .map(([, name]) => name);
      return missing.length
        ? { tool, status: 'limited', version: command.version, missing }
        : { tool, status: 'ready', version: command.version };
    }));
  }

  async function configure(tool, selected) {
    if (!Object.hasOwn(DOWNLOADS, tool) || !path.isAbsolute(selected)) return false;
    const file = tool === 'blender' && platform === 'darwin' && selected.endsWith('.app')
      ? path.join(selected, 'Contents', 'MacOS', 'Blender') : selected;
    if (!await version(tool, { file, args: [] })) return false;
    const next = { ...await load(), [tool]: file };
    const temporary = configFile + '.' + randomUUID() + '.tmp';
    await fs.mkdir(path.dirname(configFile), { recursive: true });
    try {
      await fs.writeFile(temporary, JSON.stringify(next), { mode: 0o600, flag: 'wx' });
      await fs.rename(temporary, configFile);
    } finally {
      await fs.unlink(temporary).catch(() => {});
    }
    settings = next;
    resolved.clear();
    return true;
  }

  async function mediaEnvironment() {
    const [ffmpeg, ffprobe] = await Promise.all([resolve('ffmpeg'), resolve('ffprobe')]);
    return { ...env, LOTUS_FFMPEG: ffmpeg?.file ?? 'ffmpeg', LOTUS_FFPROBE: ffprobe?.file ?? 'ffprobe' };
  }

  return { resolve, configure, check, mediaEnvironment };
}

async function windowsBlender(programFiles) {
  const folder = path.join(programFiles, 'Blender Foundation');
  const entries = await fs.readdir(folder).catch(() => []);
  const latest = entries.filter(item => /^Blender \d+\.\d+$/.test(item))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];
  return latest ? path.join(folder, latest, 'blender.exe') : null;
}

module.exports = { createRuntime, DOWNLOADS };
