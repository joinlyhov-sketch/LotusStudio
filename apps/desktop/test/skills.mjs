import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { _electron as electron } from 'playwright-core';
import bundledElectron from 'electron';

const directory = await mkdtemp(path.join(tmpdir(), 'lotus-skills-'));
const file = path.join(directory, 'តួអង្គ ភូមិ.json');
const app = await electron.launch({
  executablePath: process.env.LOTUS_ELECTRON || bundledElectron,
  args: [...(process.env.LOTUS_PACKAGED ? [] : [process.cwd()]), '--user-data-dir=' + path.join(directory, 'profile')],
  chromiumSandbox: true,
});
try {
  const page = await app.firstWindow();
  page.setDefaultTimeout(12000);
  const button = name => page.getByRole('button', { name, exact: true });
  await button('Skip guide').click();
  await button('New story…').click();
  const story = page.getByRole('dialog', { name: 'Story workspace' });
  await button('Golden village').click();
  await story.getByLabel('Story skill', { exact: true }).selectOption({label:'Kindness on the road'});
  await story.getByLabel('Video skill', { exact: true }).selectOption({label:'Three-scene journey'});
  await story.getByLabel('Story object').fill('នាឡិកា');
  await story.getByLabel('Story title (optional)').fill('នាឡិកាដែលបាត់');
  await story.getByRole('spinbutton', { name: 'Duration in seconds' }).fill('6');
  if (process.env.LOTUS_SKILLS_SCREEN) await page.screenshot({path:process.env.LOTUS_SKILLS_SCREEN});
  await story.locator('.skill-picker').last().locator('summary').click();
  await story.getByLabel('Save video prefix as').fill('Travel');
  await story.getByRole('button', {name:'Save prefix'}).click();
  await story.getByText('Saved on this device.').waitFor();
  await story.getByLabel('Video skill', {exact:true}).selectOption({label:'Use template'});
  await story.getByLabel('Video skill', {exact:true}).selectOption({label:'Travel'});
  await button('Prepare offline sample').click();
  await button('Apply and add actor pictures').click();
  const cast = page.getByRole('dialog', {name:'Production'});
  const picker = cast.locator('input[type=file]');
  await picker.setInputFiles(path.resolve('../../assets/samples/lantern-lake.png'));
  await cast.getByText(/No clear face found/).waitFor();
  await picker.setInputFiles(path.resolve('test/fixtures/drawn-actor.png'));
  await cast.getByLabel('Picture creator').fill('Lotus Studio');
  await cast.getByLabel('Picture permission').fill('Original illustrated test character');
  await button('Apply cartoon to all shots').click();
  await cast.getByText(/Applied to/).waitFor();
  await cast.getByRole('button', {name:'Close', exact:true}).click();
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath });
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [filePath] });
  }, file);
  await button('Save As…').click();
  await page.getByText('Saved តួអង្គ ភូមិ.json', { exact: true }).waitFor();
  const project = JSON.parse(await readFile(file,'utf8'));
  assert.equal(project.title,'នាឡិកាដែលបាត់');
  assert.deepEqual(project.scenes.map(s=>s.id), ['golden-village','neon-market','lantern-lake']);
  assert.ok(project.scenes[0].shots[0].text.includes('នាឡិកា'));
  const photo = project.cast[0].portrait;
  assert.equal(photo.shirt,'#874fa0');
  assert.notEqual(photo.skin,photo.hair);
  assert.equal(project.cast[1].portrait,undefined);
  assert.equal(project.assets.every(a=>a.path.startsWith('builtin/')), true);
  if (process.env.LOTUS_SKILLS_PROJECT) await copyFile(file, process.env.LOTUS_SKILLS_PROJECT, 1);
  await button('Open…').click();
  await button('Production…').click();
  await cast.getByText(/Applied to/).waitFor();
  await button('Render').click();
  await button('Preview selected shot').click();
  await page.waitForFunction(() => {
    const video = document.querySelector('video[aria-label="Verified render"]');
    return video?.readyState >= 1 && video.videoWidth === 480;
  }, undefined, {timeout:180000});
  await cast.getByRole('button', {name:'Close', exact:true}).click();
  await button('Story…').click();
  await story.getByLabel('Reuse actors from this project').check();
  await story.getByLabel('Video skill', {exact:true}).selectOption({label:'Travel'});
  await button('Prepare offline sample').click();
  await button('Apply reviewed story').waitFor();
  assert.deepEqual(JSON.parse(await story.locator('#story-json').inputValue()).cast[0].portrait,photo);
  await story.getByLabel('Scene prompt').fill('lake');
  assert.equal(await button('Apply reviewed story').count(), 0);
  await story.getByLabel('Scene prompt').fill('');
  await story.getByLabel('Video skill', {exact:true}).selectOption({label:'Night market punchline'});
  await story.getByText('Cut between market views with a surprised reaction.').waitFor();
  await button('Prepare offline sample').click();
  await page.waitForFunction(() => {
    const content = document.querySelector('#story-json')?.value;
    return content && JSON.parse(content).scenes[0].shots[0].design.environment === 'neon-market';
  });
  const night = JSON.parse(await story.locator('#story-json').inputValue());
  assert.equal(night.scenes[0].shots[0].design.environment, 'neon-market');
  assert.equal(night.scenes[0].shots[1].design.staging[0].expression, 'surprised');
  console.log('Verified saved prefixes, three locations, local AI, failed detection, actor project and Blender playback.');
} finally {
  await app.evaluate(({ dialog }) => { dialog.showMessageBoxSync = () => 1; }).catch(() => {});
  await app.close();
  await rm(directory,{recursive:true,force:true});
}
