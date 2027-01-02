# CombFall

A hex puzzle with a five minute clock. Drag pieces onto the comb and fill a line from edge to edge to clear it.

**[Play it in your browser](https://3rfunn.github.io/CombFall/)**

<p>
  <img src="docs/pictures/title.webp" width="24%" alt="Title screen">
  <img src="docs/pictures/game.webp" width="24%" alt="A game in progress">
  <img src="docs/pictures/clear.webp" width="24%" alt="Two lines cleared with one piece">
  <img src="docs/pictures/end.webp" width="24%" alt="Final score">
</p>

<img src="docs/pictures/wide.webp" width="98%" alt="The game on a wide screen, with a piece about to clear a line">

## How to play

- You always have three pieces to pick from. The arrow next to a piece turns it.
- Lines go in three directions. Colours don't matter.
- A cleared tile is worth 20 points. Clear again on your next move and it's 30, then 40, and so on.
- Clear two lines with one piece and the points double. Three lines, triple.
- After a clear, the next piece in that tray has 2× to 5× on its tiles. You get the bonus when you clear them.
- It's over when the time runs out or nothing fits.

On a computer, right click or `R` turns the piece you're holding, and `Esc` or `P` pauses.

## Download

To play offline, get it from the [releases page](https://github.com/3RFUNn/CombFall/releases).

- **Browser:** open `Combfall.html`. Needs Chrome or Edge 84, Firefox 100, Safari 15, or newer.
- **Android 8 and up:** install `Combfall.apk`. Your phone will ask if you trust the source.
- **Windows 10 and 11:** run `Combfall.exe`. It isn't signed, so Windows may warn you. Click "More info", then "Run anyway".

## Build it yourself

You need Node.js 22.12 or newer.

```bash
npm install
npm run dev      # play it locally
npm test
npm run build    # makes dist/index.html
```

The Android and Windows apps are made from `dist/index.html`, so build that first. They end up in `out`.

- `scripts/build-android.sh` needs Java 21 and the Android SDK (`ANDROID_HOME`). To sign with your own key, set `COMBFALL_KEYSTORE` and `COMBFALL_KEYSTORE_PASSWORD`. The key has to be called `combfall` and use the same password as the keystore. Keep using the same key, or phones won't install the update.
- `scripts/build-windows.sh` needs Go 1.27.

Made with TypeScript, [PixiJS](https://pixijs.com) and [GSAP](https://gsap.com). The fonts are Lilita One and Andika (SIL Open Font License).
