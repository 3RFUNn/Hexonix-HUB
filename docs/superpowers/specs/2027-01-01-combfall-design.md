# Combfall: design

Approved in chat on 2027-01-01. Combfall replaces the unfinished Unity prototype "Kandoo".

## Why
The Unity prototype was a lookalike of Hexonix that could not be played to an end: lines never cleared,
rotated pieces landed in the wrong cells, nothing ended the game. The goal is a complete, good-looking
game that runs in the browser and ships as three files: **HTML**, **Android APK** and **Windows EXE**.

## Not part of this
- No GitHub Pages or other hosting.
- The old Unity files are removed from the repo; they stay reachable in its history.
- No online leaderboard, accounts, ads or tracking. English only.
- Nothing copied from Hexonix: own name, art, sound and scene.

## Approaches considered
| Approach | Trade-off |
|---|---|
| **PixiJS 8 (chosen)** | Best custom effects, about half Phaser's download. We write screens and dragging ourselves. |
| Phaser 4 | More built in, mostly physics and maps this game does not need. |
| LittleJS | Tiny, but few ready-made effects. |

Android is a small native app around the system WebView; Windows is a small program around WebView2 (Wails).
Both load the same `dist/index.html`.

## Rules
- Board: 61 cells, a hexagon with 5 cells per side; 27 lines in 3 directions, 5 to 9 cells long.
- Three trays, each with a piece and a rotate button (60° clockwise). 12 shapes, 4 colours, all equally likely.
- Rotating is free. A piece can only land where all its cells are on the board and empty.
- Placing a piece: **+5**, never multiplied.
- Clearing: each tile of a completed line gives **20**, plus **10** for every clearing move in a row before it
  (20, 30, 40, ... without a limit). A move that clears nothing resets this.
- Several lines at once: the line points are multiplied by the number of lines. A tile shared by two lines counts in both.
- After a clearing move, the piece that moves into the emptied tray carries a multiplier: 2× after the first,
  then 3×, 4×, up to **5×**. It multiplies only its own tiles. Tiles already printed keep it when the streak ends.
- The game lasts **5:00** and ends at 0:00, or at once when no tray piece fits in any rotation.

| Example | Points |
|---|---|
| Any piece placed | 5 |
| First clear, one 5-cell line | 5 × 20 = 100, plus 5 |
| The same with one 3× tile | 4 × 20 + 60 = 140, plus 5 |
| 5-cell and 6-cell line at once, sharing a tile | (100 + 120) × 2 = 440, plus 5 |
| Second clearing move in a row, one 5-cell line | 5 × 30 = 150, plus 5 |

## What the player sees
- **Scene:** a board game on a dark green table. Glossy honey, red, green and blue tiles on a cream board. Everything
  around the tiles is flat: solid colours and hard edges, no see-through panels.
- **Title:** name in tiles, Play, best score, How to play, sound and music switches.
- **Start:** 3, 2, 1, Go. The clock starts at Go. How to play opens by itself before the very first game.
- **Playing:** score, time, pause, streak. The ring around the board burns down with the time.
- **Dragging:** the piece grows to board size and floats above the finger. Legal spots show a ghost, and the cells
  that would clear light up. The next piece shows faded in the tray. A bad drop flies back.
- **Effects:** landing pop and "+5"; cleared lines flash, burst into honey drops and show their points; "2 lines ×2"
  for combos; a glowing drop carries the multiplier to the tray; the last ten seconds pulse.
- **End:** "Lights out!" when time runs out, "No room left!" when nothing fits. Final score, best score, lines,
  best combo, longest streak, Play again, Home.
- **Pause:** button, Esc or P, Android back, and by itself when the app or tab is hidden. Resume, Restart, How to play, Home.
- **Sound:** effects and music generated in code, separate switches, vibration where supported.
- **Screens:** phone, tablet, desktop, portrait and landscape, notches respected.
- Best score and switches are saved on the device. Reduced-motion settings are respected.

## Structure
`src/core` holds the rules with no drawing code. `src/view` (board, trays), `src/fx`, `src/audio` and `src/ui` each
implement one interface from `src/contracts.ts`. `src/app/App.ts` connects them. Logic commits at once; animation follows.
