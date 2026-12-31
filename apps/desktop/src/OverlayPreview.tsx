import { useEffect, useRef } from 'react';
import type { Asset, Draft, Layer } from './project';

export function layerPosition(layer: Layer, frame: number) {
  const t = Math.min(1, Math.max(0, (frame - layer.start) / Math.max(1, layer.end - layer.start - 1)));
  let { x, y } = layer;
  if (layer.motion === 'sweep') { x += .25 * t; y += .18 * t; }
  if (layer.motion === 'orbit') { x += .12 * (Math.cos(2 * Math.PI * t) - 1); y += .12 * Math.sin(2 * Math.PI * t); }
  if (layer.motion === 'wave') { x += .25 * t; y += .08 * Math.sin(2 * Math.PI * t); }
  return { x, y };
}

export function assetUrl(asset: Asset) {
  return 'lotus://studio/' + asset.path;
}

function VideoLayer({ url, seconds }: { url: string; seconds: number }) {
  const media = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = media.current;
    if (!video) return;
    const seek = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        video.currentTime = seconds % video.duration;
      }
    };
    seek();
    video.addEventListener('loadedmetadata', seek, { once: true });
    return () => video.removeEventListener('loadedmetadata', seek);
  }, [seconds]);
  return <video ref={media} src={url} muted playsInline preload="auto" />;
}

interface GifDecoder {
  tracks: { ready: Promise<void>; selectedTrack: { frameCount: number } | null };
  decode(options: { frameIndex: number }): Promise<{ image: VideoFrame }>;
  close(): void;
}

function GifLayer({ url, seconds }: { url: string; seconds: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const source = useRef<Promise<{ decoder: GifDecoder; ends: number[] }> | null>(null);
  useEffect(() => {
    const Decoder = (window as unknown as {
      ImageDecoder?: new (options: { type: string; data: ArrayBuffer }) => GifDecoder;
    }).ImageDecoder;
    const controller = new AbortController();
    let decoder: GifDecoder | undefined;
    if (Decoder) source.current = (async () => {
      const data = await (await fetch(url, { signal: controller.signal })).arrayBuffer();
      if (controller.signal.aborted) throw new Error('Cancelled GIF preview');
      decoder = new Decoder({ type: 'image/gif', data });
      await decoder.tracks.ready;
      const count = decoder.tracks.selectedTrack?.frameCount ?? 0;
      if (!count || count > 1000) throw new Error('GIF preview is unavailable');
      let elapsed = 0;
      const ends: number[] = [];
      for (let frameIndex = 0; frameIndex < count; frameIndex += 1) {
        const { image } = await decoder.decode({ frameIndex });
        elapsed += (image.duration ?? 100000) / 1000000;
        ends.push(elapsed);
        image.close();
      }
      return { decoder, ends };
    })();
    return () => {
      controller.abort();
      decoder?.close();
      source.current = null;
    };
  }, [url]);

  useEffect(() => {
    let active = true;
    source.current?.then(async ({ decoder, ends }) => {
      if (!active) return;
      const time = seconds % ends[ends.length - 1];
      const frameIndex = Math.max(0, ends.findIndex(end => end > time));
      const { image } = await decoder.decode({ frameIndex });
      const target = canvas.current;
      if (active && target) {
        target.width = image.displayWidth;
        target.height = image.displayHeight;
        target.getContext('2d')?.drawImage(image, 0, 0);
      }
      image.close();
    }).catch(() => {});
    return () => { active = false; };
  }, [seconds, url]);
  return <canvas ref={canvas} />;
}

export function OverlayPreview({ project, frame }: { project: Draft; frame: number }) {
  const assets = new Map(project.assets?.map(asset => [asset.id, asset]));
  return <div className="screen-overlays" aria-hidden="true">
    {project.overlays?.filter(layer => !layer.hidden && frame >= layer.start && frame < layer.end)
      .sort((a, b) => a.z - b.z).map(layer => {
        const { x, y } = layerPosition(layer, frame);
        const asset = assets.get(layer.value);
        const left = layer.anchor.endsWith('right') ? -100 : layer.anchor === 'center' ? -50 : 0;
        const top = layer.anchor.startsWith('bottom') ? -100 : layer.anchor === 'center' ? -50 : 0;
        return <div key={layer.id} className="screen-layer" style={{
          left: x * 100 + '%', top: y * 100 + '%', opacity: layer.opacity,
          transform: 'translate(' + left + '%, ' + top + '%)',
          width: layer.kind === 'text' ? undefined : layer.scale * 100 + '%',
          fontSize: layer.kind === 'text' ? layer.scale * 25 + 'cqh' : undefined,
        }}>
          {layer.kind === 'text' && layer.value}
          {asset && layer.kind === 'video' && <VideoLayer url={assetUrl(asset)} seconds={(frame - layer.start) / project.fps} />}
          {asset && layer.kind === 'gif' && <GifLayer url={assetUrl(asset)} seconds={(frame - layer.start) / project.fps} />}
          {asset && layer.kind === 'image' && <img src={assetUrl(asset)} alt="" />}
        </div>;
      })}
  </div>;
}
