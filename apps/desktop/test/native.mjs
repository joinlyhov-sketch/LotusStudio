import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { _electron as electron } from 'playwright-core';
import bundledElectron from 'electron';

const directory = await mkdtemp(path.join(tmpdir(), 'lotus-native-'));
const project = path.join(directory, 'ផ្សារ កែ.json');
const subtitles = path.join(directory, 'អក្សរ ខ្មែរ.srt');
const video = path.join(directory, 'សាកល្បង.mp4');
const voice = path.join(directory, 'សំឡេង.wav');
const logo = path.join(directory, 'logo.png');
const gif = path.join(directory, 'animation.gif');
const overlayVideo = path.join(directory, 'overlay.mp4');
const tone = Buffer.alloc(44 + 48000 * 5);
tone.write('RIFF', 0);
tone.writeUInt32LE(tone.length - 8, 4);
tone.write('WAVEfmt ', 8);
tone.writeUInt32LE(16, 16);
tone.writeUInt16LE(1, 20);
tone.writeUInt16LE(1, 22);
tone.writeUInt32LE(48000, 24);
tone.writeUInt32LE(96000, 28);
tone.writeUInt16LE(2, 32);
tone.writeUInt16LE(16, 34);
tone.write('data', 36);
tone.writeUInt32LE(tone.length - 44, 40);
await writeFile(voice, tone);
await promisify(execFile)('ffmpeg', [
  '-v', 'error', '-f', 'lavfi', '-i', 'color=c=magenta:s=64x32',
  '-frames:v', '1', '-threads', '1', logo,
]);
if (process.env.LOTUS_QA_EXTENDED_MEDIA) {
  for (const [destination, codec] of [[gif, []], [overlayVideo, ['-c:v', 'libx264', '-pix_fmt', 'yuv420p']]]) {
    await promisify(execFile)('ffmpeg', [
      '-v', 'error', '-f', 'lavfi', '-i', 'color=c=magenta:s=64x32:r=2:d=1',
      '-vf', "drawbox=x=0:y=0:w=iw:h=ih:color=lime:t=fill:enable='gte(n,1)'",
      '-threads', '1', ...codec, destination,
    ]);
  }
}

const app = await electron.launch({
  executablePath: process.env.LOTUS_ELECTRON || bundledElectron,
  args: [
    ...(process.env.LOTUS_REAL_DIALOGS ? ['--xdg-portal-required-version=999'] : []),
    ...(process.env.LOTUS_PACKAGED ? [] : [process.cwd()]),
    '--user-data-dir=' + path.join(directory, 'profile'),
  ],
  chromiumSandbox: true,
  timeout: 15000,
});

