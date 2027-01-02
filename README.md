# Combfall

A hexagon block puzzle against the clock. Drag pieces onto the comb, fill whole lines to clear them, and keep clearing to build up multipliers before the light around the board burns out.

Everything in it is our own: the pieces, the artwork (drawn by code), the sounds and the music (made by code). It plays offline, in portrait and landscape, with touch or mouse.

## Rules

- You have 5 minutes and always three pieces to choose from. Any piece can be turned.
- Placing a piece gives 5 points.
- A full line in any of the three directions is cleared. Each tile in it is worth 20 points, and 10 more for every move in a row that also clears (30, 40, …).
- Clearing several lines with one piece multiplies their points by the number of lines.
- After a clear, the next piece in that tray carries a multiplier (2× to 5×) on its tiles. It counts when those tiles are cleared.
- The game ends when the time is up or when none of the three pieces fits, however you turn it.

| Input | Action |
| --- | --- |
| Drag | Pick up and place a piece |
| Arrow button | Turn the piece above it or beside it |
| Right click, or `R` while dragging | Turn the held piece |
| `Esc` or `P` | Pause |

## Play it

Each build is one file with the whole game inside:

| File | How to use it |
| --- | --- |
| `Combfall.html` | Open it in a browser (Chrome or Edge 84, Firefox 100, Safari 15 or newer) |
| `Combfall.apk` | Install it on Android 8 or newer. Android asks you to allow installs from this source |
| `Combfall.exe` | Run it on Windows 10 or 11. It is not code-signed, so Windows may show a warning: "More info", then "Run anyway" |

## Build it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm install
npm run dev      # play while you change things
npm test         # rules, layout, drag and sound tests
npm run check    # code style
npm run build    # writes dist/index.html, the whole game in one file
```

The apps wrap that one file, so run `npm run build` first:

- **Android:** `scripts/build-android.sh` writes `out/Combfall.apk`. It needs Java 21 and an Android SDK in `ANDROID_HOME`. Set `COMBFALL_KEYSTORE` and `COMBFALL_KEYSTORE_PASSWORD` to sign a release. The key's alias must be `combfall`, and its password the same as the keystore's. Always use the same key, or phones refuse the update. The key never belongs in this repo.
- **Windows:** `scripts/build-windows.sh` writes `out/Combfall.exe`. It needs Go 1.27 and works on any system.

To publish a release, open **Actions**, choose **Release** and press **Run workflow**. It builds and tests everything, then publishes all three files. It needs the signing key as two repository secrets, which are described at the top of `.github/workflows/release.yml`. The text of the release is in `.github/release-notes.md`. For a new version, rewrite it and raise the version in `package.json`, `android/app/build.gradle` (`versionCode` and `versionName`) and `windows/winres/winres.json`.

## How it is put together

| Folder | What is in it |
| --- | --- |
| `src/core` | The rules. No graphics, fully tested |
| `src/view` | Board, trays, tiles and layout, drawn with [PixiJS](https://pixijs.com) |
| `src/fx` | Effects, animated with [GSAP](https://gsap.com) |
| `src/audio` | Sounds and music |
| `src/ui` | Menus and score display |
| `src/app` | Connects all of the above |
| `android`, `windows` | The app shells |
| `scripts/play` | Plays the real game in a browser to test it |

The design is described in [docs/superpowers/specs](docs/superpowers/specs/2027-01-01-combfall-design.md). The fonts are Lalezar and Vazirmatn, both under the SIL Open Font License. The licences of everything inside are at the end of the built `index.html`.
