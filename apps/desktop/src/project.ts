export type AssetKind = 'model' | 'voice' | 'music' | 'image' | 'gif' | 'video';

export interface Asset {
  id: string;
  kind: AssetKind;
  path: string;
  creator: string;
  license: string;
  use: 'project';
  sha256: string;
}

export interface Portrait {
  skin: string;
  hair: string;
  shirt: string;
  eyeSpacing: number;
  creator: string;
  permission: string;
}

export interface Member {
  id: string;
  name: string;
  kind: 'person' | 'animal';
  model: string;
  clothing: 'teal' | 'ochre' | 'indigo' | 'plum';
  portrait?: Portrait;
  appearance?: { face: 'round' | 'oval'; hair: 'side' | 'crop' | 'bob' | 'bun'; facialHair: 'none' | 'moustache'; pattern: 'plain' | 'dots' | 'flowers' };
}

export interface ActorDirection {
  id: string;
  x: number;
  depth: number;
  scale: number;
  facing: number;
  pose: 'stand' | 'sit';
  action: 'idle' | 'talk' | 'wave' | 'point' | 'walk';
  expression: 'neutral' | 'happy' | 'surprised' | 'angry';
}

export interface Design {
  cast: string[];
  environment: 'market' | 'courtyard' | 'street-cafe' | 'lantern-lake' | 'neon-market' | 'golden-village';
  staging?: ActorDirection[];
  props?: ('table' | 'phone')[];
  focus?: 'group' | 'speaker';
  lighting: 'morning' | 'dusk';
  movement: 'static' | 'track' | 'push';
  action: 'idle' | 'walk' | 'turn' | 'talk' | 'wave' | 'sit';
  expression?: 'neutral' | 'happy' | 'surprised' | 'angry';
  speaker?: string | null;
}

export interface Voice {
  asset: string;
  profile: string;
}

export interface Layer {
  id: string;
  kind: 'text' | 'image' | 'gif' | 'video';
  value: string;
  start: number;
  end: number;
  x: number;
  y: number;
  anchor: 'top-left' | 'top-right' | 'center' | 'bottom-right';
  scale: number;
  opacity: number;
  motion: 'static' | 'sweep' | 'orbit' | 'wave';
  hidden: boolean;
  z: number;
}

export interface ProductionSettings {
  assets: Asset[];
  cast: Member[];
  overlays: Layer[];
  profiles: { id: string; name: string; language: string }[];
  music: { asset: string; volume: number } | null;
}

export const renderChoices = [
  ['draft', 'Draft · 480×270'], ['hd', 'Landscape HD · 1280×720'], ['final', 'Final · 1920×1080'],
  ['portrait-draft', 'Portrait draft · 270×480'], ['portrait-hd', 'Portrait HD · 720×1280'],
  ['portrait', 'Portrait · 1080×1920'], ['portrait-letterbox', 'Centered scene · 720×1280'],
] as const;
export type RenderPreset = typeof renderChoices[number][0];

export interface RenderJob {
  id: string;
  status: 'pending' | 'running' | 'verified' | 'failed' | 'cancelled';
  stage: string;
  completed: number;
  composited?: number;
  total: number;
  message?: string;
  audio?: boolean;
  preset: RenderPreset;
  title?: string;
}

export interface Shot<Frames = number> {
  id: string;
  frames: Frames;
  camera: 'wide' | 'medium' | 'close';
  text: string;
  design?: Design;
  voice?: Voice | null;
}

export interface Project<Frames = number> extends Partial<ProductionSettings> {
  version: 1 | 2;
  title: string;
  fps: 24 | 25 | 30;
  scenes: { id: string; shots: Shot<Frames>[] }[];
}

export type Draft = Project<string>;
export type ProductionDraft = Draft & ProductionSettings & { version: 2 };

export function isProduction(draft: Draft): draft is ProductionDraft {
  return draft.version === 2;
}


export interface Timing {
  frames: number;
  shots: { id: string; sceneId: string; start: number; end: number; text: string }[];
}

export type Result<T> = ({ ok: true } & T) |
  { ok: false; code: string; message?: string; shotId?: string; field?: 'text' | 'frames' };

