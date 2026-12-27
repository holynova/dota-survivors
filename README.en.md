# DotA Survivors · 6.83d

[Play online](https://dota-survivors.xiaosang.cc/) · [简体中文](README.md) · [GitHub](https://github.com/holynova/dota-survivors)

Choose Juggernaut, Drow Ranger, Zeus, Axe or Pudge. Hold mid, buy equipment and defeat the final Roshan. A classic run lasts ten minutes. Try the 90-second trial to learn each hero. If the clock runs out before Roshan falls, the fight continues.

![Five playable heroes in the tavern](assets/screenshot.png)

<a href="https://dota-survivors.xiaosang.cc/"><img src="assets/qr.png" width="150" alt="Scan to play DotA Survivors"></a>

## Play

- Move with WASD, arrow keys or touch. Basic attacks are automatic. Trigger abilities with 1–4, the displayed hotkeys or the action bar. Switch to manual mode to save a spell for the right moment.
- Press B or tap your gold to shop. Components count toward finished items. Equipment sells for half price. A bottle is consumed automatically. Space or Escape pauses the game.
- The classic game saves every five seconds, on level-up, on pause and on exit. Trials leave that slot alone. The offline HTML and the live site use separate browser storage.

## Run and verify

Use Node 22.12+ and pnpm. Run `pnpm install --frozen-lockfile` and `pnpm run dev`. Run `pnpm run build` for the website and the self-contained `dist/DotA幸存者.html` file. Run `pnpm test` for combat tests. With the development server running, use `pnpm run test:ui` for layout and save checks or `pnpm run test:round` for a trial. Use `pnpm run balance` for seeded simulations.

## Source material

This unofficial project adapts the supplied DotA v6.83d map. Its loading artwork, minimap, 26 icons and selected unit and item data come from the map. The new pixel sprites replace references to Warcraft client models. The soundtrack was made with Sound. The game uses its own simulation, wave schedule and tuning. The interface is in Chinese. The original map and Warcraft client are not distributed here. The original artwork and game names belong to their respective owners.

[Asset inventory](docs/map-assets.md) · [Mechanics and checks](docs/allstars.md) · [Asset rebuild instructions](README.md)
