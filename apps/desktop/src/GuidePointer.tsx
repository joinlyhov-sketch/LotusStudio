import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { GuideState } from './guideState';
import type { SetupStatus } from './project';

type Action = { label: string; run(): void };

interface Hint {
  step: number;
  title: string;
  text: string;
  targets: string[];
  action?: Action;
}

type GuideProps = {
  state: Exclude<GuideState, null>;
  tools: SetupStatus[] | null;
  settingsOpen: boolean;
  productionOpen: boolean;
  onTools(): void;
  onProduction(): void;
  onDismiss(): void;
};

function hintFor({ state, tools, settingsOpen, productionOpen, onTools, onProduction, onDismiss }: GuideProps): Hint {
  switch (state.step) {
    case 'project':
      return {
        step: 1, title: 'Create a story',
        text: 'Choose New story to make an editable Khmer story. You can also open the market sample or an existing project.',
        targets: ['new-story', 'market-sample', 'home-tab'],
      };
    case 'story-prepare':
      return {
        step: 2, title: 'Prepare your story',
        text: 'Pick a scene and optional story and video skills. Click Prepare offline sample to see the dialogue.',
        targets: ['prepare-story', 'story-template'],
      };
    case 'story-review':
      return {
        step: 3, title: 'Review and apply',
        text: 'Check the dialogue and duration. Apply the story or choose Apply and add actor pictures to open Cast.',
        targets: ['apply-story'],
      };
    case 'editor':
      return {
        step: 4, title: 'Edit and save your story',
        text: 'Select a shot in Scenes, edit its caption or Duration frames in Inspector, and use Play to preview. Choose Save As to keep the editable project.',
        targets: ['preview-play', 'continue-editing', 'editor-tab'],
        action: { label: 'Check render tools', run: onTools },
      };
    case 'tools': {
      const missing = tools?.find(tool => tool.status !== 'ready');
      const ready = tools?.length === 4 && tools.every(tool => tool.status === 'ready');
      return {
        step: 5, title: 'Check the render tools',
        text: ready ? 'The render tools are ready. Continue to Production.'
          : missing ? 'For a missing tool, use Official download or Locate. Choose Check again after setup.'
          : 'Tool setup checks Python, Blender, FFmpeg, and FFprobe before you render a video.',
        targets: [missing ? 'tool-' + missing.tool : 'check-tools', 'tools-tab', 'settings'],
        action: ready ? { label: 'Continue to Production', run: onProduction }
          : settingsOpen ? undefined : { label: 'Open Tool setup', run: onTools },
      };
    }
    case 'production':
      return {
        step: 6, title: 'Open the render workspace',
        text: 'In Production, enable production if prompted. Use Cast to add an actor photo, then open Render.',
        targets: ['enable-production', 'render-tab', 'production', 'continue-editing'],
        action: productionOpen ? undefined : { label: 'Open Production', run: onProduction },
      };
    case 'render':
      return {
        step: 7, title: 'Render your video',
        text: 'Try Preview selected shot first. Choose Landscape HD or Portrait HD, then Render MP4 for the whole story.',
        targets: ['render-mp4', 'render-tab', 'production', 'continue-editing'],
        action: productionOpen ? undefined : { label: 'Open Production', run: onProduction },
      };
    case 'progress':
      return {
        step: 8,
        title: state.status === 'failed' ? 'Review the render error' :
          state.status === 'cancelled' ? 'Resume your render' : 'Wait for verification',
        text: state.status === 'failed' ? 'Use the message in Render to fix the issue, then resume or start a new render.'
          : state.status === 'cancelled' ? 'Choose Resume render to continue this job.'
          : 'The Render tab shows progress. Playback and saving become available after Lotus Studio verifies the MP4.',
        targets: ['resume-render', 'render-progress', 'render-tab', 'production', 'continue-editing'],
        action: productionOpen ? undefined : { label: 'Open Production', run: onProduction },
      };
    case 'save':
      return {
        step: 9, title: 'Preview and save the MP4',
        text: 'Play the verified video, then choose Save MP4 and pick a destination.',
        targets: ['save-mp4', 'render-tab', 'production', 'continue-editing'],
        action: productionOpen ? undefined : { label: 'Open Production', run: onProduction },
      };
    case 'complete':
      return {
        step: 9, title: 'Your video is ready',
        text: 'Saved ' + state.filename,
        targets: ['saved-video', 'home-tab'],
        action: { label: 'Done', run: onDismiss },
      };
  }
}

interface Placement {
  host: HTMLElement;
  target: HTMLElement | null;
  left: number;
  top: number;
  caret: number;
  side: 'above' | 'below' | 'none';
  rect?: { left: number; top: number; width: number; height: number };
}

