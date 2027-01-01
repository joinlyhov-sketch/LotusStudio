import { useLayoutEffect, useRef, useState } from 'react';
import { displayId, type Desktop, type Draft, type OpenProject, type Result } from './project';
import { SkillPicker, blankSkill } from './Skills';

const library = {
  'golden-village': { label: 'Golden village', topic: 'a mysterious shadow on a village path at sunset' },
  'lantern-lake': { label: 'Lantern lake · Landscape', topic: 'a boat ride under festival lanterns' },
  'neon-market': { label: 'Neon market · Portrait', topic: 'two friends at a night market' },
  "cafe-conversation": { label: "Directed café conversation", topic: "two friends talking at a street café" },
  "cartoon-conversation": { label: "Cartoon market conversation", topic: "two friends at a Khmer market" },
  market: { label: 'Morning market', topic: 'a morning trip to the village market' },
  'lost-basket': { label: 'Lost basket', topic: 'a child returning a lost basket' },
};

type Template = keyof typeof library;
function promptFor(template: Template) {
  const opening = 'Write an original Khmer story about ' + library[template].topic +
    ' for ages 8–12. Include an opening, a small conflict, and a resolution. ';
  if (template === 'market' || template === 'lost-basket') {
    return opening + 'Return only version 1 JSON with title, fps 24, scenes, and shots. Each shot needs a unique id, integer frames, camera, and one plain Khmer caption.';
  }
  return opening + 'Write two-person dialogue for a short animated film. Return only new dialogue lines. ' +
    'Each line must begin with A or B, a bracketed expression and action, then a colon and one Khmer caption under 80 characters. ' +
    'Choose neutral, happy, surprised or angry and idle, talk, wave, point or walk. ' +
    'Example line\nA [happy,wave]: សួស្តី!\nContinue any supplied opening without repeating it. No headings, code or extra descriptions.';
}

