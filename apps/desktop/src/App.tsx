import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { OverlayPreview } from './OverlayPreview';
import { ProductionPanel } from './ProductionPanel';
import { SetupPanel } from './SetupPanel';
import { StoryPanel } from './StoryPanel';
import { Timeline } from './Timeline';
import {
  displayId, editShot, mapFrames, requestProject, stepHistory, timecode,
  type Desktop, type Draft, type History, type OpenProject, type Result, type Timing,
} from './project';

interface Validation {
  draft: Draft;
  result: Result<Timing>;
}

export function App({ desktop }: { desktop?: Desktop }) {
  const [history, setHistory] = useState<History>();
  const [saved, setSaved] = useState<Draft>();
  const [name, setName] = useState('');
  const [timing, setTiming] = useState<Timing>();
  const [validation, setValidation] = useState<Validation>();
  const [selected, setSelected] = useState('');
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const [setupOpen, setSetupOpen] = useState(false);
  const [sampleAttempt, setSampleAttempt] = useState(0);
  const [storyOpen, setStoryOpen] = useState(false);
  const [productionOpen, setProductionOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const discard = useRef<HTMLDialogElement>(null);

  const draft = history?.draft;
  const dirty = useMemo(() => draft !== saved && JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);
  const result = validation?.draft === draft ? validation?.result : undefined;
  const ready = result?.ok === true;
  const canWrite = ready && !busy;
  const error = result?.ok === false ? result : undefined;
  const fps = draft?.fps ?? 24;
  const lastFrame = (timing?.frames ?? 1) - 1;
  const position = Math.min(frame, lastFrame);
  const active = timing?.shots.find(row => row.start <= position && position < row.end);
  const selectedRange = timing?.shots.find(row => row.id === selected);
  const scene = draft?.scenes.find(item => item.id === selectedRange?.sceneId);
  const shot = scene?.shots.find(item => item.id === selected);
  const fieldError = error?.shotId === selected ? error?.field : undefined;

  function install(opened: OpenProject, asDraft = false) {
    const next = mapFrames(opened.project, String);
    setHistory({ draft: next, past: [], future: [] });
    setSaved(asDraft ? undefined : next);
    setName(opened.name);
    setTiming(opened);
    setValidation({ draft: next, result: { ok: true, frames: opened.frames, shots: opened.shots } });
    setSelected(opened.shots[0].id);
    setFrame(0);
    setPlaying(false);
    setZoom(1);
  }

  useEffect(() => {
    if (!desktop) return;
    let mounted = true;
    setBusy('Opening sample');
    desktop.sample().then(response => {
      if (!mounted) return;
      if (response.ok) install(response);
      else {
        if (response.code === 'missing_python') setSetupOpen(true);
        setNotice({ text: response.message ?? 'Could not open the sample.', error: true });
      }
    }).catch(() => {
      if (mounted) setNotice({ text: 'Could not connect to the desktop editor.', error: true });
    }).finally(() => { if (mounted) setBusy(''); });
    return () => { mounted = false; };
  }, [desktop, sampleAttempt]);

  useEffect(() => {
    if (!desktop || !draft || validation?.draft === draft) return;
    let current = true;
    const timer = window.setTimeout(async () => {
      let response: Result<Timing>;
      try {
        response = await desktop.validate(requestProject(draft));
      } catch {
        response = { ok: false, code: 'bridge_error', message: 'Could not validate the draft. Try editing again.' };
      }
      if (!current) return;
      setValidation({ draft, result: response });
      if (response.ok) {
        setTiming(response);
        setFrame(value => Math.min(value, response.frames - 1));
      }
    }, 140);
    return () => { current = false; window.clearTimeout(timer); };
  }, [desktop, draft, validation]);

  useLayoutEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirty && !busy) return;
      event.preventDefault();
      event.returnValue = false;
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty, busy]);

  useEffect(() => {
    if (!playing) return;
    const start = performance.now();
    const initial = position;
    let request = 0;
    const advance = (now: number) => {
      const next = initial + Math.floor(Math.max(0, now - start) * fps / 1000);
      setFrame(Math.min(next, lastFrame));
      if (next >= lastFrame + 1) setPlaying(false);
      else request = requestAnimationFrame(advance);
    };
    request = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(request);
    // Playback captures the starting frame until a seek or edit pauses it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, fps, lastFrame]);

  function seek(value: number) {
    setPlaying(false);
    setFrame(Math.max(0, Math.min(lastFrame, value)));
  }

  function togglePlay() {
    if (!timing) return;
    if (!playing && position === lastFrame) setFrame(0);
    setPlaying(value => !value);
  }

  function select(id: string) {
    const row = timing?.shots.find(item => item.id === id);
    if (!row) return;
    setSelected(id);
    seek(row.start);
  }

  function finishEdit() {
    setHistory(previous => previous?.group ? { ...previous, group: undefined } : previous);
  }

  function edit(field: 'text' | 'frames', value: string) {
    setPlaying(false);
    setNotice(undefined);
    setHistory(previous => previous ? editShot(previous, selected, field, value) : previous);
  }

  function undoOrRedo(redo: boolean) {
    setPlaying(false);
    setNotice(undefined);
    setHistory(previous => previous ? stepHistory(previous, redo) : previous);
  }

  function changeProduction(next: Draft) {
    setPlaying(false);
    setHistory(previous => previous && ({
      draft: next, future: [], past: [...previous.past.slice(-99), previous.draft],
    }));
  }

  async function openProject() {
    if (!desktop || busy) return;
    finishEdit();
    setPlaying(false);
    setBusy('Opening project');
    setNotice(undefined);
    try {
      const response = await desktop.open();
      if (response.ok) install(response);
      else if (response.code !== 'cancelled') {
        setNotice({ text: response.message ?? 'Could not open the project.', error: true });
      }
    } catch {
      setNotice({ text: 'Could not open the project. Try again.', error: true });
    } finally {
      setBusy('');
    }
  }

  function requestOpen() {
    if (!desktop || busy) return;
    setPlaying(false);
    if (dirty) discard.current?.showModal();
    else void openProject();
  }

  async function write(exporting: boolean) {
    if (!draft || !desktop || !canWrite) return;
    finishEdit();
    setPlaying(false);
    setBusy(exporting ? 'Exporting subtitles' : 'Saving project');
    setNotice(undefined);
    try {
      const project = requestProject(draft);
      const response = await (exporting ? desktop.exportSrt(project) : desktop.saveAs(project));
      if (response.ok) {
        if (!exporting) {
          setSaved(draft);
          setName(response.name);
        }
        setNotice({ text: (exporting ? 'Exported ' : 'Saved ') + response.name });
      } else if (response.code !== 'cancelled') {
        setNotice({ text: response.message ?? 'Could not write the file.', error: true });
      }
    } catch {
      setNotice({ text: 'Could not write the file. Try again.', error: true });
    } finally {
      setBusy('');
    }
  }

  useEffect(() => {
    const shortcuts = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || discard.current?.open || setupOpen || storyOpen || productionOpen || busy) return;
      const control = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (control && ['o', 's', 'z', 'y'].includes(key)) {
        event.preventDefault();
        if (key === 'o') requestOpen();
        if (key === 's') void write(false);
        if (key === 'z' || key === 'y') undoOrRedo(key === 'y' || event.shiftKey);
        return;
      }
      if (control || event.altKey || !(event.target instanceof HTMLElement) ||
          event.target.closest('input, textarea, [contenteditable], [role=slider]')) return;
      if (event.code === 'Space' && !event.target.closest('button, a, summary')) {
        event.preventDefault();
        if (!event.repeat) togglePlay();
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        seek(position + (event.key === 'ArrowLeft' ? -1 : 1));
      }
    };
    window.addEventListener('keydown', shortcuts);
    return () => window.removeEventListener('keydown', shortcuts);
  });

  return <div className="studio">
    <header className="app-bar">
      <div className="brand"><span className="lotus-mark" aria-hidden="true"><i /></span>Lotus Studio</div>
      {draft && <div className="document-title">
        <strong>{draft.title}</strong>
        <span>{name}{dirty && <span className="unsaved"> · Unsaved</span>}</span>
      </div>}
      <div className="file-actions">
        <button disabled={!desktop || !!busy} onClick={() => { setPlaying(false); setStoryOpen(true); }}>Story…</button>
        <button disabled={!desktop || !!busy} onClick={requestOpen}>Open…</button>
        <button disabled={!desktop || !draft || !!busy} onClick={() => {
          setPlaying(false);
          finishEdit();
          setProductionOpen(true);
        }}>Production…</button>
        <button disabled={!canWrite} onClick={() => void write(false)}>Save As…</button>
        <button className="primary" disabled={!canWrite} onClick={() => void write(true)}>Export SRT</button>
      </div>
    </header>
    {draft && timing && shot && scene && selectedRange ? <>
      <main className="workspace">
        <nav className="scenes panel" aria-label="Scenes">
          <header className="panel-head"><h2>Scenes</h2><span>{draft.scenes.length}</span></header>
          <div className="scene-list">
            {draft.scenes.map(item => <section key={item.id} className="scene-group">
              <h3>{displayId(item.id)}</h3>
              {item.shots.map(entry => <button key={entry.id} onClick={() => select(entry.id)}
                aria-pressed={entry.id === selected} className="scene-shot">
                <span className="shot-icon" aria-hidden="true" />
                <span>{displayId(entry.id)}</span><small>{entry.frames || '–'}f</small>
              </button>)}
            </section>)}
          </div>
        </nav>
        <section className="viewer panel" aria-labelledby="preview-title">
          <header className="panel-head">
            <h2 id="preview-title">Subtitle preview</h2>
            <span className="preview-shot">{error ? 'Last valid timing' : active && displayId(active.id)}</span>
            <button className="inspector-toggle" aria-expanded={inspectorOpen}
              aria-controls="shot-inspector" onClick={() => setInspectorOpen(value => !value)}>Inspector</button>
          </header>
          <div className="monitor">
            <div className="caption-screen">
              <div className="safe-area" aria-hidden="true"><i /><i /><i /><i /></div>
              <OverlayPreview project={draft} frame={position} />
              <div className="preview-caption" lang="km">{active?.text}</div>
            </div>
          </div>
          <div className="transport">
            <span role="timer" className="timecode" aria-label="Current time">{timecode(position, fps)}</span>
            <div className="transport-buttons">
              <button className="square" aria-label="Go to first frame" title="Go to first frame" onClick={() => seek(0)}>↤</button>
              <button className="square" aria-label="Previous frame" title="Previous frame" onClick={() => seek(position - 1)}>‹</button>
              <button className="square play" aria-label={playing ? 'Pause' : 'Play'} title="Play or pause (Space)"
                onClick={togglePlay}><span aria-hidden="true" className={playing ? 'pause-icon' : 'play-icon'} /></button>
              <button className="square" aria-label="Next frame" title="Next frame" onClick={() => seek(position + 1)}>›</button>
              <button className="square" aria-label="Go to last frame" title="Go to last frame" onClick={() => seek(lastFrame)}>↦</button>
            </div>
            <span className="total" aria-label="Total duration">{(timing.frames / fps).toFixed(2)} s</span>
          </div>
        </section>
        <aside id="shot-inspector" className={'inspector panel' + (inspectorOpen ? ' expanded' : '')}
          aria-labelledby="inspector-title">
          <header className="panel-head">
            <h2 id="inspector-title">Inspector</h2>
            <button className="inspector-toggle" onClick={() => setInspectorOpen(false)}>Close</button>
          </header>
          <div className="inspector-body">
            <div className="shot-title"><h3>{displayId(shot.id)}</h3><span>{shot.camera}</span></div>
            <div className="timing-fields">
              <label htmlFor="frames">Duration <span>frames</span></label>
              <input id="frames" type="text" inputMode="numeric" value={shot.frames} disabled={!!busy}
                aria-invalid={fieldError === 'frames'} aria-describedby={fieldError === 'frames' ? 'editor-error' : undefined}
                onChange={event => edit('frames', event.target.value)} onBlur={finishEdit} />
            </div>
            <dl className="shot-timing">
              <div><dt>In</dt><dd>{timecode(selectedRange.start, fps)}</dd></div>
              <div><dt>Out</dt><dd>{timecode(selectedRange.end, fps)}</dd></div>
            </dl>
            <label htmlFor="caption" className="caption-label">Caption</label>
            <textarea id="caption" lang="km" value={shot.text} disabled={!!busy}
              aria-invalid={fieldError === 'text'} aria-describedby={fieldError === 'text' ? 'editor-error' : undefined}
              onChange={event => edit('text', event.target.value)} onBlur={finishEdit} />
            <div className="caption-count">{Array.from(shot.text).length} / 160</div>
          </div>
        </aside>
      </main>
      <Timeline draft={draft} timing={timing} frame={position} selected={selected}
        zoom={zoom} seek={seek} select={select} onZoom={setZoom} />
    </> : <main className="empty"><p>{desktop ? busy || 'Open a version 1 project to begin.'
      : 'Launch Lotus Studio in Electron to open the editor.'}</p></main>}
    <footer className="status-bar">
      <div className="history">
        <button disabled={!!busy || !history?.past.length} onClick={() => undoOrRedo(false)}>↶ <span>Undo</span></button>
        <button disabled={!!busy || !history?.future.length} onClick={() => undoOrRedo(true)}>↷ <span>Redo</span></button>
      </div>
      <div className="status-message">
        {error || notice?.error
          ? <span id="editor-error" role="alert">{error?.message ?? notice?.text}</span>
          : <span role="status">{busy || (draft && !result ? 'Checking timing…' : notice?.text)}</span>}
      </div>
      {draft && timing && <div className="project-stats">{fps} fps <span /> {timing.frames} frames</div>}
      {desktop && <button className="setup-button" onClick={() => {
        setPlaying(false);
        setSetupOpen(true);
      }}>Setup</button>}
    </footer>
    {setupOpen && desktop && <SetupPanel desktop={desktop} onClose={() => setSetupOpen(false)}
      retrySample={draft ? undefined : () => {
        setSetupOpen(false);
        setNotice(undefined);
        setSampleAttempt(value => value + 1);
      }} />}
    {productionOpen && desktop && draft && timing && <ProductionPanel desktop={desktop} draft={draft}
      selected={selected} frames={timing.frames} ready={ready} change={changeProduction}
      onClose={() => setProductionOpen(false)} />}
    {storyOpen && desktop && <StoryPanel desktop={desktop} current={draft} dirty={dirty}
      onClose={() => setStoryOpen(false)} onApply={opened => {
        install(opened, true);
        setStoryOpen(false);
        setNotice(undefined);
      }} />}
    <dialog ref={discard} aria-labelledby="discard-title">
      <h2 id="discard-title">Unsaved changes</h2>
      <p>The current draft stays open if you cancel or the next project fails to load.</p>
      <div className="dialog-actions">
        <button autoFocus onClick={() => discard.current?.close()}>Keep editing</button>
        <button onClick={() => { discard.current?.close(); void openProject(); }}>Choose another project…</button>
      </div>
    </dialog>
  </div>;
}
