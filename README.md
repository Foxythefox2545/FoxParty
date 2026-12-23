# FOX PARTY 🦊🎉

A 3D party-game prototype for 1–16 players on phones, tablets, laptops and desktop computers.

## Mini-games
- **Wobble Run** — reach the finish zone to score.
- **Bumper Buddies** — bump into arena bumpers to score.
- **Pancake Panic** — collect floating pancakes.
- **Gem Grab** — collect shiny gems.
- **Lava Hop** — jump between safe platforms and avoid lava.
- **Hoop Dash** — run through floating hoops.

## Character maker
Choose your fur color and tail style before playing. Fur color is shared with the room; tail style is currently local to your device.

## Run
Node.js 20+:
```bash
npm install
npm start
``
Open http://localhost:3000. On Android, Termux can host the server. Keep Termux running.

## Wi-Fi multiplayer
All players should use the same trusted Wi-Fi. Friends open the host's local IP with port 3000, then join with the five-character room code. Maximum 16 players. Public matchmaking and native Bluetooth networking are not included.

## Controls
WASD / arrow keys to move, Space to jump, or use the on-screen touch controls. The game is designed for landscape orientation.

## Limitations
This is an early prototype. The six modes have playable solo objectives; online rooms synchronize player movement and scores, while some mini-game objectives are still local-side gameplay. Three.js is loaded from a CDN, so the first load needs internet access.
