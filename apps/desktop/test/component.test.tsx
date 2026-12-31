import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Window } from 'happy-dom';
import { act } from 'react';
import documentsModule from '../documents.cjs';
import { App } from '../src/App';
import type { Desktop } from '../src/project';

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
  const local = documentsModule.createDocuments(async (mode: string) => {
    if (mode === 'open') {
      openCalls += 1;
      if (cancelOpen) return null;
    }
    return projectPath;
  }) as Desktop;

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
    change(input, '');
    assert.equal(exportButton().disabled, true);
    await waitFor(() => (text('[role=alert]') ?? '').includes('whole number'));
    assert.equal(input.value, '');
    assert.equal(input.getAttribute('aria-invalid'), 'true');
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
