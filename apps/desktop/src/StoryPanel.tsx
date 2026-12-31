import { useLayoutEffect, useRef, useState } from 'react';
import { displayId, type Desktop, type Draft, type OpenProject, type Result } from './project';

const library = {
  market: { label: 'Morning market', topic: 'a morning trip to the village market' },
  'lost-basket': { label: 'Lost basket', topic: 'a child returning a lost basket' },
};

type Template = keyof typeof library;
const promptFor = (template: Template) => 'Write an original Khmer story about ' + library[template].topic +
  ' for ages 8–12. Use the duration selected here at 24 fps. Include an opening, a small conflict, and a resolution. ' +
  'Return only version 1 JSON with title, fps, scenes, and shots. Each shot needs a unique id, integer frames, camera, and one plain Khmer caption.';

function readPrompts(): Partial<Record<Template, string>> {
  try {
    const stored = JSON.parse(localStorage.getItem('lotus-story-prompts') ?? '{}');
    return {
      market: typeof stored.market === 'string' ? stored.market : undefined,
      'lost-basket': typeof stored['lost-basket'] === 'string' ? stored['lost-basket'] : undefined,
    };
  } catch {
    return {};
  }
}

function buildDiff(current: Draft | undefined, candidate: OpenProject) {
  const original = new Map(current?.scenes.flatMap(scene =>
    scene.shots.map(shot => ({ ...shot, scene: scene.id })))
    .map((shot, order) => [shot.id, { ...shot, order }] as const));
  const changes = new Map<string, string>();
  let order = 0;
  for (const scene of candidate.project.scenes) {
    for (const shot of scene.shots) {
      const before = original.get(shot.id);
      if (!before) changes.set(shot.id, 'Added');
      else if (before.text !== shot.text || before.camera !== shot.camera || Number(before.frames) !== shot.frames ||
          JSON.stringify(before.design) !== JSON.stringify(shot.design) ||
          JSON.stringify(before.voice) !== JSON.stringify(shot.voice)) changes.set(shot.id, 'Edited');
      else if (before.scene !== scene.id || before.order !== order) changes.set(shot.id, 'Moved');
      else if (current?.fps !== candidate.project.fps) changes.set(shot.id, 'Frame rate changed');
      original.delete(shot.id);
      order += 1;
    }
  }
  for (const id of original.keys()) changes.set(id, 'Removed');
  return changes;
}

export function StoryPanel({ desktop, current, dirty, onClose, onApply }: {
  desktop: Desktop;
  current?: Draft;
  dirty: boolean;
  onClose(): void;
  onApply(candidate: OpenProject): void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const requestId = useRef(0);
  const [template, setTemplate] = useState<Template>('market');
  const [prompts, setPrompts] = useState(readPrompts);
  const [duration, setDuration] = useState(6);
  const [source, setSource] = useState('');
  const [candidate, setCandidate] = useState<OpenProject>();
  const [pending, setPending] = useState<'import' | 'draft'>();
  const [message, setMessage] = useState('');

  useLayoutEffect(() => {
    const dialog = modal.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function cancel() {
    requestId.current += 1;
    if (pending === 'draft') void desktop.cancelStory();
    setPending(undefined);
  }

  function close() {
    cancel();
    onClose();
  }

  async function inspect(mode: 'import' | 'draft') {
    const id = ++requestId.current;
    setCandidate(undefined);
    setMessage('');
    setPending(mode);
    let response: Result<OpenProject>;
    try {
      response = await (mode === 'draft' ? desktop.draftStory(template, duration) : desktop.importStory(source));
    } catch {
      response = { ok: false, code: 'story_error', message: 'Could not prepare the story. Try again.' };
    }
    if (id !== requestId.current) return;
    setPending(undefined);
    if (response.ok) {
      setCandidate(response);
      if (mode === 'draft') setSource(JSON.stringify(response.project, null, 2));
    } else {
      setMessage(response.message ?? 'Draft cancelled.');
    }
  }

  const changes = candidate ? buildDiff(current, candidate) : undefined;
  return <dialog ref={modal} className="story-dialog" aria-labelledby="story-title" onKeyDown={event => event.stopPropagation()}
    onCancel={event => { event.preventDefault(); close(); }}>
    <header className="panel-head"><h2 id="story-title">Story workspace</h2><button onClick={close}>Close</button></header>
    <div className="story-fields">
      <section className="story-template">
        <h3>Templates</h3>
        <label htmlFor="story-template-select">Story</label>
          <select id="story-template-select" value={template} disabled={!!pending} onChange={event => setTemplate(event.target.value as Template)}>
            {Object.entries(library).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}
          </select>
        <label>Duration in seconds
          <input type="number" min="1" max="360" value={duration || ''} disabled={!!pending}
            onChange={event => setDuration(Number(event.target.value))} />
        </label>
        <label>Editable prompt
          <textarea value={prompts[template] ?? promptFor(template)} maxLength={10000}
            onChange={event => {
              const next = { ...prompts, [template]: event.target.value };
              setPrompts(next);
              try { localStorage.setItem('lotus-story-prompts', JSON.stringify(next)); } catch {}
            }} />
        </label>
        <button onClick={() => void inspect('draft')} disabled={!!pending || !Number.isInteger(duration) || duration < 1 || duration > 360}>
          Prepare offline sample
        </button>
      </section>
      <section className="story-import">
        <h3>Project JSON</h3>
        <label htmlFor="story-json">Paste or edit a project below.</label>
        <textarea id="story-json" value={source} disabled={!!pending} spellCheck={false}
          onChange={event => { setSource(event.target.value); setCandidate(undefined); setMessage(''); }} />
        <button disabled={!!pending || !source.trim()} onClick={() => void inspect('import')}>Review JSON</button>
      </section>
    </div>
    {pending && <div className="story-review" role="status">
      {pending === 'draft' ? 'Preparing sample…' : 'Validating project…'}
      <button onClick={() => { cancel(); setMessage('Request cancelled.'); }}>Cancel request</button>
    </div>}
    {message && <p className="story-review" role="alert">{message}</p>}
    {candidate && <section className="story-review">
      <h3>{candidate.project.title} <small>{(candidate.frames / candidate.project.fps).toFixed(2)} s</small></h3>
      {changes?.size ? <ul aria-label="Shot changes">
        {[...changes].map(([id, change]) => <li key={id}><strong>{displayId(id)}</strong><span>{change}</span></li>)}
      </ul> : <p>Shot IDs and fields match the open project.</p>}
      {dirty && <p>Applying this story will replace the unsaved draft.</p>}
      <button className="primary" onClick={() => onApply(candidate)}>Apply reviewed story</button>
    </section>}
  </dialog>;
}
