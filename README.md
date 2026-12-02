# Taizen Snake

An offline arcade game for Samsung Tizen TVs and The Freestyle. Collect glowing cores across nine arenas. Cross any edge to emerge on the opposite side, and steer clear of interior obstacles and your tail. Patrol drones follow marked routes. A short camera move introduces each stage and reacts to pickups, impacts and clears. The camera stays steady when reduced motion is enabled. Your best score is saved on the device.

![Taizen Snake on the opening stage](docs/title.png)

| World | Stages |
| --- | --- |
| Neon District · cyberpunk city | Signal Alley, Night Market, Relay Station |
| Jungle Front · jungle commando arcade | Moss Landing, Floodgate Run, Canopy Outpost |
| Night Dojo · street-fighting tournament | Lantern Court, Mirror Hall, Crown Arena |

## Lives, rewards and the store

Each run starts with three lives. A shield absorbs one collision. A double-core pickup multiplies the next three core scores. After a crash, respawn on the same stage with collected cores intact.

Every point also earns one spendable coin. Complete 24 safe moves for 25 points, collect cores for 100–300 points each before multipliers, and clear a stage for another 200–600 points. Open the store from pause, after losing a life, or between stages. A shield costs 150 coins, double cores cost 200 and an extra life costs 400. At zero lives, redeem 300 of your earned coins to continue the current stage with one life. Purchases leave your score intact.

## Bonus arcade

| After stage | Bonus | How to play |
| --- | --- | --- |
| 3 | Stack Relay | Complete two rows of falling blocks. Left and Right move, Up rotates, Down lowers, and OK drops. |
| 6 | Beacon Run | Steer through a tunnel maze, collect eight beacons and reach the center gate while evading a drone. |

Both rounds award score and coins in the campaign, including partial scores. Select **Bonus arcade** on the title screen to practice either round.

## Controls

| Remote | Keyboard | Action |
| --- | --- | --- |
| Direction pad | Arrow keys | Steer the snake or choose a menu item. Two turns can be queued during Snake play. |
| OK | Enter or Space | Select a menu item, pause Snake, or drop a piece in Stack Relay. |
| Back | Esc | Pause during play. Press again to resume. Choose End run from the pause menu to return to the title. |
| Back on the title | | Exit on Tizen. |

## Build and play

Use Node.js 22, npm, and the Info-ZIP `zip` command.

```sh
npm ci
npm test
npm run build
```

Open `dist/index.html` directly in a desktop browser. The release widget is `dist/Taizen-Snake.wgt`. All code, art and sound run locally. Three.js batches the arena and moving pieces into two draws, interpolates the snake between game ticks, and caps the rendering resolution. Canvas2D renders the same art when WebGL is unavailable. Static menus let the renderer sleep once a camera effect finishes. Bonus games repaint when their board changes.

## Install on a Samsung TV or projector

Download the unsigned widget from [Releases](https://github.com/darshjme/taizen-snake/releases). Enable Developer Mode on the TV, set its host PC address to the computer's LAN address, and restart the TV. Samsung's [device setup guide](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html) describes the pairing steps.

With [Apps2Samsung CLI](https://github.com/Apps2Samsung/Apps2Samsung), replace `YOUR_TV_IP` with the TV's address and run these commands from the folder containing the download. The installer signs the widget for development use.

```sh
apps2samsung-cli install Taizen-Snake.wgt --tv YOUR_TV_IP --tizen-cert public
apps2samsung-cli launch TaizSnake1.TaizenSnake --tv YOUR_TV_IP
```

## Credits

Taizen Snake builds on Phan Khánh’s [Snake Game for Tizen](https://github.com/pvk689/snake-game-tizen). The game and Three.js use the MIT License. The new arena artwork, posters and snake are original. The upstream fruit icons in earlier revisions are from [Twemoji](https://github.com/jdecked/twemoji) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
