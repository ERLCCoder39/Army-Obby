# Iron March multiplayer setup

## 1. Start the game server

```bash
node server.js
```

If your machine has npm installed, `npm start` runs the same command.

Then open:

```text
http://localhost:4173
```

Do not open `index.html` directly with `file://`; the multiplayer connection needs the server URL.

## 2. Host a room

1. Enter a call sign in the **CO-OP LINK** panel.
2. Click **HOST ROOM**.
3. Share the six-character room code with your friend.

## 3. Join a room

Your friend runs the same server or connects to the host machine’s address, enters the room code, and clicks **JOIN ROOM**.

For two computers on the same Wi-Fi, replace `localhost` with the host computer’s local IP address, such as `http://192.168.1.25:4173`.

The current multiplayer pass synchronizes room membership and live recruit positions, including movement, jumping, stage, checkpoint, health, and call sign. Internet play will require hosting this Node server somewhere reachable or using a secure tunnel; production hosting should use HTTPS/WSS.
