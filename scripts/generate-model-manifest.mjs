import { copyFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const modelDirectory = path.join(root, 'public', 'models');
const manifestPath = path.join(modelDirectory, 'manifest.json');
const auditSource = path.join(root, 'INSTAGRAM_AUDIT.md');
const auditPublic = path.join(root, 'public', 'INSTAGRAM_AUDIT.md');

const names = await readdir(modelDirectory).catch(() => []);
const models = names
  .filter((name) => /^[a-z0-9][a-z0-9._-]*\.glb$/iu.test(name))
  .sort((left, right) => left.localeCompare(right));
const manifest = {
  model: models.length > 0 ? `/models/${models[0]}` : null,
  models: models.map((name) => `/models/${name}`),
};

await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
await copyFile(auditSource, auditPublic);
console.log(`Model manifest: ${models.length} GLB ${models.length === 1 ? 'file' : 'files'} found.`);
