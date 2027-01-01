import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Window } from 'happy-dom';
import { act } from 'react';
import documentsModule from '../documents.cjs';
import { App } from '../src/App';
import { guideReducer } from '../src/guideState';
import type { Desktop, RenderJob } from '../src/project';

test('the editor groups edits, steps and scrubs, guards dirty navigation and blocks invalid exports', async () => {
  const dom = new Window({ url: 'http://localhost/' });
  let pendingFrame: FrameRequestCallback | undefined;
  Object.assign(globalThis, {
    window: dom, document: dom.document, HTMLElement: dom.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true,
    requestAnimationFrame: (callback: FrameRequestCallback) => { pendingFrame = callback; return 1; },
    cancelAnimationFrame: () => { pendingFrame = undefined; },
  });
  const { createRoot } = await import('react-dom/client');
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const directory = await mkdtemp(join(tmpdir(), 'lotus-editor-'));
  const projectPath = join(directory, 'ផ្សារ កែហើយ.json');
  let openCalls = 0;
  let cancelOpen = true;
  let sampleFails = false;
  const local = documentsModule.createDocuments(async (mode: string) => {
    if (mode === 'open') {
      openCalls += 1;
      if (cancelOpen) return null;
    }
    return projectPath;
  }) as Desktop;
  const openSample = local.sample;
  local.sample = () => sampleFails
    ? Promise.resolve({ ok: false, code: 'read_error', message: 'Could not load the market sample.' })
    : openSample();

  const click = (name: string, scope: ParentNode = container) => {
    const button = [...scope.querySelectorAll('button')]
      .find(node => (node.getAttribute('aria-label') ?? node.textContent?.trim()) === name);
    assert.ok(button, 'Missing ' + name);
    act(() => button.click());
  };
  const change = (input: HTMLInputElement, value: string) => {
    act(() => {
      Object.getOwnPropertyDescriptor(dom.HTMLInputElement.prototype, 'value')!.set!.call(input, value);
      input.dispatchEvent(new dom.Event('input', { bubbles: true }) as unknown as Event);
    });
  };
  const waitFor = async (condition: () => boolean) => {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      if (condition()) return;
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    }
    assert.ok(condition(), 'Expected editor state. Current UI: ' + container.textContent);
  };
  const text = (selector: string) => container.querySelector(selector)?.textContent;
  const duration = () => text('[aria-label="Total duration"]');
  const currentTime = () => text('[aria-label="Current time"]');
  const exportButton = () => [...container.querySelectorAll('button')].find(button => button.textContent === 'Export SRT')!;

  try {
    await act(async () => { root.render(<App desktop={local} />); });
    const guide = dom.document.querySelector('[aria-label="First video guide"]')!;
    assert.match(guide.textContent ?? '', /Create a story/);
    click('Skip guide', guide as unknown as ParentNode);
    assert.equal(dom.document.querySelector('[aria-label="First video guide"]'), null);
    assert.ok([...container.querySelectorAll('button')].find(button => button.textContent === 'First video guide'));
    assert.equal(text('#home-title'), 'Start a Khmer story');
    assert.equal(duration(), undefined);
    click('Editor');
    assert.equal(text('.empty h1'), 'Editor');
    assert.equal(duration(), undefined);
    click('Home');
    click('Open market sample');
    await waitFor(() => duration() === '6.00 s');
    click('Play');
    act(() => pendingFrame?.(performance.now() + 2100));
    assert.equal(text('.preview-caption'), 'ខ្ញុំចង់ទិញស្វាយ។');
    click('Pause');
    click('Go to first frame');
    click('Next frame');
    assert.equal(currentTime(), '00:00:00:01');
    const ruler = container.querySelector('[aria-label="Playhead"]')!;
    act(() => ruler.dispatchEvent(new dom.KeyboardEvent('keydown', { key: 'End', bubbles: true }) as unknown as Event));
    assert.equal(text('.preview-caption'), 'សុខាញញឹម។');
    click('Go to first frame');

    const input = container.querySelector<HTMLInputElement>('#frames')!;
    change(input, '7');
    change(input, '72');
    await waitFor(() => duration() === '7.00 s');
    click('Stall', container.querySelector('.timeline')!);
    assert.equal(currentTime(), '00:00:03:00');
    assert.equal(text('.preview-caption'), 'ខ្ញុំចង់ទិញស្វាយ។');
    click('↶ Undo');
    await waitFor(() => duration() === '6.00 s');
    assert.equal(text('.unsaved'), undefined);
    click('↷ Redo');
    await waitFor(() => duration() === '7.00 s');

    click('Home');
    click('Open market sample');
    const discard = container.querySelector('dialog')!;
    assert.equal(discard.open, true);
    click('Keep editing', discard);
    click('Continue editing');
    assert.equal(duration(), '7.00 s');
    click('Home');
    sampleFails = true;
    click('Open market sample');
    click('Open market sample', discard);
    await waitFor(() => text('[role=alert]') === 'Could not load the market sample.');
    click('Continue editing');
    assert.equal(duration(), '7.00 s');
    assert.match(text('.unsaved') ?? '', /Unsaved/);

    click('Open…');
    assert.equal(container.querySelector('dialog')?.open, true);
    click('Keep editing');
    assert.equal(openCalls, 0);
    click('Open…');
    click('Choose another project…');
    await waitFor(() => openCalls === 1 && !exportButton().disabled);
    assert.match(text('.unsaved') ?? '', /Unsaved/);
    click('Save As…');
    await waitFor(() => text('[role=status]') === 'Saved ផ្សារ កែហើយ.json');
    assert.equal(text('.unsaved'), undefined);

    click('Arrival', container.querySelector('.timeline')!);
    const reopenedInput = container.querySelector<HTMLInputElement>('#frames')!;
    change(reopenedInput, '');
    assert.equal(exportButton().disabled, true);
    await waitFor(() => (text('[role=alert]') ?? '').includes('whole number'));
    assert.equal(reopenedInput.value, '');
    assert.equal(reopenedInput.getAttribute('aria-invalid'), 'true');
    assert.equal(duration(), '7.00 s');
    const close = new dom.Event('beforeunload', { cancelable: true });
    dom.dispatchEvent(close);
    assert.equal(close.defaultPrevented, true);
    cancelOpen = false;
    click('Open…');
    click('Choose another project…');
    await waitFor(() => openCalls === 2 && !exportButton().disabled);
    assert.equal(duration(), '7.00 s');
    assert.equal(container.querySelector<HTMLInputElement>('#frames')!.value, '72');
    assert.equal(text('.unsaved'), undefined);
  } finally {
    act(() => root.unmount());
    await dom.happyDOM.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test('the first video guide follows only its own verified job and a successful MP4 save', () => {
  const job: RenderJob = { id: 'guided-job', status: 'running', stage: 'rendering', completed: 0, total: 10, preset: 'draft' };
  const project = guideReducer(null, { type: 'start', hasProject: false });
  const preparing = guideReducer(project, { type: 'story-opened' });
  assert.deepEqual(preparing, { step: 'story-prepare' });
  const reviewing = guideReducer(preparing, { type: 'story-prepared' });
  assert.deepEqual(reviewing, { step: 'story-review' });
  assert.deepEqual(guideReducer(reviewing, { type: 'story-closed' }), project);
  const edit = guideReducer(reviewing, { type: 'project-opened' });
  assert.equal(edit?.step, 'editor');
  const tools = guideReducer(edit, { type: 'tools-opened' });
  const production = guideReducer(tools, { type: 'production-opened' });
  const render = guideReducer(production, { type: 'render-opened' });
  assert.equal(render?.step, 'render');
  const progress = guideReducer(render, { type: 'render-started', id: job.id });
  assert.equal(guideReducer(progress, { type: 'render-updated', job: { ...job, id: 'earlier-job', status: 'verified' } }), progress);
  const failed = guideReducer(progress, { type: 'render-updated', job: { ...job, status: 'failed' } });
  assert.deepEqual(failed, { step: 'progress', id: job.id, status: 'failed' });
  assert.equal(guideReducer(failed, { type: 'video-saved', id: job.id, filename: 'bad.mp4' }), failed);
  const verified = guideReducer(failed, { type: 'render-updated', job: { ...job, status: 'verified' } });
  assert.equal(verified?.step, 'save');
  assert.deepEqual(guideReducer(verified, { type: 'video-saved', id: job.id, filename: 'story.mp4' }),
    { step: 'complete', filename: 'story.mp4' });
});
