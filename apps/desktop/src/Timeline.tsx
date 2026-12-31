import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { displayId, timecode, type Draft, type Timing } from './project';

interface Props {
  draft: Draft;
  timing: Timing;
  frame: number;
  selected: string;
  zoom: number;
  onZoom(value: number): void;
  seek(frame: number): void;
  select(id: string): void;
}

export function Timeline({ draft, timing, frame, selected, zoom, onZoom, seek, select }: Props) {
  const { fps } = draft;
  const scroll = useRef<HTMLDivElement>(null);
  const pixelsPerFrame = 100 * zoom / fps;
  const position = frame * pixelsPerFrame;
  const width = timing.frames * pixelsPerFrame;
  const tickStep = fps * (zoom < 1 ? 2 : 1);
  const ticks = Array.from({ length: Math.floor(timing.frames / tickStep) + 1 }, (_, i) => i * tickStep);
  const groups = new Map<string, { start: number; end: number }>();
  for (const row of timing.shots) {
    const previous = groups.get(row.sceneId);
    groups.set(row.sceneId, { start: previous?.start ?? row.start, end: row.end });
  }

  useEffect(() => {
    const view = scroll.current;
    if (!view) return;
    if (position < view.scrollLeft) view.scrollLeft = Math.max(0, position - 12);
    if (position >= view.scrollLeft + view.clientWidth - 12) {
      view.scrollLeft = position - view.clientWidth + 24;
    }
  }, [position]);

  function seekAt(event: PointerEvent<HTMLDivElement>) {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
    seek(Math.round(x / pixelsPerFrame));
  }

  function rulerKeys(event: KeyboardEvent<HTMLDivElement>) {
    const offsets: Record<string, number> = {
      ArrowLeft: frame - 1, ArrowRight: frame + 1, ArrowDown: frame - 1, ArrowUp: frame + 1,
      Home: 0, End: timing.frames - 1, PageDown: frame - fps, PageUp: frame + fps,
    };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    seek(offsets[event.key]);
  }

  return <section className="timeline" aria-labelledby="timeline-title">
    <header className="panel-head timeline-head">
      <h2 id="timeline-title">Timeline</h2>
      <div className="zoom">
        <label htmlFor="zoom">Zoom</label>
        <button className="square" aria-label="Zoom out" disabled={zoom <= 0.5}
          onClick={() => onZoom(zoom - 0.25)}>−</button>
        <input id="zoom" type="range" min="0.5" max="3" step="0.25" value={zoom}
          onChange={event => onZoom(Number(event.target.value))} aria-valuetext={Math.round(zoom * 100) + '%'} />
        <button className="square" aria-label="Zoom in" disabled={zoom >= 3}
          onClick={() => onZoom(zoom + 0.25)}>+</button>
        <output htmlFor="zoom">{Math.round(zoom * 100)}%</output>
      </div>
    </header>
    <div className="tracks">
      <div className="track-labels" aria-hidden="true">
        <span>Time</span><span>Scenes</span><span>Shots</span>
      </div>
      <div className="track-scroll" ref={scroll}>
        <div className="track-content" style={{ width: width + 42 }}>
          <div className="ruler" role="slider" tabIndex={0} aria-label="Playhead"
            aria-valuemin={0} aria-valuemax={timing.frames - 1} aria-valuenow={frame}
            aria-valuetext={timecode(frame, fps)} onKeyDown={rulerKeys}
            onPointerDown={event => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              seekAt(event);
            }} onPointerMove={event => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) seekAt(event);
            }}>
            {ticks.map(tick => <span className="tick" key={tick}
              style={{ left: tick * pixelsPerFrame }}>{timecode(tick, fps).slice(3, 8)}</span>)}
          </div>
          <div className="scene-track">
            {[...groups].map(([id, range]) => <div key={id} className="scene-block"
              style={{ left: range.start * pixelsPerFrame, width: (range.end - range.start) * pixelsPerFrame }}>
              {displayId(id)}
            </div>)}
          </div>
          <div className="shot-track">
            {timing.shots.map(row => <button key={row.id} className="shot-block" aria-label={displayId(row.id)}
              title={displayId(row.id)} aria-pressed={selected === row.id} onClick={() => select(row.id)}
              style={{ left: row.start * pixelsPerFrame, width: (row.end - row.start) * pixelsPerFrame }}>
              <strong>{displayId(row.id)}</strong>
              <span>{row.end - row.start} frames</span>
            </button>)}
          </div>
          <div className="playhead" aria-hidden="true" style={{ left: position }} />
        </div>
      </div>
    </div>
  </section>;
}
