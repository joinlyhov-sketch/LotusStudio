import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GuideEvent } from './guideState';
import { assetUrl } from './OverlayPreview';
import { displayId, isProduction, requestProject,
  type Asset, type AssetKind, type Desktop, type Draft, type Layer, type Member,
  type ProductionDraft, type RenderJob, type RenderPreset, type Result, type Shot,
} from './project';

type Section = 'cast' | 'voice' | 'overlays' | 'render';
type Change = (next: Draft) => void;

function Selection<T extends string>({ label, value, choices, onChange }: {
  label: string; value: T; choices: readonly (readonly [T, string])[]; onChange(value: T): void;
}) {
  return <label>{label}<select value={value} onChange={event => onChange(event.target.value as T)}>
    {choices.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
  </select></label>;
}

function options<T extends string>(...values: T[]): [T, string][] {
  return values.map(value => [value, displayId(value)]);
}

function replaceShot(draft: ProductionDraft, shotId: string, patch: Partial<Shot<string>>): ProductionDraft {
  return { ...draft, scenes: draft.scenes.map(scene => ({
    ...scene, shots: scene.shots.map(shot => shot.id === shotId ? { ...shot, ...patch } : shot),
  })) };
}

function nextId(prefix: string) {
  return prefix + '-' + crypto.randomUUID().slice(0, 8);
}

function retainAsset(project: ProductionDraft, asset: Asset) {
  return { ...project, assets: project.assets.some(item => item.id === asset.id) ? project.assets : [...project.assets, asset] };
}

function AssetPicker({ desktop, draft, kind, onImport, setMessage }: {
  desktop: Desktop; draft: ProductionDraft; kind: AssetKind;
  onImport(asset: Asset, requiredFrames: number | null): void;
  setMessage(value: string): void;
}) {
  const [creator, setCreator] = useState('');
  const [license, setLicense] = useState('');
  const [pending, setPending] = useState(false);

  async function pick() {
    setPending(true);
    setMessage('');
    try {
      const response = await desktop.importAsset({ kind, creator, license, fps: draft.fps });
      if (response.ok) onImport(response.asset, response.requiredFrames);
      else if (response.code !== 'cancelled') setMessage(response.message ?? 'Could not import the asset.');
    } catch {
      setMessage('Could not import the asset.');
    } finally {
      setPending(false);
    }
  }

  return <fieldset className="asset-pick" disabled={pending}>
    <legend>Import {kind}</legend>
    <label>Creator<input value={creator} maxLength={120} onChange={event => setCreator(event.target.value)} /></label>
    <label>License or permission<input value={license} maxLength={120} onChange={event => setLicense(event.target.value)} /></label>
    <button disabled={!creator.trim() || !license.trim()} onClick={() => void pick()}>
      {pending ? 'Importing…' : 'Choose local file…'}
    </button>
  </fieldset>;
}

function CastPanel({ draft, shot, desktop, change, missing, setMessage }: {
  draft: ProductionDraft; shot: Shot<string>; desktop: Desktop; change: Change; missing: string[];
  setMessage(value: string): void;
}) {
  const design = shot.design!;
  const [person, setPerson] = useState(draft.cast[0]?.id ?? '');
  const member = draft.cast.find(item => item.id === person);
  const models = draft.assets.filter(asset => asset.kind === 'model');
  function editMember(patch: Partial<Member>) {
    change({ ...draft, cast: draft.cast.map(item => item.id === person ? { ...item, ...patch } : item) });
  }
  function editDesign(patch: Partial<typeof design>) {
    change(replaceShot(draft, shot.id, { design: { ...design, ...patch } }));
  }
  function addMember() {
    const id = nextId('cast');
    change({ ...draft, cast: [...draft.cast, { id, name: 'New cast member', kind: 'person', model: 'person', clothing: 'teal' }] });
    setPerson(id);
  }
  return <div className="production-columns">
    <section>
      <h3>Cast library</h3>
      <button onClick={addMember} disabled={draft.cast.length >= 40}>Add cast member</button>
      {member && <>
        <Selection label="Cast member" value={person} choices={draft.cast.map(item => [item.id, item.name])} onChange={setPerson} />
        <label>Name<input value={member.name} maxLength={120} onChange={event => editMember({ name: event.target.value })} /></label>
        <Selection label="Type" value={member.kind} choices={options('person', 'animal')}
          onChange={kind => editMember({ kind, model: kind })} />
        <Selection label="Clothing" value={member.clothing} choices={options('teal', 'ochre', 'indigo', 'plum')}
          onChange={clothing => editMember({ clothing })} />
        <Selection label="Model" value={member.model} choices={models.map(asset =>
          [asset.id, (asset.path.startsWith('builtin/') ? displayId(asset.id) : asset.creator) + (missing.includes(asset.id) ? ' (missing)' : '')])}
          onChange={model => editMember({ model })} />
      </>}
      <AssetPicker desktop={desktop} draft={draft} kind="model" setMessage={setMessage}
        onImport={asset => {
          const next = retainAsset(draft, asset);
          if (member) next.cast = next.cast.map(item => item.id === person ? { ...item, model: asset.id } : item);
          change(next);
        }} />
    </section>
    <section>
      <h3>{displayId(shot.id)}</h3>
      <Selection label="Environment" value={design.environment} choices={options('market', 'courtyard')}
        onChange={environment => editDesign({ environment })} />
      <Selection label="Lighting" value={design.lighting} choices={options('morning', 'dusk')}
        onChange={lighting => editDesign({ lighting })} />
      <Selection label="Camera" value={shot.camera} choices={options('wide', 'medium', 'close')}
        onChange={camera => change(replaceShot(draft, shot.id, { camera }))} />
      <Selection label="Camera movement" value={design.movement} choices={options('static', 'track')}
        onChange={movement => editDesign({ movement })} />
      <Selection label="Action" value={design.action} choices={options('idle', 'walk', 'turn')}
        onChange={action => editDesign({ action })} />
      <fieldset><legend>Cast in shot</legend>
        {draft.cast.map(item => <label className="check-row" key={item.id}>
          <input type="checkbox" checked={design.cast.includes(item.id)}
            disabled={!design.cast.includes(item.id) && design.cast.length >= 12}
            onChange={event => editDesign({ cast: event.target.checked ?
              [...design.cast, item.id] : design.cast.filter(id => id !== item.id) })} />{item.name}
        </label>)}
      </fieldset>
    </section>
  </div>;
}

function VoicePanel({ draft, shot, desktop, change, setMessage }: {
  draft: ProductionDraft; shot: Shot<string>; desktop: Desktop; change: Change; setMessage(value: string): void;
}) {
  const [needed, setNeeded] = useState<number | null>(null);
  const measured = useRef<string | undefined>(undefined);
  const asset = draft.assets.find(item => item.id === shot.voice?.asset);
  const profile = draft.profiles.find(item => item.id === shot.voice?.profile);
  useEffect(() => {
    if (!asset) return;
    const key = asset.id + ':' + draft.fps;
    if (measured.current === key) return;
    let live = true;
    desktop.measureVoice(requestProject(draft), shot.id).then(result => {
      if (!live) return;
      measured.current = key;
      if (result.ok) setNeeded(result.requiredFrames);
      else if (result.message) setMessage(result.message);
    }).catch(() => {});
    return () => { live = false; };
  }, [asset, desktop, draft, shot.id, setMessage]);

  function assignVoice(take: Asset, requiredFrames: number | null) {
    const next = retainAsset(draft, take);
    const first = next.profiles[0] ?? { id: 'narrator', name: 'Narrator', language: 'km' };
    if (!next.profiles.length) next.profiles = [first];
    change(replaceShot(next, shot.id, { voice: { asset: take.id, profile: profile?.id ?? first.id } }));
    measured.current = take.id + ':' + draft.fps;
    setNeeded(requiredFrames);
  }
  return <div className="production-columns">
    <section>
      <h3>Voice for {displayId(shot.id)}</h3>
      <AssetPicker desktop={desktop} draft={draft} kind="voice" onImport={assignVoice} setMessage={setMessage} />
      {asset && shot.voice && <>
        <audio controls preload="metadata" src={assetUrl(asset)} aria-label="Voice take" />
        <button onClick={() => {
          change(replaceShot(draft, shot.id, { voice: null }));
          measured.current = undefined;
          setNeeded(null);
        }}>Detach voice</button>
      </>}
      {asset && needed !== null && needed > Number(shot.frames) && <div className="retime-offer">
        <p>The WAV needs {needed} frames. Later shots will shift by {needed - Number(shot.frames)} frames.</p>
        <button className="primary" disabled={needed > draft.fps * 120}
          onClick={() => change(replaceShot(draft, shot.id, { frames: String(needed) }))}>Apply retime to {needed} frames</button>
      </div>}
    </section>
    <section>
      <h3>Voice profiles</h3>
      <button disabled={draft.profiles.length >= 40} onClick={() => change({
        ...draft, profiles: [...draft.profiles, { id: nextId('voice'), name: 'New voice', language: 'km' }],
      })}>Add voice profile</button>
      {shot.voice && <Selection label="Assigned profile" value={shot.voice.profile}
        choices={draft.profiles.map(item => [item.id, item.name])}
        onChange={id => change(replaceShot(draft, shot.id, { voice: { ...shot.voice!, profile: id } }))} />}
      {draft.profiles.map(item => <label key={item.id}>Profile name
        <input value={item.name} maxLength={120} onChange={event => change({
          ...draft, profiles: draft.profiles.map(entry => entry.id === item.id ? { ...entry, name: event.target.value } : entry),
        })} />
      </label>)}
    </section>
  </div>;
}

function OverlayPanel({ draft, frames, desktop, change, setMessage }: {
  draft: ProductionDraft; frames: number; desktop: Desktop; change: Change; setMessage(value: string): void;
}) {
  const [selected, setSelected] = useState(draft.overlays[0]?.id ?? '');
  const [kind, setKind] = useState<'image' | 'gif' | 'video'>('image');
  const layer = draft.overlays.find(item => item.id === selected);
  function add(kind: Layer['kind'], value: string, project = draft) {
    const id = nextId('overlay');
    change({ ...project, overlays: [...project.overlays, {
      id, kind, value, start: 0, end: frames, x: .94, y: .08, anchor: 'top-right',
      opacity: .5, scale: .2, motion: 'static', hidden: false, z: 0,
    }] });
    setSelected(id);
  }
  function edit(patch: Partial<Layer>) {
    change({ ...draft, overlays: draft.overlays.map(item => item.id === selected ? { ...item, ...patch } : item) });
  }

  return <div className="production-columns">
    <section>
      <h3>Overlays</h3>
      <button disabled={draft.overlays.length >= 12} onClick={() => add('text', 'Lotus Studio')}>Add text overlay</button>
      <Selection<'image' | 'gif' | 'video'> label="Media type" value={kind} choices={options('image', 'gif', 'video')} onChange={setKind} />
      {draft.overlays.length < 12 && <AssetPicker desktop={desktop} draft={draft} kind={kind} setMessage={setMessage}
        onImport={asset => add(kind, asset.id, retainAsset(draft, asset))} />}
      {!!draft.overlays.length && <Selection label="Layer" value={selected}
        choices={draft.overlays.map((item, index) => [item.id, (index + 1) + '. ' + displayId(item.kind)])}
        onChange={setSelected} />}
      {layer && <>
        {layer.kind === 'text' && <label>Overlay text<input value={layer.value} maxLength={160}
          onChange={event => edit({ value: event.target.value })} /></label>}
        <Selection label="Motion" value={layer.motion} choices={options('static', 'sweep', 'orbit', 'wave')} onChange={motion => edit({ motion })} />
        <Selection label="Anchor" value={layer.anchor} choices={options('top-left', 'top-right', 'center', 'bottom-right')} onChange={anchor => edit({ anchor })} />
        <div className="layer-numbers">
          {([
            ['start', 'Start frame', 0, frames - 1, 1], ['end', 'End frame', 1, frames, 1],
            ['x', 'Horizontal', 0, 1, .01], ['y', 'Vertical', 0, 1, .01],
            ['scale', 'Scale', .02, 1, .01], ['opacity', 'Opacity', 0, 1, .01], ['z', 'Layer order', -100, 100, 1],
          ] as const).map(([field, name, min, max, step]) => <label key={field}>{name}
            <input type="number" value={layer[field]} min={min} max={max} step={step}
              onChange={event => edit({ [field]: Number(event.target.value) })} />
          </label>)}
        </div>
        <label className="check-row"><input type="checkbox" checked={layer.hidden}
          onChange={event => edit({ hidden: event.target.checked })} />Hidden</label>
        <button onClick={() => {
          const overlays = draft.overlays.filter(item => item.id !== layer.id);
          change({ ...draft, overlays }); setSelected(overlays[0]?.id ?? '');
        }}>Remove layer</button>
      </>}
    </section>
    <section>
      <h3>Music track</h3>
      <AssetPicker desktop={desktop} draft={draft} kind="music" setMessage={setMessage}
        onImport={asset => change({ ...retainAsset(draft, asset), music: { asset: asset.id, volume: .25 } })} />
      {draft.music && <>
        <label>Music volume
          <input type="range" min="0" max="1" step=".01" value={draft.music.volume}
            aria-valuetext={Math.round(draft.music.volume * 100) + '%'}
            onChange={event => change({ ...draft, music: { ...draft.music!, volume: Number(event.target.value) } })} />
        </label>
        <audio controls preload="metadata" src={assetUrl(draft.assets.find(asset => asset.id === draft.music!.asset)!)}
          aria-label="Music track" />
        <button onClick={() => change({ ...draft, music: null })}>Remove music</button>
      </>}
    </section>
  </div>;
}

function RenderPanel({ desktop, draft, ready, missing, defaultRenderPreset, setMessage, onGuideEvent }: {
  desktop: Desktop; draft: ProductionDraft; ready: boolean; missing: string[];
  defaultRenderPreset: RenderPreset; setMessage(value: string): void; onGuideEvent(event: GuideEvent): void;
}) {
  const [preset, setPreset] = useState<RenderPreset>(defaultRenderPreset);
  const [job, setJob] = useState<RenderJob | null>(null);
  const [pending, setPending] = useState(false);
  const active = job?.status === 'running' || job?.status === 'pending';
  useEffect(() => {
    let live = true;
    let timer: number;
    async function update() {
      try {
        const result = await desktop.latestRender();
        if (live && result.ok) setJob(result.job);
      } catch {}
      if (live) timer = window.setTimeout(update, 650);
    }
    void update();
    return () => { live = false; window.clearTimeout(timer); };
  }, [desktop]);
  useEffect(() => {
    if (job) onGuideEvent({ type: 'render-updated', job });
  }, [job, onGuideEvent]);

  async function perform(
    action: () => Promise<Result<{ id?: string; name?: string }>>,
    onSuccess?: (response: { id?: string; name?: string }) => void,
  ) {
    setMessage('');
    setPending(true);
    try {
      const response = await action();
      if (response.ok) onSuccess?.(response);
      if (response.ok && typeof response.name === 'string') setMessage('Saved ' + response.name);
      if (response.ok && typeof response.id === 'string') {
        const state = await desktop.renderStatus(response.id);
        if (state.ok) setJob(state.job);
      }
      if (!response.ok && response.code !== 'cancelled') setMessage(response.message ?? 'The render action failed.');
    } catch {
      setMessage('The render action failed.');
    } finally {
      setPending(false);
    }
  }

  return <div className="render-pane">
    <div className="render-actions">
      <Selection<RenderPreset> label="Quality" value={preset} choices={[['draft', 'Draft · 480×270'], ['final', 'Final · 1920×1080']]} onChange={setPreset} />
      <button data-guide="render-mp4" className="primary" disabled={!ready || !!missing.length || active || pending}
        onClick={() => void perform(() => desktop.startRender(requestProject(draft), preset), response => {
          if (response.id) onGuideEvent({ type: 'render-started', id: response.id });
        })}>Render MP4</button>
    </div>
    {job && <div className="render-job" data-guide="render-progress">
      <h3>{displayId(job.preset)} render</h3>
      <p>{displayId(job.status)} · {displayId(job.stage)}</p>
      {job.total > 0 && <label>Verified frames · {job.completed} / {job.total}
        <progress value={job.completed} max={job.total} /></label>}
      {job.stage === 'compositing' && job.total > 0 && <label>Encoded frames · {job.composited ?? 0} / {job.total}
        <progress value={job.composited ?? 0} max={job.total} /></label>}
      {job.message && <p>{job.message}</p>}
      {active && <button disabled={pending} onClick={() => void perform(() => desktop.cancelRender(job.id))}>Pause render</button>}
      {['cancelled', 'failed'].includes(job.status) && <button data-guide="resume-render" disabled={pending}
        onClick={() => void perform(() => desktop.resumeRender(job.id))}>Resume render</button>}
      {job.status === 'verified' && <>
        <video controls preload="metadata" aria-label="Verified render" src={'lotus://studio/render/' + job.id + '.mp4'} />
        <div className="file-actions">
          <button data-guide="save-mp4" disabled={pending}
            onClick={() => void perform(() => desktop.saveRender(job.id, 'mp4'), response => {
              if (response.name) onGuideEvent({ type: 'video-saved', id: job.id, filename: response.name });
            })}>Save MP4…</button>
          {job.audio && <button disabled={pending} onClick={() => void perform(() => desktop.saveRender(job.id, 'wav'))}>Save audio WAV…</button>}
        </div>
      </>}
    </div>}
  </div>;
}

export function ProductionPanel({ desktop, draft, selected, frames, ready, defaultRenderPreset, change, onClose, onGuideEvent }: {
  desktop: Desktop; draft: Draft; selected: string; frames: number; ready: boolean;
  defaultRenderPreset: RenderPreset; change: Change; onClose(): void; onGuideEvent(event: GuideEvent): void;
}) {
  const cover = useRef<HTMLDialogElement>(null);
  const [section, setSection] = useState<Section>('cast');
  const [message, setMessage] = useState('');
  const [missing, setMissing] = useState<string[]>([]);
  const [upgrading, setUpgrading] = useState(false);
  const production = isProduction(draft) ? draft : undefined;
  const shot = production?.scenes.flatMap(scene => scene.shots).find(entry => entry.id === selected);

  useLayoutEffect(() => {
    const dialog = cover.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    if (!ready || !production) return;
    let live = true;
    desktop.assetAvailability(requestProject(production)).then(response => {
      if (live && response.ok) setMissing(response.missing);
    }).catch(() => {});
    return () => { live = false; };
  }, [desktop, production, ready]);

  async function upgrade() {
    setUpgrading(true);
    setMessage('');
    try {
      const result = await desktop.migrate(requestProject(draft));
      if (result.ok) {
        change({ ...result.project, scenes: result.project.scenes.map(scene => ({
          ...scene, shots: scene.shots.map(item => ({ ...item, frames: String(item.frames) })),
        })) });
      } else {
        setMessage(result.message ?? 'Could not enable production.');
      }
    } catch {
      setMessage('Could not enable production.');
    } finally {
      setUpgrading(false);
    }
  }

  return <dialog ref={cover} data-guide-area="production" className="story-dialog production-dialog" aria-labelledby="production-title"
    onKeyDown={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="panel-head"><h2 id="production-title">Production</h2><button onClick={onClose}>Close</button></header>
    {!production ? <div className="render-pane">
      <p>Enable version 2 to add cast, voice, overlays and Blender renders. Save As keeps a separate copy of the project.</p>
      <button data-guide="enable-production" className="primary" disabled={!ready || upgrading}
        onClick={() => void upgrade()}>Enable production</button>
    </div> : <>
      <nav className="production-tabs" aria-label="Production tools">
        {options('cast', 'voice', 'overlays', 'render').map(([id, label]) =>
          <button key={id} data-guide={id === 'render' ? 'render-tab' : undefined} aria-pressed={section === id}
            onClick={() => {
              setSection(id);
              setMessage('');
              if (id === 'render') onGuideEvent({ type: 'render-opened' });
            }}>{label}</button>)}
      </nav>
      {missing.length > 0 && <p role="alert" className="story-review">Missing local assets: {missing.join(', ')}.</p>}
      {section === 'cast' && shot && <CastPanel {...{ draft: production, shot, desktop, change, missing, setMessage }} />}
      {section === 'voice' && shot && <VoicePanel key={shot.id} {...{ draft: production, shot, desktop, change, setMessage }} />}
      {section === 'overlays' && <OverlayPanel {...{ draft: production, frames, desktop, change, setMessage }} />}
      {section === 'render' && <RenderPanel {...{ desktop, draft: production, ready, missing, defaultRenderPreset, setMessage, onGuideEvent }} />}
    </>}
    {message && <p className="story-review" role="status" data-guide="saved-video">{message}</p>}
  </dialog>;
}
