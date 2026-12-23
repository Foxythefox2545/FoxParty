# FOX PARTY 🦊🎉

A chaotic 3D party-game prototype for **1–16 players**, built to run across phones, tablets, laptops, and desktop computers.

## What's in this build

- Three 3D mini-game arenas: **Wobble Run**, **Bumper Buddies**, and **Pancake Panic**.
- A room-code lobby for up to 16 players.
- Wi-Fi/LAN multiplayer using Socket.IO.
- Solo practice mode.
- Touch controls for phones and keyboard controls for computers.
- Animated loading screen and the same FOX PARTY mascot icon in the browser/PWA.
- Installable Progressive Web App (PWA).
- Optional Electron desktop wrapper for Windows, macOS, and Linux.
- GitHub Actions checks and a tag-triggered release workflow.

## Run locally

Install Node.js 20 or newer, then:

```bash
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000).

### Play together over Wi-Fi

1. Connect all devices to the same trusted Wi-Fi network.
2. On the host computer, find its local IPv4 address.
3. Allow Node.js through the firewall on your **private/home network only** if prompted.
4. Other players open `http://HOST-IP:3000` on their devices.
5. One player creates a room and shares the five-character room code; others enter it.

The host must keep the server running while the room is playing. Public internet matchmaking is not included in this prototype.

## Controls

- **WASD / arrow keys:** move
- **Space:** jump
- **Touch screens:** directional pad and JUMP button

## Bluetooth vs Wi-Fi

Wi-Fi/LAN is the supported multiplayer transport in this cross-platform web build. Standard browsers do not expose a universal Bluetooth peer-to-peer networking API, and Web Bluetooth is not a general-purpose game networking solution. The game does not claim to connect players over Bluetooth. A future native mobile build can add a platform-specific Bluetooth transport.

## Desktop wrapper

```bash
npm install
npm run desktop
```

To package the desktop app for the current operating system:

```bash
npm run desktop:pack
```

For browser play, no installation is needed beyond starting the host server. The PWA can be installed from a supported browser's install menu.

## Releases

Push a version tag such as `v0.1.0` to trigger the release workflow. It builds desktop packages and attaches the platform outputs plus `public/icon.svg` to that GitHub Release.

## Current limitations

This is an early playable foundation, not a finished commercial game. Public matchmaking, accounts, voice chat, anti-cheat, persistent progression, and native Bluetooth multiplayer are not implemented yet. Three.js is loaded from a CDN, so the first browser load needs internet access.

## License

MIT
