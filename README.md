# Round & Round Inc. — Browser Game

An unofficial, browser-playable incremental game inspired by the revolving-door business concept. The game runs directly on this site; it does not send players to Steam or require an install.

## Play

Open the published GitHub Pages site and scroll to **Play the Game** (the game is also linked from the main navigation and hero). Click **Spin the Door** to welcome visitors and earn credits, then purchase upgrades:

- **Reinforced blades** increase visitors per manual spin.
- **Automatic motor** generates visitors and credits each second.
- **Wider entrance** multiplies the visitors earned per spin and per second.

Progress is saved in local browser storage on the device you play on. Use **Reset Local Save** inside the game to start over.

## Project files

- `index.html` — game screen and page structure
- `styles.css` — responsive design and animations
- `script.js` — game logic, upgrades, and local save system
- `.github/workflows/pages.yml` — automatic GitHub Pages deployment

## Run locally

Open `index.html` in a modern browser. No build step, server, package install, or external game service is required.

## Deploy

GitHub Actions deploys the root folder to GitHub Pages when changes are pushed to `main`.

This is an unofficial fan project and is not affiliated with or endorsed by the game's developer or publisher.