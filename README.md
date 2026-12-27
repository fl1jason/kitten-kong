# Kitten Kong

Gatsby, a small grey tabby, climbs the girders for her share of the treats. Voo, a very large tuxedo cat, disagrees.

**Play it: https://fl1jason.github.io/kitten-kong/**

To run it locally, open `index.html` in a browser. There is nothing to build or install.

| Control | Keys |
| --- | --- |
| Run / climb | Arrow keys or WASD |
| Jump | Space or Z |
| Pause / mute | P / M |

Touch buttons appear on phones and tablets, and gamepads work too.

## Where things are

- `js/levels.js`: stage layouts, hazard behaviour, scores. Start here to tweak difficulty.
- `js/game.js`: physics, Voo, collisions, stage flow, drawing
- `js/art.js`: girders, ladders, skylines
- `js/audio.js`: synthesised sound effects and music
- `tools/extract_sprites.py`: cuts the sprites out of the sheet in `concept/` (needs Pillow and numpy). Rerun it if the sheet changes.

In the browser console, `KK.jump(2)` skips to level 1-3 (stages count from 0).

The font is Jersey 15, from Google Fonts, under the SIL Open Font License.

## Testing

- `node tools/test/bot.mjs 0`: a bot plays a stage (0 to 3), first invincible to prove the route works, then 20 real attempts. Add a second number to test a later, faster loop.
- `node tools/test/win.mjs`: measures how much timing leeway a jump has over each hazard.

## Deploying

GitHub Pages serves the `main` branch, so every push updates the live game.

`deploy/kittenkong/` is a copy of the game for FTP upload. After any change, copy `index.html`, `style.css`, `js/` and `assets/` over it and rebuild `deploy/kittenkong.zip`.