function samePlacement(a: Placement | null, b: Placement) {
  return !!a && a.host === b.host && a.target === b.target && a.left === b.left && a.top === b.top &&
    a.caret === b.caret && a.side === b.side &&
    a.rect?.left === b.rect?.left && a.rect?.top === b.rect?.top &&
    a.rect?.width === b.rect?.width && a.rect?.height === b.rect?.height;
}

export function GuidePointer(props: GuideProps) {
  const hint = hintFor(props);
  const targetKey = hint.targets.join(' ');
  const [placement, setPlacement] = useState<Placement | null>(null);
  const card = useRef<HTMLElement>(null);
  const targetRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    let frame = 0;
    const resize = typeof window.ResizeObserver === 'undefined' ? null : new window.ResizeObserver(queue);
    function queue() {
      if (!frame) frame = window.requestAnimationFrame(position);
    }

    function position() {
      frame = 0;
      const dialog = Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).at(-1);
      if (dialog && !dialog.hasAttribute('data-guide-area')) {
        setPlacement(null);
        return;
      }
      const host = dialog ?? document.body;
      const target = targetKey.split(' ').map(name => host.querySelector<HTMLElement>('[data-guide="' + name + '"]'))
        .find(element => element?.getClientRects().length) ?? null;
      if (targetRef.current !== target) {
        if (targetRef.current) resize?.unobserve(targetRef.current);
        if (target) {
          resize?.observe(target);
          if (dialog && !dialog.matches('.story-dialog')) target.scrollIntoView?.({ block: 'nearest' });
        }
        targetRef.current = target;
      }
      if (card.current) resize?.observe(card.current);

      const edge = 12;
      const gap = 16;
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const width = card.current?.offsetWidth || Math.min(330, viewportWidth - edge * 2);
      const height = card.current?.offsetHeight || 180;
      const bounds = target?.getBoundingClientRect();
      const visible = bounds && bounds.bottom > 0 && bounds.top < viewportHeight &&
        bounds.right > 0 && bounds.left < viewportWidth && bounds.width > 0 && bounds.height > 0;
      let next: Placement = {
        host, target, left: Math.max(edge, viewportWidth - width - edge),
        top: Math.max(edge, viewportHeight - height - edge), caret: 0, side: 'none',
      };
      if (visible) {
        const center = bounds.left + bounds.width / 2;
        const left = Math.max(edge, Math.min(center - width / 2, viewportWidth - width - edge));
        const fitsBelow = bounds.bottom + gap + height <= viewportHeight - edge;
        const fitsAbove = bounds.top - gap - height >= edge;
        const top = fitsBelow ? bounds.bottom + gap : fitsAbove ? bounds.top - gap - height
          : bounds.top >= viewportHeight / 2 ? edge : Math.max(edge, viewportHeight - height - edge);
        next = {
          ...next, left, top, caret: Math.min(width - 18, Math.max(18, center - left)),
          side: fitsBelow ? 'below' : fitsAbove ? 'above' : 'none',
          rect: { left: bounds.left - 4, top: bounds.top - 4, width: bounds.width + 8, height: bounds.height + 8 },
        };
      }
      setPlacement(previous => samePlacement(previous, next) ? previous : next);
    }

    const observer = new window.MutationObserver(queue);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'class', 'hidden'] });
    window.addEventListener('resize', queue);
    window.addEventListener('scroll', queue, true);
    position();
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer.disconnect();
      resize?.disconnect();
      targetRef.current = null;
      window.removeEventListener('resize', queue);
      window.removeEventListener('scroll', queue, true);
    };
  }, [targetKey, hint.title, hint.text, hint.action?.label]);

  if (!placement) return null;
  return createPortal(<div className="first-video-layer">
    {placement.rect && <div aria-hidden="true" className="first-video-outline" style={placement.rect} />}
    <aside ref={card} aria-label="First video guide" className="first-video-card"
      data-side={placement.side} style={{
        left: placement.left, top: placement.top, '--guide-caret': placement.caret + 'px',
      } as CSSProperties}>
      <div className="first-video-copy" aria-live="polite">
        <p className="first-video-step">{props.state.step === 'complete' ? 'First video' : `First video · ${hint.step} of 9`}</p>
        <h2>{hint.title}</h2>
        <p>{hint.text}</p>
      </div>
      <div className="first-video-actions">
        {props.state.step !== 'complete' && <button onClick={props.onDismiss}>Skip guide</button>}
        {hint.action && <button className="primary" onClick={hint.action.run}>{hint.action.label}</button>}
      </div>
    </aside>
  </div>, placement.host);
}