function readPrompts(): Partial<Record<Template, string>> {
  try {
    const stored = JSON.parse(localStorage.getItem('lotus-story-prompts') ?? '{}');
    return {
      'golden-village': typeof stored['golden-village'] === 'string' ? stored['golden-village'] : undefined,
      'lantern-lake': typeof stored['lantern-lake'] === 'string' ? stored['lantern-lake'] : undefined,
      'neon-market': typeof stored['neon-market'] === 'string' ? stored['neon-market'] : undefined,
      "cafe-conversation": typeof stored["cafe-conversation"] === "string" ? stored["cafe-conversation"] : undefined,
      "cartoon-conversation": typeof stored["cartoon-conversation"] === "string" ? stored["cartoon-conversation"] : undefined,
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

export function StoryPanel({ desktop, current, dirty, onClose, onApply, onPrepared }: {
  desktop: Desktop;
  current?: Draft;
  dirty: boolean;
  onClose(): void;
  onApply(candidate: OpenProject, actors?: boolean): void;
  onPrepared(ready: boolean): void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const requestId = useRef(0);
  const [template, setTemplate] = useState<Template>('cafe-conversation');
  const directed = template !== 'market' && template !== 'lost-basket';
  const [brief, setBrief] = useState('');
  const [storySkill, setStorySkill] = useState(blankSkill);
  const [videoSkill, setVideoSkill] = useState(blankSkill);
  const [topic, setTopic] = useState('កាបូប');
  const [title, setTitle] = useState('');
  const [reuse, setReuse] = useState(false);
  const actors = current?.cast?.filter(actor => actor.model === 'cartoon' && ['dara','sophea'].includes(actor.id)) ?? [];
  const useTopic = directed && storySkill.text.includes('{topic}');
  const prefix = directed ? storySkill.text.trim().replaceAll('{topic}', () => topic.trim()) : '';
  const directions = directed ? [videoSkill.text.trim(), brief.trim()].filter(Boolean).join(', ') : '';
  const [prompts, setPrompts] = useState(readPrompts);
  const [duration, setDuration] = useState(18);
  const [dialogue, setDialogue] = useState('');
  const [source, setSource] = useState('');
  const [candidate, setCandidate] = useState<OpenProject>();
  const [pending, setPending] = useState<'import' | 'draft'>();
  const [message, setMessage] = useState('');

  useLayoutEffect(() => {
    if (candidate || message) {
      const dialog = modal.current;
      const target = dialog?.querySelector('.first-video-card') ?? dialog?.querySelector('.story-review');
      target?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [candidate, message]);

  useLayoutEffect(() => {
    const dialog = modal.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function invalidate() {
    setMessage('');
    setCandidate(undefined);
    onPrepared(false);
  }

  function choose(next: Template) {
    setTemplate(next);
    invalidate();
  }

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
    invalidate();
    setPending(mode);
    let response: Result<OpenProject>;
    try {
      const script = [prefix, dialogue].filter(Boolean).join('\n');
      response = await (mode === 'draft' ? desktop.draftStory(template, duration, script, directions) : desktop.importStory(source));
      if (mode === 'draft' && response.ok && id === requestId.current && directed && (reuse || title.trim())) {
        const { project, cues } = response;
        const cast = project.cast?.map(member => reuse ? actors.find(a => a.id === member.id) ?? member : member);
        const checked = await desktop.importStory(JSON.stringify({ ...project, cast, title: title.trim() || project.title }));
        response = checked.ok ? { ...checked, cues } : checked;
      }
    } catch {
      response = { ok: false, code: 'story_error', message: 'Could not prepare the story. Try again.' };
    }
    if (id !== requestId.current) return;
    setPending(undefined);
    if (response.ok) {
      setCandidate(response);
      onPrepared(true);
      if (mode === 'draft') setSource(JSON.stringify(response.project, null, 2));
    } else {
      setMessage(response.message ?? 'Draft cancelled.');
    }
  }

  const captions = new Map(candidate?.shots.map(row => [row.id, row.text]));
  const changes = candidate ? buildDiff(current, candidate) : undefined;
  return <dialog ref={modal} data-guide-area="story" className="story-dialog" aria-labelledby="story-title" onKeyDown={event => event.stopPropagation()}
    onCancel={event => { event.preventDefault(); close(); }}>
    <header className="panel-head"><h2 id="story-title">Story workspace</h2><button onClick={close}>Close</button></header>
    <div className="scene-choices" role="group" aria-label="Featured scenes">
      {(['golden-village', 'lantern-lake', 'neon-market', 'cafe-conversation'] as const).map(key =>
        <button key={key} aria-pressed={template === key} disabled={!!pending} onClick={() => choose(key)}>
          <img src={'./' + key + '-preview.webp'} alt="" />
          <span>{library[key].label}</span>
        </button>)}
    </div>
    {directed && <section className="prefix-library" aria-label="Skill library">
      <SkillPicker kind="Story" value={storySkill} disabled={!!pending} update={next => { setStorySkill(next); invalidate(); }} />
      <SkillPicker kind="Video" value={videoSkill} disabled={!!pending} update={next => { setVideoSkill(next); invalidate(); }} />
      {useTopic && <label>Story object<input maxLength={50} disabled={!!pending} value={topic} onChange={event => {
        setTopic(event.target.value); invalidate();
      }} /></label>}
      {(storySkill.text || videoSkill.text) && <p>Active prefixes · {[storySkill.text && storySkill.text.trim().split(/\n/).length + ' opening lines', videoSkill.text].filter(Boolean).join(' · ')}</p>}
      {actors.length > 0 && <label className="reuse-cast"><input type="checkbox" checked={reuse} disabled={!!pending}
        onChange={event => { setReuse(event.target.checked); invalidate(); }} />
        Reuse actors from this project · {actors.map(actor => actor.name).join(', ')}</label>}
    </section>}
    <div className="story-fields">
      <section className="story-template">

        <label data-guide="story-template" htmlFor="story-template-select">Story</label>
          <select id="story-template-select" value={template} disabled={!!pending} onChange={event => choose(event.target.value as Template)}>
            {Object.entries(library).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}
          </select>
        <label>Duration in seconds
          <input type="number" min="1" max="360" value={duration || ''} disabled={!!pending}
            onChange={event => { setDuration(Number(event.target.value)); invalidate(); }} />
        </label>
        {directed && <>
          <label>Scene prompt (optional)
            <input maxLength={500} disabled={!!pending} value={brief} placeholder="Boat, wide, surprised listener"
              onChange={event => { setBrief(event.target.value); invalidate(); }} />
          </label>
          <p>Offline keywords can change the setting, camera and listener. Try “ផ្សារយប់ ប្លង់ទូលាយ ភ្ញាក់ផ្អើល”.</p>
        </>}
        <p>Leave dialogue blank for the selected story. Add actor pictures after review and recordings in Production → Voice.</p>
        <button className="primary" data-guide="prepare-story" onClick={() => void inspect('draft')} disabled={!!pending || (useTopic && !topic.trim()) || !Number.isInteger(duration) || duration < 1 || duration > 360}>
          Prepare offline sample
        </button>
      </section>
      <section className="story-template">
        {directed && <label>Story title (optional)<input value={title} disabled={!!pending} maxLength={100}
          placeholder="Use the story title or opening line" onChange={event => { setTitle(event.target.value); invalidate(); }} /></label>}
        <label>Dialogue script (optional, one caption per line)
          <textarea value={dialogue} maxLength={10000} disabled={!!pending}
            placeholder={directed ? 'A [happy,talk]: សួស្តី!\nB [surprised,wave]: សួស្តី!' : 'សួស្តី!\nតើអ្នកសុខសប្បាយទេ?'}
            onChange={event => { setDialogue(event.target.value); invalidate(); }} />
        </label>
        {directed && <p>Start a line with A: for ដារ៉ា or B: for សុភា. Plain lines alternate speakers.
          Try <code>A [happy,talk]: សួស្តី!</code> or <code>B [surprised,point]: មើល!</code></p>}

        <details><summary>Prompt for an external text model</summary><label>Editable prompt
          <textarea value={prompts[template] ?? promptFor(template)} maxLength={10000}
            onChange={event => {
              const next = { ...prompts, [template]: event.target.value };
              setPrompts(next);
              try { localStorage.setItem('lotus-story-prompts', JSON.stringify(next)); } catch {}
            }} />
        </label>
        <p>Copy the prompt manually if you use another model. Lotus Studio sends nothing. Paste new lines into Dialogue script or use Review JSON for a project.</p>
        <label>Combined prompt
          <textarea readOnly onFocus={event => event.target.select()} value={[
            prompts[template] ?? promptFor(template), 'Target duration in seconds — ' + duration,
            directions && 'Video direction — ' + directions, prefix && 'Existing opening\n' + prefix,
          ].filter(Boolean).join('\n\n')} />
        </label>
        </details>
        <details open={!directed}><summary>Import or edit project JSON</summary>
        <label htmlFor="story-json">Paste or edit a project below.</label>
        <textarea id="story-json" value={source} disabled={!!pending} spellCheck={false}
          onChange={event => { setSource(event.target.value); invalidate(); }} />
        <button disabled={!!pending || !source.trim()} onClick={() => void inspect('import')}>Review JSON</button>
        </details>
      </section>
    </div>
    {pending && <div className="story-review" role="status">
      {pending === 'draft' ? 'Preparing sample…' : 'Validating project…'}
      <button onClick={() => { cancel(); setMessage('Request cancelled.'); }}>Cancel request</button>
    </div>}
    {message && <p className="story-review" role="alert">{message}</p>}
    {candidate && <section className="story-review">
      <h3>{candidate.project.title} <small>{(candidate.frames / candidate.project.fps).toFixed(2)} s</small></h3>
      {candidate.project.version === 2 && <div className="scene-plan" aria-label="Scene plan">
        {candidate.project.scenes.map(scene => {
          const env = scene.shots[0].design!.environment;
          const picture = env === 'street-cafe' ? 'cafe-conversation' : env === 'courtyard' ? undefined : env;
          return <div key={scene.id}>
            {picture && <img src={'./' + picture + '-preview.webp'} alt="" />}
            <span>{displayId(env)}<small>{scene.shots.length} {scene.shots.length === 1 ? 'shot' : 'shots'}</small></span>
          </div>;
        })}
      </div>}
      {candidate.cues && Object.keys(candidate.cues).length > 0 &&
        <p className="matched-cues">Matched directions · {Object.values(candidate.cues).map(displayId).join(' · ')}</p>}
      {changes?.size ? <ul aria-label="Shot changes">
        {[...changes].map(([id, change]) => <li key={id}><strong>{displayId(id)}</strong><span lang="km">{captions.get(id)}</span><span>{change}</span></li>)}
      </ul> : <p>Shot IDs and fields match the open project.</p>}
      {dirty && <p>Applying this story will replace the unsaved draft.</p>}
      <button data-guide="apply-story" className="primary" onClick={() => onApply(candidate)}>Apply reviewed story</button>
      {candidate.project.cast?.some(member => member.model === 'cartoon') &&
        <button className="apply-actors" onClick={() => onApply(candidate, true)}>Apply and add actor pictures</button>}
    </section>}
  </dialog>;
}
