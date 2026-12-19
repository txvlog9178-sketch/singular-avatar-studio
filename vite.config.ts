import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { avatarApiPlugin } from './server/avatarApiPlugin';

const mediapipePkg = JSON.parse(
  readFileSync(resolve(__dirname, 'node_modules/@mediapipe/tasks-vision/package.json'), 'utf-8'),
) as { version: string };

export default defineConfig({
  base: './',
  define: {
    __MEDIAPIPE_VISION_VERSION__: JSON.stringify(mediapipePkg.version),
  },
  plugins: [react(), avatarApiPlugin()],
  server: {
    port: 5173,
    host: true,
  },
  preview: {
    port: 4173,
    host: true,
  },
});
