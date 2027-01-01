import { readFileSync } from 'node:fs';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig, type Plugin } from 'vitest/config';

/** Vite never inlines a page's icon by itself. */
const inlineIcon = (): Plugin => ({
  name: 'inline-icon',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => {
      const icon = readFileSync(new URL('./src/icon.svg', import.meta.url), 'base64');
      return html.replace('./src/icon.svg', `data:image/svg+xml;base64,${icon}`);
    },
  },
});

// The whole game (code, fonts, icon) ends up in one dist/index.html, so the same
// file can be opened directly, packed into the Android app and built into the EXE.
export default defineConfig({
  base: './',
  plugins: [inlineIcon(), viteSingleFile()],
  // Android phones whose web view is a few years old still run this.
  build: {
    target: ['chrome83', 'safari15', 'firefox100'],
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 4000,
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
