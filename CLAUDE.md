# Combfall

Browser hex puzzle (TypeScript, PixiJS 8, GSAP, Vite). One build, `dist/index.html`, is also what the Android and Windows apps contain. Every change to `main` goes live at https://3rfunn.github.io/CombFall/.

## Commands

- `npm run dev`, `npm test`, `npx tsc -p .`, `npm run check`, `npm run fix`, `npm run build`
- `node scripts/play/flow.mjs <first|pause|time|stuck|resize|screens>` and `node scripts/play/bot.mjs 390 844 7 40 name` play the real game (development server on port 5170, Playwright)
- `scripts/build-android.sh`, `scripts/build-windows.sh` after `npm run build`

## Rules for changes

- Rules live in `src/core` and never touch the DOM or PixiJS. Change them test first.
- Parts only know the interfaces in `src/contracts.ts`; `src/app/App.ts` connects them.
- The game state changes at once. Animation follows and must never delay or change it.
- Coordinates are axial with y pointing down. Clockwise turn: `(q, r)` to `(-r, q + r)`.
- Positions and sizes come from `computeLayout`. Nothing else decides where things go.
- Turn a canvas into a picture with `canvasTexture` only. Giving PixiJS a resolution like 2.625 itself wipes the canvas.
- Free old pictures with `texture.source.unload()`, not `destroy()`: the renderer may still hold them for a frame.
- Kill GSAP tweens one target at a time. `killTweensOf([a, b])` can miss tweens that have not started.
- No network requests, no external files, no Content-Security-Policy tag (the Windows app injects scripts).
- `window.combfallBack()` is the Android back button. It must return a plain `true` or `false`.
- `?seed=7&time=20` and `window.combfallApp` exist only on the development server.
- Never commit signing keys, `dist/`, `out/` or `dev/`.
- Commits and pull requests carry no attribution lines: no co-authors, no tool names, no session links.