export type OpenProject = Timing & { cues?: Record<string, string>; project: Project; name: string };

export type SetupTool = 'python' | 'blender' | 'ffmpeg' | 'ffprobe';

export interface SetupStatus {
  tool: SetupTool;
  status: 'ready' | 'limited' | 'missing';
  version?: string;
  missing?: string[];
}

export interface Desktop {
  checkSetup(): Promise<Result<{ tools: SetupStatus[] }>>;
  locateTool(tool: SetupTool): Promise<Result<object>>;
  openToolDownload(tool: SetupTool): Promise<Result<object>>;
  importStory(source: string): Promise<Result<OpenProject>>;
  draftStory(template: string, seconds: number, script?: string, brief?: string): Promise<Result<OpenProject>>;
  cancelStory(): Promise<Result<object>>;
  migrate(project: Project<number | string>): Promise<Result<OpenProject>>;
  assetAvailability(project: Project<number | string>): Promise<Result<{ missing: string[] }>>;
  importAsset(details: { kind: AssetKind; creator: string; license: string; fps: number }):
    Promise<Result<{ asset: Asset; requiredFrames: number | null }>>;
  measureVoice(project: Project<number | string>, shot: string): Promise<Result<{ requiredFrames: number }>>;
  previewShot(project: Project<number | string>, shot: string, preset: 'draft' | 'portrait-draft' | 'portrait-letterbox'):
    Promise<Result<{ id: string }>>;
  startRender(project: Project<number | string>, preset: RenderPreset): Promise<Result<{ id: string }>>;
  latestRender(): Promise<Result<{ job: RenderJob | null }>>;
  renderStatus(id: string): Promise<Result<{ job: RenderJob }>>;
  cancelRender(id: string): Promise<Result<object>>;
  resumeRender(id: string): Promise<Result<{ id: string }>>;
  saveRender(id: string, format: 'mp4' | 'wav'): Promise<Result<{ name: string }>>;
  sample(): Promise<Result<OpenProject>>;
  open(): Promise<Result<OpenProject>>;
  validate(project: Project<number | string>): Promise<Result<Timing>>;
  saveAs(project: Project<number | string>): Promise<Result<{ name: string }>>;
  exportSrt(project: Project<number | string>): Promise<Result<{ name: string }>>;
}

declare global {
  interface Window { lotus?: Desktop }
}

export function mapFrames<A, B>(project: Project<A>, convert: (value: A) => B): Project<B> {
  return {
    ...project,
    scenes: project.scenes.map(scene => ({
      ...scene, shots: scene.shots.map(shot => ({ ...shot, frames: convert(shot.frames) })),
    })),
  };
}

export function requestProject(draft: Draft) {
  return mapFrames(draft, value => /^[0-9]+$/.test(value) && Number.isSafeInteger(Number(value))
    ? Number(value) : value);
}

export function timecode(frame: number, fps: number) {
  const seconds = Math.floor(frame / fps);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60, frame % fps]
    .map(part => String(part).padStart(2, '0')).join(':');
}

export function displayId(id: string) {
  return id.replace(/[-_]+/g, ' ').replace(/^./, letter => letter.toUpperCase());
}

export interface History {
  past: Draft[];
  draft: Draft;
  future: Draft[];
  group?: string;
}

export function editShot(history: History, id: string, field: 'text' | 'frames', value: string): History {
  const draft = {
    ...history.draft,
    scenes: history.draft.scenes.map(scene => {
      if (!scene.shots.some(shot => shot.id === id)) return scene;
      return {
        ...scene,
        shots: scene.shots.map(shot => shot.id === id ? { ...shot, [field]: value } : shot),
      };
    }),
  };
  const group = id + ':' + field;
  return {
    draft, group, future: [],
    past: history.group === group ? history.past : [...history.past.slice(-99), history.draft],
  };
}

export function stepHistory(history: History, redo: boolean): History {
  if (redo && history.future.length) {
    const [draft, ...future] = history.future;
    return { draft, future, past: [...history.past, history.draft] };
  }
  if (!redo && history.past.length) {
    const draft = history.past[history.past.length - 1];
    return { draft, past: history.past.slice(0, -1), future: [history.draft, ...history.future] };
  }
  return history;
}
