import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { avatarApiPlugin } from './server/avatarApiPlugin';

export default defineConfig({
  base: './',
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
