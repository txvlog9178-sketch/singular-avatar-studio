import { zipSync, strToU8 } from 'fflate';
import { resolveAvatarAssetUrl } from './avatarApi';
import type { AvatarProject } from '../types/avatar';

export async function exportAvatarZip(project: AvatarProject): Promise<void> {
  const files: Record<string, Uint8Array> = {};
  files['avatar.json'] = strToU8(JSON.stringify(project, null, 2));

  await Promise.all(
    project.layers.map(async (layer) => {
      const url = await resolveAvatarAssetUrl(project.id, layer.filename);
      const res = await fetch(url);
      if (!res.ok) return;
      const buf = new Uint8Array(await res.arrayBuffer());
      files[`assets/${layer.filename}`] = buf;
    }),
  );

  const zipped = zipSync(files, { level: 6 });
  const zipBytes = new Uint8Array(zipped);
  const blob = new Blob([zipBytes], { type: 'application/zip' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${project.id}.singular.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}
