import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { _electron as electron } from 'playwright-core';
import bundledElectron from 'electron';

const directory = await mkdtemp(path.join(tmpdir(), 'lotus-night-'));
const file = path.join(directory, 'ផ្សារ យប់.json');
const app = await electron.launch({
  executablePath: process.env.LOTUS_ELECTRON || bundledElectron,
  args: [...(process.env.LOTUS_PACKAGED ? [] : [process.cwd()]), '--user-data-dir=' + path.join(directory, 'profile')],
  chromiumSandbox: true,
  timeout: 15000,
});

try {
  const page = await app.firstWindow();
  page.setDefaultTimeout(12000);
  await page.getByRole('button', { name: 'New story…' }).click();
  const story = page.getByRole('dialog', { name: 'Story workspace' });
  await page.waitForFunction(() => {
    const images = [...document.querySelectorAll('.scene-choices img')];
    return images.length === 4 && images.every(image => image.naturalWidth > 0);
  });
  await story.getByRole('button', { name: /Lantern lake/ }).click();
  if (process.env.LOTUS_NIGHT_SCREENSHOT) await page.screenshot({ path: process.env.LOTUS_NIGHT_SCREENSHOT });
  const brief = story.getByLabel('Scene prompt');
  const prepare = story.getByRole('button', { name: 'Prepare offline sample' });
  const apply = story.getByRole('button', { name: 'Apply reviewed story' });
  await brief.fill('boat night market');
  await prepare.click();
  await story.getByRole('alert').waitFor();
  assert.match(await story.getByRole('alert').innerText(), /Choose one setting/);
  assert.equal(await apply.count(), 0);
  await brief.fill('ផ្សារយប់ ប្លង់ទូលាយ ភ្ញាក់ផ្អើល');
  await story.getByRole('spinbutton', { name: 'Duration in seconds' }).fill('1');
  await story.getByLabel('Dialogue script').fill('A [happy,talk]: សួស្តី!\nB [angry,point]: សួស្តី!');
  await prepare.click();
  await story.locator('.matched-cues').waitFor();
  const project = JSON.parse(await story.locator('#story-json').inputValue());
  assert.equal(project.fps, 30);
  const second = project.scenes[0].shots[1];
  assert.equal(second.camera, 'wide');
  assert.equal(second.design.environment, 'neon-market');
  assert.equal(second.design.staging[0].expression, 'surprised');
  assert.equal(second.design.staging[1].action, 'point');
  await apply.click();
  await page.getByRole('button', { name: 'Skip guide' }).click();
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath });
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [filePath] });
  }, file);
  await page.getByRole('button', { name: 'Save As…' }).click();
  await page.getByText('Saved ផ្សារ យប់.json', { exact: true }).waitFor();
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), project);
  await page.getByRole('button', { name: 'Open…', exact: true }).click();
  await page.getByRole('navigation', { name: 'Scenes' }).getByRole('button', { name: /^Line 2/ }).click();
  await page.getByRole('button', { name: 'Production…' }).click();
  const production = page.getByRole('dialog', { name: 'Production' });
  await production.getByRole('button', { name: 'Render', exact: true }).click();
  const quality = production.getByLabel('Quality');
  assert.equal(await quality.inputValue(), 'portrait-draft');
  await quality.selectOption('portrait-hd');
  await production.getByRole('button', { name: 'Preview selected shot' }).click();
  await page.waitForFunction(() => {
    const video = document.querySelector('video[aria-label="Verified render"]');
    return video?.readyState >= 1 && video.duration === 0.5 && video.videoWidth === 270 && video.videoHeight === 480;
  }, undefined, { timeout: 150000 });
  console.log('Verified Khmer scene prompt, conflicting directions, project round trip and portrait shot playback.');
} finally {
  await app.evaluate(({ dialog }) => { dialog.showMessageBoxSync = () => 1; }).catch(() => {});
  await app.close();
  await rm(directory, { recursive: true, force: true });
}
