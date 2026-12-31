const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { createDocuments } = require('../documents.cjs');

test('Save As, reopen and export with Khmer paths and real Python validation', async t => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'lotus-test-'));
  t.after(() => fs.rm(folder, { recursive: true, force: true }));
  const file = path.join(folder, 'រឿង ផ្សារ.json');
  const subtitles = path.join(folder, 'អក្សរ ខ្មែរ.srt');
  let selected;
  const documents = createDocuments(async mode => {
    assert.ok(['save', 'open', 'export'].includes(mode));
    return selected;
  });
  const sample = await documents.sample();
  assert.equal(sample.ok, true, JSON.stringify(sample));
  const project = sample.project;
  project.scenes[0].shots[0].frames = 72;
  assert.equal((await documents.saveAs(project)).code, 'cancelled');

  selected = file;
  assert.equal((await documents.saveAs(project)).ok, true);
  const opened = await documents.open();
  assert.deepEqual(opened.project, project);
  assert.equal(opened.shots[1].start, 72);
  assert.equal(opened.frames, 168);

  project.scenes[0].shots[0].id = 'stall';
  assert.match((await documents.saveAs(project)).message, /Duplicate ID stall/);
  assert.deepEqual((await documents.open()).project, opened.project);

  selected = subtitles;
  assert.equal((await documents.exportSrt(opened.project)).ok, true);
  const exported = await fs.readFile(subtitles, 'utf8');
  assert.match(exported, /00:00:03,000 --> 00:00:05,500/);
  assert.match(exported, /សួស្តី អ្នកទាំងអស់គ្នា។/);
  assert.equal((await documents.exportSrt(opened.project)).code, 'conflict');
  assert.equal(await fs.readFile(subtitles, 'utf8'), exported);

  selected = path.join(folder, 'newer.json');
  await fs.writeFile(selected, '{"version":3}', 'utf8');
  assert.equal((await documents.open()).code, 'unsupported_version');
  assert.equal((await documents.saveAs(opened.project)).code, 'unsupported_version');
  assert.equal(await fs.readFile(selected, 'utf8'), '{"version":3}');
  assert.deepEqual((await fs.readdir(folder)).sort(), [file, subtitles, selected].map(p => path.basename(p)).sort());
});

test('offline story preparation can be cancelled and retried; import validates independently', async () => {
  let finish;
  const documents = createDocuments(async () => null, {
    request(body, signal) {
      if (body.op === 'story') {
        return new Promise(resolve => {
          finish = () => resolve({ ok: true, project: { title: body.template } });
          signal.addEventListener('abort', () => resolve({ ok: false, code: 'cancelled' }), { once: true });
        });
      }
      return Promise.resolve({ ok: false, code: 'invalid_json' });
    },
  });
  const first = documents.draftStory('market', 6);
  assert.equal((await documents.draftStory('market', 6)).code, 'busy');
  documents.cancelStory();
  const second = documents.draftStory('lost-basket', 9);
  assert.equal((await first).code, 'cancelled');
  finish();
  assert.equal((await second).project.title, 'lost-basket');
  assert.equal((await documents.importStory('{')).code, 'invalid_json');
});

test('v2 Save As carries content-addressed media to a fresh profile', async t => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'lotus-portable-'));
  t.after(() => fs.rm(folder, { recursive: true, force: true }));
  const library = path.join(folder, 'profile-a');
  const freshLibrary = path.join(folder, 'profile-b');
  const file = path.join(folder, 'saved', 'រឿង ផ្សារ.json');
  await fs.mkdir(path.dirname(file));
  const original = createDocuments(async () => file, { library });
  const sample = await original.sample();
  const migrated = await original.migrate(sample.project);
  assert.equal(migrated.project.version, 2);

  const obj = 'v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n';
  const checksum = require('node:crypto').createHash('sha256').update(obj).digest('hex');
  const media = 'media/' + checksum + '.obj';
  await fs.mkdir(path.join(library, 'media'), { recursive: true });
  await fs.writeFile(path.join(library, media), obj);
  migrated.project.assets.push({
    id: 'triangle', kind: 'model', path: media, creator: 'QA', license: 'Original test mesh',
    use: 'project', sha256: checksum,
  });
  migrated.project.cast[0].model = 'triangle';
  assert.equal((await original.saveAs(migrated.project)).ok, true);
  assert.equal(await fs.readFile(path.join(path.dirname(file), media), 'utf8'), obj);
  const fresh = createDocuments(async () => file, { library: freshLibrary });
  const reopened = await fresh.open();
  assert.deepEqual(reopened.project, migrated.project);
  assert.deepEqual((await fresh.assetAvailability(reopened.project)).missing, []);
  assert.equal(await fs.readFile(path.join(freshLibrary, media), 'utf8'), obj);
});
