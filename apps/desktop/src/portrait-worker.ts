// Dedicated worker, one image per invocation. Model and weights ship in this bundle.
import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-cpu';
import { load } from '@tensorflow-models/blazeface';
import graph from '../../../assets/models/blazeface/model.json';
import weights from '../../../assets/models/blazeface/group1-shard1of1.bin';

const size = 384;
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));

async function analyse(photo: ImageBitmap) {
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  const scale = size / Math.max(photo.width, photo.height);
  const width = photo.width * scale, height = photo.height * scale;
  const left = (size - width) / 2, top = (size - height) / 2;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(photo, left, top, width, height);
  photo.close();
  const pixels = ctx.getImageData(0, 0, size, size);
  await tf.setBackend('cpu');
  const model = await load({
    modelUrl: tf.io.fromMemory({
      modelTopology: graph.modelTopology,
      weightSpecs: graph.weightsManifest[0].weights as tf.io.WeightsManifestEntry[],
      weightData: weights.slice().buffer as ArrayBuffer,
    }),
    maxFaces: 2,
  });
  const faces = await model.estimateFaces(pixels);
  if (faces.length > 1) return { error: 'More than one face found. Crop the picture to one actor.' };
  const face = faces[0];
  if (!face || !Array.isArray(face.landmarks) || !Array.isArray(face.topLeft) || !Array.isArray(face.bottomRight)) {
    return { error: 'No clear face found. Try a front-facing portrait in good light.' };
  }
  const [eye1, eye2, nose, mouth] = face.landmarks;
  const span = Math.abs(eye2[0] - eye1[0]);
  const box = face.bottomRight[0] - face.topLeft[0];
  if (span < 16 || Math.abs(eye1[1] - eye2[1]) > .42 * span || box < 50) {
    return { error: 'Try a closer portrait with both eyes level.' };
  }
  // Median colours from small patches avoid highlights and individual dark pixels.
  function sample(x: number, y: number, radius: number, fallback: string) {
    if (x < left || x >= left + width || y < top || y >= top + height) return fallback;
    const channels: number[][] = [[], [], []];
    for (let j = Math.ceil(y-radius); j <= y+radius; j++) {
      for (let i = Math.ceil(x-radius); i <= x+radius; i++) {
        if (i < left || j < top || i >= left + width || j >= top + height) continue;
        channels.forEach((c,k) => c.push(pixels.data[(j*size+i)*4+k]));
      }
    }
    return '#' + channels.map(c => c.sort((a,b) => a-b)[Math.floor(c.length/2)].toString(16).padStart(2,'0')).join('');
  }
  const cx = (eye1[0]+eye2[0])/2;
  const cy = (eye1[1]+eye2[1])/2;
  const skin = sample(cx - .47*span, nose[1], .105*span, '#ffe4c6');
  const distance = (a: string, b: string) => [1,3,5].reduce((sum,i) =>
    sum + Math.abs(parseInt(a.slice(i,i+2),16) - parseInt(b.slice(i,i+2),16)), 0);
  // Sample several heights to avoid mistaking a high forehead for the hairline.
  const hair = [.8,1.02,1.22,1.38].map(y => sample(cx, cy-y*span, .12*span, skin))
    .find(colour => distance(colour,skin) > 78) ?? '#282331';
  const shirt = sample(cx, face.bottomRight[1] + .45*box, .14*box, '#258d86');
  const eyeSpacing = clamp(Math.round(100*span/box), 32, 49);
  const shape = (mouth[1]-cy)/span > .85 ? 'oval' : 'round';
  const side = sample(cx-.97*span, mouth[1], .12*span, '#ffffff');
  const delta = distance(side, hair);
  return { skin, hair, shirt, eyeSpacing, shape, style: delta < 85 ? 'bob' : 'side' };
}

self.onmessage = async ({ data }: MessageEvent<ImageBitmap>) => {
  try { self.postMessage(await analyse(data)); }
  catch { self.postMessage({ error: 'The local face model could not run. Try reopening Lotus Studio.' }); }
};