try {
  const page = await app.firstWindow();
  page.setDefaultTimeout(12000);
  const homeHeading = page.getByRole('heading', { name: 'Start a Khmer story' });
  await homeHeading.waitFor();
  await page.getByRole('complementary', { name: 'First video guide' }).getByRole('button', { name: 'Skip guide' }).click();
  await page.waitForFunction(() => document.querySelector('.home-sample img')?.naturalWidth === 832);
  await page.screenshot({ path: path.join(directory, 'home.png') });
  const total = page.getByLabel('Total duration');
  assert.equal(await total.count(), 0);
  assert.equal(await page.evaluate(() => typeof window.require), 'undefined');

  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  await page.screenshot({ path: path.join(directory, 'settings.png') });
  await settings.getByLabel('Default timeline zoom').selectOption('1.5');
  await settings.getByLabel('Subtitle preview size').selectOption('large');
  await settings.getByRole('button', { name: 'Tool setup', exact: true }).click();
  await settings.getByText(process.env.LOTUS_PACKAGED ? 'Python 3.13.18' : /^Python 3\./).waitFor();
  await settings.getByText(/^ffprobe version /).waitFor();
  await settings.getByRole('button', { name: 'Close', exact: true }).click();
  await page.reload();
  await homeHeading.waitFor();
  await page.getByRole('button', { name: 'Open market sample', exact: true }).click();
  await total.waitFor();
  assert.equal(await total.innerText(), '6.00 s');
  assert.equal(await page.locator('#zoom').inputValue(), '1.5');
  assert.equal(await page.locator('.studio').getAttribute('data-subtitle-size'), 'large');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await settings.getByRole('button', { name: 'Restore defaults' }).click();
  await settings.getByRole('button', { name: 'Close', exact: true }).click();
  assert.equal(await page.locator('#zoom').inputValue(), '1');
  await page.evaluate(async () => {
    const fonts = await document.fonts.load('18px "Noto Sans Khmer"', 'ខ្មែរ');
    if (!fonts.length || !fonts.every(font => font.status === 'loaded')) {
      throw new Error('The bundled Khmer font did not load.');
    }
  });

  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].setContentSize(1280, 720);
  });
  await page.screenshot({ path: path.join(directory, 'editor-1280.png') });
  const layout = await page.evaluate(() => {
    const inside = selector => document.querySelector(selector).getBoundingClientRect().bottom <= innerHeight;
    return [inside('.transport'), inside('.timeline')];
  });
  assert.deepEqual(layout, [true, true]);

  await page.getByLabel('Duration frames').fill('72');
  await page.waitForFunction(() => document.querySelector('[aria-label="Total duration"]').textContent === '7.00 s');
  await page.getByRole('region', { name: 'Timeline' }).getByRole('button', { name: 'Stall' }).click();
  assert.equal(await page.getByLabel('Current time').innerText(), '00:00:03:00');
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Total duration"]').textContent === '6.00 s');
  await page.getByRole('button', { name: 'Redo' }).click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Total duration"]').textContent === '7.00 s');
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await homeHeading.waitFor();
  await page.getByRole('button', { name: 'Continue editing' }).click();
  assert.equal(await total.innerText(), '7.00 s');

  if (process.env.LOTUS_REAL_DIALOGS) {
    const xdo = (...args) => promisify(execFile)(process.env.LOTUS_REAL_DIALOGS, args, { timeout: 5000 });
    const nativePath = path.join(directory, 'native picker.json');
    await writeFile(nativePath, await readFile(path.join(process.cwd(), '../../examples/market.json')));
    const focusDialog = async title => {
      const { stdout } = await xdo('search', '--onlyvisible', '--sync', '--name', '^' + title + '$');
      const window = stdout.trim().split('\n')[0];
      await xdo('windowfocus', '--sync', window);
      return window;
    };
    const clickAccept = async window => {
      const { stdout: geometry } = await xdo('getwindowgeometry', '--shell', window);
      const width = Number(/^WIDTH=(\d+)$/m.exec(geometry)?.[1]);
      const height = Number(/^HEIGHT=(\d+)$/m.exec(geometry)?.[1]);
      assert.ok(width > 50 && height > 25);
      await xdo('mousemove', '--window', window, String(width - 45), String(height - 22), 'click', '1');
    };
    await page.getByRole('button', { name: 'Open…', exact: true }).click();
    await page.getByRole('button', { name: 'Choose another project…' }).click();
    await focusDialog('Open project');
    await xdo('key', 'Escape');
    await page.getByRole('button', { name: 'Export SRT' }).waitFor();
    assert.equal(await total.innerText(), '7.00 s');
    await page.getByRole('button', { name: 'Open…', exact: true }).click();
    await page.getByRole('button', { name: 'Choose another project…' }).click();
    const nativeWindow = await focusDialog('Open project');
    await xdo('key', '--clearmodifiers', 'ctrl+l');
    await xdo('type', '--clearmodifiers', '--delay', '8', nativePath);
    await clickAccept(nativeWindow);
    await page.getByText('native picker.json', { exact: true }).waitFor();
    assert.equal(await total.innerText(), '6.00 s');
    await page.getByLabel('Duration frames').fill('72');
    await page.waitForFunction(() => document.querySelector('[aria-label="Total duration"]').textContent === '7.00 s');

    const nativeSave = path.join(directory, 'native saved.json');
    await app.evaluate(({ dialog }, file) => {
      const original = dialog.showSaveDialog.bind(dialog);
      dialog.showSaveDialog = (window, options) => original(window, { ...options, defaultPath: file });
    }, nativeSave);
    await page.getByRole('button', { name: 'Save As…' }).click();
    await clickAccept(await focusDialog('Save project as'));
    await page.getByText('Saved native saved.json', { exact: true }).waitFor();
    assert.equal(JSON.parse(await readFile(nativeSave, 'utf8')).scenes[0].shots[0].frames, 72);
  }

  // Keep all writes in the QA directory while exercising the real host, IPC and Python.
  await app.evaluate(({ dialog }, files) => {
    dialog.showSaveDialog = async (_window, options) => ({
      canceled: false,
      filePath: ({ srt: files.subtitles, json: files.project, mp4: files.video })[options.filters[0].extensions[0]],
    });
    dialog.showOpenDialog = async (_window, options) => ({
      canceled: false,
      filePaths: [({
        wav: files.voice, png: files.logo, gif: files.gif, mp4: files.overlayVideo,
      })[options.filters[0].extensions[0]] ?? files.project],
    });
  }, { project, subtitles, video, voice, logo, gif, overlayVideo });
  await page.getByRole('button', { name: 'Save As…' }).click();
  await page.getByRole('status').getByText('Saved ផ្សារ កែ.json', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Open…', exact: true }).click();
  await page.getByRole('button', { name: 'Export SRT' }).click();
  await page.getByRole('status').getByText('Exported អក្សរ ខ្មែរ.srt', { exact: true }).waitFor();
  assert.match(await readFile(subtitles, 'utf8'), /00:00:03,000 --> 00:00:05,500/);

  await page.getByRole('button', { name: 'Story…' }).click();
  const story = page.getByRole('dialog', { name: 'Story workspace' });
  await story.getByLabel('Story', { exact: true }).selectOption('lost-basket');
  await story.getByRole('spinbutton', { name: 'Duration in seconds' }).fill('9');
  await story.getByRole('button', { name: 'Prepare offline sample' }).click();
  await story.getByRole('button', { name: 'Apply reviewed story' }).waitFor();
  await story.getByLabel('Paste or edit a project below.').fill('{');
  await story.getByRole('button', { name: 'Review JSON' }).click();
  await story.getByRole('alert').getByText(/Fix the JSON/).waitFor();
  assert.equal(await total.innerText(), '7.00 s');
  await story.getByRole('button', { name: 'Prepare offline sample' }).click();
  await story.getByRole('button', { name: 'Apply reviewed story' }).click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Total duration"]').textContent === '9.00 s');
  assert.equal(await page.getByText('កន្ត្រកដែលបាត់', { exact: true }).count(), 1);

  await page.getByLabel('Duration frames').fill('48');
  await page.waitForFunction(() => document.querySelector('[aria-label="Total duration"]').textContent === '8.00 s');
  await page.getByRole('button', { name: 'Production…' }).click();
  const production = page.getByRole('dialog', { name: 'Production' });
  await production.getByRole('button', { name: 'Enable production' }).click();
  await production.getByRole('button', { name: 'Voice', exact: true }).click();
  await production.getByLabel('Creator').fill('QA');
  await production.getByLabel('License or permission').fill('Original PCM test signal');
  await production.getByRole('button', { name: 'Choose local file…' }).click();
  const retime = production.getByRole('button', { name: 'Apply retime to 60 frames' });
  await retime.waitFor();
  assert.equal(await total.innerText(), '8.00 s');
  await retime.click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Total duration"]').textContent === '8.50 s');
  await production.getByRole('button', { name: 'Overlays', exact: true }).click();
  await production.getByLabel('Creator').first().fill('QA');
  await production.getByLabel('License or permission').first().fill('Original test swatch');
  await production.getByRole('button', { name: 'Choose local file…' }).first().click();
  await production.getByLabel('Opacity', { exact: true }).waitFor();
  await production.getByRole('button', { name: 'Close', exact: true }).click();
  await page.waitForFunction(() => {
    const layer = document.querySelector('.screen-layer');
    return layer?.style.opacity === '0.5' && layer.querySelector('img').naturalWidth === 64;
  });
  if (process.env.LOTUS_QA_EXTENDED_MEDIA) {
    await page.getByRole('button', { name: 'Production…' }).click();
    await production.getByRole('button', { name: 'Overlays', exact: true }).click();
    for (const type of ['gif', 'video']) {
      await production.getByLabel('Media type').selectOption(type);
      await production.getByLabel('Creator').first().fill('QA');
      await production.getByLabel('License or permission').first().fill('Original test swatch');
      await production.getByRole('button', { name: 'Choose local file…' }).first().click();
      await page.waitForFunction(label => [...document.querySelectorAll('.production-columns select option')]
        .some(option => option.textContent.toLowerCase().endsWith('. ' + label)), type);
    }
    await production.getByRole('button', { name: 'Close', exact: true }).click();
    const gifColor = async (green) => page.waitForFunction(expectGreen => {
      const canvas = document.querySelector('.screen-layer canvas');
      if (canvas?.width !== 64) return false;
      const [r, g] = canvas.getContext('2d').getImageData(5, 5, 1, 1).data;
      return expectGreen ? g > 180 && r < 60 : r > 180 && g < 60;
    }, green);
    await gifColor(false);
    const ruler = page.getByRole('slider', { name: 'Playhead' });
    await ruler.press('PageUp');
    await ruler.press('ArrowLeft');
    await gifColor(true);
    await page.waitForFunction(() => {
      const layer = document.querySelector('.screen-layer video');
      return layer?.readyState >= 1 && layer.currentTime > 0.7;
    });
  }
  await page.getByRole('region', { name: 'Timeline' }).getByRole('button', { name: 'Search' }).click();
  assert.equal(await page.getByLabel('Current time').innerText(), '00:00:02:12');

  if (process.env.LOTUS_QA_RENDER || process.env.LOTUS_QA_MISSING_BLENDER) {
    const short = JSON.parse(await readFile(path.join(process.cwd(), '../../examples/market.json'), 'utf8'));
    short.scenes = short.scenes.slice(0, 1);
    for (const shot of short.scenes[0].shots) shot.frames = 12;
    await page.getByRole('button', { name: 'Story…' }).click();
    await story.getByText('Import or edit project JSON', { exact: true }).click();
    await story.getByLabel('Paste or edit a project below.').fill(JSON.stringify(short));
    await story.getByRole('button', { name: 'Review JSON' }).click();
    await story.getByRole('button', { name: 'Apply reviewed story' }).click();
    await page.getByRole('button', { name: 'Production…' }).click();
    await production.getByRole('button', { name: 'Enable production' }).click();
    await production.getByRole('button', { name: 'Render', exact: true }).click();
    await production.getByRole('button', { name: 'Render MP4', exact: true }).click();
    if (process.env.LOTUS_QA_MISSING_BLENDER) {
      await production.getByText(/Blender is unavailable/).waitFor();
    } else {
      const player = production.getByLabel('Verified render');
      await player.waitFor({ timeout: 150000 });
      await page.waitForFunction(() => {
        const element = document.querySelector('[aria-label="Verified render"]');
        return element?.readyState >= 1 && element.duration === 1;
      });
      await production.getByRole('button', { name: 'Save MP4…' }).click();
      await production.getByText('Saved សាកល្បង.mp4', { exact: true }).waitFor();
      assert.equal((await readFile(video)).subarray(4, 8).toString(), 'ftyp');
    }
    await production.getByRole('button', { name: 'Close', exact: true }).click();
  }

  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(760, 720));
  await page.getByRole('button', { name: 'Inspector', exact: true }).click();
  await page.getByLabel('Duration frames').waitFor();
  await page.screenshot({ path: path.join(directory, 'editor-760.png') });
  if (process.env.LOTUS_QA_SCREENSHOTS) {
    const { copyFile } = await import('node:fs/promises');
    for (const filename of ['home.png', 'settings.png', 'editor-1280.png', 'editor-760.png']) {
      await copyFile(path.join(directory, filename), path.join(process.env.LOTUS_QA_SCREENSHOTS, filename));
    }
  }
  console.log('Electron QA passed at 1280×720 and 760×720.' +
    (process.env.LOTUS_REAL_DIALOGS ? ' Native GTK open, cancel and save exercised.' : '') +
    ' Remaining picker selections were supplied by the test.');
} finally {
  await app.evaluate(({ dialog }) => { dialog.showMessageBoxSync = () => 1; }).catch(() => {});
  await app.close();
  await rm(directory, { recursive: true, force: true });
}
