import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { _electron as electron } from 'playwright-core';
import bundledElectron from 'electron';

const directory = await mkdtemp(path.join(tmpdir(), 'lotus-guide-'));
const output = path.join(directory, 'វីដេអូ ដំបូង.mp4');
const localBlender = process.env.LOTUS_GUIDE_BLENDER;
const app = await electron.launch({
  executablePath: process.env.LOTUS_ELECTRON || bundledElectron,
  args: [...(process.env.LOTUS_PACKAGED ? [] : [process.cwd()]), '--user-data-dir=' + path.join(directory, 'profile')],
  // Discovery falls back to PATH if the configured Blender is missing.
  env: localBlender ? {
    ...process.env,
    LOTUS_BLENDER: path.join(directory, 'missing Blender'),
    PATH: process.env.PATH.split(path.delimiter).filter(dir => dir !== path.dirname(localBlender)).join(path.delimiter),
  } : process.env,
  chromiumSandbox: true,
  timeout: 15000,
});

try {
  const page = await app.firstWindow();
  page.setDefaultTimeout(12000);
  const guide = page.getByRole('complementary', { name: 'First video guide' });
  const guideTitle = title => guide.getByRole('heading', { name: title, exact: true }).waitFor();
  const guideButton = name => guide.getByRole('button', { name, exact: true });

  await guideTitle('Create a story');
  await guideButton('Skip guide').click();
  await page.reload();
  const replay = page.getByRole('button', { name: 'First video guide', exact: true });
  await replay.waitFor();
  assert.equal(await guide.count(), 0);
  await replay.click();
  await guideTitle('Create a story');

  const sample = page.getByRole('button', { name: 'New story…', exact: true });
  await page.waitForFunction(() => {
    const target = document.querySelector('[data-guide="new-story"]')?.getBoundingClientRect();
    const outline = document.querySelector('.first-video-outline')?.getBoundingClientRect();
    return target && outline && Math.abs(outline.left + 4 - target.left) <= 1 &&
      Math.abs(outline.top + 4 - target.top) <= 1;
  });
  if (process.env.LOTUS_GUIDE_SCREENSHOT) await page.screenshot({ path: process.env.LOTUS_GUIDE_SCREENSHOT });
  await sample.click();
  await guideTitle('Prepare your story');
  const story = page.getByRole('dialog', { name: 'Story workspace' });
  if (process.env.LOTUS_GUIDE_CUSTOM_SCRIPT) {
    const script = story.getByLabel('Dialogue script (optional, one caption per line)');
    await script.fill('<invalid>');
    await story.getByRole('button', { name: 'Prepare offline sample' }).click();
    await story.getByRole('alert').waitFor();
    assert.equal(await story.getByRole('button', { name: 'Apply reviewed story' }).count(), 0);
    await script.fill('សួស្តី!\nតើអ្នកសុខសប្បាយទេ?\nខ្ញុំសុខសប្បាយ។\nតោះយើងទៅផ្សារ។\nយើងទិញផ្លែឈើ។\nអរគុណ!');
  }
  await story.getByRole('button', { name: 'Prepare offline sample' }).click();
  await guideTitle('Review and apply');
  await story.getByRole('button', { name: 'Apply reviewed story' }).click();
  await guideTitle('Edit and save your story');

  const scenes = page.getByRole('navigation', { name: 'Scenes' });
  for (let index = 1; index <= 6; index++) {
    const name = (process.env.LOTUS_GUIDE_CUSTOM_SCRIPT ? 'Line ' : 'Dialogue ') + index;
    await scenes.getByRole('button', { name: new RegExp('^' + name) }).click();
    await page.getByLabel('Duration frames').fill('2');
  }
  await page.waitForFunction(() => document.querySelector('[aria-label="Total duration"]')?.textContent === '0.50 s');

  if (process.env.LOTUS_GUIDE_STORY_ONLY) {
    console.log('First video guide passed from Home through preparing, reviewing and editing a story.');
  } else {

  await app.evaluate(({ dialog }, { output, localBlender }) => {
    let firstSave = true;
    dialog.showSaveDialog = async () => {
      if (firstSave) {
        firstSave = false;
        return { canceled: true };
      }
      return { canceled: false, filePath: output };
    };
    if (localBlender) dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [localBlender] });
  }, { output, localBlender });

  await guideButton('Check render tools').click();
  await guideTitle('Check the render tools');
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  if (localBlender) {
    await settings.locator('[data-guide="tool-blender"]').getByText('Unavailable', { exact: true }).waitFor();
    assert.equal(await guideButton('Continue to Production').count(), 0);
    await settings.getByRole('button', { name: 'Locate Blender', exact: true }).click();
  }
  await guideButton('Continue to Production').click();
  await guideTitle('Open the render workspace');
  const production = page.getByRole('dialog', { name: 'Production', exact: true });
  const enable = production.getByRole('button', { name: 'Enable production', exact: true });
  if (await enable.count()) await enable.click();
  await production.getByRole('button', { name: 'Render', exact: true }).click();
  await guideTitle('Render your video');
  await production.getByLabel('Quality').selectOption('draft');
  await production.getByRole('button', { name: 'Render MP4', exact: true }).click();
  await guideTitle('Wait for verification');
  await guide.getByRole('heading', { name: 'Preview and save the MP4', exact: true }).waitFor({ timeout: 150000 });
  const player = production.getByLabel('Verified render', { exact: true });
  await player.waitFor();
  await page.waitForFunction(() => {
    const video = document.querySelector('video[aria-label="Verified render"]');
    return video?.readyState >= 1 && video.duration === 0.5;
  });
  const save = production.getByRole('button', { name: 'Save MP4…', exact: true });
  await save.click();
  await guideTitle('Preview and save the MP4');
  await save.click();
  await guideTitle('Your video is ready');
  assert.equal((await readFile(output)).subarray(4, 8).toString(), 'ftyp');
  await guideButton('Done').click();
  assert.equal(await guide.count(), 0);
  await production.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await replay.waitFor();
  console.log('First video guide passed from Home to a verified, saved MP4.');
  }
} finally {
  await app.evaluate(({ dialog }) => { dialog.showMessageBoxSync = () => 1; }).catch(() => {});
  await app.close();
  await rm(directory, { recursive: true, force: true });
}
