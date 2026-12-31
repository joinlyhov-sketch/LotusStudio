const { createHash, randomUUID } = require('node:crypto');
const { createReadStream, promises: fs } = require('node:fs');
const path = require('node:path');

const assetPath = /^media\/([0-9a-f]{64})\.(obj|wav|mp3|ogg|flac|m4a|png|gif|mp4)$/;

async function checksum(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

async function synchronizeAssets(project, source, destination) {
  if (project.version !== 2 || source === destination) return;
  for (const asset of project.assets) {
    const match = assetPath.exec(asset.path);
    if (!match) continue;
    const input = path.join(source, asset.path);
    const output = path.join(destination, asset.path);
    const info = await fs.lstat(input).catch(() => null);
    if (!info?.isFile() || await checksum(input) !== match[1]) continue;
    await fs.mkdir(path.dirname(output), { recursive: true });
    const temp = path.join(path.dirname(output), '.lotus-asset-' + randomUUID() + '.tmp');
    try {
      await fs.copyFile(input, temp);
      if (await checksum(temp) !== match[1]) throw new Error('Asset changed during copying.');
      try {
        await fs.link(temp, output);
      } catch (error) {
        if (error.code !== 'EEXIST' || !(await fs.lstat(output)).isFile() || await checksum(output) !== match[1]) {
          throw error;
        }
      }
    } finally {
      await fs.unlink(temp).catch(() => {});
    }
  }
}

async function missingAssets(project, library) {
  if (project.version !== 2) return [];
  const found = await Promise.all(project.assets.map(async asset => {
    const match = assetPath.exec(asset.path);
    if (!match) return null;
    const local = path.join(library, asset.path);
    const stats = await fs.lstat(local).catch(() => null);
    return stats?.isFile() ? null : asset.id;
  }));
  return found.filter(Boolean);
}

module.exports = { synchronizeAssets, missingAssets };
