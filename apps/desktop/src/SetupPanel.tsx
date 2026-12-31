import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Desktop, SetupStatus, SetupTool } from './project';

const names: Record<SetupTool, string> = {
  python: 'Python', blender: 'Blender', ffmpeg: 'FFmpeg', ffprobe: 'FFprobe',
};

export function SetupPanel({ desktop, onClose, retrySample }: {
  desktop: Desktop; onClose(): void; retrySample?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tools, setTools] = useState<SetupStatus[]>([]);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');

  useLayoutEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);

  async function refresh() {
    setBusy(true);
    setMessage('');
    try {
      const result = await desktop.checkSetup();
      if (result.ok) setTools(result.tools);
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

  return <dialog ref={dialog} className="story-dialog setup-dialog" aria-labelledby="setup-title"
    onKeyDown={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); onClose(); }}>
    <header className="panel-head"><h2 id="setup-title">Setup</h2><button onClick={onClose}>Close</button></header>
    <div className="setup-body">
      <p>Python runs the editor and subtitle export. Blender, FFmpeg and FFprobe are needed for video production. Khmer fonts come with Lotus Studio.</p>
      {busy && <p role="status">Checking installed apps…</p>}
      {tools.map(tool => <div key={tool.tool} className="setup-row">
        <div>
          <strong>{names[tool.tool]}</strong>
          <div className={tool.status === 'ready' ? 'setup-ready' : 'setup-missing'}>
            {tool.status === 'ready' ? tool.version :
              tool.status === 'limited' ? 'Missing features · ' + tool.missing?.join(', ') : 'Unavailable'}
          </div>
        </div>
        <div className="setup-actions">
          {tool.status !== 'ready' && <button disabled={busy} onClick={() => void download(tool.tool)}>Official download</button>}
          <button disabled={busy} onClick={() => void locate(tool.tool)}>Locate…</button>
        </div>
      </div>)}
      {message && <p role="alert">{message}</p>}
      <div className="setup-actions">
        <button disabled={busy} onClick={() => void refresh()}>Check again</button>
        {retrySample && tools.some(tool => tool.tool === 'python' && tool.status === 'ready')
          && <button className="primary" disabled={busy} onClick={retrySample}>Open sample</button>}
      </div>
    </div>
  </dialog>;
}
