import { renderChoices } from './project';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Desktop, SetupStatus, SetupTool, RenderPreset } from './project';
import { defaultPreferences, subtitleSizes, zoomChoices, type Preferences } from './preferences';

export type SettingsSection = 'editor' | 'tools';

const names: Record<SetupTool, string> = {
  python: 'Python', blender: 'Blender', ffmpeg: 'FFmpeg', ffprobe: 'FFprobe',
};

function ToolSettings({ desktop, onChecked }: { desktop: Desktop; onChecked(tools: SetupStatus[] | null): void }) {
  const [tools, setTools] = useState<SetupStatus[]>([]);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');

  async function refresh() {
    setBusy(true);
    setMessage('');
    onChecked(null);
    try {
      const result = await desktop.checkSetup();
      if (result.ok) {
        setTools(result.tools);
        onChecked(result.tools);
      }
      else setMessage(result.message ?? 'Could not check the required apps.');
    } catch {
      setMessage('Could not check the required apps.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void refresh(); }, [desktop]);

  async function locate(tool: SetupTool) {
    setBusy(true);
    setMessage('');
    try {
      const result = await desktop.locateTool(tool);
      if (result.ok) await refresh();
      else if (result.code !== 'cancelled') setMessage(result.message ?? 'Could not locate the app.');
    } catch {
      setMessage('Could not open the file picker.');
    } finally {
      setBusy(false);
    }
  }

  async function download(tool: SetupTool) {
    try {
      const result = await desktop.openToolDownload(tool);
      if (result.ok) return;
    } catch {}
    setMessage('Could not open the official download page.');
  }

  return <section className="setup-body" aria-labelledby="tool-settings-title">
      <h3 id="tool-settings-title">Tool setup</h3>
      <p>Blender, FFmpeg and FFprobe are needed for MP4 rendering.</p>
      {busy && <p role="status">Checking installed apps…</p>}
      {tools.map(tool => <div key={tool.tool} className="setup-row" data-guide={'tool-' + tool.tool}>
        <div>
          <strong>{names[tool.tool]}</strong>
          <div className={tool.status === 'ready' ? 'setup-ready' : 'setup-missing'}>
            {tool.status === 'ready' ? tool.version :
              tool.status === 'limited' ? 'Missing features · ' + tool.missing?.join(', ') : 'Unavailable'}
          </div>
        </div>
        <div className="setup-actions">
          {tool.status !== 'ready' && <button aria-label={'Official download for ' + names[tool.tool]}
            disabled={busy} onClick={() => void download(tool.tool)}>Official download</button>}
          <button aria-label={'Locate ' + names[tool.tool]} disabled={busy} onClick={() => void locate(tool.tool)}>Locate…</button>
        </div>
      </div>)}
      {message && <p role="alert">{message}</p>}
      <div className="setup-actions">
        <button data-guide="check-tools" disabled={busy} onClick={() => void refresh()}>Check again</button>
      </div>
    </section>;
}

export function SettingsPanel({ desktop, initialSection, preferences, onChange, onToolsChecked, onClose }: {
  desktop: Desktop; initialSection: SettingsSection; preferences: Preferences;
  onChange: (value: Preferences) => boolean; onToolsChecked(tools: SetupStatus[] | null): void; onClose(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [section, setSection] = useState(initialSection);
  const [stored, setStored] = useState(true);

  useLayoutEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);

  function update(patch: Partial<Preferences>) {
    setStored(onChange({ ...preferences, ...patch }));
  }

  return <dialog ref={dialog} data-guide-area="settings" className="story-dialog settings-dialog" aria-labelledby="settings-title"
    onKeyDown={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="panel-head"><h2 id="settings-title">Settings</h2><button onClick={onClose}>Close</button></header>
    <nav className="settings-sections" aria-label="Settings sections">
      <button aria-pressed={section === 'editor'} onClick={() => setSection('editor')}>Editor preferences</button>
      <button data-guide="tools-tab" aria-pressed={section === 'tools'} onClick={() => setSection('tools')}>Tool setup</button>
    </nav>
    {section === 'tools' ? <ToolSettings desktop={desktop} onChecked={onToolsChecked} /> :
      <section className="preference-list" aria-label="Editor preferences">
        <div className="preference-row">
          <label htmlFor="preference-zoom">Default timeline zoom</label>
          <select id="preference-zoom" value={preferences.zoom} onChange={event => {
            const zoom = zoomChoices.find(value => value === Number(event.target.value));
            if (zoom !== undefined) update({ zoom });
          }}>
            {zoomChoices.map(value => <option key={value} value={value}>{value * 100}%</option>)}
          </select>
        </div>
        <div className="preference-row">
          <label htmlFor="preference-subtitles">Subtitle preview size</label>
          <select id="preference-subtitles" value={preferences.subtitleSize} onChange={event => {
            const subtitleSize = subtitleSizes.find(value => value === event.target.value);
            if (subtitleSize) update({ subtitleSize });
          }}>
            <option value="small">Small</option>
            <option value="standard">Standard</option>
            <option value="large">Large</option>
          </select>
        </div>
        <p className="subtitle-setting-preview" lang="km">សួស្តី អ្នកទាំងអស់គ្នា។</p>
        <div className="preference-row">
          <label htmlFor="preference-render">Default render quality</label>
          <select id="preference-render" value={preferences.renderPreset}
            onChange={event => update({ renderPreset: event.target.value as RenderPreset })}>
            {renderChoices.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {!stored && <p role="alert">Preferences apply for this session. Local storage is unavailable.</p>}
        <div className="setup-actions">
          <button onClick={() => setStored(onChange(defaultPreferences))}>Restore defaults</button>
        </div>
      </section>}
  </dialog>;
}
