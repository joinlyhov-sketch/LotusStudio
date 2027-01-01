import { renderChoices, type RenderPreset } from './project';

export const zoomChoices = [0.5, 0.75, 1, 1.25, 1.5, 2, 3] as const;
export const subtitleSizes = ['small', 'standard', 'large'] as const;

export interface Preferences {
  zoom: typeof zoomChoices[number];
  subtitleSize: typeof subtitleSizes[number];
  renderPreset: RenderPreset;
}

export const defaultPreferences: Preferences = { zoom: 1, subtitleSize: 'standard', renderPreset: 'draft' };
const storageKey = 'lotus.editor-preferences';

export function readPreferences(): Preferences {
  try {
    const saved: Partial<Preferences> | null = JSON.parse(window.localStorage.getItem(storageKey) ?? 'null');
    return {
      zoom: zoomChoices.find(value => value === saved?.zoom) ?? defaultPreferences.zoom,
      subtitleSize: subtitleSizes.find(value => value === saved?.subtitleSize) ?? defaultPreferences.subtitleSize,
      renderPreset: renderChoices.find(([value]) => value === saved?.renderPreset)?.[0] ?? defaultPreferences.renderPreset,
    };
  } catch {
    return defaultPreferences;
  }
}

export function writePreferences(preferences: Preferences) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}
