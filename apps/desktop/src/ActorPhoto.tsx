import { useEffect, useRef, useState } from 'react';
import type { Member, Portrait } from './project';

type Look = NonNullable<Member['appearance']>;
type Suggested = Omit<Portrait, 'creator' | 'permission'> & { shape: Look['face']; style: Look['hair'] };

function CartoonSwatch({ portrait, look }: { portrait: Portrait; look: Look }) {
  const dx = portrait.eyeSpacing * .39;
  const width = look.face === 'round' ? 44 : 38;
  return <svg role="img" aria-label="Cartoon colour and proportion preview" viewBox="0 0 124 144">
    <rect width="124" height="144" fill="#29373d" />
    <g stroke="#171c29" strokeWidth="3">
      <ellipse cx="62" cy="138" rx="31" ry="42" fill={portrait.shirt} />
      {look.hair === 'bob' && <rect x="12" y="25" width="100" height="83" rx="28" fill={portrait.hair} />}
      {look.hair === 'bun' && <circle cx="64" cy="17" r="15" fill={portrait.hair} />}
      <ellipse cx="62" cy="62" rx={width} ry="41" fill={portrait.skin} />
      <path d={look.hair === 'crop' ? 'M28,37 Q62,3 96,37 Z' : 'M19,62 C8,2 101,4 105,50 Q87,41 74,30 Q36,36 19,62Z'} fill={portrait.hair}/>
      <path d="M52 80 Q62 87 72 80" strokeLinecap="round" fill="none" />
    </g>
    {[-1,1].map(side => <ellipse key={side} cx={62+side*dx} cy="61" rx="3.7" ry="5.2" fill="#171c29"/>)}
  </svg>;
}

export function ActorPhoto({ member, onChange }: { member: Member; onChange(patch: Partial<Member>): void }) {
  const [creator, setCreator] = useState(member.portrait?.creator ?? '');
  const [permission, setPermission] = useState(member.portrait?.permission ?? '');
  const [suggestion, suggest] = useState<Suggested>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useRef<Worker | null>(null);
  useEffect(() => () => { active.current?.terminate(); }, []);

  async function select(file: File) {
    suggest(undefined);
    setError('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 12*1024*1024) {
      setError('Choose one JPEG, PNG or WebP file up to 12 MB.');
      return;
    }
    setBusy(true);
    try {
      const image = await createImageBitmap(file);
      if (!canvas.current) { image.close(); return; }
      const target = canvas.current;
      if (image.width < 96 || image.height < 96 || image.height > image.width * 4 || image.width > image.height * 4) {
        image.close();
        throw new Error();
      }
      target.height = Math.max(1, Math.round(180 * image.height / image.width));
      target.getContext('2d')!.drawImage(image, 0, 0, 180, target.height);
      const worker = new Worker('./portrait-worker.js');
      active.current = worker;
      const finish = (message: string) => {
        worker.terminate();
        active.current = null;
        setBusy(false);
        setError(message);
      };
      worker.onmessage = ({ data }) => {
        if (!data.error) suggest(data);
        finish(data.error || '');
      };
      worker.onerror = () => finish('The local face model could not start. Check your installation.');
      worker.postMessage(image, [image]);
    } catch {
      active.current?.terminate();
      setBusy(false);
      setError('Choose a readable head-and-shoulders picture at least 96 pixels on each side.');
    }
  }

  const original = member.appearance ?? { face: 'round', hair: 'side', facialHair: 'none', pattern: 'plain' };
  const look: Look = suggestion ? { ...original, face: suggestion.shape, hair: suggestion.style, facialHair: 'none' } : original;
  const portrait: Portrait | undefined = suggestion ? {
    creator: creator.trim(), permission: permission.trim(), skin: suggestion.skin, hair: suggestion.hair,
    eyeSpacing: suggestion.eyeSpacing, shirt: suggestion.shirt,
  } : member.portrait;
  return <fieldset className="actor-photo">
    <legend>Actor picture · Local AI</legend>
    <p>Choose one front-facing portrait you have permission to use. Only the cartoon settings and credits go into the project.</p>
    <label>Actor photo for {member.name}
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) void select(file);
      }} />
    </label>
    <div className="actor-colours">
      <canvas ref={canvas} width="180" hidden={!busy && !suggestion} aria-label="Actor reference"/>
      {portrait && <CartoonSwatch portrait={portrait} look={look} />}
      {portrait && <div>{(['skin','hair','shirt'] as const).map(key =>
        <label key={key}>{key}<input type="color" value={portrait[key]} onChange={event => {
          const patch = { [key]: event.target.value };
          if (suggestion) suggest({ ...suggestion, ...patch });
          else onChange({ portrait: { ...portrait, ...patch } });
        }}/></label>)}</div>}
    </div>
    {busy && <p role="status">Finding the face on this device…</p>}
    {error && <p role="alert">{error}</p>}
    {suggestion && portrait ? <>
      <label>Picture creator<input value={creator} maxLength={120} onChange={event => setCreator(event.target.value)}/></label>
      <label>Picture permission<input value={permission} maxLength={120} onChange={event => setPermission(event.target.value)}/></label>
      <button className="primary" disabled={!portrait.creator || !portrait.permission} onClick={() => {
        onChange({ portrait, appearance: look, model: 'cartoon', kind: 'person' });
        suggest(undefined);
        canvas.current?.getContext('2d')?.clearRect(0,0,180,canvas.current.height);
      }}>Apply cartoon to all shots</button>
      <button onClick={() => suggest(undefined)}>Discard suggestion</button>
    </> : member.portrait && <>
      <label>Eye spacing<input type="range" min="32" max="49" value={member.portrait.eyeSpacing}
        onChange={event => onChange({ portrait: { ...member.portrait!, eyeSpacing: Number(event.target.value) } })}/></label>
      <p>Applied to {member.name} · {member.portrait.creator} · {member.portrait.permission}. Check the result in Render → Preview selected shot.</p>
      <button onClick={() => onChange({ portrait: undefined })}>Reset colours and eye spacing</button>
    </>}
  </fieldset>;
}
