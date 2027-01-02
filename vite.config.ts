import { existsSync, readFileSync } from 'node:fs';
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

const FONTS = ['@fontsource/lalezar', '@fontsource-variable/vazirmatn'];

/** Everyone who receives the built file also receives the licences of what is inside it. */
const licences = (): Plugin => ({
  name: 'licences',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html, { bundle }) => {
      const headers = new Map(FONTS.map((name) => [name, '']));
      for (const file of Object.values(bundle ?? {})) {
        if (file.type !== 'chunk') continue;
        for (const id of Object.keys(file.modules)) {
          const name = /^.*node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(id)?.[1];
          if (!name || headers.get(name)) continue;
          // GSAP has no licence file, only this comment, which the build strips from the code.
          const header = /\/\*![\s\S]*?\*\//.exec(readFileSync(id.replace(/\?.*$/, ''), 'utf8'))?.[0];
          headers.set(name, header ?? '');
        }
      }
      const notices = [...headers].sort().map(([name, header]) => {
        const folder = new URL(`./node_modules/${name}/`, import.meta.url);
        const about = JSON.parse(readFileSync(new URL('package.json', folder), 'utf8'));
        const file = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license', 'LICENCE']
          .map((title) => new URL(title, folder))
          .find((path) => existsSync(path));
        const text = file ? readFileSync(file, 'utf8').trim() : header || `Licence: ${about.license}`;
        return `${name} ${about.version}\n\n${text}`;
      });
      const comment = ['Combfall contains the following fonts and libraries.', ...notices].join(
        '\n\n==========\n\n',
      );
      if (comment.includes('-->')) throw new Error('A licence would end the comment early');
      return html.replace('</html>', () => `<!--\n${comment}\n-->\n</html>`);
    },
  },
});

// The whole game (code, fonts, icon) ends up in one dist/index.html, so the same
// file can be opened directly, packed into the Android app and built into the EXE.
export default defineConfig({
  base: './',
  plugins: [inlineIcon(), licences(), viteSingleFile()],
  // Android phones whose web view is a few years old still run this.
  build: {
    target: ['chrome84', 'safari15', 'firefox100'],
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 4000,
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
