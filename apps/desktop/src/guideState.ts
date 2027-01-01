import type { RenderJob } from './project';

type StartStep = 'project' | 'story-prepare' | 'story-review' | 'editor' | 'tools' | 'production' | 'render';

export type GuideState =
  { step: StartStep } |
  { step: 'progress' | 'save'; id: string; status: RenderJob['status'] } |
  { step: 'complete'; filename: string } |
  null;

export type GuideEvent =
  { type: 'start'; hasProject: boolean } |
  { type: 'story-opened' | 'story-prepared' | 'story-closed' | 'project-opened' | 'tools-opened' | 'production-opened' | 'render-opened' | 'dismiss' } |
  { type: 'render-started'; id: string } |
  { type: 'render-updated'; job: RenderJob } |
  { type: 'video-saved'; id: string; filename: string };

export const guideStorageKey = 'lotus.first-video-guide';

export function initialGuide(available: boolean): GuideState {
  if (!available) return null;
  try {
    if (window.localStorage.getItem(guideStorageKey) === 'seen') return null;
  } catch {}
  return { step: 'project' };
}

export function rememberGuide(seen: boolean) {
  try {
    if (seen) window.localStorage.setItem(guideStorageKey, 'seen');
    else window.localStorage.removeItem(guideStorageKey);
  } catch {}
}

export function guideReducer(guide: GuideState, event: GuideEvent): GuideState {
  if (event.type === 'start') return { step: event.hasProject ? 'editor' : 'project' };
  if (event.type === 'dismiss') return null;
  if (!guide || guide.step === 'complete') return guide;

  switch (event.type) {
    case 'story-opened':
      return { step: 'story-prepare' };
    case 'story-prepared':
      return guide.step === 'story-prepare' ? { step: 'story-review' } : guide;
    case 'story-closed':
      return guide.step === 'story-prepare' || guide.step === 'story-review' ? { step: 'project' } : guide;
    case 'project-opened':
      return { step: 'editor' };
    case 'tools-opened':
      return guide.step === 'editor' || guide.step === 'render' ? { step: 'tools' } : guide;
    case 'production-opened':
      return guide.step === 'editor' || guide.step === 'tools' ? { step: 'production' } : guide;
    case 'render-opened':
      return ['editor', 'tools', 'production'].includes(guide.step) ? { step: 'render' } : guide;
    case 'render-started':
      return { step: 'progress', id: event.id, status: 'pending' };
    case 'render-updated':
      if (guide.step !== 'progress' || guide.id !== event.job.id || guide.status === event.job.status) return guide;
      return { ...guide, step: event.job.status === 'verified' ? 'save' : 'progress', status: event.job.status };
    case 'video-saved':
      return guide.step === 'save' && guide.id === event.id
        ? { step: 'complete', filename: event.filename } : guide;
  }
}
